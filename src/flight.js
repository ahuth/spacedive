import {randomOrigin} from './globe.js';
import {moon,relativeMoon,contactFraction} from './moon.js';

const clamp = (v,min,max) => Math.min(max,Math.max(min,v));
export const smooth = (lo,hi,v) => {const u=clamp((v-lo)/(hi-lo),0,1);return u*u*(3-2*u)};
const approach=(x,target,rate,dt)=>x+(target-x)*(1-Math.exp(-rate*dt));

// Altitude and velocity are in metres and metres per second. Compress the
// coast in orbit, then blend into terminal speeds as the air gets denser.
const profile=[
  [0,58,5.5],[100,62,8],[500,81,20],[2000,142,57],[5000,230,110],
  [10000,420,235],[18000,960,635],[30000,2120,2120],[60000,4480,4480],
  [100000,5910,5910],[408000,7660,7660]
];
function velocity(alt,open){
  let i=1;
  while(i<profile.length-1 && alt>profile[i][0])i++;
  const [a,v,c]=profile[i-1], [b,w,d]=profile[i];
  const f=clamp((alt-a)/(b-a),0,1);
  const free=v+(w-v)*f;
  return free+(c+(d-c)*f-free)*open;
}
export const turnRate=Math.PI/2;
export class Flight {
  constructor(origin){
    this.reset(origin);
  }
  reset(origin=randomOrigin()){
    Object.assign(this,{alt:408000,agl:408000,speed:7660,time:0,elapsed:0,
      target:null,origin,x:origin.x,z:origin.z,vx:0,vz:0,bank:0,lean:0,heading:0,dive:0,open:0,
      releasedAt:null,extension:0,inflation:0,water:false,lunar:false,mode:'orbit'});
  }
  get bearing(){
    return (Math.round(this.heading*180/Math.PI)%360+360)%360;
  }
  get east(){return this.x-this.origin.x}
  get south(){return this.z-this.origin.z}
  get rangeKm(){return Math.hypot(this.east,this.south)/1000}
  start(){if(this.mode==='orbit') this.mode='flight'}
  get deployed(){return this.releasedAt!==null}
  get airflow(){return 1-smooth(12500,34500,this.alt)}
  deploy(){
    if(this.mode==='flight'&&!this.deployed)this.releasedAt=this.elapsed;
  }
  advanceChute(dt){
    // The spring ejects loose fabric even in vacuum. Airflow draws out
    // the remaining lines before the cells can begin to pressurize.
    const air=this.airflow;
    this.extension=Math.min(.46+.54*smooth(0,.6,air),this.extension+dt*(.58+1.8*air));
    const tension=smooth(.72,1,this.extension);
    this.inflation=Math.min(air,this.inflation+dt*tension/.8);
    this.open=smooth(0,1,this.inflation);
  }
  tick(dt,input,ground){
    if(this.mode==='landed')return;
    if(this.mode==='orbit'){this.time+=dt;return}
    // Keep turn arcs, terrain contact, and acceleration consistent at low FPS.
    const steps=Math.ceil(dt*90);
    for(let i=0;i<steps&&this.mode==='flight';i++)this.step(dt/steps,input,ground);
  }
  step(dt,input,ground){
    // Integrate the bank so levelling out holds the selected course.
    const oldBank=this.bank,steer=clamp(input.x,-1,1);
    this.bank=approach(this.bank,steer,9,dt);
    this.lean=approach(this.lean,clamp(input.y,-1,1),5,dt);
    const turn=turnRate*(steer*dt+(oldBank-this.bank)/9);
    this.heading+=turn;
    if(this.deployed)this.advanceChute(dt);
    this.dive=approach(this.dive,input.dive?1-this.open:0,5,dt);
    const effective=Math.min(this.alt,this.agl*(1+smooth(0,900,this.agl)*4));
    const fall=velocity(effective,this.open);
    this.speed=approach(this.speed,fall*(1+this.dive*3.35),4,dt);

    // Below the Moon the suit can flatten into a long traverse.
    // A tuck trades glide range for vertical speed. Tilt steers the dive.
    const orbit=smooth(35000,90000,this.alt);
    const cruise=.43+.83*orbit;
    const reach=1.58+3.25*orbit*(1-smooth(225000,310000,this.alt))+.12*orbit;
    const glide=cruise+this.lean*(this.lean>0?reach-cruise:cruise+.75);
    const canopy=10+this.lean*16;
    const tuck=this.dive;
    const forward=(glide*fall+this.open*canopy)*(1-tuck)+this.speed*tuck*this.lean*.72;
    const side=this.bank*(1-this.open)*this.speed*(.16+.16*tuck);
    const yaw=this.heading-turn*.5,c=Math.cos(yaw),s=Math.sin(yaw);
    const response=6+3*tuck;
    this.vx=approach(this.vx,s*forward+c*side,response,dt);
    this.vz=approach(this.vz,-c*forward+s*side,response,dt);
    const hit=contactFraction(relativeMoon(this),moon.vx-this.vx,this.speed,-this.vz);
    const span=Math.min(dt,hit);
    this.elapsed+=span;
    this.time+=span;
    this.x+=this.vx*span;
    this.z+=this.vz*span;
    this.alt-=this.speed*span;
    if(hit<=dt){
      this.lunar=true;
      this.agl=0;
      this.mode='landed';
      return;
    }
    const floor=this.alt>16000?0:ground(this.x,this.z)*(1-smooth(7000,16000,this.alt));
    this.agl=this.alt-floor;
    if(this.agl<=0){
      this.agl=0;
      this.alt=floor;
      this.mode='landed';
    }
  }
}
