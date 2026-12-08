import * as THREE from 'three';
import { FilmAudio, renderFilmAudio } from './audio';
import { FILM_DURATION, sampleCamera, sampleEnvelope, sampleFade, smooth } from './timeline';
import { createRiverside, RIVER_ENTER } from './riverside';
import './style.css';

const $ = <T extends HTMLElement>(id:string) => document.getElementById(id) as T;
const mount = $<HTMLDivElement>('scene'), start = $<HTMLButtonElement>('start'), toggle = $<HTMLButtonElement>('toggle'), sound = $<HTMLButtonElement>('sound');
const intro = $('intro'), ending = $('end'), replay = $<HTMLButtonElement>('replay'), bar = $('bar'), timer = $('time'), progress = document.querySelector<HTMLElement>('.progress')!;
let riverside: Awaited<ReturnType<typeof createRiverside>> | undefined;
const capturing = location.hash === '#capture';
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
// Envelope is an independent layered 3D object so its flap and stamp remain legible.
const envelope=new THREE.Group(); scene.add(envelope);box(1.38,.88,.08,0xf6e9cb,0,0,0,envelope);
shape([[-.67,.42],[0,-.03],[.67,.42]],0xe2ccb0,.048,envelope); line([new THREE.Vector3(-.67,-.42,.055),new THREE.Vector3(0,.04,.055),new THREE.Vector3(.67,-.42,.055)],0xbca287,envelope);
box(.22,.22,.02,0xc98470,.46,.22,.057,envelope);for(let i=0;i<3;i++)box(.4-i*.04,.015,.01,0xbda78e,-.18,-.07-i*.10,.056,envelope);
const { lerp } = THREE.MathUtils;
let elapsed=0, playing=false, prev=performance.now(), muted=false, frame=0;
let cameraAspect = 16 / 9;
const fadeScene = new THREE.Scene();
const fadeCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, .01, 2);
fadeCamera.position.z = 1;
const fadeMaterial = new THREE.MeshBasicMaterial({
  color: 0x261b20, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
});
const fadePlane = new THREE.PlaneGeometry(2, 2);
fadeScene.add(new THREE.Mesh(fadePlane, fadeMaterial));

function resizeRenderer(width: number, height: number, pixelRatio: number) {
  if (width <= 0 || height <= 0) return;
  cameraAspect = width / height;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width, height, !capturing);
  setTime(elapsed);
}

function resize() {
  resizeRenderer(mount.clientWidth, mount.clientHeight, Math.min(devicePixelRatio, 1.5));
}

function setTime(seconds: number) {
  elapsed = THREE.MathUtils.clamp(seconds, 0, FILM_DURATION);
  if (elapsed < RIVER_ENTER) poseOpening(elapsed);
  fadeMaterial.opacity = sampleFade(elapsed);

  bar.style.width = `${elapsed / FILM_DURATION * 100}%`;
  timer.textContent = `${formatTime(elapsed)} / ${formatTime(FILM_DURATION)}`;
}

function poseOpening(time: number) {
  const [x, y, tilt] = sampleEnvelope(time);
  const liftOff = smooth((time - 2.3) / 2.1);
  const sway = reduce.matches && !capturing ? 0 : liftOff;

  envelope.position.set(x, y, lerp(1.30, 2.25, liftOff));
  envelope.rotation.z = tilt + Math.sin(time * 2.8) * .047 * sway;
  envelope.rotation.y = Math.sin(time * 2.2) * .25 * sway;

  const shot = sampleCamera(time, x);
  const half = shot.height * Math.max(1, 1.02 / cameraAspect);
  camera.left = -half * cameraAspect;
  camera.right = half * cameraAspect;
  camera.top = half;
  camera.bottom = -half;
  camera.position.set(shot.x + shot.offsetX, shot.y + shot.offsetY, 22);
  camera.lookAt(shot.x, shot.y, 1);
  camera.updateProjectionMatrix();
}

function drawScene() {
  if (riverside && elapsed >= RIVER_ENTER) {
    riverside.draw(renderer, elapsed, cameraAspect);
  } else {
    renderer.render(scene, camera);
  }
  if (fadeMaterial.opacity > 0) {
    renderer.autoClear = false;
    renderer.render(fadeScene, fadeCamera);
    renderer.autoClear = true;
  }
}

function formatTime(seconds: number) {
  const minutes = String(Math.floor(seconds / 60)).padStart(2, '0');
  const remainder = String(Math.floor(seconds % 60)).padStart(2, '0');
  return `${minutes}:${remainder}`;
}
function render(now: number) {
  const delta = (now - prev) / 1000;
  prev = now;
  if (playing) {
    setTime(elapsed + delta);
    if (elapsed >= FILM_DURATION) {
      playing = false;
      audio.pause();
      toggle.hidden = true;
      ending.hidden = false;
    }
  }
  drawScene();
  frame = requestAnimationFrame(render);
}

declare global {
  interface Window {
    filmCapture?: {
      duration: number;
      resize: (width: number, height: number) => void;
      frameAt: (seconds: number) => string;
      renderAudio: () => Promise<string>;
    };
  }
}

async function boot() {
  start.disabled = true;
  try {
    riverside = await createRiverside();
  } catch (cause) {
    const message = $('error');
    message.textContent = '河畔场景加载失败，请重新打开原始 HTML 文件。';
    message.hidden = false;
    console.error(cause);
    return;
  }
  start.disabled = false;
  if (capturing) {
    window.filmCapture = {
      duration: FILM_DURATION,
      resize(width, height) {
        resizeRenderer(width, height, 1);
      },
      frameAt(seconds) {
        setTime(seconds);
        drawScene();
        // Read pixels in the same task as the draw, before WebGL clears the buffer.
        const frame = renderer.domElement.toDataURL('image/png');
        return frame.slice(frame.indexOf(',') + 1);
      },
      renderAudio: () => renderFilmAudio(FILM_DURATION),
    };
  } else {
    window.addEventListener('resize', resize);
    resize();
    setTime(0);
    frame = requestAnimationFrame(render);
  }
}

void boot();

async function play(from:number){if(from===0)setTime(0); intro.hidden=true;ending.hidden=true;toggle.hidden=false;sound.hidden=false;timer.hidden=false;progress.hidden=false;toggle.textContent='暂停';toggle.setAttribute('aria-label','暂停');prev=performance.now();playing=true; try{await audio.start(from);}catch{sound.textContent='声音不可用';sound.disabled=true;}}
start.addEventListener('click',()=>{void play(0)});replay.addEventListener('click',()=>{void play(0)});toggle.addEventListener('click',()=>{if(playing){playing=false;audio.pause();toggle.textContent='继续';toggle.setAttribute('aria-label','继续播放');}else void play(elapsed);});sound.addEventListener('click',()=>{muted=!muted;audio.setMuted(muted);sound.textContent=muted?'声音 关':'声音 开';sound.setAttribute('aria-label',muted?'开启声音':'关闭声音');});
window.addEventListener('pagehide',()=>{cancelAnimationFrame(frame);window.removeEventListener('resize',resize);audio.dispose();riverside?.dispose();scene.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});mats.forEach(m=>m.dispose());paperTexture.dispose();fadeMaterial.dispose();fadePlane.dispose();renderer.dispose();},{once:true});
