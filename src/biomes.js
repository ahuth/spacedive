import {smooth} from './flight.js';

// Read a small copy of the already-loaded day map once. Positive values
// indicate warm, bare ground, negative values indicate ice or snow.
export function climateMap(earth){
  const canvas=document.createElement('canvas');
  canvas.width=2048;canvas.height=1024;
  const ctx=canvas.getContext('2d');
  // Compact textures were flipped when the ImageBitmap was decoded.
  if(earth.image instanceof HTMLImageElement){
    ctx.translate(0,canvas.height);
    ctx.scale(1,-1);
  }
  ctx.drawImage(earth.image,0,0,canvas.width,canvas.height);
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
  const regions=new Int8Array(canvas.width*canvas.height);
  for(let i=0;i<regions.length;i++){
    const r=pixels[i*4],g=pixels[i*4+1],b=pixels[i*4+2];
    const dry=smooth(5,22,r-g)*smooth(93,166,r);
    const ice=smooth(155,220,Math.min(r,g,b))*(1-smooth(4,23,r-b));
    regions[i]=Math.round(127*(dry-ice));
  }
  return {width:canvas.width,data:regions};
}
