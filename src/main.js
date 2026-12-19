import * as T from 'three';
import css from './style.css';
import font from '@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2';
import logo from '@fontsource/orbitron/files/orbitron-latin-900-normal.woff2';
import mono from '@fontsource/space-mono/files/space-mono-latin-700-normal.woff2';
import {globeFrame,coordinates,radius} from './globe.js';
import {moonApproach} from './moon.js';
import {Flight,smooth} from './flight.js';
import {relief} from './relief.js';
import compressed from '../assets/relief.gz';
import {orbit} from './orbit.js';
import {diver} from './diver.js';

import {landscape} from './terrain.js';
import {atmosphere} from './air.js';
import {controls} from './controls.js';
import {waypoint} from './waypoint.js';
import {rush} from './rush.js';
import {Sound} from './audio.js';

const $=s=>document.querySelector(s);
const style=document.createElement('style');
style.textContent=css+[['Grotesk',font,'300 700'],['Logo',logo,'900'],['Mono',mono,'700']].map(
  ([name,url,weight])=>'@font-face{font-family:'+name+';font-weight:'+weight+';src:url('+url+')}'
).join('');
document.head.append(style);

async function init(){
  const renderer=new T.WebGLRenderer({canvas:$('#view'),antialias:true,powerPreference:'high-performance'});
  renderer.autoClear=false;
  const camera=new T.PerspectiveCamera(58,1,1,90000);
  function resize(){
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.65,Math.sqrt(3500000/(innerWidth*innerHeight))));
    renderer.setSize(innerWidth,innerHeight,false);
    camera.aspect=innerWidth/innerHeight;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize',resize);
  const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
  const atlas=relief(new Uint8Array(await new Response(stream).arrayBuffer()));
  const {draw:drawOrbit,earth}=await orbit(atlas);
  const drawDiver=diver();
  const state=new Flight();
  const orient=globeFrame();
  const sound=new Sound();
  const {ground,height,draw:drawTerrain,place}=landscape(atlas,earth);
  const marker=waypoint(state,camera,ground);
  const input=controls(state,sound,marker);
  const drawAir=atmosphere();
  const drawRush=rush();
  // Extra labels on both ends let the tape wrap without a visible seam.
  const directions=['N','NE','E','SE','S','SW','W','NW'];
  for(let i=-6;i<=6;i++){
    const tick=document.createElement('span');
    tick.textContent=directions[(i+8)%8];
    tick.style.left=(i+6)*144+'px';
    $('#tape').append(tick);
  }
  $('#tape').style.width='1728px';
  function hud(globe){
    $('#coords').textContent=coordinates(globe);
    const a=state.agl;
    $('#height').textContent=a>=10000?(a/1000).toFixed(1):Math.round(a).toLocaleString('en-US');
    $('#unit').textContent=a>=10000?'km':'m';
    $('#speed').textContent=Math.round(state.speed).toLocaleString('en-US');
    $('#ticks').style.transform='translateY('+(-Math.log1p(a/70)*1600%50)+'px)';
    const direction=state.heading+orbitYaw;
    const degrees=(Math.round(direction*180/Math.PI)%360+360)%360;
    $('#bearing').textContent=state.mode==='flight'?String(degrees).padStart(3,'0')+'°':'';
    const heading=Math.atan2(Math.sin(direction),Math.cos(direction));
    $('#tape').style.transform='translateX('+(-864-heading*576/Math.PI)+'px)';
    $('#phase span').textContent=state.lunar?'Moon':a>100000?'Orbit':a>30000?'Reentry':a>11000?'Stratosphere':a>2500?'Troposphere':'Final approach';
    $('#status').textContent=state.deployed?(state.open>.91?'Open':state.open>.02?'Opening':'No drag'):'Packed';
  }
  let orbitYaw=0,orbitPitch=0,openedAt=0,tracking=0,lastOrigin;
  function draw(dt=0){
    if(lastOrigin!==state.origin){
      lastOrigin=state.origin;
      input.center();
      orbitYaw=orbitPitch=tracking=0;
      place(state.origin);
    }
    if(!state.deployed)input.center();
    if(state.open<.15)openedAt=state.elapsed;
    const looking=state.open>.15;
    $('#game').classList.toggle('looking',looking);
    const follow=1-Math.exp(-dt*15);
    const delta=input.lookYaw-orbitYaw;
    orbitYaw+=Math.atan2(Math.sin(delta),Math.cos(delta))*follow;
    orbitPitch+=(input.lookPitch-orbitPitch)*follow;
    const {range,impact}=moonApproach(state);
    const danger=state.mode==='flight'&&impact<7;
    $('#notice').classList.toggle('alert',danger);
    $('#notice').textContent=danger?'Moon impact in '+Math.ceil(impact)+'s · Turn or dive'
      :state.mode==='flight'&&range<80000?'Moon · '+(range/1000).toFixed(1)+' km'
      :state.mode==='orbit'&&state.time>3
      ? 'Click Earth to mark a spot or use a flight control'
      : looking&&state.elapsed-openedAt<5?'Drag to look around · Double-tap to center'
      : state.target&&state.elapsed<4?'Hold W or push up to follow your marker'
      : state.deployed&&state.alt>33000?'Parachute released · Waiting for air'
      : state.mode==='flight'&&state.agl<620&&!state.deployed?'Deploy parachute for a soft landing':'';
    const a=state.alt;
    const glidePitch=.23+.4*smooth(3,3600,state.agl)+.13*smooth(0,100000,a)
        -.22*state.lean*smooth(4,900,state.agl);
    const divePitch=1.50-.56*Math.max(0,state.lean);
    const directPitch=T.MathUtils.lerp(glidePitch,divePitch,state.dive);
    const trackingGoal=state.guiding(input);
    tracking=T.MathUtils.damp(tracking,trackingGoal?1:0,4,dt);
    const distanceToGoal=state.target?Math.hypot(state.target.x-state.x,state.target.z-state.z):0;
    const sightline=Math.atan2(state.agl+distanceToGoal**2/(2*radius),distanceToGoal);
    const aimed=T.MathUtils.lerp(directPitch,Math.max(.36,sightline-.29),tracking);
    const pitch=T.MathUtils.lerp(aimed,.28,state.open);
    const view={
      globe:orient(state),
      pitch:pitch+orbitPitch,
      yaw:state.heading+orbitYaw+Math.max(0,.52-camera.aspect*.39)*(1-smooth(10,13,state.elapsed)),
      roll:-.065*smooth(20000,200000,a)+.007*Math.sin(state.time*.83)+.23*state.bank*(1-state.open),
      zoom:1.11+.33*state.dive
    };
    renderer.clear();
    drawOrbit(renderer,camera,state,view);
    camera.fov=T.MathUtils.radToDeg(2*Math.atan(view.zoom*.5));
    camera.near=Math.max(.13,Math.min(10,state.agl*.02));
    camera.updateProjectionMatrix();
    const distance=3.5+state.open*3;
    const back=distance*Math.cos(view.pitch);
    camera.position.set(state.x-Math.sin(view.yaw)*back,a+1.8+distance*Math.sin(view.pitch),state.z+Math.cos(view.yaw)*back);
    if(a<7000)camera.position.y=Math.max(camera.position.y,ground(camera.position.x,camera.position.z)+1.2);
    camera.rotation.set(-view.pitch,-view.yaw,view.roll,'YXZ');
    drawTerrain(renderer,camera,state);
    drawAir(renderer,camera,state);
    drawRush(renderer,camera,state);
    camera.updateMatrixWorld();
    marker.draw(view.globe);
    drawDiver(renderer,camera.aspect,state,{orbitYaw,orbitPitch,classic:input.classic,dt});
    hud(view.globe);
  }
  draw();
  $('#game').style.visibility='visible';
  $('#loading').remove();
  window.addEventListener('resize',()=>draw());
  let last=performance.now();
  function animate(now){
    const dt=Math.max(0,Math.min(.1,(now-last)*.001));
    last=now;
    if(!input.paused&&state.mode!=='landed'){
      state.tick(dt,input,ground);
      draw(dt);
      if(state.mode==='landed'){
        state.water=!state.lunar&&height(state.x,state.z)<0;
        input.finish();
      }
    }
    sound.update(state,input.paused);
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
}
init().catch(error=>{
  console.error(error);
  $('#loading').textContent='Unable to start. Please enable WebGL 2 and reload.';
});
