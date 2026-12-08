import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {atmosphere} from './lighting';
import {stageHarbor} from './scene';
import {makeTide} from './tide';
import {cues,DURATION,sampleAt} from './clip-timeline';
import {playbackSound,synthesize,wav} from './clip-audio';

const stage=document.querySelector<HTMLElement>('#stage')!;
const play=document.querySelector<HTMLButtonElement>('#play')!;
const mute=document.querySelector<HTMLButtonElement>('#mute')!;
const progress=document.querySelector<HTMLInputElement>('#position')!;
const time=document.querySelector<HTMLOutputElement>('#time')!;

type Snapshot={
  t:number;z:number;cart:number[];yaw:number;knot:number[];wireStart:number[];pulley:number[];crank:number[];wireEnd:number[];
  hammer:number[];clearance:number;slack:number;
};
declare global{
  interface Window{
    clipCapture?:{
      frameAt:(time:number)=>Snapshot;useCapture:(on:boolean)=>void;wav:()=>number[];duration:number;cues:typeof cues;
      status:()=>{time:number;running:boolean;audio:string;webgl:string};
    };
  }
}

function mount(renderer:T.WebGLRenderer){
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=.89;
  const scene=new T.Scene();
  atmosphere(scene);
  const set=stageHarbor(scene,true);
  const camera=new T.PerspectiveCamera(33.9,16/9,.075,95);
  camera.up.set(0,0,1);
  camera.position.set(-3.65,-7.8,1.44);
  camera.lookAt(.08,1.88,1.73);
  const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment();
  const baked=pmrem.fromScene(room,.18);scene.environment=baked.texture;
  scene.environmentIntensity=.43;pmrem.dispose();room.dispose();
  const water=makeTide(scene,camera,renderer,true);
  stage.append(renderer.domElement);
  const pcm=synthesize(),sound=playbackSound(pcm);
  let running=false,muted=false,clock=0,raf=0,change=0,now=0;
  progress.max=String(DURATION);

  function render(t:number):Snapshot {
    const f=sampleAt(t);
    set.update(f);
    water.setFrame(f.waterZ,f.cart.x,f.cart.y,f.yaw,f.animationTime);
    water.draw();
    now=f.t;
    time.value=f.t.toFixed(1)+' / '+DURATION.toFixed(1);progress.value=f.t.toFixed(2);
    return {t:f.t,z:f.waterZ,cart:f.cart.toArray(),yaw:f.yaw,knot:f.knot.toArray(),wireStart:f.rope[0].toArray(),
      pulley:f.rope[f.rope.length-3].toArray(),crank:f.crank.toArray(),wireEnd:f.rope[f.rope.length-1].toArray(),
      hammer:f.hammer.toArray(),clearance:f.hammerClearance,slack:f.slack};
  }
  function pause(){
    running=false;change++;sound.stop();cancelAnimationFrame(raf);
    play.textContent=now>=DURATION?'重播':'播放';
  }
  function tick(){
    if(!running)return;
    render(sound.referenceTime()??(performance.now()/1000-clock));
    if(now>=DURATION)pause();else raf=requestAnimationFrame(tick);
  }
  async function start(seconds:number){
    const offset=seconds>=DURATION?0:seconds;
    const token=++change;
    running=true;play.textContent='暂停';
    try{
      await sound.unlock();
      if(token!==change)return;
      sound.start(offset);
    }catch{
      if(token!==change)return;
    }
    clock=performance.now()/1000-offset;tick();
  }
  function resize(){
    const ratio=16/9,w=Math.max(1,Math.min(stage.clientWidth,Math.floor(stage.clientHeight*ratio)));
    renderer.setPixelRatio(Math.min(2,devicePixelRatio));
    renderer.setSize(w,Math.max(1,Math.floor(w/ratio)));
    water.resize();render(now);
  }
  play.addEventListener('click',()=>running?pause():void start(now));
  mute.addEventListener('click',()=>{
    muted=!muted;sound.mute(muted);
    mute.setAttribute('aria-pressed',String(muted));mute.textContent=muted?'取消静音':'静音';
  });
  progress.addEventListener('input',()=>{
    const resume=running,t=Number(progress.value);
    pause();render(t);
    if(resume&&t<DURATION)void start(t);
    else if(t>=DURATION)play.textContent='重播';
  });
  window.addEventListener('resize',resize);
  window.addEventListener('pagehide',e=>{
    if(e.persisted)return;
    pause();sound.dispose();window.removeEventListener('resize',resize);
    baked.dispose();water.dispose();renderer.dispose();
  },{once:true});
  resize();
  window.clipCapture={
    frameAt:t=>{pause();return render(t);},
    useCapture:on=>document.body.toggleAttribute('data-capture',on),
    wav:()=>Array.from(wav(pcm)),duration:DURATION,cues,
    status:()=>({time:now,running,audio:sound.state(),webgl:renderer.getContext().getParameter(renderer.getContext().VERSION)}),
  };
}

try{mount(new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true}));}
catch(e){
  const fallback=document.createElement('p');fallback.id='fallback';
  fallback.textContent='此浏览器无法显示 WebGL 2 样片。请打开 MP4 版本。';
  stage.replaceChildren(fallback);document.querySelector('nav')!.hidden=true;
  console.error(e);
}
