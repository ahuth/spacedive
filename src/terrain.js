import mapShader from './map.glsl';
import * as T from 'three';
import {scenery} from './scenery.js';
import {surface,noise} from './surface.js';
import {launchFrame,radius} from './globe.js';
import fragmentShader from './terrain.glsl';

function detailMap(){
  const n=512,values=new Uint8Array(n*n);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    let f=0;
    for(let i=0;i<6;i++){
      const scale=8<<i;
      f+=noise(x/n*scale,y/n*scale,scale-1)*(.44*Math.pow(.59,i));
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

export function landscape(atlas,earth){
  const scene=new T.Scene();
  const land=surface(atlas);
  const {height,ground,relocate,texture,update,width,size,step,tile}=land;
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
    varying float height,climate,exposure;
    uniform vec3 sun;
    uniform sampler2D heights;
    uniform float size,width,radius;
    uniform mat3 launch;
    uniform vec2 home;
    void main(){
      vec2 xz=position.xz+modelMatrix[3].xz;
      vec2 uv=mod(xz,width)/width+.5/size;
      vec2 data=texture2D(heights,uv).rg;
      height=data.r;
      climate=data.g;
      // Trace toward the sun at increasing distances for cast shadows.
      float skyline=0.;
      vec2 ray=normalize(sun.xz);
      float reach=width/size;
      for(int i=0;i<9;i++){
        float other=texture2D(heights,uv+ray*reach/width).r;
        skyline=max(skyline,(other-max(height,0.))/reach);
        reach*=1.62;
      }
      exposure=1.-smoothstep(.38,.86,skyline);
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
  const populate=scenery(scene,land,uniforms);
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
    populate(state);
    renderer.render(scene,camera);
  };
  function place(origin){
    relocate(origin);
    uniforms.home.value.set(origin.x,origin.z);
    uniforms.launch.value.copy(launchFrame(origin));
  }
  return {height,ground,draw,place};
}
