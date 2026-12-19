import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const $=s=>document.getElementById(s), V=(...a)=>new T.Vector3(...a), {sin,cos,sqrt,abs,min,max,exp,PI,atan2}=Math, TAU=2*PI;
let seed=413;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const range=(a,b)=>a+(b-a)*rand(),clamp=(x,l=0,h=1)=>max(l,min(x,h)),lerp=(x,y,t)=>x+(y-x)*t, damp=(x,y,k,t)=>lerp(x,y,1-exp(-k*t));
if(!$('game').getContext('webgl2',{antialias:true,powerPreference:'high-performance'})){
 $('go').hidden=true;$('keys').hidden=true;$('message').hidden=false;
 $('message').textContent='Open in a WebGL 2 browser with hardware acceleration enabled.';
 throw new Error('WebGL 2 unavailable')
}
const render=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',canvas:$('game')});
const world=new T.Scene(),actors=new T.Scene(),camera=new T.PerspectiveCamera(57,1,.045,5200);
render.autoClear=false;
let resolution=1,repaint=true;
function resize(){repaint=true;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();render.setPixelRatio(min(devicePixelRatio,Math.sqrt(2950000/(innerWidth*innerHeight)))*resolution);render.setSize(innerWidth,innerHeight)}
resize();addEventListener('resize',resize);
function mesh(parent,geo,mat,x=0,y=0,z=0){let obj=new T.Mesh(geo,mat);parent.add(obj);obj.position.set(x,y,z);return obj}
function group(parent,x=0,y=0,z=0){let obj=new T.Group();parent.add(obj);obj.position.set(x,y,z);return obj}
function geo(pos,idx,uv){let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));if(idx)g.setIndex(idx);if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g}
function noiseTex(){
 let N=512,a=new Uint8Array(N*N*4);
 for(let i=0;i<N*N;i++){a[i*4]=rand()*256;a[i*4+1]=rand()*256;a[i*4+2]=rand()*256;a[i*4+3]=255}
 let tex=new T.DataTexture(a,N,N);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;return tex
}
const light=V(-.398,.188,-.93).normalize(),clock={value:0},boardPos={value:V()},tex=noiseTex();
const shadowCam=new T.OrthographicCamera(-12,12,12,-12,.2,85);
const rt=new T.WebGLRenderTarget(1536,1536);rt.depthTexture=new T.DepthTexture(1536,1536,T.UnsignedIntType);
const shadowMat=new T.MeshBasicMaterial({side:T.DoubleSide});
const U={tm:clock,noiseMap:{value:tex},sun:{value:light},board:boardPos,shad:{value:rt.depthTexture},shadowVP:{value:new T.Matrix4()},origin:{value:new T.Vector2()}};
function shader(v,f,extra={}){return new T.ShaderMaterial({uniforms:U,vertexShader:v,fragmentShader:f,...extra})}
const names=['Golden Reach','Ember Narrows','Jade Oasis','Sunken Kingdom','Prism Vale','Moonsea','Skybreak'];
const L=108,span=3*L,cycle=span*names.length,rebase=cycle*2;
const mod=(a,b)=>((a%b)+b)%b,ease=t=>clamp(t)**2*(3-2*clamp(t)),zone=z=>mod(Math.floor(z/span),names.length);
const palettes=[
// horizon, zenith, middle, lit, midtone, occlusion, stone, sky glow, night
[0xffc991,0x09435d,0x52afbe,0xffcb76,0xe06b28,0x832c36,0xb14932,0xffbb60,0],
[0xff9967,0x381c45,0xcb5960,0xffae51,0xc34017,0x511634,0xb0331b,0xff7c24,.13],
[0xffebbd,0x025787,0x3dcbd1,0xffe6a1,0xe59851,0x854041,0xe78b56,0xffdc92,0],
[0xffba70,0x341e4e,0xb26977,0xffb949,0xdb5a17,0x622143,0xb95032,0xff8832,.09],
[0xf192b1,0x200d4c,0x6a489c,0xf4a4b9,0x8856a0,0x281347,0x7d4685,0xfe82ae,.5],
[0x429dc1,0x050a2a,0x113769,0x6baccd,0x245490,0x111538,0x264683,0x65b3ff,1],
[0xffc297,0x293f8c,0xa182c5,0xffe4bc,0xe18766,0x703765,0xb95d5a,0xffafa1,.15]];
const palKeys=['hazeTint','skyTop','skyMid','sunSand','midSand','deepSand','formation','aureole'];
const rgb=n=>V((n>>16)/255,(n>>8&255)/255,(n&255)/255);
const paletteVectors=palettes.map(a=>a.slice(0,8).map(rgb));
for(let u of palKeys)U[u]={value:V()};
for(let u of ['night','danger','fire','gap','shock'])U[u]={value:0};
function grade(z){
 let k=Math.floor((z+52)/span),a=mod(k-1,7),b=mod(k,7),u=ease((z+52-k*span)/105);
 if(z<78){a=0;b=0}
 palKeys.forEach((s,i)=>U[s].value.copy(paletteVectors[a][i]).lerp(paletteVectors[b][i],u));
 let n=U.night.value=lerp(palettes[a][8],palettes[b][8],u),p=U.danger.value=free||mode==='menu'?0:clamp(1-gap/48),r=U.fire.value=clamp(rush*2);
 U.shock.value=hit;U.gap.value=free||mode==='menu'?900:gap;
 hemi.color.set(0xfff6f1).lerp(new T.Color(0x9bcbff),n);hemi.groundColor.set(0xffaa78).lerp(new T.Color(0x6076d1),n);
 direct.color.set(0xffdfae).lerp(new T.Color(0x8feaff),n);direct.intensity=(3.88-1.42*n)*(1-p*.45);
 edgeLight.intensity=1.48+1.3*r;
 for(let f of streamers){f.material.emissive.set(0xff6309);f.material.emissiveIntensity=r*1.58+.14*n}
 blue.emissive.set(0xff900a);blue.emissiveIntensity=r*1.5;
}


const common=`
uniform vec3 sun,board,hazeTint,skyTop,skyMid,sunSand,midSand,deepSand,formation,aureole; uniform float night,danger,fire,gap,shock;
uniform float tm;
uniform sampler2D noiseMap;
float ns(vec2 p){return texture2D(noiseMap,p/512.).r;}
float fbm(vec2 p){
 mat2 m=mat2(1.68,1.22,-1.22,1.68);
 return .53*ns(p)+.27*ns(m*p)+.13*ns(m*m*p)+.07*ns(m*m*m*p);
}
float sat(float v){return clamp(v,0.,1.);}
vec3 mist(vec3 v){
 float glow=pow(max(0.,dot(v,sun)),6.);
 return mix(hazeTint,mix(vec3(1.09,.926,.735),vec3(.62,.854,1.),night),glow*.84);
}
vec3 foggy(vec3 c,vec3 p,float strength){
 vec3 v=p-cameraPosition;float d=length(v);v/=d;
 float glow=pow(max(0.,dot(v,sun)),10.);
 float fog=1.-exp(-d*(.0034+.0014*glow+danger*.013)*strength);
 vec3 air=mix(hazeTint*.77,mist(v),smoothstep(20.,465.,d));
 return mix(c,air,max(fog,smoothstep(345.,610.,d)))+aureole*(.13*glow);
}
float dither(){return fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;}
`;
const sky=mesh(world,new T.SphereGeometry(3900,48,32),shader(`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,common+`
varying vec3 dir;
void main(){
 vec3 v=normalize(dir);float h=max(0.,v.y+.119);
 vec3 c=mix(mist(v),mix(skyMid,skyTop,smoothstep(.15,.65,h)),smoothstep(.0,.39,h));
 float r=length(sun-v);
 vec2 p=v.xz/max(v.y+.18,.01)*vec2(2.6,6.);
 p.x+=tm*.009;p.y+=.8*ns(p*.37);
 float cloud=fbm(p+fbm(p*2.)*.65)*.78+.22*fbm(p*vec2(2.,9.));
 c=mix(c,mix(vec3(1.,.877,.732),skyMid,night),smoothstep(.52,.785,cloud)*.68*smoothstep(.12,.35,h));
 c+=aureole*(.09*exp(-r*1.7)+.42*exp(-r*5.7)+.28*exp(-r*21.));
 vec2 q=vec2(atan(v.x,-v.z),asin(v.y));
 if(night>.025){
  vec2 grid=q*163.;
  float ix=texture2D(noiseMap,(floor(grid)+.5)/512.).b;
  float stars=smoothstep(.966,1.,ix)*(1.-smoothstep(.01,.29,length(fract(grid)-.5)));
  float band=.29+.072*sin(q.x*4.+tm*.22)+.04*sin(8.*q.x-tm*.15);
  float veil=exp(-abs(q.y-band)*7.)*(.46+.41*ns(vec2(q.x*245.+tm*.7,1.))+.18*sin(q.x*153.));
  c+=mix(vec3(.12,.98,.69),vec3(.65,.39,.91),smoothstep(band-.08,band+.09,q.y))*veil*night*night*.46;
  c+=vec3(.88,.96,1.)*stars*night*(.78+.22*cos(tm*3.+ix*323.));
 }
 float radius=.045+.034*night;
 c+=aureole*.16*exp(-abs(r-radius*1.58)*310.);
 c=mix(c,vec3(1.,1.,.94)-night*vec3(.112,.04,.0)*fbm(v.xy*71.),1.-smoothstep(radius-.001,radius+.001,r));
 gl_FragColor=vec4(c+dither()*.011,1.);
}`,{side:T.BackSide,depthWrite:false}));sky.frustumCulled=false;sky.renderOrder=-999;


function height(x,d){
 let a=x*.073+d*0.024933275+1.24*sin(d*0.045711004+x*.021)+.52*sin(x*.13-d*0.052636914)+1.85;
 let b=d*0.083110917+.046*x+.78*sin(x*.084+d*0.034629549)+.9;
 let c=x*.039-d*0.030474003+1.05*sin(d*0.023548093+.013*x)-.5;
 let h= -.222*d-5.25*sqrt(1.013-cos(a))-2.22*sqrt(1.025-cos(b))+3.3*sin(c)+1.42*sin(d*0.119125647+x*.038+1.5)+.39*sin(d*0.235480931-x*.187+.9*sin(x*.25))+.115*sin(x*.34+d*0.41971013)
 let region=mod(d,2268);
 if(region>=648&&region<972){
 let c=Math.floor(d/54)*54+27,xx=mod(Math.floor(d/54),2)?24:-24;
 let dist=Math.hypot(x-xx,d-c);
 h=lerp(-.222*c-6+Math.min(1.7,(dist-9.6)*1.12),h,ease((dist-11.1)/3.2))
 }
 return h
}
const terrainFn=`
float H(vec2 pt){
 float x=pt.x,d=-pt.y;
 float a=x*.073+d*0.024933275+1.24*sin(d*0.045711004+x*.021)+.52*sin(x*.13-d*0.052636914)+1.85;
 float b=d*0.083110917+.046*x+.78*sin(x*.084+d*0.034629549)+.9;
 float c=x*.039-d*0.030474003+1.05*sin(d*0.023548093+.013*x)-.5;
 float h= -.222*d-5.25*sqrt(1.013-cos(a))-2.22*sqrt(1.025-cos(b))+3.3*sin(c)+1.42*sin(d*0.119125647+x*.038+1.5)+.39*sin(d*0.235480931-x*.187+.9*sin(x*.25))+.115*sin(x*.34+d*0.41971013);
 float region=mod(d,2268.);
 if(region>=648.&&region<972.){
 float c=floor(d/54.)*54.+27.,xx=mod(floor(d/54.),2.)>.5?24.:-24.;
 float dist=length(vec2(x-xx,d-c));
 h=mix(-.222*c-6.+min(1.7,(dist-9.6)*1.12),h,smoothstep(11.1,14.3,dist));
 }
 return h;
}`;
function grndNorm(x,d){return V(height(x-.15,d)-height(x+.15,d),.3,height(x,d+.15)-height(x,d-.15)).normalize()}
const groundV=terrainFn+`
uniform vec2 origin;uniform vec3 sun;
varying vec3 P,N;varying float vis;
void main(){
 vec2 xz=position.xz+origin;
 float h=H(xz);
 P=vec3(xz.x,h,xz.y);
 vec2 s=vec2(.19,0.);
 N=normalize(vec3(H(xz-s)-H(xz+s),.38,H(xz-s.yx)-H(xz+s.yx)));
 vis=1.;
 float t=1.5;
 for(int i=0;i<8;i++){
   float diff=(h+t*sun.y-H(xz+sun.xz*t))/t;
   vis=min(vis,smoothstep(-.044,.045,diff));
   t*=1.62;
 }
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`;
const groundF=common+`
varying vec3 N,P;varying float vis;
uniform mat4 shadowVP,broadVP;uniform highp sampler2DShadow rockDepth;
float broadShadow(vec3 pos){
 vec3 uvz=(broadVP*vec4(pos,1.)).xyz*.5+.5;
 float rim=max(abs(uvz.x-.5),abs(uvz.y-.5));
 if(rim>.5)return 1.;
 float shade=0.;
 vec2 dir=vec2(cos(dither()*6.28),sin(dither()*6.28));
 for(int i=0;i<16;i++){
   vec2 shift=dir*(.00036*sqrt(float(i)+.5));
   shade+=textureLod(rockDepth,vec3(uvz.xy+shift,uvz.z-.0005),0.);
   dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
 }
 return mix(.37+.63*shade/16.,1.,smoothstep(.34,.495,rim));
}
uniform sampler2D shad;
float shadow(){
 vec3 p=(shadowVP*vec4(P,1.)).xyz*.5+.5;
 float rim=max(abs(p.x-.5),abs(p.y-.5));
 if(rim>.5)return 1.;
 float shade=0.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
  float s=textureLod(shad,p.xy+vec2(float(i),float(j))*.00074,0.).x;
  shade+=smoothstep(-.00028,.00035,s-p.z+.00013);
 }
 return mix(shade/9.,1.,smoothstep(.425,.50,rim));
}
void main(){
 vec3 eye=cameraPosition-P;
 float d=length(eye);eye/=d;
 vec2 p=P.xz;
 vec3 n=normalize(N);
 float l=dot(n,sun);
 float lit=vis*shadow()*broadShadow(P);
 float tone=sat(.09+1.45*l);
 vec3 shade=deepSand*(.81+.45*sat(.51+1.9*l));
 vec3 base=mix(midSand,sunSand,pow(tone,.81));
 float diff=smoothstep(-.15,.095,l)*lit;
 vec3 c=mix(shade,base,diff);
 float var=fbm(p*.34)-.5;
 float dust=fbm((p-vec2(tm*2.7,.0))*vec2(.078,.59)+var*.3);
 c+=vec3(.11,.103,.08)*smoothstep(.49,.81,dust)*smoothstep(.43,.92,1.-dot(n,eye));
 c+=vec3(.066,.072,.054)*var;
 float fres=pow(1.-max(0.,dot(eye,n)),4.);
 c+=vec3(.125,.108,.075)*fres*(.22+.78*diff);
 if(d<95.){
   vec2 q=vec2(p.x*.87+p.y*.49,-p.x*.49+p.y*.87);
   float wig=ns(q*vec2(.85,.55));
   float wave=q.x*29.+var*9.+wig*4.+sin(q.y*3.+var*5.)*1.25+3.*sin(q.y*.91+q.x*1.4);
   float ripple=sin(wave)-.35*sin(2.*wave+.9);
   float w=1.-smoothstep(.65,3.8,fwidth(wave));
   float mask=smoothstep(.28,.65,ns(q*.65)*.58+.42*wig);
   c+=vec3(.9,.77,.55)*ripple*w*(.017+.044*mask)*(.33+.67*diff)*(1.-smoothstep(15.,56.,d));
   vec3 grains=texture2D(noiseMap,p*.254).rgb;
   c+=(grains.r-.5)*.136;
   c+=smoothstep(.876,.998,grains.g)*diff*vec3(1.,.97,.78)*.54;
   vec2 b=p-board.xz;
   c*=1.-.53*exp(-dot(b,b)*2.8-abs(board.y-P.y)*2.4);
   c+=fire*vec3(.444,.208,.043)*exp(-dot(b,b)*.72-abs(board.y-P.y)*1.1);
 }
 c=foggy(c,P,1.);
 gl_FragColor=vec4(c+dither()*.016,1.);
}`;
{
let p=[],idx=[],w=420,h=416;
function spacing(k){let t=abs(k);return Math.sign(k)*(t*.21+max(0,t-52)**2*.006+max(0,t-110)**3*.0016)}
for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
 p.push(spacing(i-w/2),0,-spacing(j-160));let a=j*(w+1)+i;
 if(i<w&&j<h)idx.push(a,a+1,a+w+1,a+w+1,a+1,a+w+2)
}
let ground=mesh(world,geo(p,idx),shader(groundV,groundF,{side:T.DoubleSide}));ground.frustumCulled=false
}

// Sandstone, talus and the high ranges
const cliffs=new T.Scene();
const broadCam=new T.OrthographicCamera(-196,196,150,-150,1,1450);
const broadRT=new T.WebGLRenderTarget(3072,3072);
broadRT.depthTexture=new T.DepthTexture(3072,3072,T.UnsignedIntType);
broadRT.depthTexture.compareFunction=T.LessEqualCompare;
broadRT.depthTexture.minFilter=broadRT.depthTexture.magFilter=T.LinearFilter;
U.broadVP={value:new T.Matrix4()};U.rockDepth={value:broadRT.depthTexture};
let lastTile=-999;
function landscapeShadow(){
 let tile=Math.floor(d/72);
 if(tile===lastTile)return;
 lastTile=tile;
 const pt=V(0,-(tile*72+98)*.222,-tile*72-98);
 broadCam.position.copy(pt).addScaledVector(light,920);
 broadCam.lookAt(pt);broadCam.updateMatrixWorld();
 U.broadVP.value.multiplyMatrices(broadCam.projectionMatrix,broadCam.matrixWorldInverse);
 cliffs.overrideMaterial=shadowMat;render.setRenderTarget(broadRT);render.clear();render.render(cliffs,broadCam);cliffs.overrideMaterial=null;
}
const stoneV=`varying vec3 P,N; varying float ao;
attribute float occlusion;
void main(){
 P=(modelMatrix*vec4(position,1.)).xyz;
 N=normal;ao=occlusion;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`;
const stoneF=common+`
varying vec3 P,N;varying float ao;
void main(){
 vec3 n=normalize(N);
 if(!gl_FrontFacing)n=-n;
 vec2 p=vec2(dot(P.xz,vec2(.831,.61)),P.y+.086*P.x+.061*P.z);
 float grain=ns(p*vec2(4.,25.))-.5;
 float stratum=ns(p*vec2(.13,2.4))+.92*ns(p*vec2(.055,6.1))-.46;
 float s=fbm(p*vec2(.43,.136));
 float l=dot(n,sun)+.26*(s-.5);
 float t=smoothstep(-.2,.35,l)*.56+.44*sat(l);
 vec3 c=mix(deepSand*.51,formation,t);
 c+=vec3(.166,.094,.049)*(s+stratum*.79+.26*grain-.78);
 c+=vec3(.2,.17,.118)*smoothstep(.42,.93,n.y);
 c*=ao;
 gl_FragColor=vec4(foggy(c,P,.92)+.014*dither(),1.);
}`;
const stone=shader(stoneV,stoneF,{side:T.DoubleSide});
let pos=[],idx=[],ao=[];
function crag(x,d,r,h,small=false,base=height(x,d)){
 let n=small?7:range(13,23)|0,start=pos.length/3,phase=rand()*6.28,dx=range(-.28,.28),dz=range(-.22,.22),aspect=range(.62,1.26),tilt=range(-.15,.15);
 let rings=small? [[-.63,1],[.25,.95],[.94,.5],[1,.01]]:[[ -.68,1.52],[.04,1.4],[.245,1.1],[.35,.86],[.37,.78],[.51,.77],[.54,.72],[.57,.79],[.68,.7],[.73,.62],[.845,.6],[.877,.646],[.97,.59],[1,.49],[1.013,.003]];
 let deform=Array.from({length:n},()=>range(.82,1.18)),dy=Array.from({length:n},()=>range(-.047,.047));
 for(let j=0;j<rings.length;j++){
  const [y,rad]=rings[j];
  for(let i=0;i<n;i++){
   let a=TAU*i/n+phase,R=rad*r*deform[i]*range(.938,1.062);
   let X=Math.sign(cos(a))*abs(cos(a))**.72,Z=Math.sign(sin(a))*abs(sin(a))**.72;
   pos.push(x+R*X+y*dx*r,base+h*(y+rad*(dy[i]+tilt*X*.5+range(-.009,.009))),-d+R*Z*aspect+y*dz*r);
   ao.push((j==0?.51:j==1?.76:j==6?.8:1)*range(.86,1.08));
   let a1=start+j*n+i,a2=start+j*n+(i+1)%n;
   if(j>0)idx.push(a1-n,a1,a2,a1-n,a2,a2-n)
  }
 }
}
function stampStone(parent=cliffs){
 let g=geo(pos,idx);g.setAttribute('occlusion',new T.Float32BufferAttribute(ao,1));let obj=mesh(parent,g,stone);pos=[];idx=[];ao=[];return obj
}
function bluff(x,d,r,h){
 x=Math.sign(x)*max(abs(x),45+2.06*r);
 const y=height(x,d);
 crag(x,d,r,h,false,y-4);
 for(let i=0;i<14;i++){
   let a=TAU*rand(),l=range(.47,1.38);
   crag(x+r*cos(a)*l,d+r*sin(a)*l,r*range(.19,.62),h*range(.52,1.2)*(1.33-.58*l),false,y-5)
 }
 for(let i=0;i<21;i++){
  let a=TAU*rand(),l=range(1,1.85);
  crag(x+r*cos(a)*l,d+r*sin(a)*l,r*range(.15,.43),h*range(.05,.29),true)
 }
}

const driftGeo=new T.BufferGeometry(),driftPos=[],driftParam=[];
for(let i=0;i<720;i++){
 driftPos.push(range(-100,100),range(.06,1.3),range(-100,100));driftParam.push(rand(),rand(),rand())
}
driftGeo.setAttribute('position',new T.Float32BufferAttribute(driftPos,3));
driftGeo.setAttribute('param',new T.Float32BufferAttribute(driftParam,3));
const drifts=new T.Points(driftGeo,shader(terrainFn+`
 attribute vec3 param;
 uniform float tm;uniform vec3 board;uniform float px;
 varying vec3 data;
 void main(){
  vec2 q=mod(position.xz-board.xz+vec2(100.+tm*(1.9+param.z*2.),100.),200.)-100.;
  vec2 xz=board.xz+q;
  vec3 p=vec3(xz.x,H(xz)+position.y+.22*sin(tm*1.6+param.x*49.),xz.y);
  vec4 mv=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*mv;
  gl_PointSize=clamp(px*(6.+param.x*13.)/max(1.,-mv.z),1.,480.);
  float d=length(q);
  data=vec3(param.xy,smoothstep(8.,23.,d)*(1.-smoothstep(70.,99.,d)));
 }`,common+`
 varying vec3 data;
 void main(){
 vec2 uv=gl_PointCoord-.5;
 uv.y*=4.5;
 float b=fbm(uv*vec2(3.2,2.)+data.xy*436.-vec2(tm*.33,0.));
 float alpha=(1.-smoothstep(.0,.53,length(uv)))*smoothstep(.24,.76,b)*data.z;
 gl_FragColor=vec4(mix(hazeTint,vec3(1.),.2),alpha*.29);
 }`,{depthWrite:false,transparent:true}));
drifts.frustumCulled=false;
const rangeLayer=group(world);
for(let k=0;k<3;k++){
 let p=[],id=[],w=840;
 for(let i=0;i<=w;i++){
  let a=TAU*i/w;
  let elev=-.064+k*.051+.033*sin(a*12+k*4)+.023*sin(a*29.)+.014*cos(110*a)+rand()*.009;
  for(let j=0;j<3;j++){
   let r=1080+k*240+j*115;
   p.push(sin(a)*r,r*(elev-([.6,.074,0][j])+rand()*.014),-cos(a)*r);
   let t=i*3+j;if(i&&j)id.push(t-4,t-3,t,t-4,t,t-1)
  }
 }
 mesh(rangeLayer,geo(p,id),shader(`varying vec3 dir,n;void main(){n=normal;dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,common+`
 varying vec3 dir,n;
 void main(){
 vec3 v=normalize(dir);float l=dot(normalize(n),sun);
 vec3 c=mix(mist(v),mix(deepSand,hazeTint,.31)+l*.049,${.53-k*.121}*smoothstep(-.33,.12,v.y));
 c+=.16*pow(max(0.,dot(v,sun)),7.)*aureole;
 gl_FragColor=vec4(c+.015*dither(),1.);
 }`,{side:T.DoubleSide}))
}
// Route markers and windblown grasses

const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.82,...extra});
const wood=mat(0x653724),cream=mat(0xffe6b2),scarlet=mat(0xf33117,{side:T.DoubleSide});
const flags=[];
function pole(parent,x,d,s,high=3.9){
 let h=high,y=height(x,d);
 mesh(parent,new T.CylinderGeometry(.032,.06,h+.6,9),wood,x,y+h*.5-.3,-d);
 for(let j=0;j<3;j++)mesh(parent,new T.CylinderGeometry(.051,.051,.14,9),cream,x,y+h*(.68+j*.136),-d);
 const g=new T.PlaneGeometry(1,1,24,6);

 let flagMat=scarlet.clone();
 flagMat.onBeforeCompile=shader=>{shader.vertexShader='varying float column;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n column=uv.x*24.;');shader.fragmentShader='varying float column;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n if((column>3.&&column<5.)||(column>7.&&column<8.))diffuseColor.rgb=vec3(1.,.74,.44);')};
 g.clearGroups();
 let flag=mesh(parent,g,flagMat,x,y+h,-d);flag.frustumCulled=false;
 flags.push({flag,x,d,s,off:rand()*8})
}
const stemMat=mat(0xc39543,{side:T.DoubleSide});
function scatter(parent,d){
 for(let k=0;k<9;k++){
  let x=range(19,61)*(rand()<.5?1:-1),z=d+rand()*100;
  for(let j=0;j<14;j++){
   let r=range(.13,.74)*(1-j/16);crag(x+range(-4,4),z+range(-3,3),r,r*range(.37,1.45),true)
  }
 }
 for(let j=0;j<48;j++){let r=range(.03,.13);crag(range(-24,24),d+rand()*100,r,r*.61,true)}
 stampStone(parent);
 let blades=[],ii=[];
 for(let i=0;i<85;i++){
  let x=range(4.5,46)*(rand()<.5?1:-1),z=d+rand()*100,y=height(x,z);
  let size=range(.12,.62);
  for(let j=0;j<28;j++){
   let a=rand()*6.28,dx=cos(a),dz=sin(a),r=rand()*.24*size,w=size*.046;
   let t=blades.length/3;
   blades.push(x+dx*r-w,y-.1,-z+dz*r+w,x+dx*r+w,y-.1,-z+dz*r-w,x+(dx*.76+.23)*size,y+size*range(.26,1),-z+dz*size*.64);
   ii.push(t,t+1,t+2)
  }
 }
 mesh(parent,geo(blades,ii),stemMat);
}

function animateFlags(t,d){
 for(let f of flags){
  f.flag.visible=abs(d-f.d)>7||abs(x-f.x)>4||!!keys.KeyQ;
  if(abs(d-f.d)>224||!f.flag.visible)continue;
  const g=f.flag.geometry,a=g.attributes.position;
  for(let j=0;j<=6;j++)for(let i=0;i<=24;i++){
   let u=i/24,v=j/6,phase=u*10.-t*6.4+f.off-v;
   a.setXYZ(j*25+i,u*(1.97-.46*(1-abs(v*2-1))*u**5),-.88*v-u*.37+u*.14*sin(phase),u*(.44+.22*sin(phase)*sin(t*3+f.off)+.1*sin(phase*1.6)))
  }
  a.needsUpdate=true;g.computeVertexNormals()
 }
}
const hemi=new T.HemisphereLight(0xfff6f1,0xffaa78,1.55),direct=new T.DirectionalLight(0xffe0b5,3.55);
direct.position.copy(light);actors.add(hemi,direct);
const edgeLight=new T.DirectionalLight(0xadddff,1.5);edgeLight.position.set(1,2,-1);actors.add(edgeLight);


// Rider
const rider=group(actors), deck=group(rider), pelvis=group(rider), body=group(pelvis),head=group(body);
const dark=mat(0x171929),pants=mat(0x253445),boot=mat(0x241e25),leather=mat(0x603329),hide=mat(0x98462a),cloth=mat(0xffedc4),sandcloth=mat(0xd9a96f),red=mat(0xe3260b),orange=mat(0xff7313),gold=mat(0xf4af37),blue=mat(0x097e83),bronze=mat(0xff8a15,{metalness:.45,roughness:.21});
const ball=new T.SphereGeometry(1,20,14);
function oval(parent,m,x,y,z,w,h,b){let o=mesh(parent,ball,m,x,y,z);o.scale.set(w,h,b);return o}
function box(parent,m,x,y,z,w,h,b,r=.012){return mesh(parent,new RoundedBoxGeometry(w,h,b,2,r),m,x,y,z)}
function ring(parent,m,x,y,z,r,thick,ratio=1){let o=mesh(parent,new T.TorusGeometry(r,thick,8,32),m,x,y,z);o.rotation.x=PI/2;o.scale.y=ratio;return o}
function suit(parent,m,profile,wrinkle=.05){
 let p=[],id=[],w=26;
 for(let j=0;j<profile.length;j++){
  let [y,rx,rz=rx,x=0,z=0]=profile[j];
  for(let i=0;i<w;i++){
   let a=i*TAU/w,r=1+wrinkle*(sin(5*a+j*.9)+.6*sin(8*a-j*2)+.4*sin(12*a+j));
   p.push(x+rx*cos(a)*r,y+wrinkle*rx*1.6*sin(a*3+j*.45),z+rz*sin(a)*r);
   let k=j*w+i,l=j*w+(i+1)%w;
   if(j)id.push(k-w,k,l,l,l-w,k-w)
  }
 }
 return mesh(parent,geo(p,id),m)
}
function boardSurface(y,m,w,len){
 let p=[],id=[];
 for(let i=0;i<=56;i++){
  let a=i/28-1,z=a*len,u=abs(a),s=w*(.94+.16*u*u)*sqrt(max(.001,1-max(0,(u-.806)/.194)**2)),h=max(0,(u-.7)/.3)**2*.122;
  p.push(-s,y+h,z,s,y+h,z);
  if(i)id.push(i*2-2,i*2,i*2+1,i*2-2,i*2+1,i*2-1)
 }
 m.side=T.DoubleSide;return mesh(deck,geo(p,id),m)
}
boardSurface(.027,dark,.214,.919);boardSurface(.041,orange,.21,.913);boardSurface(.046,blue,.193,.899);
for(let s of [-1,1]){
 for(let i=0;i<3;i++){let b=box(deck,i==0?cream:orange,0,.052+i*i*.005,s*(.528+.065*i),.367,.008,.032,.003);b.rotation.x=-s*i*.11}
 let foot=group(deck,0,.048,s*.327);foot.rotation.y=s==-1?1.06:1.55;
 box(foot,dark,0,.027,-.03,.168,.055,.337);
 box(foot,boot,0,.088,-.028,.149,.106,.315,.04);
 box(foot,leather,0,.142,.023,.146,.159,.178,.038);
 for(let i=0;i<2;i++)box(foot,i==0?gold:cream,0,.143+i*.049,-.095+i*.044,.16,.03,.046).rotation.x=.59;
 box(foot,orange,0,.135,.099,.075,.063,.029);
}
const limbs=[];
function bone(parent,a,b,m,profile){
 let base=group(parent);suit(base,m,profile,.063);limbs.push({base,a,b});return base
}
const hip=[],knee=[],ankle=[],shoulder=[],elbow=[],hand=[],mitt=[];
for(let i=0;i<2;i++){
 let s=i*2-1;
 hip[i]=V();knee[i]=V();ankle[i]=V(.008,.188,s*.327);
 let thigh=bone(rider,hip[i],knee[i],pants,[[-.13,.061],[.01,.142],[.15,.151],[.4,.136],[.67,.121],[.73,.131],[.91,.108],[1.02,.101],[1.13,.045]]);
 let calf=bone(rider,ankle[i],knee[i],pants,[[0,.076],[.23,.08],[.36,.097],[.44,.119],[.62,.105],[.75,.113],[.96,.104],[1.06,.091],[1.18,.027]]);
 suit(calf,sandcloth,[[.02,.085],[.06,.093],[.19,.088],[.23,.092],[.27,.086],[.34,.097]]);
 suit(calf,hide,[[.19,.095],[.237,.094]]);
 suit(thigh,leather,[[.37,.14],[.485,.137]]);
 shoulder[i]=V();elbow[i]=V();hand[i]=V();
 let upper=bone(rider,shoulder[i],elbow[i],cloth,[[-.23,.025],[-.12,.091],[.09,.115],[.3,.112],[.61,.086],[.68,.105],[.86,.09],[1,.083],[1.16,.031]]);
 suit(upper,orange,[[.272,.118],[.55,.105]]);
 suit(upper,dark,[[.55,.105],[.594,.099]]);
 let lower=bone(rider,hand[i],elbow[i],cloth,[[.1,.066],[.26,.084],[.35,.094],[.59,.08],[.77,.095],[.92,.083],[1.05,.077],[1.16,.038]]);
 suit(lower,leather,[[0,.053],[.035,.069],[.15,.076],[.23,.084]]);
 suit(lower,gold,[[.15,.08],[.189,.085]]);
 let g=mitt[i]=group(rider);
 oval(g,boot,0,0,0,.062,.047,.085);oval(g,boot,0,-.021,-.063,.055,.035,.057);
 oval(g,leather,-s*.048,-.025,-.03,.022,.03,.055);
 box(g,hide,0,.033,0,.075,.023,.075)
}
oval(pelvis,pants,0,0,0,.21,.156,.174);
suit(body,cloth,[[-.108,.249,.197,0,.038],[-.087,.251,.208,0,.032],[-.032,.22,.174],[.069,.18,.146],[.14,.197,.135],[.24,.197,.143],[.36,.236,.145],[.445,.249,.133],[.483,.2,.11],[.505,.093,.092]]);
suit(body,orange,[[-.091,.257,.217,0,.033],[-.072,.255,.207,0,.032]]);
suit(body,leather,[[.005,.216,.173],[.076,.206,.164]]);
for(let s of [-1,1]){
 let strap=ring(body,leather,s*.157,.34,0,.161,.027,1.08);strap.rotation.set(.15,.16,s*.24,'ZYX');strap.rotation.y=1.57;
 let bag=box(body,hide,s*.191,.054,.107,.079,.114,.122);bag.rotation.y=s*.42;
 box(body,gold,s*.199,.064,.173,.04,.031,.013)
}
let pack=group(body,0,.277,.163);
box(pack,leather,0,0,0,.302,.35,.152,.056);
box(pack,hide,0,.007,.063,.289,.323,.114,.037);
box(pack,leather,0,.066,.116,.3,.169,.034,.024);
box(pack,blue,0,.058,.137,.126,.118,.008).rotation.z=PI*.25;
oval(pack,gold,0,.059,.145,.045,.045,.006);
for(let s of [-1,1]){
 box(pack,dark,.109*s,-.006,.129,.027,.29,.018);
 box(pack,gold,s*.109,-.032,.14,.042,.042,.013)
}
let roll=mesh(pack,new T.CylinderGeometry(.062,.062,.353,22),sandcloth,0,.161,.075);roll.rotation.z=PI/2;
for(let s of [-1,1])ring(roll,leather,0,s*.113,0,.058,.009);
head.position.set(0,.595,-.027);
oval(head,dark,0,.051,-.01,.145,.181,.153);
oval(head,cloth,0,.079,.019,.167,.195,.162);
oval(head,dark,0,.058,-.115,.154,.086,.093);
oval(head,bronze,0,.062,-.142,.149,.061,.079);
for(let i=0;i<4;i++){let wrap=ring(head,i==0?sandcloth:cloth,0,.111+.031*i,.001,.149-.008*i,.025,1.115);wrap.rotation.y=(i%2?1:-1)*.177;wrap.rotation.x+=.145}
for(let s of [-1,1])oval(head,leather,s*.155,.068,-.035,.019,.049,.048);
for(let i=0;i<4;i++){
 let wrap=ring(head,i==1?scarlet:red,0,-.115+.043*i,-.023,.174-i*.015,.044,1.12);wrap.rotation.y=sin(i*2)*.24;wrap.rotation.x-=.12
}
const streamers=[];
for(let i=0;i<2;i++){
 let g=new T.PlaneGeometry(1,1,32,4),m=mesh(actors,g,i?red.clone():scarlet.clone());
 m.material.side=T.DoubleSide;m.frustumCulled=false;streamers.push(m)
}
const up=V(0,1,0);
function pose(t,v,lean,tuck,air,impact,intro){
 const flex=tuck*.144+impact*.138+air*.093+grip*.103+abs(lean)*.069;
 const h=.724-flex+sin(6*t)*.007+intro*.037;
 const sway=lean*.212;
 pelvis.position.set(.131+sway,h,.048+tuck*.058);
 pelvis.rotation.set(-.088-tuck*.138,.95-lean*.205,.091-lean*.33,'ZXY');
 body.rotation.set(-.12-.33*tuck-.16*impact-grip*.51,-.274,.105-lean*.18,'ZXY');
 head.rotation.set(.21+tuck*.49+impact*.22,-.653-lean*.386+intro*.17*sin(t*.71),-.12+.21*lean,'YXZ');
 rider.updateMatrixWorld(true);
 let inv=rider.matrixWorld.clone().invert();
 for(let i=0;i<2;i++){
   let s=i*2-1;
   hip[i].set(-s*.133,0,0).applyMatrix4(pelvis.matrixWorld).applyMatrix4(inv);
   let mid=knee[i].copy(hip[i]).lerp(ankle[i],.51);
   let axis=hip[i].clone().sub(ankle[i]);
   let bend=V(-1,0,s*.53-.23).projectOnPlane(axis).normalize();
   mid.addScaledVector(bend,sqrt(max(.009,.345**2-axis.lengthSq()*.25)));
   shoulder[i].set(-s*.217,.391,0).applyMatrix4(body.matrixWorld).applyMatrix4(inv);
   let reach=.58+.086*air-.13*tuck;
   let a=.61+.196*lean+.15*sin(t*2+i)-.25*intro;
   let dir=V(-s*sin(a)-.28,-.35+lean*s*.55+.064*cos(t*4+i)-intro*.42,s*cos(a)+.77*tuck).normalize();
   hand[i].copy(shoulder[i]).addScaledVector(dir,reach);
   if(i===0)hand[i].lerp(V(-.2,.09,-.22),grip);
   elbow[i].copy(shoulder[i]).lerp(hand[i],.48).addScaledVector(V(.52,-1,.27).projectOnPlane(dir).normalize(),.127+.068*tuck);
   mitt[i].position.copy(hand[i]);mitt[i].rotation.set(-.33,s==1?2.36:.79,-s*.36)
 }
 for(let {base,a,b} of limbs){
   let vec=b.clone().sub(a);base.position.copy(a);base.scale.y=vec.length();base.quaternion.setFromUnitVectors(up,vec.normalize())
 }
 let anchor=head.localToWorld(V(0,-.075,.13));
 streamers.forEach((obj,i)=>{
  obj.position.copy(anchor);let g=obj.geometry,p=g.attributes.position;
  for(let j=0;j<=4;j++)for(let k=0;k<=32;k++){
   let u=k/32,w=j/4-.5,q=u*(i?.83:1.16),f=9*q-t*(5+v*.32)+i;
   let r=(i?.072:.146)*w;
   p.setXYZ(j*33+k,q*(.52+intro*.38-lean*.46+.22*i)+sin(f)*u*.118+r*cos(f*.46),q*(.016-.28*intro-.16*i)+u*(.12*sin(f)+.054*cos(f*1.7))+r*sin(f*.46),q*(.46+min(1.12,v*.065))+.079*sin(f)*u+r*.39);
  }
  p.needsUpdate=true;g.computeVertexNormals()
 })
}



// Reusable scenery, baked into one colored mesh per section.
const kitMat=shader(`
attribute vec3 tint; varying vec3 P,C,N;
void main(){
 P=(modelMatrix*vec4(position,1.)).xyz;N=normal;C=tint;
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`,common+`
varying vec3 P,C,N;
void main(){
 vec3 n=normalize(N);if(!gl_FrontFacing)n=-n;
 float lit=max(0.,dot(n,sun));float fill=n.y*.18+.59;
 float cut=fbm(vec2(P.x+.6*P.z,P.y)*1.9)-.5;
 vec3 c=C*(mix(vec3(.91,.827,.91),vec3(.39,.57,.98),night)*fill+aureole*(.13+.84*lit)+cut*.23);
 if(max(C.r,max(C.g,C.b))>1.01)c=C*(.77+.16*lit+.08*sin(tm*2.+P.y));
 if(C.b>.72&&C.g<.96&&C.b>C.r*.93&&C.g>.18){
  vec3 ray=normalize(P-cameraPosition);
  float rim=pow(1.-abs(dot(n,ray)),2.);
  float m=ns(P.xz*1.7+P.y*.18);
  float caustic=pow(.5+.5*cos(P.y*.78+P.z*.39+n.x*1.8+tm*.82),6.);
  c=mix(c,C*.89,.41)+vec3(.29,.67,.95)*(.33*rim+.24*caustic+.16*m);
 }
 if(C.r>.22&&C.r<.36&&C.b<.35)c+=vec3(.35,.069,.015)*smoothstep(.58,.75,fbm(P.xz*3.+P.y*1.89));
 gl_FragColor=vec4(foggy(c,P,1.3),1.);
}`,{side:T.DoubleSide});
const kitBox=new T.BoxGeometry(),kitGem=new T.OctahedronGeometry(1),kitTip=new T.ConeGeometry(1,1,4),kitColumn=new T.CylinderGeometry(.8,1,1,10),kitTile=new T.CylinderGeometry(1,1,1,12),kitHoop=new T.TorusGeometry(1,.052,8,56),kitRing=new T.TorusGeometry(1,.014,5,64),kitArc=new T.TorusGeometry(1,.18,12,32,PI),kitSpire=new T.CylinderGeometry(.49,1,1,6),kitFrond=new T.PlaneGeometry(1,1,1,8);
const tempObj=new T.Object3D(),tv=V(),normMatrix=new T.Matrix3(),colors=new Map();
class Kit{
 constructor(){this.p=[];this.n=[];this.c=[];this.i=[]}
 add(g,col,X,Y,D,sx,sy,sz,rx=0,ry=0,rz=0){
  if(!colors.has(col))colors.set(col,rgb(col&0xffffff).multiplyScalar(col>0xffffff?1.57:1));
  let color=colors.get(col),start=this.p.length/3,att=g.attributes;
  tempObj.position.set(X,Y,-D);tempObj.rotation.set(rx,ry,rz,'YXZ');tempObj.scale.set(sx,sy,sz);tempObj.updateMatrix();let m=tempObj.matrix;normMatrix.getNormalMatrix(m);
  for(let i=0;i<att.position.count;i++){
   tv.fromBufferAttribute(att.position,i).applyMatrix4(m);this.p.push(tv.x,tv.y,tv.z);
   tv.fromBufferAttribute(att.normal,i).applyNormalMatrix(normMatrix);this.n.push(tv.x,tv.y,tv.z);this.c.push(color.x,color.y,color.z)
  }
  if(g.index){for(let j of g.index.array)this.i.push(start+j)}else for(let j=0;j<att.position.count;j++)this.i.push(start+j)
 }
 cube(col,...args){this.add(kitBox,col,...args)}
 bake(parent){
  if(!this.i.length)return;
  let g=new T.BufferGeometry();
  for(let [name,a] of [['position',this.p],['normal',this.n],['tint',this.c]])g.setAttribute(name,new T.Float32BufferAttribute(a,3));
  g.setIndex(this.i);return mesh(parent,g,kitMat)
 }
}
const warm=0xffc15c,shine=0x1ffda79,ice=0x16affef,dusk=0x402635,tiles=0xcd7944;
function obelisk(k,X,D,h,r){
 let Y=height(X,D)-3;
 k.add(kitColumn,0xc9794f,X,Y+h*.5,D,r,h,r,0,.32);
 for(let [f,c] of [[.33,dusk],[.38,warm],[.79,dusk],[.84,warm],[.89,dusk],[1,tiles]])k.add(kitTile,c,X,Y+h*f,D,r*(1.12-.17*f),h*.035,r*(1.12-.17*f));
 k.add(kitTip,0xffcb65,X,Y+h*1.09,D,r*1.36,h*.16,r*1.36,0,PI/4);
 k.cube(dusk,X,Y+h*.591,D-r*.868,r*.68,h*.34,r*.12);
 for(let j=-1;j<2;j++)k.cube(j===0?shine:ice,X,Y+h*(.593+j*.094),D-r*.953,r*.35,r*.35,r*.12,0,0,.785)
}
function halo(k,X,D,Y,r,col=shine){
 k.add(kitHoop,warm,X,Y,D,r,r,r);
 k.add(kitRing,col,X,Y,D,r*.87,r*.87,r*.87);
 k.add(kitRing,col,X,Y,D-.12,r*1.14,r*1.14,r*1.14);
 for(let j=0;j<12;j++){
  let a=j*PI/6;k.add(kitGem,j%3?warm:col,X+r*1.14*cos(a),Y+r*1.14*sin(a),D-.14,r*(j%3?.082:.22),r*.049,r*.042,0,0,a)
 }
}
function gate(k,D,r,ancient){
 let floor=height(0,D),Y=floor+(ancient?6:4.7);
 k.add(kitArc,ancient?0xe2a266:0x9e4437,0,Y,D,r,r,r*1.4);
 for(let s of [-1,1]){
  let xx=s*r;
  if(ancient){
   k.cube(tiles,xx,Y-7,D,r*.35,17,r*.56);
   for(let j=0;j<3;j++)k.cube(j==1?warm:dusk,xx,Y+j*.58,D,r*.48,.6,r*.67);
   obelisk(k,s*(r+6),D-4,range(16,26),1.6)
  }else{
   crag(xx,D,r*.22,15,false,Y-8);
   for(let i=0;i<8;i++)crag(xx+s*range(1,14),D+range(-5,5),range(2,7),range(13,28),false,Y-10)
  }
 }
 for(let j=0;j<=26;j++){
  let a=PI*j/26;
  k.cube(ancient?(j%3===0?0xc57942:0xe69651):[0xc36142,0xba5236,0xc76a44][j%3],r*cos(a),Y+r*sin(a),D,r*(ancient?.36:range(.34,.53)),r*.124,r*(ancient?.58:range(.48,.86)),0,0,a);
  if(ancient&&j%2)k.cube(shine,r*cos(a),Y+r*sin(a),D-r*.304,r*.056,r*.056,r*.024,0,0,a+.785)
 }
 if(ancient)halo(k,0,D-.85,Y+r+2,r*.46)
 else for(let j=-8;j<=8;j++){
  let h=2+cos(j*1.68)*1.5;
  k.cube(j%3?0xc52816:0xffc277,j*1.35,Y+r*.74-h/2-(j*j*.062),D,.79,h,.15,.25,0,.09)
 }
}
const palmLeaves=Array.from({length:5},(_,i)=>{
 const v=[],ix=[];
 for(let j=0;j<=18;j++){
  let t=j/18,w=.145*(.11+sin(PI*t)**.63)*(j%3===2?.65:1),h=t*(.87-i*.1)-t*t*.94;
  for(let s of [-1,0,1])v.push(t-.3*abs(s)*w,h-abs(s)*w*.73,s*w);
  if(j)for(let l=0;l<2;l++){let a=j*3+l;ix.push(a-3,a,a-2,a-2,a,a+1)}
 }
 return geo(v,ix)
});
function palm(k,X,D,h){
 let y=height(X,D)-.58,lean=range(-.34,.34);
 for(let i=0;i<9;i++){
  let f=(i+.5)/9,w=h*(.036-f*.016);
  k.add(kitColumn,i%2?0xa35a2b:0x744030,X+h*lean*f*f,y+h*f,D,w,h*.14,w,0,0,-2*lean*f)
 }
 for(let i=0;i<19;i++){
  let f=i%5,s=h*range(.44,.67);
  k.add(palmLeaves[f],[0xc1cf4d,0x71b753,0x249264,0x067c59,0x126052][f],X+h*lean,y+h,D,s,s,s,0,i*2.39+X)
 }
}
const pondMat=shader(`varying vec3 P;varying vec2 q;
void main(){q=position.xy;P=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,common+`
varying vec3 P;varying vec2 q;
void main(){
 vec2 uv=P.xz;vec3 eye=normalize(cameraPosition-P);
 float f=fbm(uv*vec2(.55,4.)+tm*.45);
 float depth=length(q)/11.+.029*sin(tm*2.+uv.y*4.)+.06*(f-.5);
 vec3 c=mix(vec3(.008,.467,.481),vec3(.23,.962,.789),smoothstep(.41,.84,depth)+f*.27);
 c+=vec3(.78,.93,.8)*smoothstep(.68,.92,f);
 c=mix(c,skyMid,.65*pow(1.-eye.y,3.))+vec3(.58,.68,.59)*smoothstep(.87,.916,depth);
 gl_FragColor=vec4(foggy(c,P,1.),1.);
}`,{side:T.DoubleSide});
function grove(k,parent,D){
 let X=(mod(Math.floor(D/54),2)?1:-1)*24;
 let pond=mesh(parent,new T.CircleGeometry(11,60),pondMat,X,-.222*D-6,-D);pond.rotation.x=-PI/2;
 for(let j=0;j<11;j++){
  let a=range(0,TAU);let r=range(11.25,15);
  let u=X+cos(a)*r,z=D+sin(a)*r;
  if(abs(u)>13)palm(k,u,z,range(5,11));
  for(let l=0;l<5;l++){
   let xx=u+range(-1,1),dd=z+range(-1,1);
   k.add(kitGem,l%2?0x31794d:0x82ad42,xx,height(xx,dd),dd,.53,range(.6,1.58),.6,.24,l,l*.3)
  }
 }
}
function crystal(k,X,D,h,w,lunar){
 let y=height(X,D)-2;
 for(let j=0;j<6;j++){
  let H=j?h*range(.36,.77):h,W=j?w*range(.25,.58):w;
  let a=(j%2?1:-1)*(j?range(.19,.73):range(.03,.25));
  let u=X+range(-w,w),z=D+range(-w,w),c=lunar?[0x168fd2,0x6bbfee,0x58dbf4]:[0xbc45cf,0x7074f1,0x683bcd];
  k.add(kitSpire,c[j%3],u-sin(a)*H*.5,y+cos(a)*H*.5,z,W,H,W,0,0,a);
  k.add(kitGem,j%2?0xf381ff:0x68ddff,u-sin(a)*H*.893,y+cos(a)*H*.893,z,W*.74,H*.31,W*.74,0,0,a);
  k.cube(j%2?0x1ff93ff:ice,u-sin(a)*H*.55,y+cos(a)*H*.55,z-W*.73,.042*W,H*.78,.036*W,0,0,a)
 }
}
function island(k,X,D,H,r){
 let Y=height(X,D)+H;
 for(let j=0;j<8;j++){
  let a=j*TAU/8,rr=r*range(.28,.65);
  k.add(kitGem,0xa75749,X+r*.68*cos(a),Y-r*.41,D+r*.68*sin(a),rr,r*range(.66,1.77),rr,.1,a,.18)
 }
 for(let j=0;j<4;j++){
  let q=range(.18,.84)*r;
  k.add(kitColumn,j%2?0xca8253:0xf0af6c,X+q,Y+r*.23,D+r*.25,r*.082,r*.51,r*.082)
 }
 k.add(kitColumn,0xbd6e56,X,Y-r*.3,D,r,r*.75,r,0,0,PI);
 k.add(kitTip,0x733848,X,Y-r*1.21,D,r*1.19,r*1.27,r*1.19,0,.7,PI);
 k.add(kitTile,0xffc783,X,Y+r*.105,D,r*1.07,r*.11,r*1.07);
 for(let j=0;j<9;j++){
  let a=j*TAU/9,u=X+cos(a)*r*.77,z=D+sin(a)*r*.77;
  k.add(kitColumn,0xd99054,u,Y+r*.348,z,r*.083,r*.49,r*.083)
 }
 k.add(kitTile,0xffba57,X,Y+r*.58,D,r,.1*r,r);
 k.add(kitTip,0x227985,X,Y+r*.93,D,r*1.18,r*.68,r*1.18,0,.785);
 k.add(kitGem,shine,X,Y+r*1.5,D,r*.087,r*.245,r*.087)
}
function scenery(k,chunk,n){
 let D=n*L,z=zone(D),Y=height(0,D+54);
 if(n<0&&offset===0)z=0;
 for(let s of [-1,1]){
  let u=D+range(26,86);
  if(n===0&&s===1)continue;
  if(z!==5&&z!==6){
   let r=range(16,39);
   bluff(s*range(86,164),u,r,z===2?range(22,59):range(58,111));
   if(z===1)for(let j=0;j<8;j++){
    let X=range(32,59)*s,dd=D+j*14;
    crag(X,dd,range(6,12),range(24,61))
   }
  }else if(z===5)bluff(s*range(120,169),u,22,32);
  if(z===0&&mod(n,3)===0){
   let dd=D+101,xx=s*range(25,33);
   obelisk(k,xx,dd,24,1.92);
   for(let j=0;j<4;j++)obelisk(k,xx+s*(j+1)*5,dd+5*j,16-2*j,1.12)
  }
  if(z===3){
   for(let j=0;j<6;j++)obelisk(k,s*range(15,26),D+9+j*17,range(11,25),range(1.05,2.1));
   for(let j=0;j<3;j++){
    let X=s*range(38,69),dd=D+range(5,90),y=height(X,dd),r=range(14,32);
    for(let i=0;i<7;i++)k.cube(i==6?warm:i%2?0xaf5e3b:0xe19951,X,y+i*r*.147,dd,r*(1.7-i*.23),r*.188,r*(1.7-i*.23));
    k.add(kitTip,shine,X,y+r*1.13,dd,r*.31,r*.37,r*.31,0,PI*.25)
   }
  }
  if(z===4||z===5)for(let j=0;j<(z===4?8:3);j++)crystal(k,s*range(16,48),D+range(0,107),range(7,31),range(1,4),z===5);
  if(z===6)for(let j=0;j<3;j++)island(k,s*range(30,128),D+rand()*105,range(33,69),range(5,16));
  if(z===2)for(let j=0;j<12;j++)palm(k,s*range(19,54),D+rand()*108,range(5,13))
 }
 if(z===1||z===3)gate(k,D+58,z===3?15:16,z===3);
 if(z===2)for(let j of [27,81])grove(k,chunk.far,D+j);
 if(z===5||z===6&&n%3===0)halo(k,0,D+54,Y+6,21,z===5?ice:shine);
 if(z===0&&mod(n,3)===0)halo(k,0,D+107,height(0,D+107)+9,24)
}



const chunks=new Map(),eventScene=new T.Scene(),coinGroup=group(eventScene);
const sunMat=new T.MeshBasicMaterial({color:0xfff9ac}),rimMat=mat(0xff9c09,{emissive:0xff6306,emissiveIntensity:.46,metalness:.4,roughness:.27});
const sharedCoin=new T.TorusGeometry(.372,.061,8,32),facetGem=new T.OctahedronGeometry(.28),thinCoin=new T.TorusGeometry(.323,.021,5,32);
const shineMat=shader(`varying vec2 q;
void main(){
 q=uv-.5;vec4 p=viewMatrix*modelMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy;gl_Position=projectionMatrix*p;
}`,`varying vec2 q;void main(){
 float r=length(q);float l=pow(max(0.,1.-r*2.),3.)+.28*exp(-abs(q.x*q.y)*530.)*(1.-smoothstep(.06,.32,r));
 gl_FragColor=vec4(1.,.51,.045,l);
}`,{transparent:true,depthWrite:false,blending:T.AdditiveBlending});
const haloPlane=new T.PlaneGeometry(2.6,2.6);
function collectible(X,D,H){
 let m=group(coinGroup,X,height(X,D)+H,-D),spin=group(m);
 mesh(spin,sharedCoin,rimMat);
 mesh(spin,thinCoin,sunMat,0,0,.065);
 let g=mesh(spin,facetGem,sunMat);g.scale.set(.73,1.08,.75);
 mesh(m,haloPlane,shineMat);
 return m
}
const rampMat=shader(`
 varying vec2 coord;void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`,common+`
 varying vec2 coord;void main(){
 float w=abs(coord.x-.5)*2.,y=coord.y;
 vec3 c=mix(vec3(.023,.16,.19),vec3(.118,.51,.51),.6+.34*sin(floor(y*18.)*6.93)+.15*ns(coord*36.));
 c*=.8+.2*smoothstep(.03,.16,fract(y*14.));
 if(w>.89)c=vec3(.965,.532,.16);
 float arrow=fract(y*3.+w*.58-tm*.88);
 if((w<.65&&arrow<.29)||w>.966||y>.98)c=vec3(.53,1.12,1.);
 gl_FragColor=vec4(c,1.);
}`,{side:T.DoubleSide});
function route(z){
 let k=z+offset-10;
 return (5.85+.9*sin(k*.0062))*sin(k*.041+sin(k*.0093)*.51)+1.84*sin(k*.077)+.72*sin(k*.015+runSeed);
}
const takeoff=1.48;
function kicker(parent,X,D,k){
 let v=[],ix=[],uv=[];
 for(let j=0;j<=24;j++)for(let i=0;i<=12;i++){
  let t=j/24,u=i/12,xx=X+(u-.5)*6.8,dd=D-6+t*6;
  v.push(xx,height(xx,dd)+.045+takeoff*t*t,-dd);uv.push(u,t);
  let a=j*13+i;if(j&&i)ix.push(a-14,a-13,a-1,a-13,a,a-1)
 }
 mesh(parent,geo(v,ix,uv),rampMat);
 for(let s of [-1,1]){
  let xx=X+s*3.4;k.cube(0x136e71,xx,height(xx,D)+.47,D,.23,2.16,.22)
 }
}
function hazard(k,X,D,r){
 let y=height(X,D);
 for(let j=-1;j<2;j++){
  let h=(j===0?1.69:1.04)*r,u=X+j*r*.66,w=j?.56:.79;
  k.add(kitGem,0x563444,u,y+.063,D,r*w,h,r*.73,.15,j*.14,-j*.41+.14);
  k.add(kitGem,0x1ff4809,u+j*r*.18,y+h*.37,D-r*.485,r*.092,h*.4,r*.086,0,0,-j*.5+.14);
  k.add(kitGem,0x332333,u+j*r*.12,y+h*.14,D-r*.32,r*w*.8,h*.68,r*.51,.32,j*.33,-j*.56+.17)
 }
 for(let s of [-1,1])k.cube(0x1ff440c,X+s*.251*r-.15*r,y+r*1.04,D-r*.62,.101*r,r*.83,.066*r,.25,0,s*.798)
}

function makeSection(n){
 let D=n*L,oldSeed=seed;
 seed=(Math.imul(n+offset/L,1103515245)+948267+(n===0?0:runSeed))>>>0;
 let chunk={n,far:group(cliffs),near:group(actors),items:[]};chunks.set(n,chunk);
 let distant=new Kit(),k=new Kit();scenery(distant,chunk,n);
 if(pos.length)stampStone(chunk.far);distant.bake(chunk.far);
 scatter(chunk.near,D);
 for(let s of [-1,1])pole(chunk.near,route(D+18)+s*8,D+18,s,3.8);
 if(n>=0||offset>0){
  let hard=mod(n,3)===1, launch=(n%2===0||hard||rand()<.13),launchZ=D+58,launchX=n===0?0:route(launchZ);
  if(launch){
   kicker(chunk.near,launchX,launchZ,k);
   chunk.items.push({type:'ramp',X:launchX,Z:launchZ})
  }
  for(let j=0;j<13;j++){
   let Z=D+9+j*7.7;
   let X=n===0&&j<5?0:route(Z),H=1;
   if(launch&&Z>launchZ-22&&Z<launchZ+30){
    let u=clamp((Z-launchZ)/33);
    X=launchX;H+=max(0,4*u*(1-u)*5.5)+1.2*ease((Z-launchZ+6)/6)*(1-u)
   }
   if(j===4||j===5||j===12)continue;
   if(j==9&&mod(n,2))continue;
   let model=collectible(X,Z,H);
   chunk.items.push({type:'sun',model,X,Z,H})
  }
  let tests=n===0?[35,90]:launch?[19,38,86,99]:[17,36,55,78,97];
  for(let [i,z] of tests.entries()){
   let Z=D+z,c=route(Z);
   if(launch&&z>32&&z<91)c=launchX;
   if(n===0&&z===35)c=0;
   let sign=c>0?-1:1,center=abs(c)>4.4&&rand()<.31;
   let X=center?0:c+sign*range(5,8),r=range(1.08,1.66);
   if(n===0&&z===90)X=-6;
   for(let u of [X,c-sign*range(7,12)]){
    if(abs(u)>12||mod(n,3)===0&&z<48&&abs(u)<4.35||abs(u)<2.45&&i%2&&rand()<.68)continue;
    let rock=new Kit();hazard(rock,u,Z,r);let obj=rock.bake(chunk.near);chunk.items.push({type:'rock',X:u,Z,r,obj})
   }
  }
 }
 k.bake(chunk.near);seed=oldSeed
}
function destroyChunk(c){
 for(let obj of [c.far,c.near]){
  obj.traverse(m=>{if(m.isMesh)m.geometry.dispose()});obj.removeFromParent()
 }
 for(let j=flags.length-1;j>=0;j--)if(flags[j].flag.parent===c.near){flags[j].flag.material.dispose();flags.splice(j,1)}
 for(let i of c.items)if(i.model)i.model.removeFromParent();
 chunks.delete(c.n)
}
function stream(force=false){
 let idx=Math.floor(d/L);
 for(let c of chunks.values())if(force||c.n<idx-2||c.n>idx+5)destroyChunk(c);
 for(let n=idx-2;n<=idx+5;n++)if(!chunks.has(n))makeSection(n);
 if(force)lastTile=-999
}
function animateSection(t){
 for(let c of chunks.values()){
  let close=c.n*L-d;
  c.near.visible=close>-126&&close<223;
  for(let i of c.items){
   if(i.type==='rock'){
    if(i.smashed){i.obj.visible=false}
    else i.obj.visible=i.Z>d-2.9||abs(i.X-x)>3.4||!!keys.KeyQ;
   }
   if(!i.model)continue;
   let m=i.model;m.visible=!i.used&&i.Z>d-1.6&&i.Z<d+123;
   if(!m.visible)continue;
   let a=t*3+i.Z*.087;
   let magnet=clamp(1-Math.hypot(i.X-x,i.Z-d)/(rush?9:3));
   m.position.set(lerp(i.X,x,magnet*.8),lerp(height(i.X,i.Z)+i.H+.15*sin(a),y+.86,magnet*.75),-i.Z);
   m.children[0].rotation.y=.69*sin(a);
   m.children[0].rotation.z=t*.88+i.Z;
   m.scale.setScalar(clamp((d+123-i.Z)*.062))
  }
 }
}


let mode='menu',time=0,rideTime=0,peak=0,view=0,keys={},jump=0;
let x,d,y,vy,speed,steer,angle,tuck,brake,air,impact,camAngle,turn,boost,normal=V(),heading,grounded,zoom;

// Carving effects
const fx=new T.Scene();fx.add(drifts);
const trailN=400,trail=[];
let stripGeo=new T.BufferGeometry(),stripVerts=new Float32Array(trailN*3*3),stripUV=new Float32Array(trailN*3*2),stripIdx=[];
for(let i=0;i<trailN-1;i++)for(let j=0;j<2;j++){let k=i*3+j;stripIdx.push(k,k+1,k+3,k+3,k+1,k+4)}
stripGeo.setAttribute('position',new T.BufferAttribute(stripVerts,3));stripGeo.setAttribute('uv',new T.BufferAttribute(stripUV,2));stripGeo.setIndex(stripIdx);
let stripe=mesh(fx,stripGeo,shader(`varying vec2 coord;varying vec3 P;
 void main(){P=position;coord=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,common+`
 varying vec2 coord;varying vec3 P;
 void main(){
 float r=coord.x+.066*(ns(P.xz*26.)-.5)+.095*(ns(P.xz*6.)-.5);
 float q=abs(r);
 float channel=(1.-smoothstep(.58,.72,q))*(.36+.067*cos(r*31.));
 float lip=smoothstep(.53,.69,q)*(1.-smoothstep(.72,.97,q));
 float l=smoothstep(.45,.57,r)*(1.-smoothstep(.58,.68,r));
 float a=lip*.42+channel+l*.42;
 vec3 c=mix(vec3(.47,.185,.092),vec3(1.,.844,.535),sat(lip*2.79));
 c+=.25*(ns(P.xz*46.)-.5);
 c=mix(c,c*skyMid+.06,night);c=mix(c,vec3(1.,.79,.16),fire);gl_FragColor=vec4(c,a*(1.-smoothstep(8.,23.,distance(P,cameraPosition)))*coord.y);
 }`,{side:T.DoubleSide,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
stripe.frustumCulled=false;stripe.renderOrder=1;
function mark(){
 let last=trail[0];
 if(last&&Math.hypot(last.x-x,last.d-d)<.10&&last.on===grounded)return;
 let w=.31+abs(sin(heading-angle))*.83+brake*.14;
 let dx=cos(angle)*w,dz=sin(angle)*w;
 trail.unshift({x,d,w,dx,dz,on:grounded,pts:[-1,0,1].map(s=>[x+dx*s,height(x+dx*s,d-dz*s)+.008,-d+dz*s])});
 if(trail.length>trailN)trail.pop()
}
function marks(){
 let n=trail.length;
 for(let j=0;j<n;j++){
  let b=trail[j];
  for(let i=0;i<3;i++){
   let k=3*j+i;
   stripVerts.set(b.pts[i],k*3);
   stripUV[k*2]=i-1;stripUV[k*2+1]=b.on?min(1,(n-j-1)/5):0
  }
 }
 stripGeo.attributes.position.needsUpdate=stripGeo.attributes.uv.needsUpdate=true;stripGeo.setDrawRange(0,max(0,(n-1)*12))
}
const maxParts=9200,parts=[],particleGeo=new T.BufferGeometry(),particlePos=new Float32Array(maxParts*3),particleData=new Float32Array(maxParts*4);
particleGeo.setAttribute('position',new T.BufferAttribute(particlePos,3));particleGeo.setAttribute('info',new T.BufferAttribute(particleData,4));
U.px={value:1};
const spray=new T.Points(particleGeo,shader(`
attribute vec4 info;varying vec4 data; uniform float px;
void main(){
 vec4 mv=modelViewMatrix*vec4(position,1.);
 gl_Position=projectionMatrix*mv;
 data=info;gl_PointSize=clamp(info.x*px/max(.1,-mv.z),1.,350.);
 data.y*=smoothstep(.5,1.8,-mv.z);
}`,common+`
varying vec4 data;
void main(){
 vec2 uv=gl_PointCoord-.5;float r=dot(uv,uv);
 float a=data.y;vec3 color;
 if(data.w>.5){
   float b=fbm(uv*5.+data.z*375.);
   float shape=sat(1.-sqrt(r)*2.15+(b-.5)*.93);
   a*=shape*shape*.94;
   color=mix(vec3(.881,.426,.203),vec3(1.,.92,.723),sat(.135+b-uv.y*.97));
 }else{
   a*=1.-smoothstep(.081,.24,r);
   color=mix(vec3(.642,.262,.111),vec3(1.,.938,.664),data.z);
 }
 gl_FragColor=vec4(mix(color*mix(vec3(1.),vec3(.39,.66,1.3),night),vec3(1.,.74,.22),fire),a);
}`,{transparent:true,depthWrite:false}));
fx.add(spray);spray.frustumCulled=false;spray.renderOrder=2;
let emit=0,motes=0;
function sandStep(dt){
 let force=abs(steer)*.94+brake+impact*1.7,factor=speed/19;
 if(grounded){
  emit+=dt*(1890+force*4900)*factor;
  motes+=dt*(166+force*360)*factor;
  while((emit>=1||motes>=1)&&parts.length<maxParts){
   let dust=motes>=1;if(dust)motes--;else emit--;
   let side=rand()<clamp(.5+.47*steer,.03,.97)?-1:1;
   let a=heading;
   let offset=side*range(.105,.207),tail=range(.02,.674);
   let X=x+cos(a)*offset-sin(a)*tail,Z=-d+sin(a)*offset+cos(a)*tail;
   let power=range(.26,1.32)*(1.05+force*1.42)*(.56+.44*factor);
   let out=side*power*range(.8,2.99),back=power*range(.14,1.52);
   let vx=out*cos(angle)-back*sin(angle)+.38,vz=out*sin(angle)+back*cos(angle);
   let vy=power*range(.73,3.05)-(normal.x*vx+normal.z*vz)/normal.y;
   let dur=range(.22,.58)*(dust?1.64:1);
   parts.push({x:X,y:height(X,-Z)+.046,z:Z,vx,vy,vz,dur,t:0,size:dust?range(.55,1.16)*(1+force*.23):range(.005,.028),alpha:dust?range(.5,.91):range(.55,1),tint:rand(),dust})
  }
 }
 for(let i=parts.length-1;i>=0;i--){
  let p=parts[i];p.t+=dt;
  if(p.t>=p.dur){parts[i]=parts[parts.length-1];parts.pop();continue}
  if(p.dust){p.vy*=exp(-dt*3.59);p.vx=damp(p.vx,1.06,2.3,dt);p.vz*=exp(-dt*2)}
  else p.vy-=dt*12.7;
  p.x+=dt*p.vx;p.y+=dt*p.vy;p.z+=dt*p.vz
 }
}
function sandDraw(){
 U.px.value=render.domElement.height*.5*camera.projectionMatrix.elements[5];
 for(let i=0;i<parts.length;i++){
  let p=parts[i],f=p.t/p.dur;
  particlePos[3*i]=p.x;particlePos[3*i+1]=p.y;particlePos[3*i+2]=p.z;
  particleData[4*i]=p.size*(p.dust?.39+f*2.94:1);
  particleData[4*i+1]=p.alpha*(1-f*f)*(p.dust?1-f*.81:1);particleData[4*i+2]=p.tint;particleData[4*i+3]=+p.dust
 }
 particleGeo.attributes.position.needsUpdate=particleGeo.attributes.info.needsUpdate=true;particleGeo.setDrawRange(0,parts.length);
 marks();render.render(fx,camera)
}
// Wind and sand
let sound,master,wind,scrape,low,enabled=true;
function initSound(){
 if(sound){sound.resume();return}
 if(!window.AudioContext)return;
 sound=new AudioContext();master=sound.createGain();master.connect(sound.destination);master.gain.value=0;
 let buffer=sound.createBuffer(1,sound.sampleRate*5,sound.sampleRate),arr=buffer.getChannelData(0);
 for(let i=0;i<arr.length;i++)arr[i]=Math.random()*2-1;
 function layer(freq,q){
  let src=sound.createBufferSource(),filter=sound.createBiquadFilter(),gain=sound.createGain();
  src.buffer=buffer;src.loop=true;src.playbackRate.value=.83+Math.random()*.54;
  filter.type='bandpass';filter.frequency.value=freq;filter.Q.value=q;
  src.connect(filter);filter.connect(gain);gain.connect(master);src.start();return{gain:gain.gain,freq:filter.frequency}
 }
 wind=layer(344,.54);scrape=layer(2451,.61);low=layer(84,.86)
}

let musicOn=true,beatAt=0,beatIndex=0;
function scoreMusic(){
 if(!sound||!enabled||!musicOn||mode!=='ride')return;
 const t=sound.currentTime;
 if(beatAt<t-.3)beatAt=t;
 while(beatAt<t+.074){
  const k=beatIndex%16,bar=Math.floor(beatIndex/16)%8,wait=max(0,beatAt-t);
  let bass=[73.416,73.416,58.27,65.406,73.416,87.307,58.27,65.406][bar];
  if(k===0||k===9||k===6&&rush){
   bell(bass,.141,.87,bass*.997,wait,'triangle');
   bell(bass/2,.132,1.3,bass/2,wait)
  }
  if(k%4===0||k===11&&rush)bell(146,.29,.221,39,wait);
  if(k===4||k===12)bell(276,.133,.135,132,wait,'triangle');
  let melody=[[0,0,440,0,0,0,523,0,0,587,0,0,0,0,392,0],
   [294,0,0,0,0,0,349,0,0,0,440,0,0,0,0,0],
   [0,0,587,0,0,0,0,659,0,0,698,0,0,587,0,0],
   [523,0,0,0,0,0,392,0,0,0,0,0,0,0,0,0]][bar%4][k];
  if(melody){
    let f=melody*(place===5?1:.5);
    bell(f,.087,.714,f*.997,wait,'triangle');bell(f*2,.031,.525,f*2,wait);
    bell(f,.038,.69,f,wait+.283)
  }
  if((rush||flow>56)&&k%2===0)bell(bass*[4,6,8,6][(k>>1)%4],.063,.31,bass*4,wait,'triangle');
  beatIndex++;beatAt+=rush?.119:.145
 }
}
$('music').onclick=()=>{musicOn=!musicOn;$('music').setAttribute('aria-pressed',String(musicOn));$('music').style.opacity=musicOn?'1':'.51';$('musicCut').style.display=musicOn?'none':'inline'};


function audioUpdate(){
 scoreMusic();
 if(!sound)return;
 let t=sound.currentTime,carve=abs(steer)+brake,f=speed*.05;
 master.gain.setTargetAtTime(mode==='ride'&&enabled?.42:0,t,.09);
 wind.freq.setTargetAtTime(158+speed*8+32*sin(time*2.5),t,.13);
 wind.gain.setTargetAtTime(f*(.71+.1*sin(time*4)),t,.087);
 scrape.gain.setTargetAtTime(grounded?(.064+.2*carve+impact*.34)*f*(.92+.19*sin(time*32)+.12*sin(time*43)):0,t,.027);
 scrape.freq.setTargetAtTime(800+speed*76+560*carve,t,.06);
 low.gain.setTargetAtTime((grounded?f*.73+impact*4+.45*carve:.25)+U.danger.value*2.7,t,.038)
}
$('sound').onclick=()=>{enabled=!enabled;$('wave').style.display=enabled?'':'none';$('silent').style.display=enabled?'none':'inline';$('silent').removeAttribute('hidden');if(enabled)initSound();audioUpdate()};


const sparks=[],sg=new T.BufferGeometry(),sp=new Float32Array(2400*3),sc=new Float32Array(2400*3);
sg.setAttribute('position',new T.BufferAttribute(sp,3));sg.setAttribute('s',new T.BufferAttribute(sc,3));
let glitters=new T.Points(sg,shader(`uniform float px;attribute vec3 s;varying vec3 c;
void main(){
 vec4 p=modelViewMatrix*vec4(position,1.);c=s;gl_PointSize=clamp(s.x*px/max(-p.z,.8),1.,95.);gl_Position=projectionMatrix*p;
}`,`varying vec3 c;
void main(){
 vec2 u=gl_PointCoord-.5;float r=length(u);
 float a=1.-smoothstep(.0,.5,r);
 gl_FragColor=vec4(c.z==1.?vec3(1.,.165,.035):vec3(1.,.66,.142),a*a*c.y*1.7);
}`,{transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
fx.add(glitters);glitters.frustumCulled=false;glitters.renderOrder=5;
function burst(X,Y,Z,num,id){
 for(let j=0;j<num&&sparks.length<2400;j++){
  let a=rand()*TAU,r=range(.3,5.6);
  sparks.push({x:X,y:Y,z:Z,vx:r*cos(a),vy:range(0,6),vz:r*sin(a),t:0,dur:range(.24,.74),size:range(.035,id===2?.154:.197),id})
 }
}
function sparkStep(dt){
 if(rush||flame>.31)burst(x+range(-.18,.18),y+.1,-d+.31,rush?4:1,2);
 for(let i=sparks.length-1;i>=0;i--){
  let p=sparks[i];p.t+=dt;
  if(p.t>p.dur){sparks[i]=sparks[sparks.length-1];sparks.pop();continue}
  p.x+=dt*p.vx;p.y+=dt*p.vy;p.z+=dt*p.vz;p.vy-=dt*9.88
 }
}
function sparkDraw(){
 for(let [i,p] of sparks.entries()){
  let k=i*3;
  sp[k]=p.x;sp[k+1]=p.y;sp[k+2]=p.z;
  sc[k]=p.size;sc[k+1]=1-p.t/p.dur;sc[k+2]=p.id
 }
 sg.attributes.position.needsUpdate=sg.attributes.s.needsUpdate=true;sg.setDrawRange(0,sparks.length)
}
const wall=mesh(fx,new T.PlaneGeometry(460,182),shader(`
 varying vec2 coord;
 void main(){coord=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`,common+`
 varying vec2 coord;
 void main(){
  vec2 p=coord*vec2(.055,.058);
  float veil=fbm(p*.78+vec2(0.,-tm*.37));
  float billow=fbm(p*2.7+vec2(.23,-.52)*tm+veil*2.3);
  float top=1.-smoothstep(36.,62.,coord.y-49.*(veil-.5)-22.*(billow-.5));
  float streak=abs(coord.x+sin(11.*coord.y)*.45+5.*sin(coord.y*.27)-24.*sin(floor(tm*.52)*9.));
  float flash=pow(max(0.,cos(tm*3.27)),32.);
  vec3 c=mix(vec3(.175,.057,.091),vec3(.93,.454,.151),smoothstep(.27,.76,veil*.58+billow*.42+.11*coord.y/50.));
  c+=vec3(1.,.882,.62)*flash*(.24+exp(-streak*2.1)*2.);
  gl_FragColor=vec4(c,top);
 }`,{side:T.DoubleSide,transparent:true,depthWrite:false}));
wall.renderOrder=-2;wall.frustumCulled=false;
const effects=new T.Scene();
U.back={value:0};
let edge=mesh(effects,new T.PlaneGeometry(2,2),shader(`
 varying vec2 q;void main(){q=position.xy;gl_Position=vec4(position.xy,0.,1.);}
`,common+`
 varying vec2 q;uniform float back;
 void main(){
  float r=length(q);
  float a=atan(q.y,q.x);
  float v=pow(clamp(r*.83,0.,1.),3.);
  vec2 p=q*vec2(2.8,1.9);
  float f=fbm(p+vec2(tm*.21,-tm*.39));
  float w=fbm(4.*p+vec2(-tm*.88,tm*.19)+f*3.4);
  float roll=clamp(f+w-.91,0.,1.);
  float dust=clamp((danger*1.33+v*.93-1.+.88*(f+w-1.))*.88,0.,1.)*min(1.,danger*3.);
  vec3 cloud=mix(vec3(.235,.069,.097),vec3(.96,.54,.24),clamp(w-.13+roll,.0,1.));
  float streak=pow(ns(vec2(a*128.,r*3.8-tm*16.)),6.);
  float boost=fire*(v*(.27+1.23*streak)+.026);
  float hit=shock*(.09+.68*v);
  vec3 c=mix(cloud,vec3(1.,.76,.21),sat(boost*9.));
  c=mix(c,vec3(1.,.129,.032),sat(hit*4.));
  gl_FragColor=vec4(c,min(.96,dust+boost+hit));
 }`,{transparent:true,depthTest:false,depthWrite:false}));
edge.frustumCulled=false;
const sails=new T.Group();world.add(sails);
let birdGeo=geo([0,0,.24,-.35,.2,.04,-.85,.1,.25,-.33,.16,-.05,0,0,-.17,.35,.2,.04,.85,.1,.25,.33,.16,-.05],[0,1,4,1,3,4,1,2,3,0,4,5,4,7,5,5,7,6]);
for(let i=0;i<14;i++){
 const b=mesh(sails,birdGeo,new T.MeshBasicMaterial({color:0x502e37,side:T.DoubleSide}));b.scale.setScalar(range(.78,1.54))
}
function animateLife(t){
 wall.visible=!free&&mode!=='menu';
 wall.position.set(x,y+gap*.222+.3,-d+gap+1.1);
 for(let [i,b] of sails.children.entries()){
  let a=1.6+i*.24+t*.22;
  b.position.set(33*sin(t*.126)+cos(a)*11,height(0,d+80)+28+3*sin(a*.87),-d-94-sin(a)*19);
  b.rotation.set(.15,cos(a),.31*sin(a));b.scale.y=sin(t*3.45+i)*.91+.26
 }
}



let recentMoves=[],runSeed=0,free=false,startPlace=0,offset=0,points,combo,chain,flow,rush,gap,hit,grace,flame,coins,maxCombo,trickCount,nearCount,
 carveTime,carveSign,flight,rotation,nextMove,spinA,flipA,grip,grabbed,airMoves,lift,place,baseDist,cheer,toastTime,
 highest=0,longest=0,personal=false,stormPace=0,locationTime=0;
try{highest=Number(localStorage.getItem('sunslip2.score'))||0;longest=Number(localStorage.getItem('sunslip2.distance'))||0}catch{}
const pretty=n=>Math.floor(n).toLocaleString('en-US'),distance=()=>offset+d-baseDist;
function bell(f,a=.11,dur=.27,end=f,delay=0,wave='sine'){
 if(!enabled||!sound)return;
 let b=sound.createOscillator(),gain=sound.createGain(),t=sound.currentTime+delay;
 b.type=wave;b.frequency.setValueAtTime(f,t);b.frequency.exponentialRampToValueAtTime(end,t+dur);
 gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(a,t+.012);gain.gain.exponentialRampToValueAtTime(.0001,t+dur);
 b.connect(gain);gain.connect(master);b.start(t);b.stop(t+dur+.01)
}
function fanfare(scale=[293.66,440,587.33,880]){
 scale.forEach((f,i)=>bell(f,.186,.75,f,i*.08,'triangle'))
}
function toast(msg,dur=1.28){
 toastTime=dur;let el=$('toast');el.textContent=msg;el.getAnimations().forEach(a=>a.cancel());el.animate([{transform:'translateY(8px) scale(.91)'},{transform:'translateY(0) scale(1)'}],{duration:208})
}
function earn(value,amount,label='',link=true){
 if(link){
  combo=min(12,chain>0?combo+1:1);chain=4.9;maxCombo=max(combo,maxCombo)
 }else if(combo)chain=min(5,chain+.45);
 let s=value*max(combo,1)*(rush>0?2:1);points+=s;
 if(label)toast(label+'   +'+pretty(s));
 if(rush<=0)flow=min(100,flow+amount);
 if(flow>=100&&rush<=0){
  rush=5.8;grace=max(grace,.9);fanfare([330,494,660,988,1320]);toast('SUNRUSH   ×2',1.8);
  burst(x,y+.9,-d,100,2)
 }
}
function crash(reason){
 if(grace>0||rush>0)return;
 hit=1;impact=1;grace=1.3;speed=max(5.5,speed*.41);if(!free)gap=max(0,gap-11);
 combo=chain=0;flow*=.58;flame=0;toast(reason,1.48);
 bell(126,.95,.56,29,0,'triangle');bell(71,.46,.49,18);
 burst(x,y+.75,-d,56,1)
}
function launch(ramp){
 let vel=speed,T=ramp?1.52:1.04;
 let dd=cos(angle)*vel*T,dx=sin(angle)*vel*T;
 let drop=(height(x+dx,d+dd)-y)/T;
 vy=8.9*T+clamp(drop,-9,4);grounded=false;jump=0;
 rotation=nextMove=null;flight=0;spinA=flipA=grip=0;grabbed=0;airMoves=[];
 if(ramp){toast('LAUNCH',.57);bell(189,.18,.39,659)}
 else bell(140,.12,.27,281)
}
function startMove(k){
 if(grounded||mode!=='ride')return;
 let axis=['KeyA','ArrowLeft','KeyD','ArrowRight'].includes(k)?'spin':['KeyW','ArrowUp','KeyS','ArrowDown'].includes(k)?'flip':null;
 if(!axis)return;
 let sign=['KeyA','ArrowLeft','KeyW','ArrowUp'].includes(k)?-1:1;
 let move={axis,sign,progress:0,duration:axis==='spin'?.545:.605};
 if(!rotation)rotation=move;
 else if(rotation.progress>.43)nextMove=move
}
function doTricks(dt){
 flight+=dt;
 let grabbing=keys.ShiftLeft||keys.ShiftRight||keys.KeyG;
 grip=damp(grip,grabbing?1:0,12,dt);if(grabbing)grabbed+=dt;
 if(!rotation)return;
 let m=rotation;m.progress=min(1,m.progress+dt/m.duration);
 let a=ease(m.progress)*m.sign*TAU;
 if(m.axis==='spin')spinA=a;else flipA=a;
 if(m.progress>=1){
  airMoves.push(m.axis==='spin'?'360':m.sign===-1?'Frontflip':'Backflip');
  spinA=flipA=0;rotation=nextMove;nextMove=null;bell(494,.089,.24,820)
 }
}
function land(){
 grounded=true;impact=1;lift=0;
 let bad=rotation&&rotation.progress>.085&&rotation.progress<.835;
 if(rotation&&rotation.progress>=.835)airMoves.push(rotation.axis==='spin'?'360':rotation.sign<0?'Frontflip':'Backflip');
 if(grabbed>.16)airMoves.push('Grab');
 if(bad&&!rush)crash('Wipeout');
 else if(flight>.3){
  let clean=!rotation||rotation.progress>=.93;
  let n=airMoves.length;
  if(n){
   let phrase=airMoves.join(' + '),factor=recentMoves[0]===phrase?.57:recentMoves.length?1.26:1;
   recentMoves.unshift(phrase);recentMoves.length=min(2,recentMoves.length);
   trickCount+=n;earn(Math.round(((clean?195:110)*n+(n>1?160:0))*factor),factor*(14*n+(clean?7:0)),phrase);
   fanfare([440,554,660]);flame=clean?1.45:.73;burst(x,y+.4,-d,36,0);
   speed=min(35,speed+(clean?2.35:.87)*factor)
  }else if(flight>.69){
   earn(55,6,'Clean landing',false);flame=.55;bell(192,.2,.29,89)
  }
 }
 rotation=nextMove=null;spinA=flipA=grip=grabbed=0;airMoves=[]
}
function interact(){
 let step=0;
 for(let c of chunks.values()){
  if(abs(c.n*L+L*.5-d)>L*.5+14)continue;
  for(let o of c.items){
   if(o.used)continue;
   let dz=o.Z-d,dx=abs(o.X-x);
   if(dz>10||dz<-2.4)continue;
   if(o.type==='sun'){
    let dy=abs(height(o.X,o.Z)+o.H-y-.72);
    if((abs(dz)<1.32&&dx<2.17&&dy<2.15)||(rush&&abs(dz)<2.1&&dx<9)){
     o.used=true;coins++;earn(25,3.8,'',false);cheer=.29;
     let f=[587,659,784,880,1046,1174][(coins-1)%6];bell(f,.135,.28);bell(f*2,.031,.18);
     burst(o.X,height(o.X,o.Z)+o.H,-o.Z,15,0)
    }
   }else if(o.type==='rock'){
    if(abs(dz)<o.r*.83&&dx<o.r*1.1+.23&&y-height(x,d)<o.r*1.49){
     o.used=true;
     o.smashed=true;burst(o.X,y+.6,-o.Z,53,1);if(rush){earn(120,0,'Smash');burst(o.X,y+1,-o.Z,42,2)}
     else crash('Rock hit')
    }else if(dz<-.44){
     o.used=true;
     if(dx<o.r+1.85&&grace<=0){
      nearCount++;earn(90,9,grounded?'Close call':'Flyover');bell(415,.134,.33,832)
     }
    }
   }else if(grounded&&dz<=6&&dx<3.41){
    if(dz>0)step=takeoff*(1-dz/6)**2+.05;
    else if(dz>-.5){o.used=true;step=takeoff+.05;y=height(x,d)+step;launch(true)}
   }
  }
 }
 if(grounded){lift=step;y=height(x,d)+lift}
}
function saveRun(){
 if(!free){
  personal=points>highest;highest=max(highest,Math.floor(points));longest=max(longest,Math.floor(distance()));
  try{localStorage.setItem('sunslip2.score',String(highest));localStorage.setItem('sunslip2.distance',String(longest))}catch{}
 }
}
function reset(){
 if(mode!=='menu'||chunks.size>0)runSeed=Math.floor(Math.random()*100000);trail.length=parts.length=sparks.length=0;emit=motes=0;
 offset=0;baseDist=free?startPlace*span:0;x=0;d=baseDist;y=height(0,d);vy=0;
 steer=angle=tuck=brake=air=impact=camAngle=turn=rideTime=peak=heading=jump=0;speed=10;grounded=true;normal.copy(grndNorm(x,d));zoom=1;
 points=combo=chain=flow=rush=hit=grace=flame=coins=maxCombo=trickCount=nearCount=carveTime=carveSign=flight=spinA=flipA=grip=grabbed=lift=cheer=toastTime=0;
 gap=79;stormPace=18.8;recentMoves=[];toast('');toastTime=0;rotation=nextMove=null;personal=false;airMoves=[];place=zone(d);locationTime=2.84;stream(true);
}
function tick(dt){
 rideTime+=dt;
 let input=+(keys.KeyD||keys.ArrowRight||false)-(keys.KeyA||keys.ArrowLeft||false);
 if(abs(x)>8.9)input=lerp(input,-Math.sign(x),clamp((abs(x)-8.9)/3.2));
 steer=damp(steer,input,grounded?9:4,dt);
 tuck=damp(tuck,grounded&&(keys.KeyW||keys.ArrowUp)?1:0,7,dt);
 brake=damp(brake,grounded&&(keys.KeyS||keys.ArrowDown)?1:0,9,dt);
 angle=damp(angle,steer*(rush?.54:.744),grounded?5.8:1.31,dt);
 heading=angle+steer*(.35+brake*.51)+brake*.38+.13*(1-abs(steer))+.12*air;
 let norm=grndNorm(x,d),slope=(norm.x*sin(angle)-norm.z*cos(angle))/norm.y;
 speed=clamp(speed+dt*(rush>0?(34-speed)*4.5:grounded?9.09+9.4*slope+4.19*tuck-.023*speed*speed-1.6*abs(steer)-17*brake+6.6*clamp(flame):.52),5,36);
 peak=max(peak,speed);
 if(jump>0&&grounded)launch(false);jump-=dt;
 if(!grounded)doTricks(dt);
 let ds=cos(angle)*speed*dt;
 x+=sin(angle)*speed*dt;d+=ds;
 if(d>=rebase){
  d-=rebase;offset+=rebase;y+=rebase*.222;
  for(let p of [...parts,...sparks]){p.z+=rebase;p.y+=rebase*.222}
  for(let t of trail){t.d-=rebase;for(let p of t.pts){p[1]+=rebase*.222;p[2]+=rebase}}
  stream(true)
 }
 if(!chunks.has(Math.floor(d/L)+5))stream();
 let h=height(x,d);
 if(grounded){vy=(h-y)/dt;y=h}
 else{vy-=17.8*dt;y+=vy*dt;if(y<=h&&flight>.08){y=h;land()}}
 interact();
 if(grounded&&abs(steer)>.45&&speed>13&&abs(x)<10.3&&grace<=0){
  if(carveSign!==Math.sign(steer))carveTime=0;
  carveSign=Math.sign(steer);carveTime+=dt;
  if(carveTime>.52){earn(48,6,'Carve');carveTime=-.37}
 }else carveTime=max(0,carveTime-dt*1.9);
 points+=ds*(rush?4:2);
 chain=max(0,chain-dt);if(chain<=0)combo=0;
 if(rush>0){rush=max(0,rush-dt);flow=100*rush/5.8;if(rush===0)grace=.55}
 hit=max(0,hit-dt*1.56);flame=max(0,flame-dt);grace=max(0,grace-dt);cheer=max(0,cheer-dt);
 toastTime=max(0,toastTime-dt);locationTime=max(0,locationTime-dt);
 if(zone(d)!==place){place=zone(d);locationTime=2.9;earn(220,4,'',false);fanfare([293,440,587])}
 impact*=exp(-6*dt);
 air=damp(air,grounded?0:1,10,dt);
 normal.lerp(grounded?norm:up,1-exp(-dt*(grounded?29:6))).normalize();
 camAngle=damp(camAngle,angle*.59,4.52,dt);
 turn=damp(turn,steer,4,dt);
 zoom=damp(zoom,[1,.71,1.44][view]+.138*clamp(rush)+.075*air,4,dt);
 mark();sandStep(dt);sparkStep(dt);
 if(!free){
  stormPace=18.9+5.25*(1-exp(-distance()/565))+min(4.35,distance()*.00171)+1.14*sin(d*.018);
  gap=clamp(gap+ds-stormPace*dt,0,105);
  if(gap<=0){saveRun();show('finished')}
 }
}

function draw(dt){
 grade(d);animateSection(time);animateLife(time);
 let intro=mode==='menu'?1:0;
 let introMix=intro?1:free?0:1-clamp(rideTime/1.08);introMix=introMix*introMix*(3-2*introMix);
 let t=time,v=intro?0:speed,lean=steer;
 boardPos.value.set(x,y,-d);
 rider.position.set(x,y-.003,-d);
 let forward=V(sin(heading+introMix*.64),0,-cos(heading+introMix*.64)).projectOnPlane(normal).normalize();
 let right=forward.clone().cross(normal).normalize();
 rider.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right,normal,forward.negate()));
 if(!grounded){
   let p=V(0,.69,0).applyQuaternion(rider.quaternion);rider.position.add(p);
   rider.rotateY(spinA);rider.rotateX(flipA);rider.rotateZ(grip*.39);
   rider.position.sub(V(0,.69,0).applyQuaternion(rider.quaternion))
 }else{
   rider.rotateX(.41*lift);rider.rotateZ(hit*.36*sin(t*24))
 }
 deck.rotation.z=-steer*.19;deck.rotation.x=air*.19;
 pose(t,v,lean,tuck,air,impact,introMix);
 let portrait=camera.aspect<1;
 let dist=(4.53+speed*.04)*zoom*(portrait?1.18:1);
 let rot=camAngle;
 let cx=x-sin(rot)*dist,cz=-d+cos(rot)*dist;
 let cy=max(y+2.72*zoom+.064*sin(t*2)-.18*tuck,height(cx,-cz)+1.08);
 let side=portrait?-.046:min(.36,camera.aspect*.185);
 let base=height(x,d);
 let w=sin(angle)*2.15,z=cos(angle)*2.15;
 let smoothY=.27*(height(x+w,d+z)+height(x-w,d-z)-2*base);
 let airHeight=max(0,y-base);
 let adjust=smoothY*.67-min(1.05,.134*airHeight);
 cy=max(cy+adjust,height(cx,-cz)+1.2);
 let cam=V(cx,cy,cz);
 let target=V(x+.6*sin(rot),y+adjust+1.51*zoom+.13*air+.025*cos(t*2),-d-.52*cos(rot));
 let alpha=(.255)+.056*sin(t*.17),introDist=portrait?5.25:4.28;
 cam.lerp(V(x+sin(alpha)*introDist,y+(portrait?2.13:1.53)+.068*cos(t*.49),-d+cos(alpha)*introDist),introMix);
 target.lerp(V(x-side*3.35*cos(alpha),y+.953+(portrait?.53:0),-d+side*3.35*sin(alpha)),introMix);
 if(keys.KeyQ&&!intro){
  cam.set(x,y+1.52,-d-4.1);target.set(x,y+1.48,-d)
 }
 cam.x+=hit*.078*sin(84*t);cam.y+=hit*.09*sin(72*t);
 camera.position.copy(cam);camera.lookAt(target);camera.rotateZ(-.046*turn);
 camera.fov=lerp(53+v*.36+4.3*clamp(rush),45,introMix);camera.updateProjectionMatrix();camera.updateMatrixWorld();
 U.origin.value.set(Math.round(x*5)/5,-Math.round(d*5)/5);
 rangeLayer.position.set(x,y,-d);

 animateFlags(t,d);
 shadowCam.position.copy(rider.position).addScaledVector(light,42);shadowCam.lookAt(rider.position);shadowCam.updateMatrixWorld();
 U.shadowVP.value.multiplyMatrices(shadowCam.projectionMatrix,shadowCam.matrixWorldInverse);
 landscapeShadow();actors.overrideMaterial=shadowMat;render.setRenderTarget(rt);render.clear();render.render(actors,shadowCam);actors.overrideMaterial=null;
 render.setRenderTarget(null);render.clear();render.render(world,camera);render.render(cliffs,camera);render.render(actors,camera);render.render(eventScene,camera);sparkDraw();sandDraw();
 if(hit||rush||U.danger.value)render.render(effects,camera);
 hud()
}

function hud(){
 if(mode!=='ride')return;
 $('metres').textContent=pretty(distance());$('score').textContent=pretty(points);
 $('km').textContent=Math.round(speed*3.6);$('rings').textContent=coins;
 $('rings').style.transform='scale('+(1+cheer*.94)+')';
 $('combo').textContent=combo>1?'×'+combo:'';
 $('combo').style.setProperty('--time',chain*20+'%');
 $('region').style.opacity=locationTime>0?1:0;
 $('name').textContent=names[place];
 $('regionN').textContent=(free?'FREE RIDE':'STORM CHASE')+'  /  0'+(place+1);
 $('toast').style.opacity=clamp(toastTime*4);
 $('toast').style.color=hit?'#ffbd91':rush?'#fff39d':'#fff9e6';
 $('airInfo').textContent=grounded?'':(airMoves.concat(rotation?[rotation.axis==='spin'?'360':'Flip']:[],grip>.5?['Grab']:[]).join(' + ')||
 (matchMedia('(pointer:coarse)').matches?'Tap a direction to trick':'Tap A / D to spin   ·   W / S to flip   ·   Shift to grab'));
 $('flowBar').style.width=flow+'%';$('power').classList.toggle('lit',!!rush);
 $('flowName').textContent=rush?'SUNRUSH':'FLOW';
 $('charge').textContent=rush?rush.toFixed(1)+'s':Math.floor(flow)+'%';
 $('pursuit').hidden=free;$('pursuit').style.color=gap<37?'#ffb48c':'#fff9e6';
 $('stormBar').style.width=clamp(gap/105)*100+'%';$('gap').textContent=Math.ceil(gap)+' M';
 $('stormTitle').textContent=gap<28?'DANGER':'STORM';
}
function show(m){
 mode=m;keys={};$('tools').hidden=false;audioUpdate();let playing=m==='ride',home=m==='menu',pause=m==='paused',lost=m==='finished';
 $('menu').hidden=playing;$('pause').hidden=$('hud').hidden=$('touch').hidden=!playing;
 $('title').textContent=pause?'PAUSED':lost?'CAUGHT':'SUNSLIP';
 $('label').textContent=pause?'Resume':lost?'Try again':'Storm Chase';
 $('second').textContent=home?'Free Ride':'Main menu';
 $('message').hidden=home||playing;
 $('message').textContent=(lost&&personal?'New best  ·  ':'')+pretty(points)+' pts   /   '+pretty(distance())+' m   /   '+Math.round(peak*3.6)+' km/h peak\n'+coins+' rings   ·   '+trickCount+' tricks   ·   ×'+max(1,maxCombo)+' best combo';
 $('best').textContent=free&&!home?'Free Ride   /   '+names[place]:highest?'Best   '+pretty(highest)+' pts    ·    Farthest   '+pretty(longest)+' m':'Collect rings. Build Flow. Outrun the storm.';
 $('help').hidden=playing;
}
function go(){initSound();if(mode!=='paused'){beatIndex=0;beatAt=0;reset()}show('ride')}
$('go').onclick=go;$('pause').onclick=()=>show('paused');
$('second').onclick=()=>{
 if(mode==='menu')$('locations').showModal();
 else{if(mode==='paused')saveRun();free=false;startPlace=0;reset();show('menu')}
};
$('help').onclick=()=>$('guide').showModal();
for(let b of document.querySelectorAll('.close'))b.onclick=()=>b.parentElement.close();
names.forEach((s,i)=>{
 let e=document.createElement('button');e.innerHTML='<span>0'+(i+1)+'</span>'+s;
 e.style.setProperty('--sky','#'+palettes[i][1].toString(16).padStart(6,'0'));
 e.style.setProperty('--rock','#'+palettes[i][6].toString(16).padStart(6,'0'));
 e.onclick=()=>{$('locations').close();free=true;startPlace=i;go()};
 $('places').append(e)
});
reset();show('menu');

$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(()=>{});
function press(k){
 if(k==='KeyH'&&mode==='ride'){$('hud').hidden=!$('hud').hidden;$('tools').hidden=$('hud').hidden;}
 if(k==='KeyR'){if(mode==='ride'||mode==='paused')saveRun();initSound();reset();show('ride');return}
 if(k==='KeyC')view=(view+1)%3;
 if(k==='KeyF')$('full').click();
 if(k==='KeyN')$('music').click();
 if(k==='KeyM')$('sound').click();
 if(k==='Escape'||k==='KeyP'){if(mode==='ride')show('paused');else if(mode==='paused')go();return}
 if(k==='Enter'&&document.activeElement?.matches('button:focus-visible'))return;
 if(mode!=='ride'&&['Enter','Space','KeyW','ArrowUp'].includes(k)){go();return}
 keys[k]=true;
 if(mode==='ride'){
 if(k==='Space'){if(grounded)launch(false);else keys.KeyG=true}
 startMove(k)
 }
}
addEventListener('keydown',e=>{if($('guide').open||$('locations').open)return;if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault();if(!e.repeat)press(e.code)});
addEventListener('keyup',e=>{keys[e.code]=false;if(e.code==='Space')keys.KeyG=false});
addEventListener('blur',()=>{if(mode==='ride')show('paused')});
for(let el of document.querySelectorAll('[data-key]')){
 el.onpointerdown=e=>{e.preventDefault();el.setPointerCapture(e.pointerId);press(el.dataset.key)};
 el.onlostpointercapture=()=>{keys[el.dataset.key]=false;if(el.dataset.key==='Space')keys.KeyG=false};
}
let last=0;
function frame(now){
 let dt=clamp((now-last)*.001,0,.065);last=now;
 if(keys.KeyE&&free)dt*=.38;
 if(mode==='ride'||mode==='menu'){
 time+=dt;clock.value=time;
 if(mode==='ride'){for(let left=dt;left>0&&mode==='ride';left-=1/120)tick(min(left,1/120))}
 draw(dt);audioUpdate();repaint=false;
 }else if(repaint){draw(0);repaint=false}
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame);
