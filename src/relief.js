import * as T from 'three';
import {directionAt,launchFrame} from './globe.js';

const w=8192,h=w/2;

// South-to-north rows match the UVs used by both shaders. Longitude
// repeats across the date line. Latitude clamps at the two poles.
export function relief(bytes){
  if(bytes.length!==w*h)throw new Error('Invalid elevation atlas');
  const texture=new T.DataTexture(bytes,w,h,T.RedFormat);
  texture.wrapS=T.RepeatWrapping;
  texture.minFilter=texture.magFilter=T.LinearFilter;
  texture.needsUpdate=true;
  function sample(n){
    const u=(.5+Math.atan2(n.x,n.z)/(2*Math.PI))*w-.5;
    const v=T.MathUtils.clamp((.5+Math.asin(T.MathUtils.clamp(n.y,-1,1))/Math.PI)*h-.5,0,h-1);
    const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
    const l=i&(w-1),r=(i+1)&(w-1),lo=j*w,hi=Math.min(h-1,j+1)*w;
    const code=(bytes[lo+l]*(1-a)+bytes[lo+r]*a)*(1-b)
              +(bytes[hi+l]*(1-a)+bytes[hi+r]*a)*b-16;
    return code<0?code*4:code*code/11;
  }
  const n=new T.Vector3();
  function local(origin){
    const frame=launchFrame(origin);
    return (x,z)=>sample(directionAt(frame,x-origin.x,z-origin.z,n));
  }
  return {texture,sample,local};
}
