import * as T from 'three';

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

// Local ridges add fine structure without crossing the coastline or
// relocating major relief. The input is the same atlas used in orbit.
function elevation(base,x,z){
  const h=base(x,z);
  if(h<=0)return h;
  const a=x/1350,b=z/1350;
  const ridge=1-Math.abs(2*noise(a,b)-1);
  const fine=noise(a*4,b*4)-.5;
  return h*(1+.19*(ridge-.5)+.08*fine)+Math.min(1,h/60)*(38*ridge+22*fine);
}

export function surface(atlas){
  let origin,base;
  function relocate(next){
    if(origin===next)return;
    origin=next;
    base=atlas.local(origin);
    tiles.fill(undefined);
    lastX=lastZ=undefined;
  }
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
      const h=elevation(base,(tx*tile+i)*step,(tz*tile+j)*step);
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
    if(!current(Math.floor(i/tile),Math.floor(j/tile)))return T.DataUtils.fromHalfFloat(T.DataUtils.toHalfFloat(elevation(base,i*step,j*step)));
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
  return {relocate,height,ground:(x,z)=>height(x,z,true),texture,update,width,size,step,tile};
}
