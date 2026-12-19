import {test} from 'node:test';
import assert from 'node:assert/strict';
import {moon,moonApproach,contactFraction} from '../src/moon.js';
import {Flight} from '../src/flight.js';

const neutral={x:0,y:0,dive:false};
const flat=()=>0;
function fly(s,input,seconds,ground=flat){
  for(let i=0;i<seconds*60&&s.mode!=='landed';i++)s.tick(1/60,input,ground);
}
function start(){
  const s=new Flight({x:0,z:0});
  s.start();
  return s;
}

test('orbit waits for input, even after a long idle',()=>{
  const s=new Flight({x:0,z:0});
  fly(s,neutral,300);
  assert.equal(s.alt,408000);
  assert.equal(s.elapsed,0);
});

test('deploying in space adds no drag, then inflates in air',()=>{
  const chute=start(),free=start();
  chute.deploy();
  fly(chute,neutral,50);
  fly(free,neutral,50);
  assert.equal(chute.speed,free.speed);
  assert.equal(chute.open,0);
  assert.ok(chute.extension>0&&chute.extension<1);
  fly(chute,neutral,50);
  assert.ok(chute.open>.99);
  chute.deploy();
  fly(chute,neutral,3);
  assert.equal(chute.open,1);
  assert.equal(chute.extension,1);
});

test('low-altitude release pulls the lines out before inflation and cannot be restarted',()=>{
  for(const fps of [10,60,144]){
    const s=start();
    s.alt=s.agl=600;
    s.speed=84;
    s.deploy();
    for(let i=1;i<=Math.ceil(1.3*fps);i++){
      s.tick(1/fps,neutral,flat);
      s.deploy();
      if(i/fps<=.3){
        assert.ok(s.extension>0&&s.extension<1);
        assert.equal(s.open,0);
      }
      if(i===Math.ceil(fps*.75)){
        assert.equal(s.extension,1);
        assert.ok(s.open>.3&&s.open<.7);
      }
    }
    assert.equal(s.open,1);
    assert.equal(s.releasedAt,0);
    assert.ok(s.speed<42);
  }
});

test('a last-second release cannot stop an impact before the lines stretch',()=>{
  const s=start();
  s.alt=s.agl=12;
  s.speed=60;
  s.deploy();
  fly(s,neutral,1);
  assert.equal(s.mode,'landed');
  assert.equal(s.open,0);
  assert.ok(s.speed>55);
});

test('parachute lands gently on a slope and reset clears flight state',()=>{
  const s=start();
  const ground=(x,z)=>1000+800*Math.sin(z/10000);
  s.deploy();
  fly(s,neutral,300,ground);
  assert.equal(s.mode,'landed');
  assert.equal(s.agl,0);
  assert.equal(s.alt,ground(s.x,s.z));
  assert.ok(s.speed<7);
  s.reset({x:0,z:0});
  assert.deepEqual(s,new Flight({x:0,z:0}));
});

const glide={...neutral,y:1};
const dive={...neutral,dive:true};

test('a marker never turns or slows forward flight, even when behind the pilot',()=>{
  const marked=start(),plain=start();
  marked.target={x:-1000,z:1000};
  for(const s of [marked,plain])s.heading=Math.PI/2;
  for(const input of [glide,{...dive,y:1},{...glide,x:-1},{...glide,y:.75}]){
    fly(marked,input,1);
    fly(plain,input,1);
    assert.deepEqual({...marked,target:null},{...plain});
  }
  assert.equal(marked.bearing,0);
  assert.ok(marked.east>20000&&marked.vz<0);
});

test('an unsteered dive settles into a vertical drop and lasts about half a minute',()=>{
  const s=start();
  fly(s,dive,2);
  assert.ok(s.speed>30000);
  const z=s.z;
  fly(s,dive,60);
  assert.ok(Math.abs(s.z-z)<1);
  assert.equal(s.mode,'landed');
  assert.ok(!s.lunar&&s.elapsed>25&&s.elapsed<35);
});

test('turns persist after release, including a reversal and multiple revolutions',()=>{
  const s=start();
  fly(s,{...neutral,x:1},2);
  fly(s,neutral,1);
  assert.equal(s.bearing,180);
  const z=s.z;
  fly(s,neutral,1);
  assert.ok(s.z>z+9000);
  fly(s,{...neutral,x:-1},8);
  fly(s,neutral,1);
  assert.equal(s.bearing,180);
  assert.ok(Math.abs(s.heading+3*Math.PI)<.001);
});

test('forward glide and turn combine, reaching distant locations in both directions',()=>{
  const east=start(),west=start();
  for(const s of [east,west]){
    fly(s,{...glide,x:s===east?1:-1},1);
    fly(s,glide,160);
    assert.equal(s.mode,'landed');
    assert.ok(!s.lunar&&s.rangeKm>1200);
  }
  assert.ok(east.x>1200000&&west.x< -1200000);
});

test('holding forward hits the visible Moon and stops the flight at contact',()=>{
  const s=start();
  fly(s,glide,6);
  assert.ok(moonApproach(s).impact<5);
  fly(s,glide,10);
  assert.equal(s.mode,'landed');
  assert.ok(s.lunar&&Math.abs(moonApproach(s).range)<.001);
  const elapsed=s.elapsed;
  fly(s,neutral,1);
  assert.equal(s.elapsed,elapsed);
  s.reset({x:0,z:0});
  assert.deepEqual(s,new Flight({x:0,z:0}));
});

test('coasting misses, and either a turn or a dive can dodge after the warning',()=>{
  for(const input of [neutral,dive,{...glide,x:1},{...glide,x:-1}]){
    const s=start();
    if(input!==neutral){
      fly(s,glide,7);
      assert.ok(moonApproach(s).impact<4);
    }
    fly(s,input,5);
    fly(s,neutral,160);
    assert.equal(s.mode,'landed');
    assert.equal(s.lunar,false);
  }
});

test('a swept impact catches a fast crossing while a near miss clears the limb',()=>{
  const p={x:2*moon.radius,y:0,z:0};
  assert.equal(contactFraction(p,-4*moon.radius,0,0),.25);
  assert.equal(contactFraction({...p,y:moon.radius+1},-4*moon.radius,0,0),Infinity);
});

test('touch and keyboard turn rates are independent of the frame rate',()=>{
  for(const fps of [10,30,60,144]){
    const s=start();
    for(let i=0;i<fps;i++)s.tick(1/fps,{x:-1,y:1},flat);
    fly(s,neutral,1);
    assert.equal(s.bearing,270);
  }
});

test('a tucked pilot can drive forward, bank, and brake without losing the dive',()=>{
  const s=start();
  fly(s,{...dive,y:1},2);
  assert.ok(s.south< -30000&&s.speed>30000);
  fly(s,{x:1,y:1,dive:true},.8);
  assert.ok(s.east>5000);
  fly(s,{...dive,y:-1},1);
  assert.ok(s.vx<0&&s.dive>.99);
  fly(s,dive,2);
  assert.ok(Math.hypot(s.vx,s.vz)<10);
});
