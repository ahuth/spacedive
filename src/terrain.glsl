varying vec3 world,direction,tilePosition,gradient;
varying float height,climate,exposure;
uniform sampler2D detail,earth,shadeMap;
uniform vec2 shadeOrigin;
uniform vec3 sun,shadow;
uniform float time,shadeSpan;
float noise(vec2 uv){return texture2D(detail,uv).r;}

vec3 land(vec2 p,vec3 n,float dist){
  vec2 stoneUV=vec2(p.x*.8+p.y*.6,height*.79+p.x*.32-p.y*.43);
  float rock=noise(stoneUV/1330.);
  float field=noise(p/5200.);
  float moss=noise(p/183.+.25*rock);
  float grain=noise(p/22.);
  float slope=1.-n.y;
  float dry=smoothstep(.23,.8,climate+.28*(field-.5));
  float h=height+820.*(rock-.5)+325.*(moss-.5);
  float forest=smoothstep(.37,.62,noise(p/3100.)*.62+noise(p/790.)*.38);
  vec3 grass=mix(vec3(.21,.39,.15),vec3(.73,.71,.32),smoothstep(.32,.7,field*.56+moss*.44));
  vec3 pine=mix(vec3(.036,.152,.124),vec3(.27,.46,.18),rock);
  vec3 base=mix(grass,pine,forest);
  // Sand ridges and thin wind ripples follow the same prevailing wind.
  float wind=p.x+.36*p.y+rock*110.;
  float ripple=sin(wind*2.4+grain*6.)*(1.-smoothstep(8.,65.,dist));
  vec3 sand=mix(vec3(.72,.345,.16),vec3(1.,.81,.49),smoothstep(.11,.87,rock*.42+field*.58));
  sand+=.051*ripple+.045*sin(wind*.18+moss*9.)*(1.-smoothstep(100.,900.,dist));
  base=mix(base,sand,dry);
  // Exposed strata wrap around the actual faces of ridges and mesas.
  float strata=height+rock*67.+13.*moss;
  float band=sin(strata*.14)+.34*sin(strata*.46+grain*3.);
  float fractured=noise(stoneUV/515.+rock*.48)*.6+noise(stoneUV/82.)*.4;
  vec3 stone=mix(vec3(.21,.225,.275),vec3(.63,.60,.525),moss);
  stone=mix(stone,mix(vec3(.48,.177,.105),vec3(.87,.47,.23),rock),dry);
  stone*=.54+.83*fractured+(.016+.105*dry)*band;
  float cliff=smoothstep(.085,.32,slope+.19*(rock-.46)+.13*(moss-.5));
  base=mix(base,stone,max(cliff,smoothstep(1220.,1770.,h)*(1.-dry)));
  float snow=max(smoothstep(1590.,2090.,h-1470.*slope-1190.*dry),smoothstep(.27,.85,-climate));
  base=mix(base,vec3(.87,.926,1.),snow*(1.-smoothstep(.39,.64,slope)));
  float beach=1.-smoothstep(2.,12.,height+6.*(moss-.5));
  base=mix(base,vec3(.94,.82,.6),beach*(1.-snow));
  vec3 globe=normalize(direction);
  vec2 uv=vec2(atan(globe.x,globe.z),asin(clamp(globe.y,-1.,1.))*2.)/6.283185+.5;
  vec3 satellite=mapSample(earth,uv).rgb;
  base=mix(base,satellite,smoothstep(2400.,16000.,dist)*.72);
  base*=.515+.41*rock+.26*moss+.21*grain+.12*noise(p/4.)+.07*noise(p/.85);
  return base;
}

vec3 ocean(vec2 p,vec3 view){
  vec2 axis=mat2(.76,.65,-.65,.76)*p;
  vec2 swell=vec2(noise(axis/1150.),noise(p/1740.))-.5;
  vec2 wave=vec2(noise(p/98.+swell*.43+vec2(.012*time,.009*time)),noise(axis/277.+swell*.73-time*.004))-.5;
  wave+=.88*swell+.34*(vec2(noise(p/19.+time*.014),noise(axis/12.-time*.02))-.5);
  vec3 n=normalize(vec3(wave.x*.58,1.,wave.y*.58));
  float depth=-height+wave.x*4.;
  vec3 water=mix(vec3(.017,.105,.25),vec3(.012,.39,.52),smoothstep(-66.,-11.,-depth));
  water=mix(water,vec3(.19,.83,.78),smoothstep(-15.,0.,-depth));
  float whitecap=smoothstep(.39,.585,wave.y+.13*wave.x);
  water+=.13*(noise(p/3950.)-.5)+.13*wave.y+.32*whitecap;
  water+=.12*pow(max(0.,dot(n,vec3(-.38,.87,-.31))),26.);
  water+=vec3(.19,.34,.46)*pow(1.-clamp(dot(n,view),0.,1.),3.);
  float spot=max(0.,dot(reflect(-view,n),sun));
  water+=vec3(.98,.88,.65)*(.48*pow(spot,16.)+1.3*pow(spot,135.));
  float breaker=.5+.5*sin(depth*1.65-time*1.5+wave.y*7.);
  float foam=smoothstep(.55,.86,breaker+.65*wave.x)*(1.-smoothstep(0.,8.,abs(depth)));
  water=mix(water,vec3(.88,1.,1.),foam*.81);
  return water;
}

void main(){
  vec3 normal=normalize(cross(dFdx(tilePosition),dFdy(tilePosition)));
  if(normal.y<0.) normal=-normal;
  vec3 n=normalize(mix(normal,gradient,.74));
  vec2 p=world.xz;
  float dist=length(world-cameraPosition);
  vec3 view=normalize(cameraPosition-world);
  vec3 col=vec3(0.);
  if(height>0.){
    vec3 base=land(p,n,dist);
    float light=max(0.,dot(sun,n))*exposure;
    float cloud=smoothstep(.43,.72,noise(p/19500.));
    col=base*(vec3(.39,.49,.665)+vec3(.887,.742,.533)*light*(1.-.35*cloud));
    if(shadow.z<3600.){
      vec2 coord=(p-shadeOrigin)/shadeSpan+.5;
      float trees=texture2D(shadeMap,coord).r;
      col*=1.-trees*(1.-smoothstep(1100.,1580.,length(p-shadow.xy)))*(1.-smoothstep(1800.,3600.,shadow.z))*.58;
    }
  }
  if(height<2.){
    vec3 sea=ocean(p,view)*(.68+.32*exposure);
    col=mix(sea,col,smoothstep(0.,2.,height));
  }
  float s=length(p-shadow.xy);
  col*=1.-.55*exp(-s*s/(.4+.07*shadow.z))*(1.-smoothstep(1.,60.,shadow.z));
  float fog=1.-exp(-dist*.000061);
  float white=smoothstep(8500.,25000.,cameraPosition.y);
  vec3 sky=mix(vec3(.63,.795,.985),vec3(.945,.963,.99),white);
  col=mix(col,sky,fog*.84);
  col=mix(col,vec3(.74,.857,.98),.25*smoothstep(2600.,18000.,dist)*(1.-white));
  float fade=1.-smoothstep(11500.,30000.,cameraPosition.y);
  gl_FragColor=vec4(col,fade*(1.-smoothstep(22000.,29800.,length(p-shadow.xy))));
}
