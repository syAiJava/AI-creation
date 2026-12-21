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
const vec3 softKey=normalize(vec3(-.46,.76,-.52));
const vec3 softX=normalize(cross(vec3(0.,1.,0.),softKey));
const vec3 softY=cross(softKey,softX);
vec3 sunlight(vec3 p){
  if(studio||hand){
    vec3 q=hand?p-vec3(.08,-.15,.58):p;
    return vec3(dot(q,softX),dot(q,softY),-dot(q,softKey))/(hand?1.04:.71);
  }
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
layout(location=9) in vec3 weights;
uniform highp sampler2D boneMap;
mat3x4 joint(float index) {
  ivec2 tc=ivec2(int(index)*3,int(origin.x));
  return mat3x4(texelFetch(boneMap,tc,0),texelFetchOffset(boneMap,tc,0,ivec2(1,0)),
                texelFetchOffset(boneMap,tc,0,ivec2(2,0)));
}
out vec3 p,N,tint;
out vec3 materialPoint;
flat out int planeAxis;
out vec4 variation;
out vec2 uv;
flat out int kind;
void main(){
  int surface=int(uvKind.z+.5);
  mat3 basis=mat3(ax,ay,az);
  vec3 local=pos,normal=norm;
  // Opaque instances reuse the otherwise unused opacity value as a
  // motion weight. Shadows follow the same vertices as the colour pass.
  float motion=1.-mul.a;
  if(surface==94||surface==95){
    bool hair=surface==94;
    float t=clamp(-pos.y*(hair?2.12:3.37),0.,1.);
    float delay=clock*(hair?4.8:6.31)-3.7*t+pos.x*3.;
    float w=t*t*(.013+.053*motion);
    local.x+=w*sin(delay);
    local.z+=w*(.46+.52*cos(delay+.8));
    local.y+=w*.32*(1.+sin(delay+1.84));
    surface=hair?37:44;
  }else if(motion>0.){
    if(surface==70||surface==71||surface==73||surface==78||surface==86){
      // The jaw pivots under the ears. Fix the eye line, bridge of the nose
      // and rear skull. Never stretch a hard visor or a cloth face cover.
      float weight=smoothstep(.518,.843,uvKind.y)*smoothstep(.018,.094,-pos.z);
      float angle=motion*weight*(surface==70||surface==86?.123:.206);
      float c=cos(angle),s=sin(angle);
      mat2 hinge=mat2(c,-s,s,c);
      vec2 pivot=vec2(-.019,-.021);
      local.yz=hinge*(pos.yz-pivot)+pivot;
      normal.yz=hinge*norm.yz;
    }else if(surface==74||surface==75||surface==77||surface==80||surface==88||surface==89){
      float ribs=smoothstep(.141,.399,pos.y)*(1.-smoothstep(.413,.518,pos.y));
      local.xz*=1.+.025*motion*ribs;
      local.y+=.003*motion*ribs;
    }
  }
  // Generic attributes default to zero. A one-based joint index selects
  // a skinned vertex. Rigid props require no additional vertex storage.
  bool skinned=weights.x>0.;
  if(skinned){
    mat3x4 m=joint(weights.x-1.);
    if(weights.z>0.){
      mat3x4 m2=joint(weights.y);
      m+=(m2-m)*(weights.z/255.);
    }
    p=vec4(local,1.)*m;
    basis=transpose(mat3(m));
    surface=surface==96?92:surface==59?46:surface==50?42:surface;
  }else if(surface==49||surface==50||surface==59||surface==96){
    // Flex meshes use the hinge axis and the two bone directions. Integrate
    // the interpolated tangent for a smooth elbow/knee in both render passes.
    float h=surface==50?.089:.067;
    float w=clamp(.5+.5*pos.y/h,0.,1.);
    float arc=h*w*w+max(0.,pos.y-h);
    vec3 y=normalize(mix(az,ay,w));
    vec3 z=cross(ax,y);
    basis=mat3(ax,y*length(ax),z);
    p=origin+az*pos.y+(ay-az)*arc+ax*pos.x+z*pos.z;
    surface=surface==96?92:surface==59?46:surface-8;
  }else p=basis*local+origin;
#ifdef DEPTH
  gl_Position=vec4(sunlight(p),1.);
#else
  N=normalize(basis*(normal/max(vec3(.00000001),vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2])))));
  vec3 absN=abs(norm);
  // Keep a single projection across a triangle, even on a rolled edge.
  planeAxis=absN.y>max(absN.x,absN.z)?1:(absN.z>absN.x?2:0);
  materialPoint=pos;
  tint=color; variation=mul; uv=uvKind.xy; kind=surface;
  if(skinned && (surface==74||surface==88||surface==89)) tint*=ax;
  if(skinned||surface>=70||int(uvKind.z+.5)>=94)variation.a=1.;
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
in vec3 materialPoint;
flat in int planeAxis;
vec2 materialUV(){
  return planeAxis==1?materialPoint.xz:planeAxis==2?materialPoint.xy:materialPoint.zy;
}
in vec4 variation;
in vec2 uv;
flat in int kind;
uniform sampler2D materials,actors,signs;
uniform sampler2D armoryMap,districtMap,strainMap,operatorsMap,atelierMap;
uniform sampler2D regaliaMap,mutantMap,etchMap,skylineMap,gearMap;
uniform sampler2DShadow shadow;
uniform bool shadows;
uniform vec3 burns[3];
out vec4 frag;
float visibility(vec3 xyz,vec3 n) {
  bool detail=studio||hand;
  vec3 proj=sunlight(xyz+n*(hand?.00193:studio?.00073:.024))*.5+.5;
  if(max(abs(proj.x-.5),abs(proj.y-.5))>.498)return 1.;
  if(hand)proj.xy*=.5;
  return texture(shadow,proj-vec3(0,0,detail?.00029:.00044));
}
vec3 atlas(sampler2D sheet,vec2 st,int i) {
  vec2 corner=vec2(float(i%2),float(i/2));
  vec2 addr=(corner+.016+.968*fract(st))*.5;
  return textureGrad(sheet,addr,dFdx(st)*.484,dFdy(st)*.484).rgb;
}
vec3 reliefNormal(vec3 n,float relief,float height){
  vec3 dx=dFdx(p),dy=dFdy(p);
  vec3 x=cross(dy,n),y=cross(n,dx);
  float det=dot(dx,x);
  vec3 grad=sign(det)*(dFdx(relief)*x+dFdy(relief)*y);
  // Limit slopes when the view crosses a grazing angle.
  vec3 b=grad*min(height/max(abs(det),.00000001),.38/max(length(grad),.00000001));
  return normalize(n-b);
}
// A shared, prefiltered view of the horizon for wet asphalt and coated metal.
vec3 reflectedSky(vec3 r,float lod){
  vec2 uvSky=vec2(.497+.218*atan(r.x,r.z),.954-1.11*asin(clamp(r.y,-1.,1.)));
  vec3 outside=textureLod(skylineMap,clamp(uvSky,.002,.998),lod).rgb;
  return mix(outside,vec3(.31,.38,.47),smoothstep(.66,.94,r.y));
}
// The inlay and the metal underneath use separate coordinates, so changing a
// panel's outline does not stretch the brushed finish. A slope from the
// filtered artwork picks out the fine ridges as the gun turns in the light.
vec3 weaponSurface(vec3 n,vec3 v,vec3 tintBase,vec2 tex){
  bool inlay=kind>=51&&kind<=54;
  bool foil=kind==55;
  bool varnish=kind==58;
  bool rubber=kind==65;
  bool weave=kind==66;
  float facing=clamp(dot(-v,n),0.,1.);
  vec2 plane=materialUV();
  float t=dot(materialPoint,vec3(5.,9.,14.));
  float sweep=pow(.5+.5*cos(t-clock*3.6),12.);
  if(kind==56||kind==57){
    vec3 core=kind==57?.54+.46*cos(vec3(.45,2.6,4.6)+t*.65-clock*2.1):tintBase;
    float beat=.5+.5*sin(clock*4.85+t);
    return core*(1.22+.21*beat+.58*sweep)+vec3(.18,.21,.24)*(.31*beat+sweep);
  }
  vec2 st=plane*(weave?7.8:rubber?4.2:3.25);
  vec3 layer=atlas(armoryMap,st+vec2(.437,.392),foil?1:rubber?3:weave?2:0);
  vec3 art=vec3(1.);
  if(inlay)art=atlas(regaliaMap,tex,kind-51);
  float grain=dot(layer,vec3(.25,.63,.12));
  float metal=foil?1.:weave?.25:rubber?.035:varnish?.5:.82;
  float gilded=foil?1.:inlay?smoothstep(.035,.27,art.r-art.b)*smoothstep(.18,.6,art.g):0.;
  float rough=rubber?.77:weave?.49:varnish?.23:foil?.29:inlay?.38:.43;
  float scoring=clamp((grain-(foil?.71:.23))*(weave?2.:4.),-.37,.63);
  rough=clamp(rough-.16*scoring,.12,.85);
  vec3 baseColor=tintBase;
  if(inlay){
    baseColor*=art*1.08;
    metal=.49+.44*gilded;
  }else if(foil){
    baseColor=mix(vec3(.91,.554,.18),tintBase,.27);
  }
  baseColor*=1.+scoring*(weave?.92:rubber?.67:.4);
  float relief=dot(art,vec3(.23,.66,.11))*(inlay?.64:0.)+scoring*(rubber?.62:weave?.39:.19);
  n=reliefNormal(n,relief,.00137);
  vec3 r=reflect(v,n);
  if(hand)r=camX*r.x+camY*r.y+camZ*r.z;
  float horizon=smoothstep(-.25,.32,r.y);
  float rim=pow(1.-facing,4.);
  // Large soft lights and a broken horizon. On inspection the warm streak
  // runs across the bevels, while the recessed faces remain dark.
  float a=r.y+.31*r.x-.15*r.z+.08*sin(t*1.6);
  float w=.047+.17*rough;
  float strip=.85*exp(-abs(a-.45)/w)+.6*exp(-abs(r.y-.19*r.x+.17)/(.83*w));
  float beam=pow(max(0.,dot(r,normalize(vec3(.45,.21,.87)))),18.-rough*12.);
  vec3 sky=mix(vec3(.048,.042,.057),vec3(.31,.432,.573),horizon);
  vec3 softbox=vec3(.88,.948,1.)*strip+.86*vec3(.98,.66,.33)*beam;
  if(!studio&&!rubber&&!weave){
    // The coating picks up a soft strip of the actual sunset panorama.
    // Use existing mip levels, so highlights do not shimmer during recoil.
    vec3 outside=reflectedSky(r,3.5+rough*4.);
    sky=mix(sky,outside,.55*horizon*(1.-rough));
  }
  vec3 env=sky+softbox*(1.15-.78*rough);
  float aspect=0.5+0.5*n.y;
  vec3 key=studio||hand?softKey:sun;
  float shade=shadows?visibility(p,n):1.;
  float direct=clamp(dot(n,key),0.,1.)*shade;
  vec3 light=mix(vec3(.43,.49,.58),vec3(.77,.84,.94),aspect)+vec3(.59,.497,.374)*direct;
  if(hand)light+=vec3(.045,.045,.056);
  vec3 F0=mix(vec3(.043),baseColor*baseColor,metal);
  vec3 fresnel=mix(F0,vec3(1.-.57*rough),rim);
  vec3 f=mix(vec3(.96),baseColor,.56*metal);
  vec3 lit=baseColor*light*(1.-.16*metal);
  lit+=fresnel*env*(.86-.31*rough);
  lit+=f*(1.-rough)*(.1+.31*metal)*softbox;
  float extra=pow(max(0.,dot(key,reflect(v,n))),mix(122.,9.,rough*rough));
  lit+=mix(vec3(.91,.951,1.),vec3(1.,.827,.489),gilded)*(.61*extra*shade+.105*rim)*(1.-rough);
  lit*=.77+.23*shade;
  if(foil)lit+=vec3(.29,.16,.037)*(.48*strip+.36*sweep+.28);
  if(inlay){
    vec3 glow=kind==51?vec3(1.,.125,.018):kind==52?vec3(1.,.63,.17):kind==53?vec3(.03,.76,1.):vec3(.68,.15,1.);
    float enamel=kind==51?art.r-art.g*.87:kind==52?art.r*art.g:kind==53?art.b-art.r*.89:art.b-art.g*.45;
    vec2 spot=tex-(kind==51?vec2(.218,.411):kind==52?vec2(.373,.253):kind==53?vec2(.252,.356):vec2(-.5));
    float jewel=exp(-dot(spot,spot)*470.);
    lit+=glow*(.39*smoothstep(.3,.81,enamel)*(.47+sweep)+jewel*(.53+.33*sin(clock*3.4)));
    lit+=art*(.14+.18*gilded*strip+.08*sweep);
  }
  if(varnish)lit+=baseColor*(.085+.1*sweep);
  if(!rubber&&!weave){
    float chip=clamp((grain-(foil?.82:.39))*3.,0.,1.);
    lit+=vec3(.4,.44,.49)*chip*(.26+.53*strip);
  }
  float high=max(max(lit.r,lit.g),lit.b);
  return lit/(1.+.69*max(high-.842,0.));
}
// Head and breastplate maps use their own UV charts. The lower four
// panels of the tall sheet wrap around sleeves, horns and limbs. Keep
// derivatives continuous across the seam and leave space for coarse mips.
vec3 creatureTex(int tile,vec2 st) {
  if(tile>=20)return atlas(gearMap,clamp(st,.002,.998),tile-20);
  if(tile>=4&&tile<=7)return atlas(strainMap,st,tile-4);
  bool actor=tile<4||tile>=16;
  tile=tile<4?tile:tile>=16?tile-12:tile-8;
  vec2 cell=vec2(float(tile%2),float(tile/2));
  vec2 stepUV=vec2(.5,.25);
  vec2 addr=(cell+.017+.966*st)*stepUV;
  vec2 dx=dFdx(st)*stepUV*.966,dy=dFdy(st)*stepUV*.966;
  return actor?textureGrad(actors,addr,dx,dy).rgb:textureGrad(mutantMap,addr,dx,dy).rgb;
}
float spot(vec2 a,vec2 radius){
  vec2 w=a/radius;
  return exp(-dot(w,w));
}
vec3 creatureSurface(vec3 n,vec3 v,vec3 baseColor,float depth){
  int artwork=kind-70;
  bool kit=artwork>=20;
  int tile=kit?(artwork==21?14:artwork==23?15:13):artwork>=18?4:artwork>=16?0:artwork;
  vec2 uv0=clamp(uv,.001,.999);
  bool hunt=tile==9;
  bool mask=tile==2;
  bool armor=mask||tile==6||tile==14;
  bool volcanic=tile==8||tile==10;
  bool venom=tile==3||tile==7;
  bool shell=tile==11||tile==15||venom||volcanic;
  bool cloth=tile==13||tile==4||tile==5;
  if(hunt&&uv.y<.041)uv0.y=.041+.39*(.041-uv.y);
  vec3 alb=creatureTex(artwork,uv0);
  if(tile<4||tile==8){
    vec2 extra=.5+vec2(materialPoint.x*2.52+materialPoint.z*.52,materialPoint.z*2.17+materialPoint.y*1.05);
    extra=clamp(extra,.008,.992);
    vec3 skin=creatureTex(artwork==17?13:mask?14:tile==0?12:15,extra);
    skin*=mask?vec3(.91,.84,.75):tile==0?vec3(.914,.917,.925):venom?vec3(.41,.63,.65):volcanic?vec3(.41,.35,.43):vec3(.94,.446,.394);
    if(artwork==16)skin*=vec3(.53,.66,.99);
    if(artwork==17)skin*=vec3(.37,.39,.43);
    float blend=max(smoothstep(.406,.52,abs(uv.x-.5)),1.-smoothstep(.005,.094,uv.y));
    alb=mix(alb,skin,blend);
  }
  if((tile>=4&&tile<=7)||tile==10){
    vec2 wrap=vec2(.5+.476*sin((uv.x-.5)*2.67),clamp(uv.y*.88+.063,.013,.997));
    vec3 back=creatureTex(cloth?13:armor?14:15,wrap);
    back*=tile==4?vec3(.86,.84,.82):tile==5?vec3(1.53,.683,.229):tile==6?vec3(.69,.705,.78):tile==7?vec3(.344,.607,.68):vec3(.363,.288,.351);
    if(artwork==18)back*=vec3(.38,.48,.66);
    if(artwork==19)back*=vec3(.66,.691,.56);
    float edge=smoothstep(.42,.551,abs(uv.x-.5));
    alb=mix(alb,back,edge);
  }
  float near=1.-smoothstep(3.,11.,depth);
  // Keep the fine weave separate from large painted folds. The low-pass
  // sample follows the UV chart, so the fibres stay fixed as the joint bends.
  float detail=0.;
  if(kit){
    vec2 tileOrigin=vec2(float(artwork%2),float((artwork-20)/2));
    vec2 address=(tileOrigin+.023+clamp(uv0,.001,.999)*.954)*.5;
    vec3 low=textureLod(gearMap,address,3.25).rgb;
    detail=clamp(dot(alb-low,vec3(.244,.66,.096)),-.164,.193)*near;
    alb=alb*(artwork==20?1.32:artwork==21?1.14:artwork==22?1.03:1.26)+detail*.32;
  }
  float grain=dot(alb,vec3(.25,.62,.13));

  if(hunt){
    // Blend through the ears into the back of the skull, never across the eyes.
    float fade=smoothstep(.405,.51,abs(uv.x-.5));
    alb=mix(alb,vec3(.751,.636,.785),fade);
  }
  float metallic=smoothstep(.03,.26,alb.r-alb.b)*smoothstep(.19,.52,grain);
  float relief=cloth?.0062:armor?.005:shell?.0048:hunt?.00032:.0023;
  n=reliefNormal(n,grain+detail*(cloth?.53:1.04),relief*near);
  bool skin=tile==0||tile==1||tile==12||hunt;
  float shade=shadows?visibility(p,n):1.;
  float incidence=clamp(dot(-v,n),0.,1.);
  float edge=pow(1.-incidence,3.);
  vec3 reflection=reflect(v,n);
  vec3 key=normalize(vec3(-.56,.67,-.54));
  vec3 fill=normalize(vec3(.78,.44,-.37));
  float bounce=smoothstep(-.69,.97,dot(n,key));
  float day=clamp(dot(n,sun),0.,1.)*shade;
  float sky=.5+.5*n.y;
  vec3 light=mix(vec3(.41,.421,.502),vec3(.68,.731,.838),sky);
  light+=vec3(.48,.407,.354)*bounce+vec3(.63,.468,.285)*day;
  float ao=.84+.16*smoothstep(.04,1.4,p.y);
  float gloss=cloth?.12:armor?.7+.13*metallic:shell?.54:hunt?.29:.215;
  float strength=clamp(.82+grain*.45,.82,1.23);
  vec3 warm=vec3(1.,.691,.378);
  vec3 cool=vec3(.583,.817,1.);
  // A warm transmission edge on skin, a broad sky reflection on plates,
  // and a grazing fabric sheen. Crevices retain their colour in backlight.
  float rim=pow(1.-incidence,2.4)*smoothstep(-.41,.66,dot(n,sun));
  if(skin){
    light+=vec3(.18,.096,.059)*rim+.057*vec3(1.,.743,.64)*bounce;
    gloss+=.097*smoothstep(.19,.58,grain);
  }
  vec3 color=alb*baseColor*(hunt?1.12:armor?1.24:1.09)*light;
  if(kit){
    color*=1.+min(0.,detail)*.91;
    gloss=clamp(gloss+detail*(armor?.97:.43),.06,.92);
  }
  if(cloth)color+=mix(vec3(.51,.68,.89),warm,day)*pow(1.-incidence,4.)*.116;
  if(armor||shell){
    float edgeWear=smoothstep(.26,.72,grain+.81*detail);
    color+=cool*(.025+.119*edgeWear)*bounce;
  }
  vec3 sheen=vec3(1.,.888,.792)*pow(max(0.,dot(reflection,key)),16.+36.*gloss)*.29;
  sheen+=cool*pow(max(0.,dot(reflection,fill)),26.)*.19;
  sheen+=warm*shade*pow(max(0.,dot(reflection,sun)),25.+24.*gloss)*.87;
  if(armor||shell){
    float roll=reflection.y+.24*reflection.x-.12*reflection.z;
    vec3 env=mix(vec3(.044,.056,.088),vec3(.207,.314,.442),smoothstep(-.14,.75,roll));
    env+=cool*exp(-abs(roll-.44)*14.)*.23;
    vec3 coat=armor?mix(vec3(.82,.94,1.),vec3(1.,.663,.295),metallic):mix(cool,vec3(1.),.47);
    sheen+=coat*env*(.29+.54*edge);
    if(armor)sheen*=coat;
  }
  color+=sheen*gloss*strength*smoothstep(.009,.17,grain);
  color+=edge*mix(cool,warm,clamp(.4+n.x*.7,0.,1.))*(.10+.11*day+.17*gloss);
  color+=rim*vec3(1.,.624,.316)*(.17+.22*gloss)*shade;
  if(artwork==23){
    float fissure=smoothstep(.093,.34,alb.r-alb.b)*smoothstep(.344,.71,alb.r);
    color+=vec3(1.,.245,.036)*fissure*(.75+.24*sin(6.*clock-p.y*3.2));
  }
  if(artwork==21)color+=vec3(.676,.263,.044)*smoothstep(.15,.5,alb.r-alb.b);
  color*=ao;
  // Local emission follows the pigments. Retain the eyelids, dark pupils
  // and veins over the luminous core instead of overlaying opaque sprites.
  vec3 hot=vec3(1.,.285,.033);
  vec3 green=vec3(.68,1.,.055);
  float beat=.92+.08*sin(4.9*clock+p.y*2.);
  if(tile<4||tile==8||hunt){
    vec2 pupil=tile==3?vec2(.255,.195):tile==2?vec2(.234,.213):
      tile==8?vec2(.264,.263):hunt?vec2(.266,.265):vec2(.236,.249);
    vec2 off=vec2(abs(uv0.x-.5),uv0.y)-pupil;
    vec3 fire=artwork==16?vec3(.30,.69,1.):hunt?vec3(1.,.101,.415):venom?green:hot;
    float iris=spot(off,mask?vec2(.145,.059):vec2(.072,.052));
    float chroma=artwork==16?alb.b-alb.r:venom?alb.g-alb.b:hunt?alb.r-alb.g:alb.r-alb.b;
    float pigment=smoothstep(.063,.31,chroma);
    color+=fire*beat*iris*(.17+pigment*(mask?1.19:1.13));
    color+=alb*iris*.23;
  }
  if(volcanic){
    float ember=smoothstep(.19,.60,alb.r-alb.b)*smoothstep(.395,.893,alb.r);
    color+=vec3(1.,.251,.018)*ember*(.46+.37*beat);
  }
  if(venom){
    float acid=smoothstep(.212,.61,alb.g-alb.b)*smoothstep(.32,.77,alb.g);
    color+=green*acid*beat*.73;
  }
  if(tile==6)color+=hot*smoothstep(.39,.77,alb.r-alb.b)*.91;
  if(tile==11)color+=vec3(1.,.116,.62)*smoothstep(.22,.57,alb.r-alb.g)*beat*.63;
  float peak=max(color.r,max(color.g,color.b));
  return color/(1.+.62*max(peak-.9,0.));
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
  if(kind==67) {
    float ink=texture(etchMap,uv).a;
    if(ink<.38)discard;
    frag=vec4(c*(.45+.54*ink),1.);return;
  }
  if(kind==47) {
    vec2 q=uv*2.-1.;
    float r=length(q)*(.82+.41*noiseAt(uv*.53));
    float rim=smoothstep(.43,.49,r)*(1.-smoothstep(.51,.69,r));
    vec3 s=mix(vec3(.028,.024,.027),vec3(.55,.483,.406),rim*max(0.,.65-q.y));
    frag=vec4(s,opacity*(1.-smoothstep(.59,1.,r)));return;
  }
  if(kind==48||kind==68){
    vec2 q=uv*2.-1.;
    float radius=kind==68?length(q):max(abs(q.y),abs(q.x));
    if(radius>1.)discard;
    // The anti-reflective coating is strongest at grazing angles. In ADS,
    // keep the centre transparent and move the highlights to the perimeter.
    float angle=1.-abs(dot(v,n));
    vec3 dir=reflect(v,n);
    float x=dot(dir,vec3(.71,.47,.22));
    float band=q.y+.44*q.x+.14*dot(q,q)-.65*x;
    float edge=smoothstep(.47,1.,radius);
    float glint=exp(-abs(band-.96)*16.)+.5*exp(-abs(band+.76)*22.);
    float sheen=clamp(.05+.78*angle+edge*(.17+glint*.46),.0,.83);
    vec3 coat=mix(vec3(.07,.38,.46),vec3(.33,.16,.69),smoothstep(-.7,.86,band));
    coat+=mix(vec3(.09,.39,.47),vec3(.48,.74,.88),edge)*glint;
    coat+=vec3(.18,.36,.44)*smoothstep(.87,1.,radius);
    frag=vec4(coat,opacity*sheen);return;
  }
  if((kind>=51&&kind<=58)||(kind>=64&&kind<=66)){
    vec3 lit=weaponSurface(n,v,c,clamp(uv,.001,.999));
    lit+=max(vec3(0.),variation.rgb-1.);
    lit+=vec3(1.,.57,.26)*flash*(hand?(.07+.58*smoothstep(.36,.92,p.z)):.47/(1.+.3*depth*depth));
    if(!hand&&!studio)lit=mix(lit,mist(v),1.-exp(-max(depth-3.,0.)*.009));
    frag=vec4(max(vec3(0.),lit),opacity);
    return;
  }
  vec3 col;
  if(kind>=70)col=creatureSurface(n,v,c,depth);
  else {
    vec2 plane=materialUV();
    vec3 shine=vec3(0.);
    float reflectance=.025;
    if((kind>=1&&kind<=4)||kind==20||kind==69){
      int tile=(kind==20||kind==69)?2:kind-1;
      float scale=tile==0?.176:(tile==1?.23:(tile==2?.64:1.8));
      vec2 st=plane*scale*(hand?2.5:1.);
      vec3 m=atlas(materials,st,tile);
      float grain=dot(m,vec3(.3,.5,.2));
      if(tile==0){
        float wet=noiseAt(plane*.039);
        float grit=noiseAt(plane*vec2(.27,.64));
        float puddle=smoothstep(.552,.684,wet+.112*grain+(grit-.5)*.086);
        c*=mix(m*1.68,vec3(.141,.17,.2)+m*.32,puddle);
        n=reliefNormal(n,grain+.15*grit,mix(.019,.0018,puddle));
        vec3 refl=reflect(v,n);
        reflectance=.063+puddle*.28;
        vec3 env=mist(refl)*.21;
        if(shadows){
          vec3 sunsetSky=reflectedSky(refl,2.6+1.4*(1.-puddle));
          env=env*.48+sunsetSky*.32;
        }
        float streak=pow(max(0.,dot(refl,lightDir)),119.);
        shine=(env+sunset*1.04*streak)*puddle*(1.-abs(v.y));
      }else if(tile==1){
        c*=m*1.65;
        if(shadows)n=reliefNormal(n,grain,.009);
      }else if(kind==69){
        // Heat darkening along the sill and chipped paint expose bare steel.
        float scab=noiseAt(plane*.65)+grain*.61;
        float rust=smoothstep(.63,.782,scab);
        float soot=smoothstep(.19,.98,p.y+grain*.2);
        c=mix(c*(.64+m*2.31),m*vec3(1.31,.84,.49),rust)*(.54+.46*soot);
        n=reliefNormal(n,grain,.005);
        reflectance=.34-.2*rust;
        vec3 refl=reflect(v,n);
        shine=reflectedSky(refl,4.4)*reflectance*(.17+pow(1.-abs(dot(v,n)),3.));
      }
      else if(tile==2){
        c*=.44+m*2.14;
        reflectance=kind==20?.61:.24;
      }else c*=.29+m*2.27;
    }else if(kind==9){
      vec4 s=texture(signs,uv);
      if(s.a<.45) discard;
      c*=s.rgb;
    }else if(kind==14){
      c*=vec3(.65,.87,.99)+noiseAt(plane*.15)*.37;
      reflectance=.85;
      vec3 ray=reflect(v,n);
      shine=mix(vec3(.039,.069,.093),mist(ray)*.33,smoothstep(0.,1.,abs(v.y)));
      if(shadows)shine+=reflectedSky(ray,3.55)*(.081+.201*max(0.,ray.y));
    }
    vec2 tex=clamp(uv,.001,.999);
    float facing=max(0.,dot(-v,n));
    float edge=pow(1.-facing,2.8);
    if(kind==21||kind==23){
      vec3 enamel=atlas(armoryMap,plane*vec2(5.3,6.),kind-21);
      c*=.32+enamel*1.93;
      reflectance=kind==23?.13:.42;
      vec3 rv=reflect(v,n);
      shine=vec3(.31,.4,.54)*smoothstep(.08,.65,rv.y)*.23+edge*vec3(.11,.15,.19);
    }else if(kind>=25&&kind<=28){
      c*=atlas(districtMap,tex,kind-25)*(kind==27?1.56:1.27);
      reflectance=kind==26?.32:.06;
      if(kind==26)shine+=vec3(.065,.123,.171)*edge;
    }else if(kind>=33&&kind<=36){
      vec3 face=atlas(operatorsMap,tex,kind-33);
      if(kind==33||kind==34){
        float fade=smoothstep(.41,.518,abs(uv.x-.5));
        face=mix(face,(kind==34?vec3(1.,.854,.793):vec3(.99,.81,.736)),fade);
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
    col=c*(ambient+sunlit)*ao+rim*reflectance*2.+shine+spec*reflectance*shade*.47;
    if(hand){
      col+=rim*.37+c*.093;
      float high=max(max(col.r,col.g),col.b);
      col/=1.+max(0.,high-.77)*.51;
    }
    bool skin=kind==41||kind==33||kind==34;
    if(kind==46){
      // Cool skylight, warm transmitted rim and feathering at the wrists.
      vec3 key=normalize(vec3(-.44,.64,-.67));
      float soft=smoothstep(-.59,1.,dot(key,n));
      float grain=noiseAt(uv*vec2(1.8,3.1));
      float filigree=smoothstep(.78,.98,grain)*.068;
      vec3 satin=mix(vec3(.387,.351,.482),vec3(.927,.828,.949),soft);
      col=c*satin*(.972+.056*grain)+vec3(.51,.183,.617)*edge*.34;
      col+=vec3(.301,.126,.196)*diffuse*shade+vec3(.804,.235,.561)*filigree;
    }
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
  }
  if(!hand&&!studio)for(int i=0;i<3;i++){
    vec3 bx=burns[i]-p;
    float intensity=1./(1.+dot(bx,bx)*.37);
    col+=(c+.14)*intensity*vec3(1.31,.39,.052)*(.96+.14*sin(clock*19.+float(i)*13.));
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
