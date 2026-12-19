import * as T from 'three';
import {noise,random} from './surface.js';
import {smooth} from './flight.js';

function puff(seed){
  const n=192;
  const data=new Uint8Array(n*n*4);
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    const x=i/n-.5,y=j/n-.5;
    let grain=0;
    for(let k=0;k<6;k++){
      const f=4<<k;
      grain+=(noise(x*f+seed,y*f+seed)-.5)*.6**k;
    }
    const edge=Math.max(0,1-Math.hypot(x,y)*2);
    const density=edge*1.45-.16+grain*.46;
    const light=1-.33*smooth(-.4,.34,-y+x*.43-grain*.15);
    const l=(j*n+i)*4;
    data[l]=254*light;
    data[l+1]=255*(.23+.77*light);
    data[l+2]=255*(.55+.45*light);
    data[l+3]=255*smooth(0,.75,density)*smooth(0,.24,edge);
  }
  const tex=new T.DataTexture(data,n,n);
  tex.magFilter=T.LinearFilter;
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;
  tex.colorSpace=T.SRGBColorSpace;
  tex.needsUpdate=true;
  return tex;
}
export function atmosphere(){
  const scene=new T.Scene(),rng=random(8787);
  const textures=[puff(9),puff(82),puff(44)];
  const clouds=[];
  for(const [floor,spacing,radius] of [[9000,6100,5300],[4450,4600,3000],[1770,3700,1460]]){
    for(let i=-7;i<=7;i++)for(let j=-7;j<=7;j++){
      const u=(i+rng()-.5)*spacing,v=(j+rng()-.5)*spacing;
      const h=floor+radius*.36*(rng()-.5);
      for(let n=0;n<5;n++){
        const cloud=new T.Sprite(new T.SpriteMaterial({map:textures[n%3],depthWrite:false,transparent:true}));
        cloud.position.set(u+radius*(rng()-.5),h+radius*.17*rng(),v+radius*(rng()-.5));
        const r=(.65+rng())*radius;
        cloud.scale.set(r*1.3,r*.68,1);
        cloud.userData.period=spacing*15;
        clouds.push(cloud);
        scene.add(cloud);
      }
    }
  }
  const veil=new T.Scene();
  const fog=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:'uniform float alpha;void main(){gl_FragColor=vec4(.93,.963,1.,alpha);}',
    uniforms:{alpha:{value:0}},transparent:true,depthTest:false,depthWrite:false
  }));
  fog.frustumCulled=false;
  veil.add(fog);
  return (renderer,camera,state)=>{
    if(state.alt>=26000)return;
    let whiteout=0;
    for(const c of clouds){
      const period=c.userData.period;
      c.position.x+=period*Math.round((state.x-c.position.x)/period);
      c.position.z+=period*Math.round((state.z-c.position.z)/period);
      const distance=c.position.distanceTo(camera.position);
      const near=distance/c.scale.x;
      c.visible=distance<22500&&near>.12;
      c.material.opacity=(1-smooth(10500,22500,distance))*smooth(.12,.48,near)*.91;
      whiteout=Math.max(whiteout,.88*(1-smooth(.035,.33,near)));
    }
    fog.material.uniforms.alpha.value=whiteout;
    renderer.render(scene,camera);
    if(whiteout>.001)renderer.render(veil,camera);
  };
}
