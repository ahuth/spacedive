import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {surface} from '../src/surface.js';
import {relief} from '../src/relief.js';
import {radius} from '../src/globe.js';

const atlas=relief(gunzipSync(readFileSync(new URL('../assets/relief.gz',import.meta.url))));
const rad=Math.PI/180;
const location=(lat,lon)=>({x:lon*rad*radius,z:-lat*rad*radius});

test('landmarks match the orbital map, including coastlines and high terrain',()=>{
  const land=surface(atlas);
  for(const [lat,lon,min,max] of [[0,0,-100,0],[37.77,-122.42,0,150],[37.7,-123.1,-100,0],
    [27.988,86.925,3500,6000],[35.36,138.73,1250,2600]]){
    const origin=location(lat,lon);
    land.relocate(origin);
    const h=land.height(origin.x,origin.z);
    assert.ok(h>min&&h<max,lat+', '+lon+' gave '+h);
  }
});

test('terrain stays fixed when patches move, wrap, and reload',()=>{
  const {relocate,update,height,width}=surface(atlas);
  const origin=location(46.55,7.86);
  relocate(origin);
  const {x,z}=origin;
  const samples=Array.from({length:30},(_,i)=>height(x+i*16.34,z-i*.81));
  for(const d of [0,1,2300,width*2,0]){
    update(x+d,z+d,200);
    samples.forEach((v,i)=>assert.equal(height(x+i*16.34,z-i*.81),v));
  }
});

test('ground contact follows the two fixed triangles in each cell',()=>{
  const land=surface(atlas);
  land.relocate(location(0,0));
  const {height,ground,step}=land;
  const corner=(i,j)=>Math.max(0,height(i*step,j*step));
  const edge=(corner(1,0)+corner(0,1))/4;
  assert.equal(ground(step/4,step/4),corner(0,0)/2+edge);
  assert.equal(ground(3*step/4,3*step/4),corner(1,1)/2+edge);
});
