import {Vector3} from 'three';
import {radius,flightPoint,directionAt,launchFrame} from './globe.js';
import {smooth} from './flight.js';

// Intersect the same sphere and camera ray as the orbit shader.
export function pick(origin,frame,alt,ray){
  const r=radius+alt,d=-r*ray.y;
  const disc=d*d-(r*r-radius*radius);
  if(d<=0||disc<0)return null;
  const p=ray.clone().multiplyScalar(d-Math.sqrt(disc));
  p.y+=r;
  return flightPoint(origin,p.normalize().applyMatrix3(frame));
}

export function waypoint(state,camera,ground){
  const pin=document.querySelector('#pin');
  const world=new Vector3(),local=new Vector3();
  const targetDirection=new Vector3();
  let frame;
  function mark(event){
    if(state.alt<30000||state.open>.01||!frame)return;
    const direction=new Vector3(event.clientX/innerWidth*2-1,1-event.clientY/innerHeight*2,.5)
      .unproject(camera).sub(camera.position).normalize();
    state.target=pick(state.origin,frame,state.alt,direction);
  }
  function draw(globe){
    frame=globe;
    const goal=state.target;
    pin.hidden=!goal||state.mode==='landed';
    if(pin.hidden)return;
    const dx=goal.x-state.x,dz=goal.z-state.z;
    const distance=Math.hypot(dx,dz);
    directionAt(launchFrame(state.origin),goal.x-state.origin.x,goal.z-state.origin.z,targetDirection);
    world.copy(targetDirection).applyMatrix3(globe.clone().transpose()).multiplyScalar(radius);
    world.y-=state.alt+radius;
    local.set(goal.x,ground(goal.x,goal.z)+1,goal.z).sub(camera.position);
    world.lerp(local,1-smooth(12000,30000,state.alt));
    world.applyQuaternion(camera.quaternion.clone().invert());
    const half=Math.tan(camera.fov*Math.PI/360);
    let x=world.x/(Math.max(1,-world.z)*half*camera.aspect);
    let y=-world.y/(Math.max(1,-world.z)*half);
    const edge=Math.max(1,Math.abs(x)/.79,Math.abs(y)/.64);
    pin.style.left=(50+50*x/edge)+'%';
    pin.style.top=(50+50*y/edge)+'%';
    pin.classList.toggle('off',edge>1);
    pin.style.setProperty('--angle',Math.atan2(y,x)+'rad');
    pin.querySelector('span').textContent=distance>=1000?(distance/1000).toFixed(1)+' km':Math.round(distance)+' m';
  }
  return {mark,draw};
}
