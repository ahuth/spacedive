import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Vector3} from 'three';
import {random,surface} from '../src/surface.js';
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

test('a point marked on Oahu from orbit matches the island on the ground',()=>{
  const s=new Flight(location(6,-164));
  const {ground,relocate}=surface(atlas);
  relocate(s.origin);
  const orient=globeFrame(),frame=orient(s);
  const destination=globeFrame()(new Flight(location(21.4,-157.9)));
  const ray=new Vector3().fromArray(destination.elements,3).applyMatrix3(frame.clone().transpose()).multiplyScalar(radius);
  ray.y-=radius+s.alt;
  const target=pick(s.origin,frame,s.alt,ray.normalize());
  assert.equal(pick(s.origin,frame,s.alt,new Vector3(0,1,0)),null);
  assert.ok(ground(target.x,target.z)>0);
  s.x=target.x;
  s.z=target.z;
  assert.equal(coordinates(orient(s)),coordinates(destination));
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

test('random launches favor land on common descents while keeping some ocean routes',()=>{
  const rng=random(124);
  for(const distance of [1750,292000,460000]){
    let land=0;
    for(let i=0;i<100;i++){
      const origin=atlas.launch(rng);
      if(atlas.local(origin)(origin.x,origin.z-distance)>0)land++;
    }
    assert.ok(land>70&&land<100);
  }
});

test('local ridges and dunes add distinct relief without changing the waterline',()=>{
  function transect(climate,level){
    const land=surface({local:()=> (x,z,region)=>{
      region.climate=climate;
      return level;
    }});
    land.relocate({x:0,z:0});
    return Array.from({length:160},(_,i)=>land.height(i*land.step,0));
  }
  const hills=transect(0,240),desert=transect(1,240);
  assert.notDeepEqual(hills,desert);
  for(const heights of [hills,desert]){
    assert.ok(Math.max(...heights)-Math.min(...heights)>100);
    assert.ok(Math.min(...heights)>0);
  }
  for(const level of [-40,0])assert.ok(transect(1,level).every(h=>h===level));
});
