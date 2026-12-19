import {hair} from './hair.js';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const v=(...p)=>new T.Vector3(...p);
const mat=(color,metalness=.08,roughness=.64)=>new T.MeshStandardMaterial({color,metalness,roughness});
const white=mat(0xf4f5f0), shell=mat(0xfffdfa,.23,.32), seam=mat(0xa7b2c2), dark=mat(0x151d2b),
  rubber=mat(0x252d38),steel=mat(0x617082,.64,.31), ember=mat(0xff490c,.19,.38), gold=mat(0xff8c2e),
  led=new T.MeshBasicMaterial({color:0x71efff});
function group(parent,x=0,y=0,z=0){
  const g=new T.Group(); parent.add(g); g.position.set(x,y,z);return g;
}
function mesh(parent,geo,material,x,y,z){
  const m=new T.Mesh(geo,material); m.position.set(x,y,z);parent.add(m);return m;
}
const globe=new T.SphereGeometry(1,32,20);
function ball(parent,m,x,y,z,sx,sy,sz){
  const o=mesh(parent,globe,m,x,y,z);o.scale.set(sx,sy,sz);return o;
}
function box(parent,m,x,y,z,w,h,d,r=.009){
  return mesh(parent,new RoundedBoxGeometry(w,h,d,2,r),m,x,y,z);
}
function ring(parent,m,y,rt,rb,len){
  return mesh(parent,new T.CylinderGeometry(rt,rb,len,32),m,0,y,0);
}
function cable(parent,m,pts,r=.009){
  return mesh(parent,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>v(...p))),20,r,8,false),m,0,0,0);
}
// A tapered pressure suit with folds gathered at each joint.
function fabric(parent,len,r1,r2){
  const geo=new T.CylinderGeometry(1,1,1,28,36,true);
  const a=geo.attributes.position;
  for(let i=0;i<a.count;i++){
    const u=.5-a.getY(i), theta=Math.atan2(a.getZ(i),a.getX(i));
    const f=Math.sin(64*u+1.7*Math.cos(theta*2+u*11))*.034+Math.sin(33*u+theta*3)*.032;
    const r=T.MathUtils.lerp(r1,r2,u)*(1+.085*Math.sin(Math.PI*u)+f);
    a.setXYZ(i,a.getX(i)*r,-u*len,a.getZ(i)*r);
  }
  geo.computeVertexNormals();
  mesh(parent,geo,white,0,0,0);
}
// Cross sections of Nova's suit, from the hip joints up to the collar.
// The front and back have different depths so the pack sits flush.
function fittedSuit(body){
  const suit=group(body);
  const sections=[
    // height, half width, front, back
    [-.083,0,0,0],[-.052,.162,.092,.132],[.018,.234,.14,.171],
    [.081,.22,.14,.157],[.16,.181,.127,.129],[.221,.161,.125,.119],
    [.281,.17,.144,.13],[.356,.201,.192,.148],[.411,.213,.196,.155],
    [.488,.218,.153,.152],[.544,.199,.126,.135],[.59,.164,.111,.119]
  ];
  const profile=index=>new T.CatmullRomCurve3(sections.map(row=>v(row[1],row[0],row[index])),false,'catmullrom');
  const front=profile(2),back=profile(3);
  const sides=48,rows=56;
  const geo=new T.CylinderGeometry(1,1,1,sides,rows,true);
  const a=geo.attributes.position;
  for(let row=0;row<=rows;row++){
    const t=1-row/rows;
    const {x:w,y,z:f}=front.getPoint(t),b=back.getPoint(t).z;
    for(let j=0;j<=sides;j++){
      const i=row*(sides+1)+j;
      a.setXYZ(i,w*a.getX(i),y,T.MathUtils.lerp(-f,b,(a.getZ(i)+1)*.5));
    }
  }
  geo.computeVertexNormals();
  // Join the shading across the duplicated vertices on the back.
  const normals=geo.attributes.normal;
  for(let i=0;i<a.count;i+=sides+1){
    const n=v().fromBufferAttribute(normals,i).add(v().fromBufferAttribute(normals,i+sides)).normalize();
    normals.setXYZ(i,n.x,n.y,n.z);
    normals.setXYZ(i+sides,n.x,n.y,n.z);
  }
  mesh(suit,geo,white,0,0,0);
  const belt=ring(suit,dark,.156,.18,.205,.052);
  belt.scale.z=.76;
  ring(suit,ember,.176,.182,.185,.009).scale.z=.76;
  box(suit,steel,0,.156,-.146,.09,.045,.017);
  for(const s of [-1,1]){
    cable(suit,rubber,[[s*.126,.167,.109],[s*.156,.108,.116],[s*.188,.052,.108],
      [s*.221,.015,.076],[s*.238,-.028,.048],[s*.236,-.086,.025]],.016);
    box(suit,steel,s*.179,.07,.116,.047,.055,.018).rotation.set(0,s*.61,s*.45);
    cable(suit,rubber,[[s*.15,.55,-.08],[s*.166,.46,-.116],[s*.13,.393,-.162],
      [s*.103,.31,-.132],[s*.109,.222,-.095],[s*.128,.147,-.112]],.019);
    box(suit,steel,s*.156,.438,-.138,.054,.061,.03,.008).rotation.z=-s*.34;
    box(suit,ember,s*.156,.438,-.157,.033,.027,.008).rotation.z=-s*.34;
  }
  box(suit,dark,0,.31,-.161,.18,.098,.046,.024);
  box(suit,seam,0,.31,-.189,.144,.074,.011,.016);
  box(suit,led,0,.31,-.196,.092,.016,.009);
  return suit;
}
function makeChute(parent){
  const canopy=group(parent);
  // Inflated ram-air cells follow an arch. The leading edge is open.
  for(let i=-6;i<=6;i++){
    const cell=group(canopy);
    const angle=i*.145;
    cell.position.set(Math.sin(angle)*2.9,1.31+Math.cos(angle)*2.9,0);
    cell.rotation.z=-angle;
    const color=Math.abs(i)===4||Math.abs(i)===3?white:Math.abs(i)===6?dark:ember;
    box(cell,color,0,0,0,.438,.33,1.68,.14);
    box(cell,rubber,0,0,.832,.34,.18,.035,.04);
    box(cell,color,0,-.023,.335,.433,.32,.09,.04);
    if(i%2===0) for(const z of [-.56,.58]){
      const x=Math.sign(i||z)*.255;
      cable(canopy,seam,[[x,.84,0],[x*1.4,.99,z*.13],[cell.position.x,cell.position.y-.14,z]],.005);
    }
  }
  for(const s of [-1,1]) cable(canopy,dark,[[s*.19,.32,.15],[s*.25,.69,.07],[s*.26,.86,0]],.021);
  return canopy;
}
export function diver(){
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(36,1,.01,40);
  const pivot=group(scene),body=group(pivot);
  scene.add(new T.HemisphereLight(0xe6eeff,0x749ede,1.12));
  function light(color,x,y,z,power){
    const l=new T.DirectionalLight(color,power);
    l.position.set(x,y,z);scene.add(l);return l;
  }
  light(0xffe4bd,-4,2,.15,3.6);
  light(0x79caff,3,1,-2,3.8);
  light(0xfff2db,-2,3,-3,3);
  const fill=light(0xb8d5ff,1,1,4,.48);
  const classicSuit=group(body);
  ball(classicSuit,dark,0,.095,0,.22,.215,.157);
  ball(classicSuit,white,0,.325,0,.251,.334,.171);
  const suit=fittedSuit(body);
  ball(body,rubber,0,.535,0,.244,.127,.173);
  ring(body,steel,.59,.201,.205,.064);
  ring(body,seam,.619,.2,.207,.024);
  const helmet=group(body,0,.771,-.027);
  ball(helmet,shell,0,0,0,.197,.202,.2);
  ball(helmet,dark,0,.008,-.065,.199,.189,.17);
  ball(helmet,mat(0x643310,.8,.16),0,.012,-.085,.198,.172,.17);
  box(helmet,seam,0,-.035,.188,.157,.073,.021,.014);
  box(helmet,white,0,-.035,.201,.138,.056,.012);
  for(let j=-2;j<=2;j++)box(helmet,steel,j*.019,-.03,.209,.009,.024,.004);
  for(const s of [-1,1]){
    ball(helmet,steel,s*.188,-.021,0,.029,.091,.091);
    ball(helmet,shell,s*.205,-.021,0,.026,.077,.076);
    box(helmet,ember,s*.187,-.015,.067,.032,.072,.028);
    cable(helmet,seam,[[s*.082,-.13,.123],[s*.129,0,.154],[s*.11,.123,.108],[s*.07,.182,0]],.004);
  }
  // A fitted flight suit and a full-face helmet for the alternate pilot.
  const nova=group(helmet);
  ball(nova,dark,0,.025,-.096,.208,.158,.147);
  ball(nova,mat(0xb76423,.7,.18),0,.026,-.11,.203,.138,.145);
  box(nova,shell,0,-.115,-.134,.30,.094,.19,.044);
  box(nova,dark,0,-.117,-.227,.141,.043,.02);
  for(const s of [-1,1]){
    cable(nova,ember,[[s*.09,-.099,.14],[s*.097,.05,.172],[s*.075,.179,.066],[s*.06,.193,-.043]],.009);
    box(nova,steel,s*.174,-.086,-.094,.052,.115,.137,.024);
    box(nova,ember,s*.181,-.085,-.136,.051,.037,.086,.013);
  }
  const movement=hair(pivot,body,helmet);
  const harness=group(body);
  // Harness, air supply, and reserve pack.
  box(harness,dark,0,.308,.145,.397,.528,.214,.065);
  box(harness,seam,0,.325,.209,.374,.501,.153,.041);
  box(harness,shell,0,.325,.228,.35,.478,.147,.035);
  box(harness,rubber,0,.327,.301,.292,.412,.038,.025);
  box(harness,ember,0,.351,.323,.251,.307,.032,.022);
  box(harness,dark,0,.392,.341,.186,.105,.012,.013);
  for(let j=0;j<3;j++)box(harness,led,0,.42-j*.028,.349,.137,.011,.006);
  for(let j=-2;j<=2;j++)box(harness,steel,.039*j,.144,.324,.021,.045,.008);
  for(const s of [-1,1]){
    box(harness,steel,s*.167,.325,.293,.017,.352,.02);
    for(const y of [.145,.29,.49])box(harness,dark,s*.184,y,.243,.04,.039,.098);
    cable(harness,rubber,[[s*.176,.409,.214],[s*.249,.34,.112],[s*.232,.125,.117],[s*.118,.019,.178],[s*.069,.105,.22]],.025);
    cable(harness,gold,[[s*.188,.35,.214],[s*.247,.248,.161],[s*.218,.097,.176],[s*.135,.052,.203],[s*.103,.101,.22]],.01);
    box(harness,dark,s*.163,.047,.114,.065,.19,.051).rotation.z=-s*.49;
    box(harness,steel,s*.15,.016,.147,.073,.049,.032).rotation.z=-s*.49;
  }
  const limbs=[];
  for(const s of [-1,1]){
    const arm=group(body,s*.231,.473,0);
    ball(arm,white,0,0,0,.117,.125,.128);
    fabric(arm,.347,.11,.081);
    ring(arm,steel,-.048,.117,.117,.036);
    ring(arm,ember,-.113,.121,.114,.095);
    ring(arm,dark,-.175,.11,.11,.023);
    box(arm,shell,0,-.232,.095,.102,.087,.025);
    box(arm,ember,0,-.219,.111,.07,.015,.007);
    ball(arm,rubber,0,-.354,0,.082,.08,.08);
    const fore=group(arm,0,-.354,0);
    fabric(fore,.31,.083,.062);
    ring(fore,seam,-.028,.086,.089,.023);
    ring(fore,ember,-.23,.078,.076,.046);
    ring(fore,steel,-.275,.075,.075,.049);
    ring(fore,dark,-.301,.07,.072,.022);
    ball(fore,white,0,-.358,0,.066,.082,.051);
    box(fore,rubber,0,-.375,.039,.106,.06,.029,.011);
    for(let j=0;j<4;j++){
      const x=(j-1.5)*.03;
      const finger=group(fore,x,-.392,.002);
      finger.rotation.z=x*3;
      const len=.073+(.04-Math.abs(x))*.51;
      box(finger,white,0,-len*.43,0,.027,len,.045,.013);
      box(finger,rubber,0,-len,.008,.027,.044,.042,.013).rotation.x=-.32;
    }
    ball(fore,white,-s*.064,-.362,0,.025,.064,.029).rotation.z=-s*.52;
    const leg=group(body,s*.112,-.021,0);
    ball(leg,white,0,-.045,0,.117,.128,.129);
    fabric(leg,.443,.121,.094);
    ring(leg,dark,-.106,.135,.131,.047);
    box(leg,seam,s*.033,-.243,.102,.143,.178,.048,.025);
    box(leg,white,s*.033,-.234,.122,.139,.153,.041,.018);
    box(leg,steel,s*.033,-.205,.144,.105,.012,.006);
    ring(leg,ember,-.363,.11,.106,.051);
    ball(leg,rubber,0,-.446,0,.104,.095,.104);
    const shin=group(leg,0,-.446,0);
    fabric(shin,.39,.106,.076);
    ring(shin,seam,-.049,.109,.11,.03);
    ring(shin,ember,-.225,.104,.098,.065);
    ring(shin,dark,-.29,.096,.095,.046);
    ring(shin,steel,-.321,.094,.097,.021);
    const boot=group(shin,0,-.396,-.038);
    box(boot,white,0,0,-.005,.188,.184,.301,.066);
    box(boot,rubber,0,-.058,0,.195,.102,.328,.046);
    box(boot,dark,0,-.102,0,.183,.035,.319,.018);
    for(let j=-3;j<=3;j++)box(boot,steel,0,-.122,j*.043,.14,.011,.02,.005);
    box(boot,ember,0,0,.139,.116,.043,.02);
    limbs.push({s,arm,fore,leg,shin});
  }
  const chute=makeChute(pivot);
  return (renderer,aspect,state,{orbitYaw,orbitPitch,classic,dt})=>{
    const {time:t,dive:d,open:p,bank:b,lean:f}=state;
    const wave=Math.sin(t*1.63),wobble=Math.sin(t*.83);
    camera.aspect=aspect;
    camera.rotation.set(-orbitPitch,-orbitYaw,0,'YXZ');
    camera.position.set(0,0,(6.1+.85*d+5.95*p)*Math.max(1,.82/aspect)).applyQuaternion(camera.quaternion);
    nova.visible=suit.visible=!classic;
    classicSuit.visible=classic;
    harness.scale.set(classic?1:.76,classic?1:.79,classic?1:.88);
    harness.position.y=classic?0:.081;
    body.scale.set(classic?1:.92,1,classic?1:.94);
    camera.updateProjectionMatrix();
    pivot.position.set(.26*b+.043*wobble,-.14+.04*wave-.21*f*(1-p)-1.46*p,0);
    pivot.rotation.z=-(.31-.14*p)*b+.038*wobble;
    body.rotation.set(-.68-.59*d+.59*p+.07*wave-.18*f*(1-d)+.29*f*d,.33*b+.065*wobble,.045*Math.sin(t*.64));
    helmet.rotation.x=.20+.08*wobble;
    helmet.rotation.y=.28*b+.13*Math.sin(t*.9);
    for(const {s,arm,fore,leg,shin} of limbs){
      arm.position.x=s*(classic ? .231 : .212);
      arm.scale.set(classic?1:.91,1,classic?1:.91);
      leg.position.x=s*(classic ? .112 : .121);
      leg.scale.set(classic?1:.97,classic?1:1.045,classic?1:.98);
      arm.rotation.z=s*(1.32+.07*wave+.11*s*b-1.03*d+.32*d*Math.abs(b)+.81*p);
      arm.rotation.x=-.14+.2*s*b+.08*Math.cos(t*1.3+s);
      fore.rotation.z=s*(.85+.08*Math.sin(t*1.2+s)-.68*d+.42*p);
      fore.rotation.x=-.19+.28*d;
      leg.rotation.z=s*(.43+.05*Math.sin(t+s)-.32*d-.23*p);
      leg.rotation.x=.14+.16*s*Math.sin(t*1.84)*(1-.85*d)-.09*d+.18*p;
      shin.rotation.x=-.92-.19*Math.cos(t*1.5+s)*(1-d)+.77*d+.56*p;
      shin.rotation.z=s*.075;
    }
    movement(state,dt,classic);
    chute.visible=p>.005;
    chute.scale.set(.13+.87*p,p,p);
    fill.intensity=.48+1.2*(1-T.MathUtils.smoothstep(state.alt,4000,45000));
    renderer.clearDepth();
    renderer.render(scene,camera);
  };
}
