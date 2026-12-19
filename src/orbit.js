import mapShader from './map.glsl';
import {moon as satellite,relativeMoon} from './moon.js';
import * as T from 'three';
import earth from '../assets/8k_earth_daymap.jpg';
import clouds from '../assets/8k_earth_clouds.jpg';
import stars from '../assets/8k_stars_milky_way.jpg';
import moon from '../assets/2k_moon.jpg';
import fragmentShader from './orbit.glsl';

export async function orbit(atlas) {
  const scene = new T.Scene();
  const loader = new T.TextureLoader();
  const compact = matchMedia('(pointer: coarse)').matches || innerWidth<700;
  const uniforms = {relief:{value:atlas.texture}};
  await Promise.all(Object.entries({earth, clouds, stars, moon}).map(async ([name,url]) => {
    let texture;
    if(compact && name!=='moon' && typeof createImageBitmap==='function'){
      const data=await (await fetch(url)).blob();
      const bitmap=await createImageBitmap(data,{resizeWidth:4096,resizeHeight:2048,
        imageOrientation:'flipY',resizeQuality:'high'});
      texture=new T.Texture(bitmap);
      texture.needsUpdate=true;
    }else{
      texture=await loader.loadAsync(url);
    }
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    uniforms[name] = {value:texture};
  }));
  for (const name of ['aspect','alt','t','pitch','roll','yaw','zoom','globe','lunar']) uniforms[name] = {value:0};
  const plane = new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms, vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader:mapShader+fragmentShader,depthWrite:false,depthTest:false
  }));
  plane.frustumCulled = false;
  scene.add(plane);
  const lunar=new T.Vector4();
  const draw=(renderer,camera,state,view)=>{
    const p=relativeMoon(state);
    // Pull the chase camera just off the surface for the impact frame.
    const pullback=state.lunar?1.2:1;
    lunar.set(p.x*pullback,p.y*pullback,p.z*pullback,satellite.radius).multiplyScalar(.001);
    const values={...view,aspect:camera.aspect,alt:state.alt,t:state.time,lunar};
    for(const [name,value] of Object.entries(values)) uniforms[name].value=value;
    renderer.render(scene,camera);
  };
  return {draw,earth:uniforms.earth.value};
}
