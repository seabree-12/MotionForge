import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { stageHarbor } from './scene';
import { makeTide } from './tide';

declare global {
  interface Window {
    harborFrame?: {render:()=>void; metadata:()=>{webgl:string;width:number;height:number;meshes:number;water:string}};
  }
}
function atmosphere(scene:T.Scene){
  scene.fog=new T.FogExp2('#64818c',.046);
  const sky=new T.Mesh(new T.SphereGeometry(77,24,14),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
    uniforms:{zenith:{value:new T.Color('#3f6479')},mistColor:{value:new T.Color('#95a6aa')},sunStrip:{value:new T.Color('#dab08e')}},
    vertexShader:`
      varying vec3 vdir;
      void main(){vdir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec3 vdir;
      uniform vec3 zenith,mistColor,sunStrip;
      void main(){
        vec3 d=normalize(vdir);
        float rise=smoothstep(-.025,.36,d.z);
        vec3 shade=mix(mistColor,zenith,rise);
        float warm=pow(max(0.,dot(d,normalize(vec3(-.02,.91,.23)))),8.);
        shade=mix(shade,sunStrip,warm*.60);
        float layers=sin(24.*d.z+3.*sin(8.*d.x))+sin(70.*d.z+1.8*sin(d.x*15.));
        float haze=exp(-1.2*pow((d.z-.26)*4.,2.))*(.5+.5*smoothstep(.1,1.2,layers));
        shade=mix(shade,mistColor,.14*haze);
        gl_FragColor=vec4(shade,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }));
  sky.name='Harbor sky and low haze';sky.renderOrder=-300;scene.add(sky);
  const skyFill=new T.HemisphereLight('#b6d8e8','#574b43',.82);
  scene.add(skyFill);
  function key(color:string,strength:number,p:[number,number,number],point:[number,number,number],shadows=false){
    const light=new T.DirectionalLight(color,strength);light.position.set(...p); light.target.position.set(...point);
    light.castShadow=shadows;
    if(shadows){
      light.shadow.mapSize.set(2048,2048);
      light.shadow.camera.left=-7.5;light.shadow.camera.right=7.5;
      light.shadow.camera.bottom=-6.5;light.shadow.camera.top=6.5;
      light.shadow.camera.near=.5;light.shadow.camera.far=33;
      light.shadow.bias=-.00024;light.shadow.normalBias=.015;
    }
    scene.add(light,light.target);
  }
  key('#ffc999',3.58,[-7.8,-4.9,4.68],[1.,1.9,.69],true);
  key('#9bc6e4',.73,[5.3,3.2,5.5],[.12,2.1,1.3]);
  key('#c1dbe1',.36,[-5.7,13.8,6.1],[-1.9,0.,1.]);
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
