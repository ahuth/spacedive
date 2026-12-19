varying vec2 vUv;
uniform sampler2D earth,clouds,stars,moon,relief;
uniform float aspect,alt,t,roll,yaw,pitch,zoom;
uniform mat3 globe;
uniform vec4 lunar;

mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
vec2 sphere(vec3 v){return vec2(atan(v.x,v.z),asin(clamp(v.y,-1.,1.))*2.)/6.283185+.5;}

void main(){
  vec2 xy=(vUv-.5)*vec2(aspect,1.)*zoom;
  xy=rot(roll)*xy;
  vec3 dir=normalize(vec3(xy,-1.));
  dir.yz=rot(-pitch)*dir.yz;
  dir.xz=rot(yaw)*dir.xz;
  float h=alt/1000.;
  float space=smoothstep(309.,408.,h);
  float high=smoothstep(6.,30.,h);
  float rad=1.+h/1500.;
  float horizon=acos(1./rad);
  float angle=asin(-dir.y)-horizon;
  float start=horizon-.026*space;
  float az=-min(.66,aspect*.39);
  vec3 sun=vec3(sin(az)*cos(start),-sin(start),-cos(az)*cos(start));
  float sd=length(dir-sun);
  vec3 col=vec3(.011,.021,.058);
  if(angle<.005){
    vec3 s=dir;
    s.xy=rot(.52)*s.xy;
    s.yz=rot(.58)*s.yz;
    vec3 neb=mapSample(stars,sphere(s)+vec2(.17,0.)).rgb;
    col+=neb*vec3(.63,.79,1.15);
    col+=vec3(.015,.033,.086)*exp(angle*3.);
  }
  if(angle>0.){
    float d=-rad*dir.y;
    float k=sqrt(max(0.,1.-rad*rad+d*d));
    vec3 n=normalize(vec3(0.,rad,0.)+dir*(d-k));
    vec2 uv=sphere(globe*n);
    vec3 land=mapSample(earth,uv).rgb;
    float level=mapSample(relief,uv).r*255.-16.;
    float sea=1.-smoothstep(-.4,.4,level);
    float haze=pow(1.-k,3.2);
    float shade=smoothstep(-.25,.5,dot(n,normalize(vec3(-.84,.48,-.31))));
    vec3 base=mix(land*vec3(.93,1.02,.95),vec3(.006,.072,.185)+land*vec3(.45,.77,1.12),sea);
    float spec=pow(max(0.,dot(reflect(dir,n),sun)),60.);
    base+=vec3(1.,.69,.39)*spec*(sea*.72+.04);
    vec2 cuv=uv+vec2(-.17,.06);
    float c=mapSample(clouds,cuv).r;
    float shadow=mapSample(clouds,cuv-vec2(-.00032,.00036)).r;
    // Fade out the stretched polar texels where repeated detail maps meet.
    vec2 fine=cuv*3.,smallUV=cuv*12.;
    float detail=mapSample(clouds,fine).r*(1.-smoothstep(.34,.48,abs(fract(fine.y)-.5)));
    float small=mapSample(clouds,smallUV).r*(1.-smoothstep(.34,.48,abs(fract(smallUV.y)-.5)));
    detail=mix(detail,small,1.-smoothstep(15.,140.,h));
    vec2 texel=vec2(1./8192.,1./4096.);
    float slope=mapSample(relief,uv+texel).r-mapSample(relief,uv-texel).r;
    // Bring out the same high ridges and shallows seen on approach.
    float highland=smoothstep(90.,166.,level);
    float strata=mapSample(relief,uv+texel*2.6).r-mapSample(relief,uv-texel*2.6).r;
    vec3 peaks=mix(land,vec3(.84,.907,.975),highland*.72);
    peaks*=1.+clamp(slope*2.85+strata*.8,-.44,.37);
    base=mix(base,peaks,(1.-sea)*.91);
    base+=vec3(.008,.205,.204)*sea*smoothstep(-14.,-1.,level);
    float weather=smoothstep(14.,65.,h);
    base*=1.-shadow*.45*weather;
    float coverage=clamp(c*1.34+detail*.58-.085,0.,1.);
    vec3 vapor=mix(vec3(.37,.56,.79),vec3(1.2,1.18,1.15),clamp(.44+c*.6+(c-shadow)*.78,0.,1.));
    base=mix(base,vapor,coverage*.78*weather)*mix(vec3(.24,.39,.64),vec3(1.),shade);
    col=mix(base,vec3(.17,.52,.96),haze*.87+.063);
    col+=vec3(.07,.23,.38)*pow(1.-k,6.);
    col+=vec3(.16,.12,.1)*exp(-3.5*sd);
  }
  float edge=abs(angle);
  col+=vec3(.035,.29,.78)*exp(-edge*33.)+vec3(.3,.65,.96)*exp(-edge*135.);
  col+=vec3(.76,.9,1.)*exp(-edge*420.);
  vec3 air=mix(vec3(.21,.53,.89),vec3(.79,.897,.99),exp(-max(0.,dir.y)*3.8));
  air=mix(air,vec3(.945,.963,.99),smoothstep(8.,26.,h)*.86);
  col=mix(air,col,high);
  float flare=exp(-sd*6.)+.08*exp(-sd*1.9);
  col+=space*(vec3(1.,.39,.082)*flare+vec3(1.,.75,.47)*(.005/max(.001,sd))
       +vec3(1.,.89,.66)*(1.-smoothstep(.013,.018,sd)));
  col+=space*vec3(1.,.47,.18)*exp(-abs(dir.y-sun.y)*460.-sd*5.);
  float heat=smoothstep(28.,53.,h)*(1.-smoothstep(65.,100.,h));
  float outer=length((vUv-.5)*vec2(1.1,1.));
  col+=heat*vec3(.5,.136,.018)*smoothstep(.32,.75,outer)*(.88+.12*sin(t*4.3));
  // Ray/sphere intersection uses the same relative position and radius
  // as the swept collision test. The Moon can obscure the planet.
  float along=dot(dir,lunar.xyz);
  vec3 offset=dir*along-lunar.xyz;
  float r2=dot(offset,offset);
  float radius=lunar.w;
  if(along>0. && r2<radius*radius){
    vec3 normal=(offset-dir*sqrt(max(0.,radius*radius-r2)))/radius;
    vec3 b=normal;
    b.xz=rot(-.25)*b.xz;
    b.yz=rot(.48)*b.yz;
    vec2 uv=sphere(b);
    float light=max(0.,dot(normal,normalize(vec3(-1.,.22,-.27))));
    float albedo=mapSample(moon,uv).r;
    float near=1.-smoothstep(1.,4.,length(lunar.xyz)/radius);
    albedo+=near*.36*(mapSample(moon,uv*8.).r-.4);
    vec3 ground=vec3(.036,.061,.118)+vec3(.95,.932,.92)*pow(max(.0,albedo),1.25)*1.73*pow(light,.62);
    col=mix(col,ground,smoothstep(0.,.019,1.-r2/(radius*radius)));
  }
  gl_FragColor=vec4(col,1.);
}
