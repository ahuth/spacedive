import * as T from 'three';
import {smooth} from './flight.js';


export function random(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
}
const rng=random(7723);
const lattice=Float32Array.from({length:65536},()=>rng());
export function noise(x,y){
  const i=Math.floor(x),j=Math.floor(y);
  const u=x-i,v=y-j,a=u*u*(3-2*u),b=v*v*(3-2*v);
  const left=i&255,right=(i+1)&255,top=(j&255)*256,bottom=((j+1)&255)*256;
  return (lattice[top+left]*(1-a)+lattice[top+right]*a)*(1-b)+
         (lattice[bottom+left]*(1-a)+lattice[bottom+right]*a)*b;
}


// A rolling grid of 4 km tiles. The texture repeats in memory only. Each
// incoming edge is populated from absolute world coordinates before use.
const size=1024,step=64,width=size*step,tile=64,across=size/tile;
const wrap=(i,n)=>((i%n)+n)%n;

export function climate(x,z){
  return Math.sin(x/121000)*.76+Math.sin(z/72000)*.24;
}
function elevation(x,z){
  const bend=805*Math.sin(z*.00063)+215*Math.cos(z*.0022);
  const river=x-bend+Math.sin(x/16000)*4600*Math.cos(z/19200);
  const distance=Math.abs(wrap(river+18000,36000)-18000);
  const valley=1-smooth(530,3450,distance);
  const a=x/3600,b=z/3600;
  let r=a+noise(a,b)*.55,t=b+noise(b,a)*.55;
  let mountain=0,strength=1;
  for(let i=0;i<7;i++){
    const ridge=1-Math.abs(2*noise(r+27,t+29)-1);
    mountain+=ridge*ridge*strength;
    strength*=.51*(.52+.48*ridge);
    const next=r*1.63-t*1.28;
    t=r*1.28+t*1.63;
    r=next;
  }
  const hills=85+noise(a*3,b*3)*185+noise(a*14,b*14)*18;
  const peak=mountain*(970+noise(a*.6,b*.6)*920)+hills;
  const bank=distance-100-130*noise(a*3,b*3)-42*noise(a*23,b*23);
  const coast=smooth(14000,43000,Math.abs(x))*(1-smooth(.13,.46,noise(x/26000,z/26000)));
  return -1900*coast+peak*(1-valley)+valley*(hills*smooth(0,760,bank)+Math.max(-28,Math.min(16,bank*.35)));
}

export function surface(){
  const map=new Uint16Array(size*size);
  const tiles=new Array(across*across);
  const texture=new T.DataTexture(map,size,size,T.RedFormat,T.HalfFloatType);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.minFilter=texture.magFilter=T.LinearFilter;
  texture.needsUpdate=true;
  const slot=(x,z)=>wrap(z,across)*across+wrap(x,across);
  function populate(tx,tz){
    const offset=wrap(tz,across)*tile*size+wrap(tx,across)*tile;
    for(let j=0;j<tile;j++)for(let i=0;i<tile;i++){
      const h=elevation((tx*tile+i)*step,(tz*tile+j)*step);
      map[offset+j*size+i]=T.DataUtils.toHalfFloat(h);
    }
    tiles[slot(tx,tz)]={tx,tz};
  }
  function current(tx,tz){
    const cached=tiles[slot(tx,tz)];
    return cached?.tx===tx&&cached.tz===tz;
  }
  let lastX,lastZ;
  function update(x,z,alt){
    if(alt>61000)return;
    const cx=Math.round(x/(step*tile)),cz=Math.round(z/(step*tile));
    if(cx===lastX&&cz===lastZ)return;
    lastX=lastZ=undefined;
    // Spread initial generation over reentry. Once visible, only the far
    // edge of the window needs refreshing as the player crosses a tile.
    let count=0;
    for(let i=cx-across/2;i<cx+across/2;i++){
      for(let j=cz-across/2;j<cz+across/2;j++){
        if(current(i,j))continue;
        populate(i,j);
        if(++count===12 && alt>30000)return;
      }
    }
    lastX=cx;lastZ=cz;
    texture.needsUpdate=true;
  }
  function sample(i,j){
    if(!current(Math.floor(i/tile),Math.floor(j/tile)))return T.DataUtils.fromHalfFloat(T.DataUtils.toHalfFloat(elevation(i*step,j*step)));
    return T.DataUtils.fromHalfFloat(map[wrap(j,size)*size+wrap(i,size)]);
  }
  // Use the exact diagonal of PlaneGeometry's cells so trees, the
  // character, and the visible triangles all meet the same surface.
  function height(x,z,waterLevel=false){
    const u=x/step,v=z/step;
    const i=Math.floor(u),j=Math.floor(v),s=u-i,t=v-j;
    const floor=waterLevel?0:-Infinity;
    const b=Math.max(floor,sample(i+1,j)),c=Math.max(floor,sample(i,j+1));
    return s+t<=1 ? Math.max(floor,sample(i,j))*(1-s-t)+b*s+c*t
      : Math.max(floor,sample(i+1,j+1))*(s+t-1)+b*(1-t)+c*(1-s);
  }
  return {height,ground:(x,z)=>height(x,z,true),texture,update,width,size,step,tile};
}
