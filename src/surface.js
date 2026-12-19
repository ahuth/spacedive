import {smooth} from './flight.js';
import * as T from 'three';

export function random(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
}
const rng=random(7723);
const lattice=Float32Array.from({length:65536},()=>rng());
export function noise(x,y,mask=255){
  const i=Math.floor(x),j=Math.floor(y);
  const u=x-i,v=y-j,a=u*u*(3-2*u),b=v*v*(3-2*v);
  const left=i&mask,right=(i+1)&mask,top=(j&mask)*256,bottom=((j+1)&mask)*256;
  return (lattice[top+left]*(1-a)+lattice[top+right]*a)*(1-b)+
         (lattice[bottom+left]*(1-a)+lattice[bottom+right]*a)*b;
}


// A rolling grid of 4 km tiles. The texture repeats in memory only. Each
// incoming edge is populated from absolute world coordinates before use.
const size=1024,step=64,width=size*step,tile=64,across=size/tile;
const wrap=(i,n)=>((i%n)+n)%n;

// Keep the atlas coastline and large-scale elevations. Warp the local
// drainage and vary ridge spacing so neighboring valleys look distinct.
function elevation(base,x,z,region){
  const h=base(x,z,region);
  if(h<=0)return h;
  const u=x/1800,v=z/1800;
  const a=u+.68*noise(u*.84,v*.84),b=v+.57*noise(v*.7,u*.7);
  const hills=noise(a*.65,b*.65);
  const ridge=1-Math.abs(2*noise(a,b)-1);
  const spur=1-Math.abs(2*noise(a*1.95+b,b*1.95-a)-1);
  const crag=noise(b*5.3,a*5.3);
  const mountain=smooth(140,1500,h);
  const folded=ridge*ridge*(.58+.42*spur)+.21*spur*spur+.1*crag;
  const relief=(.17+.83*hills)*(160+mountain*520)+Math.min(380,h*.24);
  let detail=relief*(folded-.17)+hills*hills*120;
  const dry=smooth(.28,.79,region.climate);
  if(dry>0){
    // Wind-swept dunes below eroded sandstone tables.
    const crest=(x+.36*z)/520+noise(a*1.6,b*1.6)*.56;
    const wave=crest-Math.floor(crest);
    const dune=Math.min(wave/.72,(1-wave)/.28);
    const mesa=smooth(.57,.68,hills+.15*(spur-.5)+.06*(crag-.5));
    const sand=52*dune*dune+mesa*(145+95*ridge)+20*crag;
    detail+=(sand-detail)*dry*(1-mountain*.77);
  }
  return h+smooth(0,70,h)*detail;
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
  const region={climate:0};
  const map=new Uint16Array(size*size*2);
  const tiles=new Array(across*across);
  const texture=new T.DataTexture(map,size,size,T.RGFormat,T.HalfFloatType);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.minFilter=texture.magFilter=T.LinearFilter;
  texture.needsUpdate=true;
  const slot=(x,z)=>wrap(z,across)*across+wrap(x,across);
  function populate(tx,tz){
    const offset=wrap(tz,across)*tile*size+wrap(tx,across)*tile;
    for(let j=0;j<tile;j++)for(let i=0;i<tile;i++){
      const h=elevation(base,(tx*tile+i)*step,(tz*tile+j)*step,region);
      const k=(offset+j*size+i)*2;
      map[k]=T.DataUtils.toHalfFloat(h);
      map[k+1]=T.DataUtils.toHalfFloat(region.climate);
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
  function sample(i,j,channel=0){
    if(!current(Math.floor(i/tile),Math.floor(j/tile))){
      const h=elevation(base,i*step,j*step,region);
      return T.DataUtils.fromHalfFloat(T.DataUtils.toHalfFloat(channel?region.climate:h));
    }
    return T.DataUtils.fromHalfFloat(map[2*(wrap(j,size)*size+wrap(i,size))+channel]);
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
  const climate=(x,z)=>sample(Math.round(x/step),Math.round(z/step),1);
  return {relocate,height,climate,ground:(x,z)=>height(x,z,true),texture,update,width,size,step,tile};
}
