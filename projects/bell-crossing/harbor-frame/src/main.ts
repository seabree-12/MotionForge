import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { stageHarbor } from './scene';
import { makeTide } from './tide';
import { atmosphere } from './lighting';

declare global {
  interface Window {
    harborFrame?: {render:()=>void; metadata:()=>{webgl:string;width:number;height:number;meshes:number;water:string}};
  }
}
const stage=document.querySelector<HTMLElement>('#stage')!;
function present(){
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=.89;
  const scene=new T.Scene();
  atmosphere(scene);
  stageHarbor(scene);
  const camera=new T.PerspectiveCamera(33.9,16/9,.075,95);
  camera.up.set(0,0,1);
  camera.position.set(-3.65,-7.80,1.44);
  camera.lookAt(.08,1.88,1.73);
  const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment();
  const baked=pmrem.fromScene(room,.18);scene.environment=baked.texture;
  scene.environmentIntensity=.43;
  pmrem.dispose();room.dispose();
  const water=makeTide(scene,camera,renderer);
  stage.append(renderer.domElement);
  const resize=()=>{
    const aspect=16/9;
    const width=Math.max(1,Math.min(stage.clientWidth,Math.floor(stage.clientHeight*aspect)));
    const height=Math.max(1,Math.floor(width/aspect));
    renderer.setPixelRatio(Math.min(2,devicePixelRatio));
    renderer.setSize(width,height);
    water.resize();water.draw();
  };
  resize();
  window.addEventListener('resize',resize);
  let meshes=0;scene.traverse(o=>{if(o instanceof T.Mesh)meshes++});
  window.harborFrame={render:water.draw,metadata:()=>({webgl:renderer.getContext().getParameter(renderer.getContext().VERSION),
    width:renderer.domElement.width,height:renderer.domElement.height,meshes,water:'planar reflection and depth-tinted transmission'})};
  window.addEventListener('pagehide',event=>{
    if(event.persisted)return;
    window.removeEventListener('resize',resize);
    baked.dispose();
    const mats=new Set<T.Material>(),models=new Set<T.BufferGeometry>();
    scene.traverse(o=>{if(o instanceof T.Mesh){
      models.add(o.geometry);
      for(const m of [o.material].flat())mats.add(m);
    }});
    water.dispose();for(const m of mats)m.dispose();for(const g of models)g.dispose();
    renderer.dispose();
  },{once:true});
}
try{present();}catch(error){
  const p=document.createElement('p');
  p.id='fallback';p.textContent='此浏览器无法显示 WebGL 2 港口场景。请打开 PNG 静帧。';
  stage.replaceChildren(p);console.error(error);
}
