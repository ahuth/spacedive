varying vec3 world,tilePosition;
varying float height;
varying vec3 gradient;
uniform sampler2D detail;
uniform vec3 sun,shadow;
uniform float time;
float noise(vec2 uv){ return texture2D(detail,uv).r; }
void main(){
  vec3 n=normalize(cross(dFdx(tilePosition),dFdy(tilePosition)));
  if(n.y<0.) n=-n;
  n=normalize(mix(n,gradient,.7));
  vec2 p=world.xz;
  float dist=length(world-cameraPosition);
  float rock=noise((p+world.y*.35)/1000.);
  float field=noise(p/4400.);
  float moss=noise(p/135.);
  float grain=noise(p/16.);
  float light=max(0.,dot(sun,n));
  float slope=1.-n.y;
  float h=height+650.*(rock-.5)+300.*(moss-.5);
  vec3 grass=mix(vec3(.12,.32,.22),vec3(.67,.72,.33),smoothstep(.22,.82,field*.7+moss*.3));
  vec3 pine=mix(vec3(.044,.195,.185),vec3(.21,.414,.26),rock);
  vec3 base=mix(grass,pine,smoothstep(.36,.63,rock)*smoothstep(5.,250.,height));
  vec3 stone=mix(vec3(.28,.285,.32),vec3(.62,.61,.565),moss);
  base=mix(base,stone,smoothstep(.2,.55,slope+.18*rock+smoothstep(1200.,1850.,h)*.33));
  base=mix(base,vec3(.94,.965,1.),smoothstep(1380.,1670.,h-720.*slope));
  float region=.76*sin(p.x/121000.)+.24*sin(p.y/72000.);
  vec3 sand=mix(vec3(.59,.275,.15),vec3(.94,.77,.47),field*.42+rock*.58);
  base=mix(base,sand,smoothstep(.28,.76,region)*(1.-smoothstep(1000.,2100.,h)));
  base=mix(base,vec3(.855,.92,.99),smoothstep(.35,.73,-region)*(1.-smoothstep(.25,.65,slope)));
  base*=.64+.44*rock+.17*moss+.19*grain;
  vec3 col=base*(vec3(.46,.55,.73)+vec3(.94,.776,.49)*light);
  if(height<14.){
    vec3 water=mix(vec3(.01,.31,.42),vec3(.11,.67,.68),smoothstep(-28.,0.,height));
    water+=.14*noise(p/900.)+.15*pow(noise(p/24.+vec2(0.,time*.02)),3.);
    col=mix(water,col,smoothstep(-.5,6.,height));
  }
  float s=length(p-shadow.xy);
  col*=1.-.55*exp(-s*s/(.4+.07*shadow.z))*(1.-smoothstep(1.,60.,shadow.z));
  float fog=1.-exp(-dist*.000077);
  float white=smoothstep(8500.,25000.,cameraPosition.y);
  vec3 sky=mix(vec3(.789,.884,.981),vec3(.945,.963,.99),white);
  col=mix(col,sky,fog*.88);
  float fade=1.-smoothstep(11500.,30000.,cameraPosition.y);
  gl_FragColor=vec4(col,fade*(1.-smoothstep(22000.,29800.,length(p-shadow.xy))));
}
