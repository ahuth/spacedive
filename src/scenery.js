import * as T from 'three';
import {mergeGeometries,mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {noise,random} from './surface.js';
import {directionAt,launchFrame} from './globe.js';

// Use one draw call per kind of tree, including its trunk and canopy.
function tree(pine){
  const pieces=[];
  function part(geometry,x,y,z,w,h,tint){
    const g=geometry.index?geometry.toNonIndexed():geometry;
    g.scale(w,h,w).translate(x,y,z);
    const colors=new Float32Array(g.attributes.position.count*3);
    const color=new T.Color(tint);
    for(let i=0;i<colors.length;i+=3)color.toArray(colors,i);
    g.setAttribute('color',new T.BufferAttribute(colors,3));
    pieces.push(g);
  }
  part(new T.CylinderGeometry(.6,1,1,5),0,.16,0,.043,.63,0x85523b);
  if(pine){
    for(let j=0;j<4;j++){
      part(new T.ConeGeometry(1,1,7).rotateY(j*.6),0,.4+.15*j,0,
        .28-.042*j,.47-.04*j,[0x768787,0x9caba3,0xc2ccad,0xfaffd0][j]);
    }
  }else{
    for(let j=0;j<3;j++){
      const a=j*Math.PI*2/3;
      part(new T.IcosahedronGeometry(1).rotateY(a),.21*Math.cos(a),.53+.045*j,.21*Math.sin(a),.29,.32,0xadb998);
    }
    part(new T.IcosahedronGeometry(1),0,.73,0,.35,.34,0xffffc7);
  }
  // Flat shading uses face normals, so adjacent faces can share vertices.
  const crowns=mergeGeometries(pieces);
  crowns.deleteAttribute('normal');
  crowns.deleteAttribute('uv');
  const geometry=mergeVertices(crowns);
  geometry.computeVertexNormals();
  return geometry;
}

const span=4096,pixels=1024;
export function scenery(scene,{height,climate},uniforms){
  const matrix=new T.Matrix4(),scale=new T.Vector3(),color=new T.Color();
  const cover=groundCover(scene,height,climate,uniforms);
  const layers=[];
  function layer(geometry,count,vertexColors=false){
    const mat=new T.MeshLambertMaterial({vertexColors,flatShading:true});
    // Scale out the last few hundred metres before recycling a cell.
    mat.onBeforeCompile=shader=>{
      shader.uniforms.pilot=uniforms.shadow;
      shader.vertexShader='uniform vec3 pilot;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        vec2 delta=(modelMatrix[3].xz-pilot.xy)+instanceMatrix[3].xz;
        float edge=1.-smoothstep(1100.,1580.,length(delta));
        vec3 transformed=position*edge*(1.-smoothstep(1800.,3600.,pilot.z));
      `);
    };
    const mesh=new T.InstancedMesh(geometry,mat,count);
    mesh.frustumCulled=false;
    scene.add(mesh);
    layers.push(mesh);
    return mesh;
  }
  const pine=layer(tree(true),26000,true),leaf=layer(tree(false),26000,true);
  const stones=layer(new T.DodecahedronGeometry(1),5000);
  const shade=new Uint8Array(pixels*pixels);
  const texture=new T.DataTexture(shade,pixels,pixels,T.RedFormat);
  texture.magFilter=texture.minFilter=T.LinearFilter;
  uniforms.shadeMap={value:texture};
  uniforms.shadeOrigin={value:new T.Vector2()};
  uniforms.shadeSpan={value:span};
  // A small ground-space mask projects each crown down the sun vector.
  // Sampling it on the terrain itself keeps shadows attached on slopes.
  function shadow(x,z,r,h){
    const k=pixels/span;
    const u=(x+h*.52)*k+pixels/2,v=(z+h*.2)*k+pixels/2;
    const width=Math.max(.8,r*k),length=width+h*.48*k;
    for(let j=Math.floor(v-length);j<=v+length;j++){
      for(let i=Math.floor(u-length);i<=u+length;i++){
        const dx=i+.5-u,dz=j+.5-v;
        const a=(dx*.93+dz*.37)/length,b=(dz*.93-dx*.37)/width;
        const f=1-a*a-b*b;
        if(f>0)shade[j*pixels+i]=Math.max(shade[j*pixels+i],Math.min(255,380*f));
      }
    }
  }
  let lastX,lastZ,lastOrigin;
  return state=>{
    cover(state);
    const {x,z,agl,origin}=state;
    const visible=agl<3600;
    for(const mesh of layers)mesh.visible=visible;
    if(!visible)return;
    const cell=256,cx=Math.round(x/cell),cz=Math.round(z/cell);
    if(cx===lastX&&cz===lastZ&&origin===lastOrigin)return;
    lastX=cx;lastZ=cz;lastOrigin=origin;
    const frame=launchFrame(origin);
    uniforms.shadeOrigin.value.set(cx*cell,cz*cell);
    shade.fill(0);
    for(const mesh of layers){
      mesh.position.set(cx*cell,0,cz*cell);
      mesh.count=0;
    }
    for(let i=cx-7;i<=cx+7;i++)for(let j=cz-7;j<=cz+7;j++){
      const latitude=Math.abs(directionAt(frame,i*cell-origin.x,j*cell-origin.z).y);
      const rand=random(Math.imul(i,73559)^Math.imul(j,79549));
      for(let k=0;k<196;k++){
        const u=(i+rand()-.5)*cell,v=(j+rand()-.5)*cell;
        const dx=u-cx*cell,dz=v-cz*cell;
        if(dx*dx+dz*dz>1800*1800)continue;
        const h=height(u,v);
        if(h<2)continue;
        const biome=climate(u,v);
        const grove=noise(u/390,v/390)*.7+noise(u/97,v/97)*.3;
        const variation=noise(u/850+13,v/850);
        const rock=k<13&&grove<.44&&variation>.32&&biome>-.38;
        if(!rock&&(h>1270+variation*610||biome<-.35||grove<.46+Math.max(0,biome)*.68))continue;
        // Derive appearance from the candidate's index, independent of
        // visibility and rejection of its neighbors as tiles roll past.
        const seed=random(Math.imul(k+1,7727)^Math.imul(i,473)^Math.imul(j,9767));
        const conifer=h>920||variation+seed()*.34+latitude*.81>1.2;
        const layer=rock?stones:conifer?pine:leaf;
        if(layer.count===layer.instanceMatrix.count)continue;
        const size=rock ? .8+seed()**4*(biome>.45?11:6):11+seed()*17+grove*5;
        const radius=rock?size*(.7+seed()):size*(.82+seed()*.45);
        if(!rock&&Math.abs(height(u+12,v+12)-h)>14)continue;
        matrix.makeRotationY(seed()*Math.PI*2);
        matrix.scale(scale.set(radius,size,radius));
        matrix.setPosition(dx,h,dz);
        if(rock)color.setHex(biome>.38?0xa95832:0x7a797c).multiplyScalar(.52+seed()*.7);
        else if(conifer)color.setHSL(.35+seed()*.065,.46,.055+seed()*.105);
        else color.setHSL(.205+seed()*.105,.5,.105+seed()*.12);
        layer.setMatrixAt(layer.count,matrix);
        layer.setColorAt(layer.count++,color);
        shadow(dx,dz,radius*(rock ? .86 : conifer ? .29 : .45),size);
      }
    }
    for(const mesh of layers){
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    }
    texture.needsUpdate=true;
  };
}

// Short tufts and dry scrub give the last few metres a sense of scale.
function groundCover(scene,height,climate,uniforms){
  const vertices=[],colors=[];
  for(let i=0;i<9;i++){
    const angle=i*2.4,x=Math.cos(angle),z=Math.sin(angle);
    const r=.08+.038*i;
    vertices.push(r*x-.095*z,-.22,r*z+.095*x,r*x+.095*z,-.22,r*z-.095*x,
      1.9*r*x,1.18-r*1.55,1.9*r*z);
    colors.push(.27,.25,.19,.38,.36,.25,1,1,.79);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  material.onBeforeCompile=shader=>{
    shader.uniforms.clock=uniforms.time;
    shader.vertexShader='uniform float clock;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 delta=(modelMatrix[3].xyz-cameraPosition)+instanceMatrix[3].xyz;
      vec3 transformed=position;
      transformed.x+=.16*max(0.,position.y)*sin(clock*2.3+dot(delta.xz+cameraPosition.xz,vec2(.19,.24)));
      transformed*=1.-smoothstep(50.,115.,length(delta));
    `);
  };
  const cover=new T.InstancedMesh(geometry,material,13000);
  cover.frustumCulled=false;
  scene.add(cover);
  const matrix=new T.Matrix4(),color=new T.Color(),scale=new T.Vector3();
  let lastX,lastZ,lastOrigin;
  return ({x,z,agl,origin})=>{
    cover.visible=agl<160;
    if(!cover.visible)return;
    const cx=Math.round(x/32),cz=Math.round(z/32);
    if(lastOrigin===origin&&lastX===cx&&lastZ===cz)return;
    lastOrigin=origin;lastX=cx;lastZ=cz;
    cover.position.set(cx*32,0,cz*32);
    cover.count=0;
    for(let i=cx-4;i<=cx+4;i++)for(let j=cz-4;j<=cz+4;j++){
      const rand=random(Math.imul(i,55103)^Math.imul(j,11261));
      for(let k=0;k<160;k++){
        const u=(i+rand()-.5)*32,v=(j+rand()-.5)*32;
        const h=height(u,v),dry=climate(u,v);
        if(h<4||h>1640||dry<-.3||noise(u/19,v/19)<.35+dry*.44)continue;
        const s=.28+rand()*.75;
        matrix.makeRotationY(rand()*6.28).scale(scale.set(s,s,s)).setPosition(u-cx*32,h,v-cz*32);
        color.setHSL(dry>.35 ? .105 : .18+rand()*.1,.47,.22+rand()*.25);
        cover.setMatrixAt(cover.count,matrix);
        cover.setColorAt(cover.count++,color);
      }
    }
    cover.instanceMatrix.needsUpdate=true;
    if(cover.instanceColor)cover.instanceColor.needsUpdate=true;
  };
}
