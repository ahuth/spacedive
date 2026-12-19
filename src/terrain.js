import * as T from 'three';
import {surface,noise,random,climate} from './surface.js';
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
  let prevX,prevZ;
  return (x,z,alt)=>{
    trees.visible=alt<3500;
    if(!trees.visible)return;
    const cx=Math.round(x/320),cz=Math.round(z/320);
    if(prevX===cx&&prevZ===cz)return;
    prevX=cx;prevZ=cz;
    let index=0;
    for(let i=cx-4;i<=cx+4;i++)for(let j=cz-4;j<=cz+4;j++){
      const rand=random(Math.imul(i,73559)^Math.imul(j,79549));
      for(let k=0;k<232;k++){
        const u=(i+rand()-.5)*320,v=(j+rand()-.5)*320;
        const h=height(u,v),s=6+rand()*15;
        if(Math.abs(climate(u,v))>.63||h<6||h>1360+rand()*240||noise(u*.004,v*.004)<.39||index>=count)continue;
        matrix.makeScale(.21*s,s*1.25,.21*s);
        matrix.setPosition(u,h+.33*s,v);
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

export function landscape(){
  const scene=new T.Scene();
  const {height,texture,update,width,size}=surface();
  const sky=new T.Color(0xc6e2fa);
  scene.fog=new T.FogExp2(sky,.000092);
  const uniforms={
    heights:{value:texture},detail:{value:detailMap()},origin:{value:new T.Vector2()},
    sun:{value:new T.Vector3(-.78,.62,-.3).normalize()},
    shadow:{value:new T.Vector3()},time:{value:0},size:{value:size},width:{value:width}
  };
  // Concentrate vertices around the camera so a single grid resolves the
  // landing patch as well as distant peaks.
  const grid=new T.PlaneGeometry(2,2,440,440);
  grid.rotateX(-Math.PI/2);
  const a=grid.attributes.position;
  const spacing=x=>x*350+x**3*46500;
  for(let i=0;i<a.count;i++) a.setXYZ(i,spacing(a.getX(i)),0,spacing(a.getZ(i)));
  const terrain=new T.Mesh(grid,new T.ShaderMaterial({
    uniforms,fragmentShader,transparent:true,side:T.DoubleSide,
    vertexShader:`
    varying vec3 world;
    varying float height;
    varying vec3 gradient;
    uniform sampler2D heights;
    uniform float size,width;
    uniform vec2 origin;
    void main(){
      vec2 xz=position.xz+origin;
      // Retain sub-metre precision even millions of metres from the origin.
      vec2 uv=(mod(origin,width)+position.xz)/width+.5/size;
      height=texture2D(heights,uv).r;
      vec2 off=vec2(1./size,0.);
      gradient=normalize(vec3(texture2D(heights,uv-off).r-texture2D(heights,uv+off).r,
                   2.*width/size, texture2D(heights,uv-off.yx).r-texture2D(heights,uv+off.yx).r));
      world=vec3(xz.x,max(0.,height),xz.y);
      vec3 relative=vec3(position.x,world.y-cameraPosition.y,position.z);
      relative.xz+=origin-cameraPosition.xz;
      gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*relative,1.);
    }`
  }));
  terrain.renderOrder=-5;
  terrain.frustumCulled=false;
  scene.add(terrain);
  const forestUpdate=forest(scene,height);
  scene.add(new T.HemisphereLight(0xfff9ec,0xa6c2d5,1.85));
  const sun=new T.DirectionalLight(0xfff4d4,2.8);
  sun.position.copy(uniforms.sun.value);
  scene.add(sun);
  const draw=(renderer,camera,state)=>{
    update(state.x,state.z,state.alt);
    if(state.alt>30000)return;
    const {x,z,alt,agl,time}=state;
    uniforms.origin.value.set(x,z);
    uniforms.shadow.value.set(x,z,agl);
    uniforms.time.value=time;
    forestUpdate(x,z,alt);
    renderer.render(scene,camera);
  };
  return {height,ground:(x,z)=>Math.max(0,height(x,z)),draw};
}
