import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Vector3} from 'three';
import {surface} from '../src/surface.js';
import {relief} from '../src/relief.js';
import {Flight} from '../src/flight.js';
import {globeFrame,radius,coordinates} from '../src/globe.js';
import {pick} from '../src/waypoint.js';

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

test('a point selected from orbit guides a full flight to land on Oahu',()=>{
  const s=new Flight(location(6,-164));
  const {ground,relocate}=surface(atlas);
  relocate(s.origin);
  const orient=globeFrame(),frame=orient(s);
  const destination=globeFrame()(new Flight(location(21.4,-157.9)));
  const ray=new Vector3().fromArray(destination.elements,3).applyMatrix3(frame.clone().transpose()).multiplyScalar(radius);
  ray.y-=radius+s.alt;
  s.target=pick(s.origin,frame,s.alt,ray.normalize());
  assert.equal(pick(s.origin,frame,s.alt,new Vector3(0,1,0)),null);
  s.start();
  for(let i=0;i<3000&&s.mode==='flight';i++){
    if(s.agl<700)s.deployed=true;
    s.tick(.1,{x:0,y:1,dive:false},ground);
  }
  assert.equal(s.mode,'landed');
  assert.ok(!s.lunar&&s.alt>0&&s.speed<7);
  assert.equal(coordinates(orient(s)),coordinates(destination));
  assert.ok(Math.hypot(s.target.x-s.x,s.target.z-s.z)<2);
});

test('ground contact follows the two fixed triangles in each cell',()=>{
  const land=surface(atlas);
  const origin=location(46.55,7.86);
  land.relocate(origin);
  const {height,ground,step}=land;
  const x=Math.floor(origin.x/step)*step,z=Math.floor(origin.z/step)*step;
  const corner=(i,j)=>Math.max(0,height(x+i*step,z+j*step));
  const edge=(corner(1,0)+corner(0,1))/4;
  assert.equal(ground(x+step/4,z+step/4),corner(0,0)/2+edge);
  assert.equal(ground(x+3*step/4,z+3*step/4),corner(1,1)/2+edge);
});
