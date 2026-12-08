import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './style.css';

const host = document.querySelector<HTMLElement>('#scene')!;
let renderer: THREE.WebGLRenderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); }
catch { document.querySelector<HTMLElement>('#error')!.hidden = false; throw new Error('WebGL unavailable'); }
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.32;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
host.append(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#d7ad98');
scene.fog = new THREE.Fog('#d5a494', 15, 48);
const camera = new THREE.PerspectiveCamera(37, 1, .1, 100);
camera.position.set(0, 5.8, 17.5);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 2.15, -1.7);
controls.enableDamping = true;
controls.enablePan = false;
controls.minDistance = 12; controls.maxDistance = 26;
controls.minPolarAngle = Math.PI * .30; controls.maxPolarAngle = Math.PI * .56;
controls.minAzimuthAngle = -.4; controls.maxAzimuthAngle = .4;
controls.update();
scene.add(new THREE.HemisphereLight('#ffe7c8', '#617b80', 2.1));
const sun = new THREE.DirectionalLight('#ffd0a1', 2.4); sun.position.set(-9, 14, 12); sun.castShadow = true;
sun.shadow.mapSize.set(1024,1024); sun.shadow.camera.left=-24; sun.shadow.camera.right=24; sun.shadow.camera.top=24; sun.shadow.camera.bottom=-24; sun.shadow.normalBias=.085; sun.shadow.bias=-.0003; scene.add(sun);

// A deterministic paper grain is shared by the scene's physical materials.
let seed=31337; const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
const grainCanvas=document.createElement('canvas'); grainCanvas.width=256;grainCanvas.height=256;
const ctx=grainCanvas.getContext('2d')!;ctx.fillStyle='#ddd3be';ctx.fillRect(0,0,256,256);
for(let i=0;i<12000;i++){const alpha=.015+random()*.04;ctx.fillStyle=`rgba(${random()>.5?'255,255,245':'65,45,31'},${alpha})`;ctx.fillRect(random()*256,random()*256,random()*2+.4,random()*1.2+.3);}
const grain=new THREE.CanvasTexture(grainCanvas);grain.wrapS=grain.wrapT=THREE.RepeatWrapping;grain.colorSpace=THREE.SRGBColorSpace;
function material(color:THREE.ColorRepresentation, opts:Partial<THREE.MeshStandardMaterialParameters>={}) {return new THREE.MeshStandardMaterial({color,map:grain,roughness:1,...opts});}
const wallMats=['#d5b292','#c9967e','#e1bd9b','#bd8b76'].map(c=>material(c));
const roofMats=['#865b55','#9b6860','#a26b60','#735957'].map(c=>material(c));
const trim=material('#694e43'), plaster=material('#e5c9a8'), stone=material('#ad9181'), roofTile=material('#b17b6b');
const lit=new THREE.MeshStandardMaterial({color:'#ffe3aa',emissive:'#eb9b44',emissiveIntensity:.7,roughness:.75});
function mesh(geo:THREE.BufferGeometry,mat:THREE.Material,x:number,y:number,z:number,parent:THREE.Object3D=scene){const o=new THREE.Mesh(geo,mat);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
function box(w:number,h:number,d:number,m:THREE.Material,x:number,y:number,z:number,p:THREE.Object3D=scene){return mesh(new THREE.BoxGeometry(w,h,d),m,x,y,z,p);}
function roof(w:number,h:number,d:number,m:THREE.Material,x:number,y:number,z:number,p:THREE.Object3D){const s=new THREE.Shape();s.moveTo(-w/2,0);s.lineTo(0,h);s.lineTo(w/2,0);s.closePath();const g=new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:false});return mesh(g,m,x,y,z-d/2,p);}
function windowFrame(parent:THREE.Object3D,x:number,y:number,z:number,w:number,h:number){
 const arch=new THREE.Shape(); arch.moveTo(-w/2,-h/2);arch.lineTo(-w/2,h/2-w*.3);arch.quadraticCurveTo(-w/2,h/2,w/2*-0.01,h/2);arch.quadraticCurveTo(w/2,h/2,w/2,h/2-w*.3);arch.lineTo(w/2,-h/2);arch.closePath();
 box(w+.14,h+.12,.06,plaster,x,y,z,parent);
 const glass=mesh(new THREE.ShapeGeometry(arch),lit,x,y,z+.065,parent);glass.castShadow=false;
 box(.035,h*.93,.05,trim,x,y-.015,z+.075,parent);box(w,.035,.05,trim,x,y-h*.10,z+.075,parent);
 box(w+.22,.10,.19,plaster,x,y-h/2-.07,z+.1,parent);
 const shade=box(w+.22,.07,.2,trim,x,y+h/2+.07,z+.08,parent);shade.castShadow=true;
}
function house(x:number,z:number,w:number,h:number,depth:number,idx:number){
 const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);const m=wallMats[idx%wallMats.length], rm=roofMats[idx%roofMats.length];
 box(w,h,depth,m,0,h/2,0,g);roof(w+.45,1.35,depth+.36,rm,0,h,-.02,g);
 box(w+.32,.12,depth+.35,trim,0,h+.02,0,g);
 // Cardboard ridge and tiles form perspective shadows, rather than painted rectangles.
 for(let s=-1;s<=1;s+=2){const slope=new THREE.Group();slope.position.set(s*w*.25,h+.68,0);slope.rotation.z=-s*Math.atan2(1.35,w/2);g.add(slope);box(w*.58,.06,depth+.45,rm,0,0,0,slope);
  for(let j=0;j<5;j++){const zt=-depth/2+j*depth/4;box(w*.58,.035,.045,roofTile,0,.035,zt,slope);}}
 for(let row=0;row<2;row++)for(let k=-1;k<=1;k++)windowFrame(g,k*w*.26,1.12+row*(h*.45),depth/2+.025,w*.17,.72);
 // Small jutting gables, shutters, flower ledges and timber details break the skyline.
 const gx=(idx%3-1)*w*.21, gw=w*(.27+(idx%2)*.07), gh=h*.45;
 box(gw,gh,.25,m,gx,h*.72,depth/2+.08,g); roof(gw+.18,.48,.32,rm,gx,h*.72+gh/2,depth/2+.13,g);
 windowFrame(g,gx,h*.77,depth/2+.25,gw*.38,.55);
 for(let k=-1;k<=1;k++){const wx=k*w*.26;for(let side=-1;side<=1;side+=2){const shutter=box(.09,.72,.035,roofTile,wx+side*w*.105,1.12,depth/2+.10,g);shutter.rotation.z=side*.04;} }
 box(w*.85,.035,.04,trim,0,h*.35,depth/2+.08,g);box(w*.85,.035,.04,trim,0,h*.9,depth/2+.08,g);
 for(let k=-2;k<=2;k++){const x=k*w*.18;const beam=box(.035,h*.50,.04,trim,x,h*.63,depth/2+.09,g);beam.rotation.z=(k%2===0?.06:-.06);}

 box(.22,.6,.25,trim,w*.28,h+1.35,-depth*.18,g);
 if(idx%2===0){box(w*.52,.09,.7,trim,0,h*.53,depth/2+.43,g);for(let k=-2;k<=2;k++)box(.035,.5,.04,trim,k*w*.105,h*.53+.3,depth/2+.72,g);box(w*.52,.05,.04,trim,0,h*.53+.55,depth/2+.72,g);}
 return g;
}
// A river recedes between banks; its slight facets and glints give the paper miniature depth.
const waterGeo=new THREE.PlaneGeometry(9.1,42,28,65);const pos=waterGeo.getAttribute('position') as THREE.BufferAttribute;
for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i);pos.setZ(i,Math.sin(y*.85+x*.35)*.025+Math.sin(x*.8-y*.18)*.012);}waterGeo.computeVertexNormals();
const water=mesh(waterGeo,new THREE.MeshStandardMaterial({color:'#739899',roughness:.48,metalness:.18,side:THREE.DoubleSide}),0,.02,-7);water.rotation.x=-Math.PI/2;water.receiveShadow=false;water.castShadow=false;
const bank=material('#a58574'); box(6,.65,40,bank,-7.6,-.25,-6);box(6,.65,40,bank,7.6,-.25,-6);
const glintMat=new THREE.MeshBasicMaterial({color:'#e2c6a1',transparent:true,opacity:.35,depthWrite:false});
for(let i=0;i<44;i++){const x=(random()-.5)*8.5,z=4-random()*32;const glint=box(.2+random()*.55,.009,.028,glintMat,x,.1,z);glint.rotation.y=(random()-.5)*.2;glint.castShadow=false;glint.receiveShadow=false;}
// Varied homes create a layered streetscape on both banks.
for(let i=0;i<7;i++){const z=2-i*4.5;house(6.6+(i%2)*.7,z,2.8+random()*.7,3.4+random()*2.3,3.1,i);house(-7.4-(i%2)*.6,z-1,2.9+random()*.7,3.0+random()*2.1,3,i+2);}
// Stone bridge: a true curved arch with visible thickness and segmented masonry.
const bridgeZ=-13;
const archShape=new THREE.Shape();archShape.moveTo(-4.8,0);archShape.lineTo(-4.8,2.8);archShape.lineTo(4.8,2.8);archShape.lineTo(4.8,0);archShape.lineTo(3.55,0);
for(let i=0;i<=30;i++){const a=i*Math.PI/30;archShape.lineTo(3.55*Math.cos(a),Math.sin(a)*2.0);}
archShape.lineTo(-4.8,0);archShape.closePath();
const bridge=mesh(new THREE.ExtrudeGeometry(archShape,{depth:1.35,bevelEnabled:false}),stone,0,0,bridgeZ);bridge.castShadow=true;
box(9.7,.3,1.7,plaster,0,2.88,bridgeZ+.65);box(9.7,.13,.16,trim,0,3.55,bridgeZ+1.4);
for(let i=0;i<=12;i++)box(.13,.65,.16,stone,-4.8+i*.8,3.2,bridgeZ+1.4);
for(let i=0;i<25;i++){const x=-4.4+(i%9)*1.1,y=.4+Math.floor(i/9)*.75;if(Math.abs(x)<3.45&&y<Math.sqrt(Math.max(0,1-x*x/(3.55*3.55)))*2)continue;box(.65,.035,.025,plaster,x,y,bridgeZ+1.37);}
// Trees are built from branching limbs and hundreds of small individually lit paper leaves.
const bark=material('#70544a'); const foliage=['#787b61','#9a896c','#b09873','#c0a078'].map(c=>material(c,{side:THREE.DoubleSide}));
const leafShape=new THREE.Shape();leafShape.moveTo(0,-.2);leafShape.quadraticCurveTo(.18,-.08,.14,.1);leafShape.quadraticCurveTo(.08,.23,0,.27);leafShape.quadraticCurveTo(-.11,.2,-.15,.07);leafShape.quadraticCurveTo(-.18,-.1,0,-.2);const leafGeometry=new THREE.ShapeGeometry(leafShape);
function branch(a:THREE.Vector3,b:THREE.Vector3,r:number,parent:THREE.Object3D){const d=new THREE.Vector3().subVectors(b,a);const o=mesh(new THREE.CylinderGeometry(r*.58,r,d.length(),7),bark,0,0,0,parent);o.position.copy(a).add(b).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());}
function tree(x:number,z:number,scale:number){const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(scale);scene.add(g);branch(new THREE.Vector3(0,0,0),new THREE.Vector3(0,3.4,0),.23,g);
 for(let j=0;j<8;j++){const a=j*Math.PI*2/8;const end=new THREE.Vector3(Math.cos(a)*(1.1+random()*.7),3.4+random()*1.8,Math.sin(a)*(1.1+random()*.7));branch(new THREE.Vector3(0,2.1+random(),0),end,.085,g);for(let k=0;k<25;k++){const l=mesh(leafGeometry,foliage[Math.floor(random()*foliage.length)],end.x+(random()-.5)*1.6,end.y+(random()-.5)*1.4,end.z+(random()-.5)*1.5,g);l.rotation.set(random()*2,random()*3,random()*6);l.scale.setScalar(.7+random()*.8);l.castShadow=false;}}
}
tree(-7.3,-.2,1.05);tree(5,-5,.8);tree(-5,-9,.95);tree(5,-16,.75);
// Sun as a softly coloured paper disc in the distant sky.
const skyMat=new THREE.MeshBasicMaterial({color:'#f8c696',side:THREE.DoubleSide});mesh(new THREE.CircleGeometry(2.2,48),skyMat,-6,9,-32);
// A shallow folded envelope occupies the foreground as a tangible 3D object.
const env=new THREE.Group();env.position.set(-.15,2.25,3.5);env.rotation.set(-.12,-.23,.18);scene.add(env);
const paper=material('#f4dfbb'),fold=material('#dec6a3'),crease=material('#a78b72'),stamp=material('#9f6d60');
box(2.1,1.33,.055,paper,0,0,0,env);box(2.02,1.25,.02,paper,0,0,.04,env);
const flap=new THREE.Shape();flap.moveTo(-1.01,.61);flap.lineTo(0,-.02);flap.lineTo(1.01,.61);flap.closePath();mesh(new THREE.ShapeGeometry(flap),fold,0,0,.07,env);
const linePts=[new THREE.Vector3(-1,-.61,.076),new THREE.Vector3(0,.07,.076),new THREE.Vector3(1,-.61,.076)];const edge=new THREE.Line(new THREE.BufferGeometry().setFromPoints(linePts),new THREE.LineBasicMaterial({color:'#b59a7c'}));env.add(edge);box(.33,.33,.012,stamp,.7,.38,.075,env);
for(let i=0;i<3;i++)box(.45-i*.06,.012,.01,crease,-.27,-.15-i*.1,.08,env);
function resize(){const w=host.clientWidth,h=host.clientHeight;camera.aspect=w/h;camera.fov=w<600?50:37;camera.updateProjectionMatrix();renderer.setSize(w,h);}
window.addEventListener('resize',resize);resize();
let frame=0;function render(){frame=requestAnimationFrame(render);controls.update();renderer.render(scene,camera);}render();
window.addEventListener('pagehide',()=>{cancelAnimationFrame(frame);controls.dispose();window.removeEventListener('resize',resize);scene.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>m.dispose());}});grain.dispose();renderer.dispose();},{once:true});
