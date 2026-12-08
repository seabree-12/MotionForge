import * as THREE from 'three';
import { FilmAudio } from './audio';
import './style.css';

const $ = <T extends HTMLElement>(id:string) => document.getElementById(id) as T;
const mount = $<HTMLDivElement>('scene'), start = $<HTMLButtonElement>('start'), toggle = $<HTMLButtonElement>('toggle'), sound = $<HTMLButtonElement>('sound');
const intro = $('intro'), ending = $('end'), replay = $<HTMLButtonElement>('replay'), bar = $('bar'), timer = $('time'), progress = document.querySelector<HTMLElement>('.progress')!;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const audio = new FilmAudio();
let renderer: THREE.WebGLRenderer;
try { renderer = new THREE.WebGLRenderer({antialias:true, alpha:true, powerPreference:'default'}); }
catch (e) { $('error').hidden=false; start.hidden=true; throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.outputColorSpace=THREE.SRGBColorSpace; renderer.setClearColor(0xe7c49f); mount.append(renderer.domElement);
const scene=new THREE.Scene(); scene.background=new THREE.Color(0xe7c49f); scene.fog=new THREE.Fog(0xe7c49f,28,72);
const camera=new THREE.OrthographicCamera(-8,8,5,-5,.1,100); camera.position.set(0,4,22); camera.lookAt(0,3,0);
scene.add(new THREE.HemisphereLight(0xfff3db,0x8d6a56,2.0)); const sun=new THREE.DirectionalLight(0xffddb0,2.0); sun.position.set(-6,10,12); scene.add(sun);
// A generated paper grain is shared by the cut shapes; no external image is needed.
const paper=document.createElement('canvas'); paper.width=256; paper.height=256; const pc=paper.getContext('2d')!;pc.fillStyle='#fff';pc.fillRect(0,0,256,256);let seed=1729;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
for(let i=0;i<2800;i++){const x=rand()*256,y=rand()*256;pc.fillStyle=`rgba(90,62,45,${rand()*.11})`;pc.fillRect(x,y,rand()*1.5+.2,rand()*1.2+.2);}for(let i=0;i<120;i++){pc.strokeStyle='rgba(130,105,78,.055)';pc.lineWidth=.5;pc.beginPath();let x=rand()*256,y=rand()*256;pc.moveTo(x,y);pc.lineTo(x+rand()*6,y+rand()*2);pc.stroke();}
const paperTexture=new THREE.CanvasTexture(paper);paperTexture.colorSpace=THREE.SRGBColorSpace;
const mats=new Map<number,THREE.MeshLambertMaterial>();
const mat=(c:number)=>{let m=mats.get(c); if(!m){m=new THREE.MeshLambertMaterial({color:c,map:paperTexture,side:THREE.DoubleSide});mats.set(c,m);}return m;};
const box=(w:number,h:number,d:number,c:number,x:number,y:number,z:number,parent:THREE.Object3D=scene)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(c));m.position.set(x,y,z); parent.add(m); return m;};
const shape=(pts:[number,number][],color:number,z:number,parent:THREE.Object3D=scene)=>{const s=new THREE.Shape(); s.moveTo(...pts[0]); for(const p of pts.slice(1))s.lineTo(...p); s.closePath();const mesh=new THREE.Mesh(new THREE.ShapeGeometry(s),mat(color));mesh.position.z=z;parent.add(mesh);return mesh;};
const disc=(rx:number,ry:number,c:number,x:number,y:number,z:number,parent:THREE.Object3D=scene)=>{const m=new THREE.Mesh(new THREE.CircleGeometry(1,40),mat(c));m.scale.set(rx,ry,1);m.position.set(x,y,z);parent.add(m);return m;};
const line=(points:THREE.Vector3[],c:number,parent:THREE.Object3D=scene)=>{const obj=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:c,transparent:true,opacity:.66}));parent.add(obj);return obj;};
// Shallow layers, warm silhouettes and offset borders suggest cut paper.
box(70,1.8,.3,0xc9a485,19,-.65,-3); box(70,.20,.1,0xe4c2a1,19,.25,0);
for(let x=-7; x<54; x+=5.3){
 const n=Math.round((x+7)/5.3); const h=3.3+(n%3)*.65; const col=[0xd6a986,0xe7c5a1,0xc88e72,0xdcb69a][n%4];
 box(4.9,h,.25,0xaf8872,x+.18,h/2+.12,-6.05); box(4.9,h,.5,col,x,h/2+.25,-5.7); const roof=shape([[x-2.65,h+.25],[x,h+1.4],[x+2.65,h+.25]],0xb87964,-5.35);
 roof.position.z=-5.35; box(4.9,.12,.3,0xf0d2b2,x,h+.24,-5.34);
 for(let i=-1;i<=1;i++){ const wx=x+i*1.45; box(.78,1.02,.08,0xf4d6ac,wx,1.65,-5.38); box(.08,1.04,.09,0xaa806c,wx,1.65,-5.29); box(.82,.08,.09,0xaa806c,wx,1.65,-5.28); if(h>4)box(.66,.72,.08,0xf6dbb8,wx,3.1,-5.35); }
}
// Rooftop trees and clouds, all actual geometry and no remote images.
for(let i=0;i<16;i++){ const x=-8+i*4.1; if ((x>18 && x<31) || (x>36 && x<47)) continue; const t=1.1+(i%3)*.2; box(.16,1.5,.2,0x9c7a5e,x,1,-1.6); disc(.8*t,1.1*t,[0xb8b393,0xa8ae8f,0xc4b89a][i%3],x,2.25,-1.55); disc(.58*t,.74*t,0xd0c19b,x-.4,2.8,-1.48); }
for(let i=0;i<12;i++){const x=-5+i*5.1;disc(1.1,.24,0xf6e1c4,x,8+(i%2)*.45,-7);disc(.6,.38,0xf6e1c4,x+.25,8.15+(i%2)*.45,-7);}
// Postbox and still letter beginning.
box(1.35,2.05,.7,0x9f5c50,-.1,1.33,1); box(1.5,.2,.8,0xb8725c,-.1,2.44,1);box(.70,.10,.04,0x5d4b43,-.1,1.95,1.39); box(.18,.35,.2,0x7a6252,-.1,.18,.9);
// River covers the central chapter; paper strips imply current.
shape([[18.7,.92],[30.7,.92],[32,-.75],[17.4,-.75]],0x97b9b1,1.1);
box(12,.08,.1,0xd2ded0,24.7,.92,1.2);
for(let i=0;i<15;i++){let x=19+(i%6)*2, y=-.42+Math.floor(i/6)*.52;box(.7+(i%3)*.28,.025,.02,0xdce3cc,x,y,1.27);}
// The breeze skims the river as expanding paper-thin rings and delicate curves.
const ripples:THREE.Line[]=[];for(let i=0;i<3;i++){const points:THREE.Vector3[]=[];for(let j=0;j<=64;j++){const a=j/64*Math.PI*2;points.push(new THREE.Vector3(Math.cos(a),Math.sin(a),0));}const m=new THREE.LineBasicMaterial({color:0xf3e7cf,transparent:true,opacity:0});const r=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),m);r.position.set(23.5,.90,1.48);scene.add(r);ripples.push(r);}
const wind:THREE.Line[]=[];for(let i=0;i<3;i++){const pts:THREE.Vector3[]=[];for(let j=0;j<32;j++){const u=j/31;pts.push(new THREE.Vector3(u*2.8,Math.sin(u*Math.PI)*.22+i*.18,0));}const m=new THREE.LineBasicMaterial({color:0xfff1d5,transparent:true,opacity:0});const w=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),m);w.position.set(22,1,2);scene.add(w);wind.push(w);}
// Destination is a tall building and a warmly lit open window.
box(7,8,.7,0xcf9b79,42,4,-3.6);box(4.3,4.1,.12,0x815c4d,42,4.6,-2.95);box(3.75,3.65,.12,0xffd79c,42,4.6,-2.86);box(4.7,.25,.35,0xf7e4cb,42,2.55,-2.5);
const shutters:THREE.Group[]=[];for(const side of [-1,1]){const g=new THREE.Group();g.position.set(42+side*1.87,4.6,-2.60);scene.add(g);shutters.push(g);box(1.87,3.58,.10,0xeecb9f,-side*.93,0,0,g);for(const x of [-1.83,-.93,-.04])box(.10,3.6,.12,0xf8e5c7,side*x,0,.07,g);for(const y of [-1.75,0,1.75])box(1.9,.12,.12,0xf8e5c7,-side*.93,y,.07,g);}

// Envelope is an independent layered 3D object so its flap and stamp remain legible.
const envelope=new THREE.Group(); scene.add(envelope);box(1.38,.88,.08,0xf6e9cb,0,0,0,envelope);
shape([[-.67,.42],[0,-.03],[.67,.42]],0xe2ccb0,.048,envelope); line([new THREE.Vector3(-.67,-.42,.055),new THREE.Vector3(0,.04,.055),new THREE.Vector3(.67,-.42,.055)],0xbca287,envelope);
box(.22,.22,.02,0xc98470,.46,.22,.057,envelope);for(let i=0;i<3;i++)box(.4-i*.04,.015,.01,0xbda78e,-.18,-.07-i*.10,.056,envelope);
// Two hands emerge from the window and hold the letter, without showing the recipient.
const hands=new THREE.Group(); scene.add(hands);hands.position.set(41.4,3.15,1.8);
const hand=(side:number)=>{
 const g=new THREE.Group(); hands.add(g); g.scale.x=side;
 // A continuous silhouette: sleeve, wrist, palm and fingers directed toward the envelope.
 shape([[1.95,-1.4],[1.25,-1.4],[1.15,-.72],[.85,-.48],[.68,-.15],[.47,.10],[.25,.27],[.22,.39],[.32,.44],[.59,.31],[.43,.53],[.46,.63],[.56,.64],[.76,.43],[.65,.66],[.72,.73],[.81,.69],[.96,.42],[.93,.63],[1.01,.67],[1.1,.57],[1.17,.26],[1.3,-.07],[1.48,-.23]],0xe6b497,0,g);
 line([new THREE.Vector3(.71,-.04,.02),new THREE.Vector3(.9,-.17,.02),new THREE.Vector3(1.08,-.17,.02)],0xc98f77,g);
 shape([[1.2,-1.4],[2,-1.4],[1.9,-.95],[1.22,-.95]],0xb78375,.03,g);
};hand(-1);hand(1);hands.visible=false;
const lerp=THREE.MathUtils.lerp, smooth=(v:number)=>{v=THREE.MathUtils.clamp(v,0,1);return v*v*(3-2*v);};
const keyframes=[[0,-.15,1.0,0],[4,-.15,1.05,0],[8,2.5,3.3,.15],[15,9,5.1,-.14],[20,17.5,4.1,.12],[25,21.5,1.95,.24],[29,23.3,1.46,.13],[32,25,2.1,-.12],[38,34.2,4.7,.12],[44,41.4,3.75,.03],[50,41.4,3.75,.03]];
function sample(t:number){let a=keyframes[0],b=keyframes[keyframes.length-1];for(let i=0;i<keyframes.length-1;i++)if(t<=keyframes[i+1][0]){a=keyframes[i];b=keyframes[i+1];break;}const u=smooth((t-a[0])/(b[0]-a[0])); return [lerp(a[1],b[1],u),lerp(a[2],b[2],u),lerp(a[3],b[3],u)];}
let elapsed=0, playing=false, prev=performance.now(), muted=false, frame=0;
function resize(){const w=mount.clientWidth,h=mount.clientHeight,aspect=w/h; const half=aspect<.9?8.4:6.4;camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(w,h);}
window.addEventListener('resize',resize);resize();
function setTime(t:number){elapsed=THREE.MathUtils.clamp(t,0,50); const [x,y,rot]=sample(elapsed);const flutter=reduce.matches?0:Math.sin(elapsed*2.8)*.045;envelope.position.set(x,y,2.25);envelope.rotation.z=rot+flutter;envelope.rotation.y=reduce.matches?0:Math.sin(elapsed*2.2)*.18;
 const dest=smooth((elapsed-38)/6);const camX=lerp(x,42,dest);const camY=lerp(3.7,4.2,dest);camera.position.set(camX,camY,22);camera.lookAt(camX,camY,0);camera.zoom=lerp(1,1.42,dest);camera.updateProjectionMatrix();
 const open=smooth((elapsed-38.5)/4);shutters[0].rotation.y=-open*1.22;shutters[1].rotation.y=open*1.22;
 const reach=smooth((elapsed-41.5)/4); hands.visible=elapsed>41.5; hands.position.y=lerp(2.65,3.65,reach);hands.scale.setScalar(lerp(.5,1,reach));
 for(let i=0;i<ripples.length;i++){const age=elapsed-(28.4+i*.85);const k=THREE.MathUtils.clamp(age/4,0,1);ripples[i].scale.set(.12+k*1.7,.025+k*.14,1);(ripples[i].material as THREE.LineBasicMaterial).opacity=age>0&&age<4?(1-k)*.75:0;}
 for(let i=0;i<wind.length;i++){const k=smooth((elapsed-29)/2)*(1-smooth((elapsed-34)/2));wind[i].position.x=22+(elapsed-29)*.48;wind[i].position.y=1.2+i*.12+(elapsed-29)*.13;(wind[i].material as THREE.LineBasicMaterial).opacity=k*.72;}
 bar.style.width=`${elapsed*2}%`;timer.textContent=`00:${String(Math.floor(elapsed)).padStart(2,'0')} / 00:50`;
}
function render(now:number){const delta=Math.min((now-prev)/1000,.1);prev=now;if(playing){setTime(elapsed+delta);if(elapsed>=50){playing=false;audio.pause();toggle.hidden=true;ending.hidden=false;}}renderer.render(scene,camera);frame=requestAnimationFrame(render);}setTime(0);frame=requestAnimationFrame(render);
async function play(from:number){if(from===0)setTime(0); intro.hidden=true;ending.hidden=true;toggle.hidden=false;sound.hidden=false;timer.hidden=false;progress.hidden=false;toggle.textContent='暂停';toggle.setAttribute('aria-label','暂停');prev=performance.now();playing=true; try{await audio.start(from);}catch{sound.textContent='声音不可用';sound.disabled=true;}}
start.addEventListener('click',()=>{void play(0)});replay.addEventListener('click',()=>{void play(0)});toggle.addEventListener('click',()=>{if(playing){playing=false;audio.pause();toggle.textContent='继续';toggle.setAttribute('aria-label','继续播放');}else void play(elapsed);});sound.addEventListener('click',()=>{muted=!muted;audio.setMuted(muted);sound.textContent=muted?'声音 关':'声音 开';sound.setAttribute('aria-label',muted?'开启声音':'关闭声音');});
window.addEventListener('pagehide',()=>{cancelAnimationFrame(frame);audio.dispose();scene.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});mats.forEach(m=>m.dispose());paperTexture.dispose();renderer.dispose();},{once:true});
