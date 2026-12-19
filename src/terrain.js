import mapShader from './map.glsl';
import * as T from 'three';
import {surface,noise,random} from './surface.js';
import {launchFrame,radius} from './globe.js';
import fragmentShader from './terrain.glsl';

function detailMap(){
  const n=512,values=new Uint8Array(n*n);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    let f=0;
    for(let i=0;i<6;i++){
      const scale=8<<i;
      f+=noise(x/n*scale,y/n*scale)*(.44*Math.pow(.59,i));
    }
    values[y*n+x]=255*Math.min(1,f);
  }
  const texture=new T.DataTexture(values,n,n,T.RedFormat);
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.magFilter=T.LinearFilter;
  texture.generateMipmaps=true;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.needsUpdate=true;
  return texture;
}

function forest(scene,height){
  const profile=[[0,-.55],[.15,-.55],[.15,-.28],[1,-.28],[.54,-.069],[.87,-.07],[.41,.135],[.69,.135],[.27,.32],[.45,.32],[0,.63]];
  const geometry=new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),6);
  const mat=new T.MeshLambertMaterial({color:0xffffff,flatShading:true});
  const count=11500,trees=new T.InstancedMesh(geometry,mat,count);
  const matrix=new T.Matrix4(),color=new T.Color();
  trees.frustumCulled=false;
  scene.add(trees);
  let prevX,prevZ,prevOrigin;
  return (x,z,alt,origin)=>{
    trees.visible=alt<3500;
    if(!trees.visible)return;
    const cx=Math.round(x/320),cz=Math.round(z/320);
    if(prevX===cx&&prevZ===cz&&prevOrigin===origin)return;
    prevOrigin=origin;
    prevX=cx;prevZ=cz;
    let index=0;
    trees.position.set(cx*320,0,cz*320);
    for(let i=cx-4;i<=cx+4;i++)for(let j=cz-4;j<=cz+4;j++){
      const rand=random(Math.imul(i,73559)^Math.imul(j,79549));
      for(let k=0;k<232;k++){
        const u=(i+rand()-.5)*320,v=(j+rand()-.5)*320;
        const h=height(u,v),s=6+rand()*15;
        if(h<6||h>1360+rand()*240||noise(u*.004,v*.004)<.39||index>=count)continue;
        matrix.makeScale(.21*s,s*1.25,.21*s);
        matrix.setPosition(u-cx*320,h+.33*s,v-cz*320);
        trees.setMatrixAt(index,matrix);
        color.setHSL(.38+rand()*.067,.33+rand()*.23,.115+rand()*.115);
        trees.setColorAt(index++,color);
      }
    }
    trees.count=index;
    trees.instanceMatrix.needsUpdate=true;
    if(trees.instanceColor)trees.instanceColor.needsUpdate=true;
  };
}

export function landscape(atlas,earth){
  const scene=new T.Scene();
  const {height,ground,relocate,texture,update,width,size,step,tile}=surface(atlas);
  const sky=new T.Color(0xc6e2fa);
  scene.fog=new T.FogExp2(sky,.000092);
  const uniforms={
    heights:{value:texture},detail:{value:detailMap()},launch:{value:new T.Matrix3()},earth:{value:earth},
    home:{value:new T.Vector2()},radius:{value:radius},
    sun:{value:new T.Vector3(-.78,.62,-.3).normalize()},
    shadow:{value:new T.Vector3()},time:{value:0},size:{value:size},width:{value:width}
  };
  // World-aligned patches never move within a cell. Only the outer row
  // of patches is recycled, outside the visible distance.
  const span=step*tile;
  const grid=new T.PlaneGeometry(span,span,tile,tile);
  grid.rotateX(-Math.PI/2);
  grid.boundingSphere=new T.Sphere(new T.Vector3(0,2300,0),4500);
  const material=new T.ShaderMaterial({
    uniforms,fragmentShader:mapShader+fragmentShader,transparent:true,side:T.DoubleSide,
    vertexShader:`
    varying vec3 world,gradient,direction,tilePosition;
    varying float height;
    uniform sampler2D heights;
    uniform float size,width,radius;
    uniform mat3 launch;
    uniform vec2 home;
    void main(){
      vec2 xz=position.xz+modelMatrix[3].xz;
      vec2 uv=mod(xz,width)/width+.5/size;
      height=texture2D(heights,uv).r;
      vec2 off=vec2(1./size,0.);
      gradient=normalize(vec3(texture2D(heights,uv-off).r-texture2D(heights,uv+off).r,
                   2.*width/size,texture2D(heights,uv-off.yx).r-texture2D(heights,uv+off.yx).r));
      world=vec3(xz.x,max(0.,height),xz.y);
      vec2 delta=xz-home;
      float angle=length(delta)/radius;
      vec2 tangent=delta*sin(angle)/max(length(delta),.001);
      direction=launch*vec3(tangent.x,cos(angle),tangent.y);
      tilePosition=vec3(position.x,world.y,position.z);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(tilePosition,1.);
    }`
  });
  const patches=[];
  for(let i=0;i<size/tile;i++)for(let j=0;j<size/tile;j++){
    const patch=new T.Mesh(grid,material);
    patch.renderOrder=-5;
    scene.add(patch);
    patches.push({patch,i,j});
  }
  const forestUpdate=forest(scene,height);
  scene.add(new T.HemisphereLight(0xfff9ec,0xa6c2d5,1.85));
  const sun=new T.DirectionalLight(0xfff4d4,2.8);
  sun.position.copy(uniforms.sun.value);
  scene.add(sun);
  const draw=(renderer,camera,state)=>{
    update(state.x,state.z,state.alt);
    if(state.alt>30000)return;
    const {x,z,alt,agl,time}=state;
    const cx=Math.round(x/span)-size/tile/2,cz=Math.round(z/span)-size/tile/2;
    for(const {patch,i,j} of patches){
      patch.position.set((cx+i+.5)*span,0,(cz+j+.5)*span);
      patch.visible=Math.hypot(patch.position.x-x,patch.position.z-z)<31900;
    }
    uniforms.shadow.value.set(x,z,agl);
    uniforms.time.value=time;
    forestUpdate(x,z,alt,state.origin);
    renderer.render(scene,camera);
  };
  function place(origin){
    relocate(origin);
    uniforms.home.value.set(origin.x,origin.z);
    uniforms.launch.value.copy(launchFrame(origin));
  }
  return {height,ground,draw,place};
}
