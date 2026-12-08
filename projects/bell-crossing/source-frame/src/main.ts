import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { depthLook } from './depth-look';
import { makeApprentice } from './apprentice';
import { makeHarbor, setupLook } from './harbor';

declare global {
  interface Window {
    shot?: {draw:()=>void; renderer:()=>string; size:()=>[number,number]; frame:number; meshes:number};
  }
}

const root=document.getElementById('stage')!;
function main(){
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  const scene=new T.Scene();
  const generator=new T.PMREMGenerator(renderer);
  const room=new RoomEnvironment();
  const environment=generator.fromScene(room,.16);
  scene.environment=environment.texture;scene.environmentIntensity=.36;
  room.dispose();
  generator.dispose();
  const camera=new T.PerspectiveCamera(24.25,16/9,.07,35);
  camera.up.set(0,0,1);
  camera.position.set(-.71,-6.74,2.84);
  camera.lookAt(-.07,-.025,1.817);
  makeApprentice(scene);
  makeHarbor(scene);
  setupLook(scene,renderer);
  root.append(renderer.domElement);
  const pipeline=depthLook(renderer,camera);
  const draw=()=>pipeline.draw(scene);
  function resize(){
    const aspect=16/9;
    const width=Math.max(1,Math.min(root.clientWidth,Math.floor(root.clientHeight*aspect)));
    const height=Math.max(1,Math.floor(width/aspect));
    renderer.setPixelRatio(Math.min(2,devicePixelRatio));
    renderer.setSize(width,height);
    pipeline.resize();
    draw();
  }
  resize();
  window.addEventListener('resize',resize);
  let meshes=0;scene.traverse(o=>{if(o instanceof T.Mesh)meshes++});
  window.shot={draw,renderer:()=>renderer.getContext().getParameter(renderer.getContext().VERSION),
    size:()=>[renderer.domElement.width,renderer.domElement.height],frame:8.9,meshes};
}
try {main();}
catch (error) {
  const fallback=document.createElement('p');
  fallback.id='fallback';fallback.textContent='此浏览器无法显示三维场景。请查看 PNG 静帧。';
  root.replaceChildren(fallback);
  console.error(error);
}
