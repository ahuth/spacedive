import * as T from 'three';
import {smooth} from './flight.js';
import {random} from './surface.js';

// Camera-relative trails expand from the direction of travel. They warm
// during reentry, then thin and disappear as the canopy takes the load.
export function rush(){
  const scene=new T.Scene(),rng=random(319);
  const geometry=new T.InstancedBufferGeometry();
  const plane=new T.PlaneGeometry(1,1);
  geometry.index=plane.index;
  geometry.attributes=plane.attributes;
  const seeds=new Float32Array(168*3);
  for(let j=0;j<seeds.length;j++)seeds[j]=rng();
  geometry.setAttribute('seed',new T.InstancedBufferAttribute(seeds,3));
  const uniforms={
    heat:{value:0},intensity:{value:0},aspect:{value:1},clock:{value:0},center:{value:new T.Vector2()}
  };
  const trails=new T.Mesh(geometry,new T.ShaderMaterial({
    uniforms,transparent:true,depthTest:false,depthWrite:false,
    vertexShader:`
      attribute vec3 seed;
      uniform float clock,aspect,intensity;
      uniform vec2 center;
      varying vec2 vUv;
      varying float strength;
      void main(){
        float angle=seed.x*6.283185;
        vec2 dir=vec2(cos(angle),sin(angle));
        float u=fract(clock*(.86+seed.z*.8)+seed.y);
        float r=.33+u*u*1.94;
        float len=.01+(.09+seed.z*.36)*u*intensity;
        vec2 p=dir*(r+position.x*len)+vec2(-dir.y,dir.x)*position.y*.0035;
        gl_Position=vec4((p+center)/vec2(aspect,1.),0.,1.);
        strength=sin(u*3.14159)*intensity*(.22+seed.z*.47);
        vUv=uv;
      }`,
    fragmentShader:`
      uniform float heat;
      varying vec2 vUv;
      varying float strength;
      void main(){
        float alpha=(1.-abs(vUv.y*2.-1.))*smoothstep(0.,1.,vUv.x);
        gl_FragColor=vec4(mix(vec3(.93,.985,1.),vec3(1.,.525,.15),heat),alpha*strength);
      }`
  }));
  trails.frustumCulled=false;
  scene.add(trails);
  return (renderer,camera,state)=>{
    const {alt,dive,open,bank,lean,time}=state;
    const heat=smooth(28000,53000,alt)*(1-smooth(65000,100000,alt));
    const intensity=(.93*dive+heat*.72+.18*smooth(100,500,state.speed)*(1-smooth(30000,60000,alt)))*(1-open);
    if(intensity<.005)return;
    uniforms.intensity.value=Math.min(1,intensity);
    uniforms.heat.value=heat;
    uniforms.aspect.value=camera.aspect;
    uniforms.center.value.set(bank*.33,-.17+.23*lean);
    uniforms.clock.value=time*1.06;
    renderer.render(scene,camera);
  };
}
