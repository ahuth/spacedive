import * as T from 'three';
import {random} from './surface.js';
import {smooth} from './flight.js';

// Simulate in the pilot's frame, independently of the orbiting camera.
// Each lock is a chain of equal-length links with its root on the helmet.
export function hair(pivot,body,helmet){
  const rand=random(8243),V=T.Vector3;
  const count=33,links=20,sides=7;
  const geo=new T.BufferGeometry(),locks=[],indices=[],colors=[];
  const vertices=new T.BufferAttribute(new Float32Array(count*(links+1)*sides*3),3);
  for(let j=0;j<count;j++){
    const side=j%2?1:-1;
    const hue=new T.Color().setHSL(.029+rand()*.016,.68+rand()*.22,.15+rand()*.16);
    const particles=Array.from({length:links+1},()=>({p:new V(),prev:new V()}));
    locks.push({particles,side,phase:rand()*6.28,spread:.06+.22*rand(),length:(.72+.26*rand())/links,
      width:.012+.023*rand(),root:new V(-.084+side*.054*rand(),-.112+.039*rand(),.167+.024*rand())});
    for(let i=0;i<=links;i++)for(let k=0;k<sides;k++){
      const a=(j*(links+1)+i)*sides+k,b=(j*(links+1)+i)*sides+(k+1)%sides;
      if(i<links)indices.push(a,b,a+sides,b,b+sides,a+sides);
      const tint=hue.clone().multiplyScalar((.58+1.18*i/links)*(k===1?1.55:1));
      colors.push(tint.r,tint.g,tint.b);
    }
  }
  geo.setAttribute('position',vertices);
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.46,side:T.DoubleSide}));
  mesh.frustumCulled=false;
  pivot.add(mesh);
  const center=new V(),diff=new V(),velocity=new V(),force=new V(),tangent=new V(),across=new V(),up=new V();
  const pack=new V(),point=new V(),back=new V(),axis=new V(),inverse=new T.Matrix4();
  let lastTime=-1,carry=0;
  const step=1/90;
  return (state,dt,classic)=>{
    mesh.visible=!classic;
    if(classic){lastTime=-1;return}
    const {time:t,open,dive,bank,alt}=state;
    const reset=lastTime<0||t<lastTime||t-lastTime>.2;
    lastTime=t;
    body.updateMatrix();helmet.updateMatrix();
    inverse.copy(body.matrix).invert();
    center.copy(helmet.position).applyMatrix4(body.matrix);
    back.set(-.52,0,1).transformDirection(body.matrix);
    const air=1-smooth(18000,75000,alt);
    const rush=air*(1-.86*open);
    carry+=dt;
    const steps=Math.min(10,Math.floor(carry/step));
    carry-=steps*step;
    let index=0;
    for(const lock of locks){
      const {particles:q,phase,side,spread,length,width}=lock;
      const root=q[0].p.copy(lock.root).applyMatrix4(helmet.matrix).applyMatrix4(body.matrix);
      if(reset){
        for(let i=1;i<=links;i++){
          const p=q[i].p.copy(q[i-1].p);
          diff.set(-.9+side*spread,.27+.42*Math.sin(phase*.17+i*.34),.57);
          p.addScaledVector(diff.normalize(),length);
          q[i].prev.copy(p);
        }
      }
      for(let n=0;n<steps;n++){
        const clock=t-(steps-n-1)*step;
        for(let i=1;i<=links;i++){
          const {p,prev}=q[i],u=i/links;
          velocity.subVectors(p,prev).multiplyScalar(.978-.072*rush);
          prev.copy(p);
          // Gentle inertial drift in vacuum gives way to moving air.
          const wave=clock*1.6+phase*.14-u*5.7;
          const gust=Math.sin(clock*13-u*6+phase*.25)+.35*Math.cos(clock*27-u*9+phase);
          force.set(-1.2+side*spread+.43*Math.cos(wave)-bank*.9,
            .26+.75*Math.sin(wave)+.19*Math.cos(phase),.49);
          force.multiplyScalar(3.1);
          force.x+=air*(gust*(7+4*dive)-bank*10-3.5*Math.sin(clock*2)-2.4)+side*rush*spread*3;
          force.y+=rush*(6+2*dive+3*gust)-open*8;
          force.z+=air*(10+5*open+9*dive)+3*(1-u);
          p.add(velocity).addScaledVector(force,step*step);
          if(i>1&&i<links)p.lerp(point.addVectors(q[i-1].p,q[i+1].p).multiplyScalar(.5),.22);
          if(i<=4)p.lerp(point.copy(root).addScaledVector(back,i*length),.12*(5-i));
        }
        // Project length and contact constraints. Keep hair outside the
        // helmet and the raised pack, including during the tuck transition.
        for(let pass=0;pass<6;pass++)for(let i=1;i<=links;i++){
          const p=q[i].p,a=q[i-1].p;
          diff.subVectors(p,a);
          diff.multiplyScalar(1-length/Math.max(diff.length(),1e-6));
          p.addScaledVector(diff,i===1?-1:-.5);
          if(i>1)a.addScaledVector(diff,.5);
          diff.subVectors(p,center);
          if(diff.lengthSq()<.046)p.copy(center).addScaledVector(diff.normalize(),.215);
          pack.copy(p).applyMatrix4(inverse);
          if(Math.abs(pack.x)<.205&&pack.y<.57&&pack.y>.02&&pack.z<.34&&pack.z>0){
            if(pack.y>.51)pack.y=.57;
            else if(Math.abs(pack.x)>.15)pack.x=Math.sign(pack.x)*.205;
            else pack.z=.34;
            p.copy(pack).applyMatrix4(body.matrix);
          }
        }
      }
      // Air rolls along the length of each lock, separating the tips.
      axis.set(1,0,0);
      for(let i=0;i<=links;i++){
        tangent.subVectors(q[Math.min(links,i+1)].p,q[Math.max(0,i-1)].p).normalize();
        across.crossVectors(tangent,axis).normalize();
        up.crossVectors(across,tangent).normalize();
        axis.copy(up);
        const radius=width*(1-.98*(i/links)**1.65);
        for(let k=0;k<sides;k++){
          const theta=k*Math.PI*2/sides;
          point.copy(q[i].p).addScaledVector(up,radius*Math.cos(theta)).addScaledVector(across,radius*.74*Math.sin(theta));
          const u=i/links,flutter=.037*Math.sin(u*10-t*(1.9+9*rush)+phase*.28)*u;
          vertices.setXYZ(index++,point.x+flutter,point.y+flutter*.76,point.z);
        }
      }
    }
    vertices.needsUpdate=true;
    geo.computeVertexNormals();
  };
}
