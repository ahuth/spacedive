import * as T from 'three';
import {directionAt,launchFrame,randomOrigin} from './globe.js';

const w=8192,h=w/2;

// Both maps are 2:1, with power-of-two widths and matching texel centers.
function bilinear(bytes,width,u,v){
  const height=width/2;
  const x=u*width-.5,y=T.MathUtils.clamp(v*height-.5,0,height-1);
  const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;
  const left=i&(width-1),right=(i+1)&(width-1);
  const lo=j*width,hi=Math.min(height-1,j+1)*width;
  return (bytes[lo+left]*(1-a)+bytes[lo+right]*a)*(1-b)
        +(bytes[hi+left]*(1-a)+bytes[hi+right]*a)*b;
}

// South-to-north rows match the UVs used by both shaders. Longitude
// repeats across the date line. Latitude clamps at the two poles.
export function relief(bytes){
  if(bytes.length!==w*h)throw new Error('Invalid elevation atlas');
  const texture=new T.DataTexture(bytes,w,h,T.RedFormat);
  texture.wrapS=T.RepeatWrapping;
  texture.minFilter=texture.magFilter=T.LinearFilter;
  texture.needsUpdate=true;
  let climate;
  function sample(n,region){
    const u=.5+Math.atan2(n.x,n.z)/(2*Math.PI);
    const v=.5+Math.asin(T.MathUtils.clamp(n.y,-1,1))/Math.PI;
    const code=bilinear(bytes,w,u,v)-16;
    if(region)region.climate=climate&&code>0?bilinear(climate.data,climate.width,u,v)/127:0;
    return code<0?code*4:code*code/11;
  }
  const n=new T.Vector3();
  function local(origin){
    const frame=launchFrame(origin);
    return (x,z,region)=>sample(directionAt(frame,x-origin.x,z-origin.z,n),region);
  }
  // Favor a view of land on the usual vertical, forward-dive and
  // coasting paths. Keep some completely unrestricted launches.
  function launch(random=Math.random){
    let origin=randomOrigin(random);
    if(random()<.12)return origin;
    let best=origin,score=-1;
    for(let i=0;i<48;i++){
      const ground=local(origin);
      let rank=0;
      for(const distance of [1750,292000,460000]){
        const y=origin.z-distance;
        const elevation=ground(origin.x,y);
        if(elevation<=0)continue;
        rank+=1+Math.min(.45,Math.abs(elevation-ground(origin.x+6000,y))/800);
      }
      if(rank>score){best=origin;score=rank}
      if(rank>=3)break;
      origin=randomOrigin(random);
    }
    return best;
  }
  return {texture,sample,local,launch,setClimate:map=>{climate=map}};
}
