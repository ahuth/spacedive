import {test} from 'node:test';
import assert from 'node:assert/strict';
import {surface} from '../src/surface.js';
import {Flight} from '../src/flight.js';

test('distant landings use the same terrain before and after the grid moves',()=>{
  const {update,height,width,ground}=surface();
  const samples=[];
  for(const sign of [1,-1]){
    const flight=new Flight({x:sign*4300000,z:-2100000});
    flight.start();
    for(let n=0;n<1600&&flight.mode==='flight';n++){
      flight.tick(.1,{x:n<10?sign:0,y:1,dive:false},ground);
      update(flight.x,flight.z,flight.alt);
    }
    assert.equal(flight.mode,'landed');
    assert.ok(flight.rangeKm>1200);
    assert.equal(flight.alt,ground(flight.x,flight.z));
    samples.push({x:flight.x,z:flight.z,h:height(flight.x,flight.z)});
    assert.notEqual(height(flight.x+width,flight.z),height(flight.x,flight.z));
  }
  for(const {x,z,h} of samples)assert.equal(height(x,z),h);
});

test('ground contact follows the two fixed triangles in each cell',()=>{
  const {height,ground,step}=surface();
  const corner=(i,j)=>Math.max(0,height(i*step,j*step));
  const edge=(corner(1,0)+corner(0,1))/4;
  assert.equal(ground(step/4,step/4),corner(0,0)/2+edge);
  assert.equal(ground(3*step/4,3*step/4),corner(1,1)/2+edge);
});
