// Single-pass forward shading, with a directional depth map for cover,
// limbs and debris. All surfaces share a small number of texture atlases.
const shaderHead = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DShadow;
uniform vec3 eye,camX,camY,camZ;
uniform vec2 lens;
uniform float clock, flash, focus;
uniform bool hand,studio;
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
  int surface=int(uvKind.z+.5);
  mat3 basis=mat3(ax,ay,az);
  if(surface==49||surface==50){
    // Flex meshes use the hinge axis and the two bone directions. Integrate
    // the interpolated tangent for a smooth elbow/knee in both render passes.
    float h=surface==49?.067:.089;
    float w=clamp(.5+.5*pos.y/h,0.,1.);
    float arc=h*w*w+max(0.,pos.y-h);
    vec3 y=normalize(mix(az,ay,w));
    vec3 z=cross(ax,y);
    basis=mat3(ax,y*length(ax),z);
    p=origin+az*pos.y+(ay-az)*arc+ax*pos.x+z*pos.z;
    surface-=8;
  }else p=basis*pos+origin;
#ifdef DEPTH
  gl_Position=vec4(sunlight(p),1.);
#else
  N=normalize(basis*(norm/max(vec3(.00000001),vec3(dot(ax,ax),dot(ay,ay),dot(az,az)))));
  vec3 absN=abs(norm);
  materialUV=absN.y>max(absN.x,absN.z)?pos.xz:(absN.z>absN.x?pos.xy:pos.zy);
  tint=color; variation=mul; uv=uvKind.xy; kind=surface;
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
uniform sampler2D skylineMap;
in vec3 ray;
out vec4 frag;
void main(){
  vec3 r=normalize(ray);
  if(studio){
    vec2 st=r.xy/max(r.z,.1);
    float halo=exp(-dot(st,st)*4.6);
    vec3 wall=mix(vec3(.025,.043,.063),vec3(.27,.355,.397),halo);
    wall+=vec3(.17,.109,.055)*pow(max(0.,st.x+.13),2.)*exp(-st.y*st.y*6.);
    wall+=.036*(noiseAt(st*vec2(1.24,.92)+clock*.007)-.5);
    // Recessed steel plates and two diffused light strips in the ready room.
    float panel=abs(st.x-.045*st.y);
    float cut=abs(panel-.286);
    wall*=1.-.26*smoothstep(.0,.013,panel-.282);
    wall+=vec3(.11,.182,.214)*exp(-cut*90.);
    wall+=vec3(.13,.19,.203)*exp(-cut*530.);
    wall*=1.-.29*exp(-abs(panel-.327)*220.);
    wall+=vec3(.13,.2,.215)*exp(-abs(st.y+.253)*38.);
    frag=vec4(wall,1.);return;
  }
  // Panorama fills the northern vista. Blend to dusk behind the player so
  // the two ends of the sky meet without a second sun or a vertical seam.
  float angle=atan(r.x,r.z);
  float altitude=asin(clamp(r.y,-1.,1.));
  float cloud=noiseAt(r.xz/(max(r.y,.0)+.21)*.27+vec2(clock*.002,0.));
  float u=angle*.218+.497+(cloud-.5)*.007;
  float l=.954-altitude*1.11+(cloud-.5)*.008;
  vec3 city=texture(skylineMap,clamp(vec2(u,l),.002,.998)).rgb;
  vec3 dusk=mix(vec3(.49,.565,.62),vec3(.044,.109,.165),smoothstep(.0,.86,r.y))*(.67+.58*cloud);
  vec3 col=mix(city*1.06,dusk,max(smoothstep(1.78,2.29,abs(angle)),smoothstep(.69,.88,altitude)));
  col=mix(mist(r),col,smoothstep(-.025,.083,r.y));
  float sunDot=max(dot(r,lightDir),0.);
  col+=sunset*(.12*pow(sunDot,32.)+.28*pow(sunDot,680.));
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
uniform sampler2D armoryMap,districtMap,strainMap,operatorsMap,atelierMap;
uniform sampler2D regaliaMap,mutantMap;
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
  if(kind==47) {
    vec2 q=uv*2.-1.;
    float r=length(q)*(.82+.41*noiseAt(uv*.53));
    float rim=smoothstep(.43,.49,r)*(1.-smoothstep(.51,.69,r));
    vec3 s=mix(vec3(.028,.024,.027),vec3(.55,.483,.406),rim*max(0.,.65-q.y));
    frag=vec4(s,opacity*(1.-smoothstep(.59,1.,r)));return;
  }
  if(kind==48){
    vec2 q=uv*2.-1.;float r=dot(q,q);
    float tint=.085+r*.13+smoothstep(1.,1.24,q.x+q.y)*.22;
    frag=vec4(mix(vec3(.1,.334,.41),vec3(.56,.833,.93),smoothstep(.4,1.3,q.y+q.x)),opacity*tint);return;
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
  vec2 tex=clamp(uv,.001,.999);
  float facing=max(0.,dot(-v,n));
  float edge=pow(1.-facing,2.8);
  if(kind>=51&&kind<=58){
    // Contrast stripes simulate the reflected sky and floor on polished
    // facets. The light sweep is evaluated in model space and follows recoil.
    vec3 refl=reflect(v,n);
    float h=refl.y+.23*refl.x;
    float stripe=exp(-abs(h-.18)*14.)+.67*exp(-abs(h+.61)*22.);
    float sweep=pow(.5+.5*sin(plane.x*13.+plane.y*12.-clock*3.8),11.);
    vec3 warm=vec3(1.,.7,.235);
    if(kind<=54){
      vec3 art=atlas(regaliaMap,tex,kind-51);
      float foil=smoothstep(.45,.88,art.r)*smoothstep(.19,.76,art.g);
      c*=art*.98;
      shine+=art*(.18+.13*edge+.15*sweep)+warm*foil*(stripe*.39+.25*sweep);
      if(kind==53)shine+=vec3(.02,.45,1.)*smoothstep(.64,.99,art.b-art.r*.59)*(.58+.53*sweep);
      if(kind==51)shine+=vec3(1.,.075,.015)*smoothstep(.47,.97,art.r-art.g*.71)*(.4+.39*sweep);
      reflectance=.19+foil*.33;
    }else if(kind==55){
      vec3 gold=atlas(regaliaMap,plane*4.31,3);
      float b=h+.17*sin(plane.x*43.+plane.y*27.)+.114*(gold.g-.57);
      float band=smoothstep(-.28,.04,b)*.66+.41*exp(-abs(b+.48)*9.);
      float sheen=exp(-abs(b-.163)*18.)+.76*exp(-abs(b+.423)*22.);
      c*=mix(vec3(.461,.298,.134),vec3(1.03,.89,.68),band)*(.89+.26*gold.g);
      shine+=warm*(.08+.18*edge+.13*sweep)+vec3(1.,.884,.53)*(.64*sheen+.316*stripe+.147*max(0.,b));
      reflectance=.58;
    }else if(kind==58){
      c*=.66+.29*noiseAt(plane*6.)+.21*noiseAt(plane*vec2(10.,87.));
      shine+=c*(.154+.27*sweep)+vec3(.61,.78,.98)*(.261*stripe+.136*edge);
      reflectance=.56;
    }else{
      float beat=.57+.43*sin(clock*5.2+plane.x*21.);
      vec3 light=c;
      if(kind==57)light=.54+.46*cos(vec3(0.,2.1,4.2)+plane.x*10.-clock*2.7);
      c=light*.5;
      shine=light*(.97+.26*beat+.45*sweep)+vec3(.19,.23,.31)*sweep;
    }
  }else if(kind>=60&&kind<=63){
    vec3 hide=atlas(mutantMap,kind==63?plane*2.32:tex,kind-60);
    c*=hide*(kind==63?1.29:1.43);
    vec3 fire=kind==61?vec3(.52,1.,.034):vec3(1.,.227,.041);
    float heat=kind==61?hide.g-hide.r*.48:hide.r-hide.b*.85;
    shine+=fire*smoothstep(.28,.74,heat)*(.58+.32*sin(clock*4.7+1.2*p.y));
    reflectance=kind==60?.061:.19;
    if(kind<63){
      vec2 q=(abs(tex-vec2(.5,.283))-vec2(.216,0.))*vec2(1.,1.5);
      float eyeLight=exp(-dot(q,q)*200.);
      shine+=fire*eyeLight*(.82+.18*sin(clock*5.));
    }
  }else if(kind>=21&&kind<=24){
    vec2 st=(kind==21||kind==23)?plane*vec2(5.3,6.):tex;
    vec3 enamel=atlas(armoryMap,st,kind-21);
    if(kind==21||kind==23)c*=.32+enamel*1.93;
    else c*=enamel*1.11;
    reflectance=kind==23?.13:.42;
    if(kind==24&&tint.g<.8){
      float luma=dot(enamel,vec3(.25,.6,.15));
      enamel=mix(vec3(.23,.071,.022),vec3(1.,.72,.29),luma);
      c=enamel;
    }
    vec3 rv=reflect(v,n);
    shine=vec3(.31,.4,.54)*smoothstep(.08,.65,rv.y)*.23+edge*vec3(.11,.15,.19);
    if(kind==22||kind==24) shine+=enamel*vec3(.21,.18,.16);
  }else if(kind>=25&&kind<=28){
    c*=atlas(districtMap,tex,kind-25)*(kind==27?1.56:1.27);
    reflectance=kind==26?.32:.06;
    if(kind==26)shine+=vec3(.065,.123,.171)*edge;
  }else if(kind>=29&&kind<=32){
    vec3 beast=atlas(strainMap,tex,kind-29);
    c*=beast*1.45;
    shine+=smoothstep(.58,.98,beast.r)*vec3(1.,.27,.04)*(.56-beast.g*.36);
    reflectance=kind==31?.09:.175;
  }else if((kind>=33&&kind<=36)||kind==46){
    vec3 face=atlas(operatorsMap,tex,kind==46?1:kind-33);
    if(kind==46){
      face=mix(vec3(.113,.019,.187),vec3(.855,.79,.954),dot(face,vec3(.33,.45,.22)));
      vec2 eyes=(abs(tex-vec2(.5,.247))-vec2(.253,0.))*vec2(1.,2.2);
      float glow=exp(-dot(eyes,eyes)*230.);
      shine+=vec3(.83,.044,.29)*glow;
    }
    if(kind==33||kind==34||kind==46){
      float fade=smoothstep(.41,.518,abs(uv.x-.5));
      face=mix(face,kind==46?vec3(.78,.66,.84):(kind==34?vec3(1.,.854,.793):vec3(.99,.81,.736)),fade);
    }
    c*=face*(kind==35||kind==36?1.22:1.);
    reflectance=kind==35||kind==36?.12:.036;
  }else if(kind==37){
    float hair=atlas(atelierMap,vec2(uv.x,tex.y),0).r;
    c*=.51+hair*1.25;
    float band=1.-abs(n.y+.2*v.y-.34);
    shine+=(pow(max(0.,band),10.)*.26+.24*edge)*(.13+hair)*vec3(.72,.84,1.);
    reflectance=.07;
  }else if(kind==38||kind==44){
    vec3 silk=atlas(atelierMap,tex,1);
    c*=kind==38?silk*1.28:mix(vec3(.28,.48,.76),vec3(.81,.94,1.),smoothstep(.044,.4,silk.r-.34*silk.g));
    reflectance=.24;
    shine+=c*.06;
  }else if(kind==39){
    float net=atlas(atelierMap,vec2(uv.x,tex.y),2).r;
    c*=.15+net*1.32;reflectance=.07;
  }else if(kind==40){
    vec3 scales=atlas(atelierMap,tex,3);
    c*=scales*1.45;
    shine+=vec3(1.,.1,.67)*smoothstep(.33,.76,scales.r)*(.7+.3*sin(clock*6.));
    reflectance=.24;
  }else if(kind==42){
    float sheen=pow(facing,1.2);
    c*=mix(vec3(.14,.15,.21),vec3(.54,.47,.47),sheen);
    c*=.94+.12*noiseAt(plane*4.8);
    reflectance=.087;
  }else if(kind==43||kind==45){
    reflectance=kind==43?.46:.115;
    c*=kind==43?(hand?.86:1.13):.78+.47*noiseAt(plane*6.);
    shine+=c*(kind==43?.13:.045);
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
  if(hand){
    col+=rim*.37+c*.093;
    float high=max(max(col.r,col.g),col.b);
    col/=1.+max(0.,high-.77)*.51;
  }
  bool skin=kind==41||kind==33||kind==34||kind==46;
  if(skin||studio){
    vec3 key=normalize(vec3(-.44,.69,-.58));
    float warm=smoothstep(-.65,1.,dot(key,n));
    float cool=smoothstep(-.1,1.,dot(normalize(vec3(.83,.13,.52)),n));
    float gloss=pow(max(0.,dot(reflect(v,n),key)),21.);
    vec3 wrap=vec3(.46,.535,.66)+vec3(.62,.527,.443)*warm;
    vec3 outer=vec3(.35,.619,.895)*edge*cool+vec3(.94,.45,.168)*edge*max(0.,-n.x);
    if(studio) {
      if(kind==41)wrap*=vec3(.909,.872,.857);
      if(kind==33||kind==34)wrap*=vec3(1.095,1.076,1.046);
      col=c*wrap*(skin?1.:.95)+outer*(skin?.6:.84)+shine;
      col+=gloss*(skin?.039:reflectance*.65)*vec3(1.,.94,.85);
      if(kind==0||kind==21)col*=.83+.17*smoothstep(0.,1.,p.y);
    }else{
      vec3 soft=vec3(.68,.686,.73)+vec3(.43,.322,.25)*diffuse*shade;
      col=c*soft+rim*.38+shine+.051*spec*shade;
    }
  }
  if(!hand&&!studio)for(int i=0;i<3;i++){
    vec3 bx=burns[i]-p;
    float intensity=1./(1.+dot(bx,bx)*.37);
    col+=(c+.14)*intensity*vec3(1.31,.39,.052)*(.96+.14*sin(clock*19.+float(i)*13.));
  }
  if(studio&&kind>=51&&kind<=58){
    float peak=max(col.r,max(col.g,col.b));
    col/=1.+.56*max(peak-.84,0.);
  }
  col+=max(vec3(0.),variation.rgb-1.);
  col+=vec3(1.,.55,.175)*flash*(hand?(.16+.60*smoothstep(.3,.87,p.z)):(.15+.8*max(dot(-v,n),0.))*2.5/(1.+.48*depth*depth));
  if(!hand&&!studio){
    float fog=1.-exp(-max(depth-3.,0.)*(.0085+depth*.000052));
    col=mix(col,mist(v),fog);
  }
  col=pow(max(vec3(.0),col-.012),vec3(.922));
  frag=vec4(col,opacity);
}`;
