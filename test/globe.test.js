import {test} from 'node:test';
import assert from 'node:assert/strict';
import {coordinates,globeFrame,radius} from '../src/globe.js';
import {Flight} from '../src/flight.js';
import {relativeMoon} from '../src/moon.js';

const orient=globeFrame();
const position=s=>coordinates(orient(s));

test('launch and reset draw new locations across both hemispheres, keeping the flyby local',t=>{
  const values=[.25,.75,.875,.25];
  t.mock.method(Math,'random',()=>values.shift());
  const flight=new Flight();
  assert.equal(position(flight),'30.00°N  90.00°W');
  const moon=relativeMoon(flight);
  flight.start();
  flight.tick(.1,{x:1,y:1},()=>0);
  flight.reset();
  assert.equal(position(flight),'30.00°S  135.00°E');
  assert.equal(flight.rangeKm,0);
  assert.deepEqual(relativeMoon(flight),moon);
  assert.equal(flight.mode,'orbit');
});

test('the orbital map follows flight across the date line and over the pole',()=>{
  const rad=Math.PI/180;
  const flight=new Flight({x:179*rad*radius,z:0});
  flight.x+=2*rad*radius;
  assert.equal(position(flight),'0.00°N  179.00°W');
  flight.reset({x:10*rad*radius,z:-89*rad*radius});
  flight.z-=2*rad*radius;
  assert.equal(position(flight),'89.00°N  170.00°W');
});

test('the same local maneuver from distant starts still hits the Moon',()=>{
  for(const x of [-4600000,4600000]){
    const flight=new Flight({x,z:2200000});
    flight.start();
    for(let i=0;i<120;i++)flight.tick(.1,{x:0,y:1},()=>0);
    assert.ok(flight.lunar);
    assert.ok(flight.rangeKm<130);
  }
});
