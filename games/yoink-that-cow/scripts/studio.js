import * as T from 'three';
import { Rig, loadRig } from '../src/rig.ts';

const $ = s => document.querySelector(s), canvas = $('canvas'), select = $('select');
T.DefaultLoadingManager.setURLModifier(url => window.assets[url] || url);
const scene = new T.Scene(), camera = new T.PerspectiveCamera(29,1,.01,100);
const renderer = new T.WebGLRenderer({canvas,alpha:true,antialias:true});
renderer.setPixelRatio(Math.min(2,devicePixelRatio));
const light = new T.DirectionalLight(0xffefcf,2.4);
light.position.set(4,7,5);
const rim = new T.DirectionalLight(0xd0ffff,1.35);
rim.position.set(-4,3,-4);
scene.add(light,rim,new T.HemisphereLight(0xfffaff,0xf2c5ad,1.85));
const shade = document.createElement('canvas');
shade.width=shade.height=128;
const ctx=shade.getContext('2d'), gradient=ctx.createRadialGradient(64,64,0,64,64,64);
gradient.addColorStop(0,'#2c535874');gradient.addColorStop(1,'#2c535800');
ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);
const shadow = new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:new T.CanvasTexture(shade),transparent:true,depthWrite:false}));
shadow.rotation.x=-Math.PI/2;scene.add(shadow);
const models = new Map(), center = new T.Vector3(), size = new T.Vector3();
let rig,material,angle=.65,pitch=.15,zoom=1,spin=false,wire=false,pose='calm',time=0,last=0;
function reset(){angle=.65;pitch=.15;zoom=1}
async function choose() {
  const name=select.value;
  if (!models.has(name)) models.set(name,loadRig(name).then(src=>({rig:new Rig(src),material:src.material})));
  const item=await models.get(name);
  if(name!==select.value)return;
  if(rig)scene.remove(rig.root);
  ({rig,material}=item);scene.add(rig.root);
  material.wireframe=wire;
  rig.setFace(0,1,.3);rig.setLegs(0,0);rig.setNeck(1,0);rig.setWings(0);
  const box=new T.Box3().setFromObject(rig.root,true);
  box.getCenter(center);box.getSize(size);
  shadow.scale.set(size.x*1.6,size.z*1.35,1);
  shadow.position.z=center.z;
  reset();
  if (['gator','trex','monkey','trike'].includes(name)) angle=1.03;
  canvas.dataset.kind = name;
}
function move(step){
  select.selectedIndex=(select.selectedIndex+select.length+step)%select.length;
  choose();
}
$('#prev').onclick=()=>move(-1);$('#next').onclick=()=>move(1);select.onchange=choose;
onkeydown=e=>{if(e.target!==select && ['ArrowLeft','ArrowRight'].includes(e.key))move(e.key==='ArrowRight'?1:-1)};
$('#spin').onclick=e=>e.target.setAttribute('aria-pressed',spin=!spin);
$('#wire').onclick=e=>{e.target.setAttribute('aria-pressed',wire=!wire); if(material)material.wireframe=wire};
$('#reset').onclick=reset;
for(const el of document.querySelectorAll('[data-pose]'))el.onclick=()=>{
  pose=el.dataset.pose;
  for(const b of document.querySelectorAll('[data-pose]'))b.setAttribute('aria-pressed',b===el);
};
canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId);
canvas.onpointermove=e=>{
  if(!canvas.hasPointerCapture(e.pointerId))return;
  angle-=e.movementX*.01;pitch=T.MathUtils.clamp(pitch+e.movementY*.01,-1.3,1.3);
};
canvas.onwheel=e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(e.deltaY*.001),.32,2.5)};
onresize=()=>{renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);camera.aspect=canvas.clientWidth/canvas.clientHeight;camera.updateProjectionMatrix()};
onresize();choose();
renderer.setAnimationLoop(now=>{
  const dt=Math.min(.04,(now-last)/1000);last=now;
  if(!rig)return;
  time+=dt;if(spin)angle+=dt*.58;
  const run=pose==='run', yank=pose==='yank', pulse=Math.sin(time*8);
  rig.flop(dt,yank?9:run?4:0);
  rig.setLegs(time*9,run ? .85 : 0, yank ? .79 : 0);
  rig.setWings(yank ? .95 : run ? .5 : 0);
  rig.setNeck(yank?1.26+.12*pulse:1,run ? .15+.08*pulse : .036*Math.sin(time*2));
  rig.setFace(yank ? 1 : run ? .16 : 0,yank?1.74:1,yank?0:.26);
  const d=zoom*2.54*Math.max(size.y*(yank?1.25:1),Math.hypot(size.x,size.z)/camera.aspect,size.z*.61);
  const target=center.clone(); if(yank)target.y+=size.y*.09;
  camera.position.setFromSphericalCoords(d,Math.PI/2-pitch,angle).add(target);
  camera.lookAt(target);renderer.render(scene,camera);
});

