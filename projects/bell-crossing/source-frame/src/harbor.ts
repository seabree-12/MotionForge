import * as T from 'three';
import { grip } from './apprentice';
import { box, clay, cylinder, ell, mesh, random, solid, tube, v, type Point } from './kit';

const stone=[
  clay('#424f50','#849494',.86,[14,20,20],.48),
  clay('#4b5557','#7c9193',.86,[16,17,23],.42),
  clay('#4a5453','#87938a',.87,[15,24,21],.4),
  clay('#43545a','#779098',.86,[13,22,20],.42),
  clay('#455153','#77898b',.86,[12,17,23],.38),
];
const wood=[
  clay('#47382d','#9c7859',.63,[3,66,61],.31),
  clay('#514034','#9a866b',.67,[3,62,49],.26),
  clay('#42332e','#8f7360',.68,[4,60,57],.28),
  clay('#655145','#a98a64',.67,[6,61,45],.33),
];
const iron=clay('#242a29','#5d6663',.51,[36,32,40],.31,.53);
const bronze=clay('#694b2b','#b99352',.38,[84,80,83],.23,.77);
const brass=clay('#927145','#d4b576',.36,[98,102,113],.2,.63);
const glass=new T.MeshStandardMaterial({color:'#8a735e',emissive:'#d68a4b',emissiveIntensity:.65,roughness:.59});
const rope=clay('#651f26','#b53b39',.9,[72,70,108],.3);
const hemp=[
  clay('#8a2932','#c33d3e',.89,[76,72,110],.30),
  clay('#78212a','#a73139',.91,[71,82,105],.27),
  clay('#8b2b2f','#bb3b35',.88,[75,73,112],.32),
  clay('#6c2431','#a83838',.93,[77,78,102],.26),
];

function dock(root:T.Group){
  for(let i=0;i<7;i++){
    for(let j=0;j<4;j++){
      const x=2.42+(j-.5)*.859+(i%2)*.41,z=.255+i*.409;
      box(root,[x,2.82,z],[.81,.66,.38],stone[(i+j*2)%5],.043,[(random()-.5)*.055,(random()-.5)*.072,(random()-.5)*.091]);
    }
    box(root,[-1.45-(i%2)*.10,4.18,.238+i*.39],[.61,.64,.371],stone[i%5],.044,[0,0,(random()-.5)*.06]);
  }
  for(let i=0;i<13;i++){
    const a=i*Math.PI/12,r=1.47;
    box(root,[.18+r*Math.cos(a),4.33,1.59+r*Math.sin(a)],[.43,.55,.39],stone[(i+2)%5],.047,[0,Math.PI*.5-a,random()*.055]);
  }
  box(root,[.16,5.57,1.82],[3.65,.42,3.73],stone[1],.094);
  box(root,[.95,5.314,1.78],[.47,.08,.71],glass,.036);
  for(const x of [.71,.95,1.19])box(root,[x,5.24,1.78],[.049,.11,.76],wood[2],.015);
  for(const z of [1.43,1.78,2.13])box(root,[.95,5.24,z],[.46,.11,.052],wood[2],.013);
  box(root,[.95,5.1,1.38],[.59,.33,.08],stone[3],.022);
  for(let i=0;i<8;i++){
    const x=-5.6+i*1.66+(random()-.5)*.26,y=7.2+random()*2.55,h=2.12+random()*1.90;
    box(root,[x,y,h*.51],[1.45,1.21,h],stone[i%5],.09);
    box(root,[x,y,h+.16],[1.54,1.36,.39],iron,.036,[0,(random()-.5)*.23,0]);
    if(i%2===1)box(root,[x,y-.64,h*.77],[.22,.06,.30],glass,.017);
  }
  for(const [x,y] of [[-2.27,1.45],[-2.50,2.10],[2.6,3.01],[3.34,3.25],[-3.38,3.16]]){
    cylinder(root,[x,y,-.04],[x+.029,y,1.03+random()*.19],.112,wood[1],23);
    cylinder(root,[x,y,.80],[x+.006,y,.94],.119,iron,23);
    for(const turn of [.67,.697,.725]){
      const wrap:Point[]=Array.from({length:18},(_,i)=>{
        const a=i/17*2*Math.PI;return [x+.113*Math.cos(a)+.020,y+.113*Math.sin(a),turn];
      });
      tube(root,wrap,.012,wood[2],[],6);
    }
  }
}

function cart(root:T.Group){
  box(root,[-.43,.34,.34],[2.70,1.37,.18],wood[2],.053,[0,-.024,-.034]);
  for(let j=0;j<9;j++){
    const x=-1.64+j*.293;
    box(root,[x,.34,.420+x*.023],[.271,1.32,.079],wood[j%4],.022,[0,-.023,-.034]);
    for(const y of [-.205,.856])ell(root,[x,y,.463+x*.023],[.019,.018,.006],iron);
  }
  box(root,[-.43,-.323,.326],[2.64,.145,.151],wood[1],.034,[0,-.024,-.034]);
  box(root,[.82,-.335,.310],[.093,.186,.226],iron,.017);
  for(const [x,y] of [[-1.45,-.333],[.57,-.365]]){
    cylinder(root,[x,y,.266],[x,y-.129,.266],.254,iron,36);
    cylinder(root,[x,y-.135,.266],[x,y-.149,.266],.223,wood[1],36);
    for(let n=0;n<8;n++){
      const a=n*Math.PI*.25;
      box(root,[x+.124*Math.cos(a),y-.155,.266+.124*Math.sin(a)],[.18,.029,.041],wood[2],.01,[0,-a,0]);
    }
    cylinder(root,[x,y-.161,.266],[x,y-.201,.266],.078,bronze,26);
  }
  cylinder(root,[.102,-.029,.491],[.705,-.02,.566],.050,wood[1]);
  cylinder(root,[.669,-.182,.548],[.669,.139,.548],.111,bronze,34);
  for(const y of [-.180,.114])cylinder(root,[.669,y,.548],[.669,y+.025,.548],.116,brass,34);
  cylinder(root,[-1.56,-.203,.213],[.67,-.203,.180],.126,iron,30);
}
function line(root:T.Group){
  const path:Point[]=[[.955,-.383,4.56],[.835,-.448,3.26],grip,[.716,-.46,1.8],[.771,-.410,1.42],[.838,-.34,1.21]];
  const curve=new T.CatmullRomCurve3(path.map(v),false,'catmullrom',.28);
  tube(root,path,.038,rope,[],18);
  for(let k=0;k<4;k++){
    const points:Point[]=curve.getPoints(143).map((p,i)=>{
      const a=i/143*38*Math.PI+k*Math.PI*.5;
      return [p.x+.033*Math.cos(a),p.y+.033*Math.sin(a),p.z];
    });
    tube(root,points,.009,hemp[k],[],5);
  }
  for(let j=0;j<7;j++){
    const [x,y,z]=path[path.length-1];
    tube(root,[[x+(random()-.5)*.047,y+(random()-.5)*.041,z+.014],[x+(random()-.5)*.15,y+(random()-.5)*.085,z-.07-random()*.08]],.0025,hemp[j%4],[1,.25],5);
  }
}
function water(root:T.Group){
  const geo=new T.PlaneGeometry(25,22,180,150);
  geo.translate(0,4,0);
  const pos=geo.getAttribute('position');
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i);
    const r=Math.hypot((x+.47)*.63,y-.35);
    const z=.128+.0045*Math.sin(x*4.2+y*5.5+.73*Math.sin(y*1.8))+.004*Math.sin(y*10.7-x*2.7)+.012*Math.sin(r*11.8)*Math.exp(-(((r-1.08)*1.35)**2));
    pos.setZ(i,z);
  }
  geo.computeVertexNormals();
  const m=clay('#3c5962','#5f7b80',.31,[13,2.8,14],.048,.29);
  m.envMapIntensity=.42;
  mesh(root,geo,m,false);
  const reflect=solid('#698386',.43,.34);
  for(let i=0;i<12;i++){
    const y=1.5+random()*7.4, x=-2.88+random()*5.2;
    const o=ell(root,[x,y,.150+random()*.011],[.04+random()*.22,.003+random()*.011,.0008],reflect);
    o.castShadow=false;
  }
}

export function makeHarbor(scene:T.Scene){
  const root=new T.Group(); root.name='Harbor · color and geometry from code';scene.add(root);
  dock(root);cart(root);line(root);water(root);
}

export function setupLook(scene:T.Scene, renderer:T.WebGLRenderer){
  const fog='#587481';
  scene.background=new T.Color(fog);
  scene.fog=new T.Fog(fog,6.1,17.7);
  const hemi=new T.HemisphereLight('#b7d5e5','#645448',.58);
  scene.add(hemi);
  function areaLike(color:string,power:number,where:Point,aim:Point,shadow=false){
    const l=new T.DirectionalLight(color,power);l.position.copy(v(where));l.target.position.copy(v(aim));
    l.castShadow=shadow;
    if(shadow){
      l.shadow.mapSize.set(2048,2048);
      l.shadow.camera.left=-3.7;l.shadow.camera.right=3.7;l.shadow.camera.top=3.8;l.shadow.camera.bottom=-3.8;
      l.shadow.camera.near=.3;l.shadow.camera.far=15.5;
      l.shadow.normalBias=.009;l.shadow.bias=-.00022;l.shadow.radius=4;
    }
    scene.add(l,l.target);
  }
  areaLike('#ffd2a8',3.25,[-4.1,-3.0,5.7],[-.24,.47,1.78],true);
  areaLike('#b9d7e7',.38,[3.8,-2.4,3.72],[-.32,.01,2.01]);
  areaLike('#ffe6d0',.48,[.74,-5.5,3.17],[-.42,-.13,2.66]);
  areaLike('#c8e5ff',.89,[.62,3.3,5.2],[-.5,.012,2.27]);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.00;
}
