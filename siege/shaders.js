// Single-pass forward shading, with a directional depth map for cover,
// limbs and debris. All surfaces share a small number of texture atlases.
const shaderHead = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DShadow;
uniform vec3 eye,camX,camY,camZ;
uniform vec2 lens;
uniform float clock, flash, focus;
uniform bool hand;
const vec3 sun=vec3(0.494,0.568,0.658);
const vec3 lightX=vec3(0.8,0.,-0.6);
const vec3 lightY=vec3(-0.341,0.824,-0.455);
vec3 sunlight(vec3 p){
  return vec3(dot(p,lightX)/33.,dot(p,lightY)/33.,-dot(p,sun)/60.);
}
`;
const objectVert =
  shaderHead +
  `
layout(location=0) in vec3 pos;
layout(location=1) in vec3 norm;
layout(location=2) in vec3 color;
layout(location=3) in vec3 uvKind;
layout(location=4) in vec3 ax;
layout(location=5) in vec3 ay;
layout(location=6) in vec3 az;
layout(location=7) in vec3 origin;
layout(location=8) in vec4 mul;
out vec3 p,N,tint;
out vec2 materialUV;
out vec4 variation;
out vec2 uv;
flat out int kind;
void main(){
  mat3 basis=mat3(ax,ay,az);
  p=basis*pos+origin;
#ifdef DEPTH
  gl_Position=vec4(sunlight(p),1.);
#else
  N=normalize(basis*(norm/max(vec3(.00000001),vec3(dot(ax,ax),dot(ay,ay),dot(az,az)))));
  vec3 absN=abs(norm);
  materialUV=absN.y>max(absN.x,absN.z)?pos.xz:(absN.z>absN.x?pos.xy:pos.zy);
  tint=color; variation=mul; uv=uvKind.xy; kind=int(uvKind.z+.5);
  vec3 v=p-eye;
  vec3 q=hand?p:vec3(dot(v,camX),dot(v,camY),dot(v,camZ));
  gl_Position=vec4(q.xy*lens,q.z*1.00059-.08002,q.z);
#endif
}`;
const skyVert =
  shaderHead +
  `
out vec3 ray;
void main(){
  vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
  ray=camZ+camX*p.x/lens.x+camY*p.y/lens.y;
  gl_Position=vec4(p,1.,1.);
}`;
const atmosphere = `
uniform sampler2D noiseMap;
float noiseAt(vec2 p){return texture(noiseMap,p).r;}
const vec3 haze=vec3(.61,.685,.71);
const vec3 sunset=vec3(.97,.67,.398);
const vec3 lightDir=vec3(.3,.248,.922);
vec3 mist(vec3 v){
  float br=max(dot(v,lightDir),0.);
  return haze+vec3(.35,.044,-.122)*pow(br,5.)+vec3(.40,.233,.09)*pow(br,46.);
}
`;
const skyFrag =
  shaderHead +
  atmosphere +
  `
in vec3 ray;
out vec4 frag;
void main(){
  vec3 r=normalize(ray);
  vec2 p=r.xz/max(r.y+.13,.035)*.17+vec2(clock*.001,0.);
  float cloud=noiseAt(p)*.56+noiseAt(p*2.21)*.27+noiseAt(p*5.17)*.17;
  float f=smoothstep(.31,.72,cloud+smoothstep(.23,1.,r.y)*.07);
  vec3 col=mix(mist(r),vec3(.115,.21,.29),smoothstep(.0,.85,r.y));
  col=mix(col,vec3(.16,.196,.216),f*smoothstep(.01,.25,r.y)*.9);
  float sunDot=max(dot(r,lightDir),0.);
  col+=sunset*(pow(sunDot,36.)*(1.1-.93*f)+pow(sunDot,450.)*1.2+smoothstep(.9993,.99976,sunDot)*1.6);
  frag=vec4(col,1.);
}`;
const objectFrag =
  shaderHead +
  atmosphere +
  `
in vec3 p,N,tint;
in vec2 materialUV;
in vec4 variation;
in vec2 uv;
flat in int kind;
uniform sampler2D materials,actors,signs;
uniform sampler2DShadow shadow;
uniform bool shadows;
uniform vec3 burns[3];
out vec4 frag;
float visibility(vec3 xyz,vec3 n) {
  vec3 proj=sunlight(xyz+n*.024)*.5+.5;
  if(max(abs(proj.x-.5),abs(proj.y-.5))>.498)return 1.;
  return texture(shadow,proj-vec3(0,0,.00044));
}
vec3 atlas(sampler2D sheet,vec2 st,int i) {
  vec2 corner=vec2(float(i%2),float(i/2));
  vec2 addr=(corner+.016+.968*fract(st))*.5;
  return textureGrad(sheet,addr,dFdx(st)*.484,dFdy(st)*.484).rgb;
}
void main(){
  vec3 n=normalize(N);
  vec3 d=hand?p:p-eye;
  float depth=length(d);
  vec3 v=d/max(.0001,depth);
  vec3 c=tint*min(variation.rgb,vec3(1.));
  float opacity=variation.a;
  if(kind>=10&&kind<=19&&kind!=14){
    vec2 q=uv*2.-1.; float rr=dot(q,q);
    if(kind==11)opacity*=max(0.,1.-rr)*exp(-3.*rr);
    if(kind==12){
      float t=noiseAt(uv*.73+vec2(.23,.07)*clock*.12);
      opacity*=max(0.,1.-rr)*smoothstep(.235,.74,t);
    }
    if(kind==13)opacity*=pow(max(0.,1.-rr),1.7);
    if(kind==15){
      float t=noiseAt(uv*vec2(.72,.41)+vec2(sin(clock*8.+p.z)*.023,clock*.7));
      float mask=(1.-abs(q.x)*(.9+.84*(1.-uv.y)))*sqrt(uv.y);
      opacity*=smoothstep(.41,.69,t*.76+mask*.55)*smoothstep(0.,.1,1.-uv.y);
      c=mix(c,vec3(1.,.96,.55),smoothstep(.45,.95,mask));
    }
    if(kind==16)opacity*=smoothstep(.77,.96,rr)*(1.-smoothstep(.97,1.,rr))+.11*(1.-smoothstep(.9,1.,rr));
    if(kind==17){
      float spikes=max(0.,cos(atan(q.y,q.x)*6.));
      opacity*=1.-smoothstep(.025,.26+spikes*.72,rr);
      c=mix(vec3(1.,1.,.82),c,smoothstep(.01,.21,rr));
    }
    if(kind==18){
      float f=noiseAt(uv*1.41);
      opacity*=(1.-smoothstep(.59,.96,rr))*smoothstep(.3,.43,f*(1.-rr*.72));
    }
    frag=vec4(c,opacity);return;
  }
  vec3 a=abs(n);
  vec2 plane=materialUV;
  vec3 shine=vec3(0.);
  float reflectance=.025;
  float grit=0.;
  if(kind>=1&&kind<=4||kind==20){
    int tile=kind==20?2:kind-1;
    float scale=tile==0?.176:(tile==1?.23:(tile==2?.64:1.8));
    vec2 st=plane*scale*(hand?2.5:1.);
    vec3 m=atlas(materials,st,tile);
    float grain=dot(m,vec3(.3,.5,.2));
    grit=grain;
    if(tile==0){
      float puddle=smoothstep(.55,.69,noiseAt(plane*.039)+grain*.085);
      c*=mix(m*1.6,vec3(.159,.211,.228)+m*.32,puddle);
      reflectance=.07+puddle*.41;
      vec3 refl=reflect(v,n);
      shine=(mist(refl)*.29+sunset*1.37*pow(max(0.,dot(refl,lightDir)),89.))*puddle*(1.-abs(v.y));
    }else if(tile==1)c*=m*1.65;
    else if(tile==2){
      c*=.44+m*2.14;
      reflectance=kind==20?.61:.24;
    }else c*=.29+m*2.27;
  }else if(kind>=5&&kind<=8){
    c*=atlas(actors,clamp(uv,.001,.999),kind-5)*1.32;
    if(kind==7){
       vec2 q=uv-vec2(.27,.38);
       float f=noiseAt(uv*1.13);
       float stain=smoothstep(.21,.48,f-length(q*vec2(1.84,.75))+.06*sin(27.*uv.x));
       c*=mix(vec3(1.),vec3(.58,.176,.14),stain);
    }
  }else if(kind==9){
    vec4 s=texture(signs,uv);
    if(s.a<.45) discard;
    c*=s.rgb;
  }else if(kind==14){
    c*=vec3(.65,.87,.99)+noiseAt(plane*.15)*.37;
    reflectance=.85;
    shine=mix(vec3(.08,.128,.149),mist(reflect(v,n))*.48,smoothstep(0.,1.,abs(v.y)));
  }
  vec3 light=hand?normalize(vec3(-.52,.88,.17)):sun;
  float diffuse=clamp(dot(n,light),0.,1.);
  float shade=(shadows&&!hand)?visibility(p,n):1.;
  float sky=.5+.5*n.y;
  vec3 rim=vec3(.155,.187,.21)*pow(1.-abs(dot(n,v)),3.)*(.27+.73*sky);
  vec3 ambient=vec3(.416,.506,.59)*(.62+.64*sky);
  float spec=pow(max(dot(reflect(v,n),light),0.),hand?27.:13.);
  vec3 sunlit=vec3(1.05,.805,.58)*(diffuse*.84+spec*reflectance*1.14)*shade;
  float ao=hand?1.:.68+.32*smoothstep(0.,1.75,p.y);
  if(kind==1)ao=1.;
  vec3 col=c*(ambient+sunlit)*ao+rim*reflectance*2.+shine+spec*reflectance*shade*.47;
  if(hand)col+=rim*.49+c*.116;
  if(!hand)for(int i=0;i<3;i++){
    vec3 bx=burns[i]-p;
    float intensity=1./(1.+dot(bx,bx)*.37);
    col+=(c+.19)*intensity*vec3(1.85,.56,.07)*(.96+.14*sin(clock*19.+float(i)*13.));
  }
  col+=max(vec3(0.),variation.rgb-1.);
  col+=vec3(1.,.55,.175)*flash*(hand?(.16+.60*smoothstep(.3,.87,p.z)):(.15+.8*max(dot(-v,n),0.))*2.5/(1.+.48*depth*depth));
  if(!hand){
    float fog=1.-exp(-max(depth-3.,0.)*(.0099+depth*.000061));
    col=mix(col,mist(v),fog);
  }
  col=pow(max(vec3(.0),col-.012),vec3(.922));
  frag=vec4(col,opacity);
}`;
