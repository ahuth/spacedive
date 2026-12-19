import * as T from 'three';
import {smooth} from './flight.js';

const mix=T.MathUtils.lerp;
const cells=13,across=6,chord=12;
const orange=0xff4b12,ivory=0xfff8e9,navy=0x182133;

// Keep the same fabric vertices from extraction to full inflation. Each
// cell has two skins, stitched edges, and a recessed dark air intake.
function wing(parent){
  const indices=[],colors=[],samples=[];
  function panel(color,cols,rows,point){
    const tint=new T.Color(color);
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const k=samples.length;
      samples.push(point(i/cols,j/rows));
      colors.push(tint.r,tint.g,tint.b);
      if(i&&j)indices.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1);
    }
  }
  for(let i=0;i<cells;i++){
    const stripe=Math.abs(i-6);
    const color=stripe===6?navy:stripe===3||stripe===4?ivory:orange;
    for(const side of [-1,1]){
      panel(color,across,chord,(u,q)=>[i+u,q,side]);
      panel(side>0?color:0x202635,across,1,(u,f)=>[i+u,side>0?1:0,f*2-1]);
    }
    if(i===0||i===cells-1)panel(navy,1,chord,(f,q)=>[i===0?0:cells,q,f*2-1]);
  }
  const geo=new T.BufferGeometry();
  const position=new T.BufferAttribute(new Float32Array(samples.length*3),3);
  geo.setIndex(indices);
  geo.setAttribute('position',position);
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const fabric=new T.Mesh(geo,new T.MeshStandardMaterial({
    vertexColors:true,roughness:.81,side:T.DoubleSide
  }));
  fabric.frustumCulled=false;
  parent.add(fabric);
  const p=new T.Vector3();
  return shape=>{
    for(let i=0;i<samples.length;i++){
      const [u,q,side]=samples[i];
      shape(p,u,q,side);
      position.setXYZ(i,p.x,p.y,p.z);
    }
    position.needsUpdate=true;
    geo.computeVertexNormals();
  };
}

// One dynamic mesh for the risers, suspension lines, and pilot chute bridle.
function rigging(parent){
  const steps=12,sides=5,lines=17;
  const geo=new T.BufferGeometry(),indices=[],colors=[];
  const position=new T.BufferAttribute(new Float32Array(lines*(steps+1)*sides*3),3);
  for(let i=0;i<lines;i++){
    const color=new T.Color(i<2?navy:0xdce3ec);
    for(let j=0;j<=steps;j++)for(let k=0;k<sides;k++){
      colors.push(color.r,color.g,color.b);
      const a=(i*(steps+1)+j)*sides+k,b=a-k+(k+1)%sides;
      if(j)indices.push(a-sides,b-sides,a,b-sides,b,a);
    }
  }
  geo.setIndex(indices);
  geo.setAttribute('position',position);
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const mesh=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  mesh.frustumCulled=false;
  parent.add(mesh);
  const axis=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3(),p=new T.Vector3();
  return (i,start,end,radius,slack,time)=>{
    axis.subVectors(end,start).normalize();
    right.set(0,0,1).cross(axis).normalize();
    up.crossVectors(axis,right);
    for(let j=0;j<=steps;j++){
      const f=j/steps;
      const bend=slack*Math.sin(f*Math.PI);
      p.lerpVectors(start,end,f);
      p.x+=bend*(.17*Math.sin(time*1.8+f*6+i*.1)+.019*(i-8));
      p.y-=bend*.1;
      p.z+=bend*(.22*Math.cos(time*1.3+f*4)+.06*(i%2?1:-1));
      for(let k=0;k<sides;k++){
        const theta=k*Math.PI*2/sides,x=radius*Math.cos(theta),y=radius*Math.sin(theta);
        position.setXYZ((i*(steps+1)+j)*sides+k,p.x+x*right.x+y*up.x,
          p.y+x*right.y+y*up.y,p.z+x*right.z+y*up.z);
      }
    }
    if(i===lines-1){
      position.needsUpdate=true;
      geo.computeVertexNormals();
    }
  };
}

export function parachute(pivot,body){
  const rig=new T.Group();
  pivot.add(rig);
  const drawWing=wing(rig),line=rigging(rig);
  const pilot=new T.Mesh(new T.SphereGeometry(1,16,8,0,Math.PI*2,0,Math.PI*.59),
    new T.MeshStandardMaterial({color:ivory,side:T.DoubleSide}));
  rig.add(pilot);
  const pack=new T.Vector3(),root=new T.Vector3(),end=new T.Vector3();
  const forks=[new T.Vector3(),new T.Vector3()];
  return state=>{
    const {extension:e,open,time:t,bank,airflow}=state;
    rig.visible=e>0;
    if(!rig.visible)return;
    body.updateMatrix();
    pack.set(0,.419,.305).applyMatrix4(body.matrix);
    const pull=smooth(0,.46,e),taut=smooth(.46,1,e);
    const loose=pull*(1-taut)*(1-.72*airflow);
    const drift=1.02+.18*Math.sin(t*1.14)-.29*bank;
    const bend=.32*Math.sin(t*.87)+.15*Math.sin(t*2.1);
    const billow=Math.sin(open*Math.PI);
    const release=smooth(.035,.39,e);
    const spread=smooth(0,1,open);
    const lift=mix(taut,smooth(.18,1,e),airflow);
    const sway=(.057*Math.sin(1.62*t)-.16*bank)*open;
    const surge=.19*billow+.042*Math.sin(t*2)*open;
    // The chord first streams out lengthwise. As the middle cells catch
    // air, the tips unfurl last and the gathered folds turn into an arch.
    function shape(out,u,q,side){
      const span=u/cells*2-1,edge=Math.abs(span);
      const fill=smooth(.21*edge,.75+.25*edge,open);
      const ripple=Math.sin(q*6.4-t*1.9+span*.7);
      const pleat=Math.sin(u*Math.PI*.97+q*3+t*1.4);
      const streamX=loose*(drift+.66*q+.18*ripple)+taut*(.06*ripple-.18*bank);
      const streamY=pack.y+pull*(.47+q*.91+.13*bend)+lift*(1.56+.42*q);
      const streamZ=pack.z+pull*(.28+.21*Math.cos(q*5-t*1.7))+.32*taut;
      const width=(.255+.06*Math.cos(q*7-t*2.1)+.11*taut)*(1-.66*q*q*q);
      const foldedX=streamX+width*span+.025*pleat;
      const foldedY=streamY+.085*span*ripple+.024*pleat;
      const foldedZ=streamZ+.065*pleat+.032*side+.11*span*Math.sin(t+q*4);
      const angle=span*.944;
      const bulge=Math.sin(Math.PI*(u%1));
      const thick=(.084+.096*bulge)*(1-.64*q*q);
      const radius=2.9+side*thick+.059*Math.sin(q*Math.PI);
      const x=Math.sin(angle)*radius+sway;
      const y=1.31+Math.cos(angle)*radius+.025*(q-.5)+.09*billow;
      const z=(q-.5)*1.68+.11*span*span+surge;
      // Keep horizontal spacing monotonic as folds open toward the tips.
      out.set(mix(foldedX,x,spread),mix(foldedY,y,fill),mix(foldedZ,z,fill));
      out.lerpVectors(pack,out,release);
      return out;
    }
    drawWing(shape);
    const slack=loose+.19*billow;
    for(let i=0;i<2;i++){
      const s=i===0?-1:1;
      root.set(s*.181,.39,.135).applyMatrix4(body.matrix);
      const fork=forks[i];
      fork.set(.255*s+loose*.39,.865,.04+.29*loose);
      fork.lerpVectors(root,fork,pull);
      line(i,root,fork,.019,slack*.27,t);
    }
    let i=2;
    for(let cell=0;cell<cells;cell+=2)for(const q of [.15,.85]){
      const side=cell===6?Number(q>.5):Number(cell>6);
      shape(end,cell+.5,q,-1);
      line(i++,forks[side],end,.0056,slack,t);
    }
    shape(end,cells*.5,1,1);
    const lead=smooth(0,.15,e)*(1-smooth(.18,.93,open));
    pilot.position.copy(end);
    pilot.position.x+=lead*(.31*loose+.08*Math.sin(t*2.44));
    pilot.position.y+=lead*(.22+.14*taut);
    pilot.position.z+=lead*.09;
    pilot.rotation.z=-loose*.92+.2*Math.sin(t*1.7);
    pilot.scale.set(.059+.154*airflow,.17,.061+.138*airflow).multiplyScalar(lead);
    line(i,end,pilot.position,.006*lead,0,t);
  };
}
