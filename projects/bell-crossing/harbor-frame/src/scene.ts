import * as T from 'three';
import { at, block, finish, jitter, log, mount, ring, spherelet, strand, type XYZ } from './forms';
import { rig, type Frame } from './clip-timeline';

const ash=[
  finish('#3d4a4e','#758077',.83,[10,15,17],.04,.31),
  finish('#4a5556','#818778',.80,[13,16,20],.02,.24),
  finish('#35434a','#6b7a7c',.87,[11,16,20],.05,.28),
  finish('#394d50','#647a79',.83,[13,17,21],.03,.30),
  finish('#586363','#8b9585',.85,[13,17,18],.02,.24),
];
const timber=[
  finish('#513527','#a67c55',.59,[3.2,42,59],.04,.28),
  finish('#593f2e','#b39169',.64,[3.6,55,59],.03,.25),
  finish('#392f29','#85694f',.66,[3.8,52,68],.05,.33),
  finish('#49332a','#9b7657',.62,[3.3,42,55],.02,.26),
];
const postWood=finish('#322d29','#827059',.65,[47,47,3.9],.06,.31);
const saltIron=finish('#242d31','#697477',.48,[70,63,62],.66,.23);
const paint=finish('#385352','#668170',.69,[17,16,60],.09,.25);
const tar=finish('#272c2a','#47554b',.65,[11,38,42],.06,.28);
const bronze=finish('#6b5030','#bc9155',.40,[52,54,73],.68,.175);
const castBronze=finish('#6d573a','#ba9360',.44,[38,38,68],.60,.25);
const brightBrass=finish('#936136','#d8af70',.35,[71,62,74],.68,.14);
const armLight=finish('#353b3d','#78827f',.47,[70,63,62],.57,.15);
const hammerLight=finish('#926840','#d5b47b',.38,[72,57,69],.57,.11);
const crown=finish('#432d2b','#8e6150',.74,[19,23,37],.04,.23);
const rope=finish('#7e252c','#bb4b43',.86,[67,59,106],.01,.31);
const ropeLit=finish('#8e302f','#cb5548',.88,[75,69,108],.01,.22);
const ropeDull=finish('#5b232d','#a33b3b',.90,[71,64,103],.01,.25);
const roof=finish('#333c40','#627075',.83,[11,25,36],.02,.33);
const glass=new T.MeshStandardMaterial({color:'#816b58',emissive:'#b47747',emissiveIntensity:.45,roughness:.69});
const dullGlass=new T.MeshStandardMaterial({color:'#64737a',emissive:'#566a78',emissiveIntensity:.15,roughness:.64});

function limestone(root:T.Group,x:number,y:number,z:number,d:XYZ,index:number){
  return block(root,[x,y,z],d,ash[index%ash.length],.044,[(jitter()-.5)*.04,(jitter()-.5)*.04,(jitter()-.5)*.058]);
}
function quay(root:T.Group){
  block(root,[3.75,3.23,.26],[5.25,3.8,1.02],ash[2],.10);
  for(let row=0;row<3;row++){
    for(let i=0;i<8;i++){
      const x=1.29+i*.677+(row%2)*.27;
      limestone(root,x,1.27,-.06+row*.28,[.645,.73,.271],(i-2*row+10)%5);
    }
    for(let i=0;i<5;i++){
      const y=1.88+i*.73+(row%2)*.1;
      limestone(root,1.12,y,-.075+row*.28,[.52,.69,.279],i+row);
    }
  }
  for(let j=0;j<5;j++)for(let i=0;i<8;i++){
    const x=1.31+i*.66+(j%2)*.23,y=1.27+j*.762,z=.746+jitter()*.018;
    limestone(root,x,y,z,[.625,.73,.112],j+i);
  }
  for(let i=0;i<5;i++){
    const x=1.12-i*.22;
    limestone(root,x,2.16,.67-i*.133,[.61,1.28,.185],i+1);
  }
  // The two low stone lips align with the former cart path and stop short of its floating stern.
  const slotYaw=.23;
  const trackEnd=new T.Vector3(-3.59,-1.49,.33);
  const direction=new T.Vector3(Math.cos(slotYaw),Math.sin(slotYaw),0);
  const lateral=new T.Vector3(-direction.y,direction.x,0);
  for(let i=0;i<6;i++){
    for(const side of [-1,1]){
      const p=trackEnd.clone().addScaledVector(direction,-.22-i*.55).addScaledVector(lateral,side*.57);
      block(root,[p.x,p.y,p.z-.015*i],[.52,.23,.19],ash[(i+(side+1))%5],.042,[0,.01,slotYaw]);
    }
    const p=trackEnd.clone().addScaledVector(direction,-.22-i*.55);
    block(root,[p.x,p.y,.196-.012*i],[.51,1.02,.12],ash[i%5],.032,[0,0,slotYaw]);
  }
  for(let i=0;i<5;i++){
    const x=-5.21+i*.61;
    limestone(root,x,1.39+i*.264,-.02+i*.042,[.84,.52,.232],i+3);
    limestone(root,x,1.7+i*.264,-.208+i*.042,[.77,.52,.232],i+1);
  }
  for(const [x,y,z] of [[1.19,1.22,.97],[2.17,1.26,.99],[5.38,1.33,1.06],[-4.3,2.09,.94],[-3.75,2.73,.79],[-4.9,1.29,.84]]){
    log(root,[x,y,-.16],[x+.021,y,z],.13,.106,postWood);
    log(root,[x+.012,y,z-.23],[x+.018,y,z-.181],.118,.118,saltIron);
    rockAtFoot(root,x,y);
  }
  const mooringLine:XYZ[]=[[1.19,1.20,.88],[1.45,1.19,.71],[1.89,1.23,.72],[2.18,1.26,.91]];
  strand(root,mooringLine,.023,postWood);
  for(let n=0;n<5;n++){
    const a=n*.72,x=4.65+Math.cos(a)*.17,y=1.81+Math.sin(a)*.17;
    limestone(root,x,y,.82,[.38,.30,.045],n+1);
  }
}
function rockAtFoot(root:T.Group,x:number,y:number){
  for(let n=0;n<3;n++){
    const a=jitter()*Math.PI*2,r=.18+jitter()*.11;
    limestone(root,x+Math.cos(a)*r,y+Math.sin(a)*r,.167,[.24+jitter()*.13,.21,.12],n);
  }
}

function tidePavilion(root:T.Group, animate:boolean){
  const x0=1.94,x1=4.32,y0=2.18,y1=3.55;
  for(const [x,y] of [[x0,y0],[x1,y0],[x0,y1],[x1,y1]]){
    limestone(root,x,y,.855,[.47,.44,.22],2);
    block(root,[x,y,2.47],[.26,.29,3.08],postWood,.047,[(jitter()-.5)*.018,0,(jitter()-.5)*.018]);
    block(root,[x,y,.99],[.31,.34,.21],saltIron,.022);
    for(const z of [1.15,3.70,3.93])spherelet(root,[x,y-.164,z],[.035,.016,.037],brightBrass);
  }
  for(const y of [y0,y1]){
    block(root,[3.12,y,4.03],[3.14,.31,.32],postWood,.047);
    block(root,[3.11,y,4.32],[3.35,.34,.18],timber[2],.045);
  }
  function brace(a:XYZ,b:XYZ){
    const d=at(b).sub(at(a)),p=at(a).addScaledVector(d,.5);
    const o=block(root,[p.x,p.y,p.z],[.15,.17,d.length()],postWood,.024);
    o.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),d.normalize());
  }
  brace([x0+ .04,y0,3.20],[x0+.67,y0,4.005]);
  brace([x1- .04,y0,3.20],[x1-.61,y0,4.005]);
  for(const x of [x0,x1]){
    for(const y of [y0,y1]){
      const sign=y===y0?1:-1;
      brace([x,y,3.21],[x,y+sign*.52,3.995]);
    }
  }
  const shape:XYZ[]=[[2.08,1.98,4.30],[4.60,1.98,4.30],[4.60,3.77,4.30],[2.08,3.77,4.30]];
  for(const point of shape)block(root,point,[.23,.27,.21],timber[2],.04);
  for(let j=0;j<13;j++){
    const x=1.55+j*.255;
    block(root,[x,2.44,4.54],[.234,1.34,.11],roof,.022,[.40,0,(jitter()-.5)*.019]);
    block(root,[x,3.38,4.55],[.234,1.27,.11],roof,.022,[-.36,0,(jitter()-.5)*.018]);
  }
  block(root,[3.075,2.914,4.82],[3.43,.23,.17],timber[2],.039);
  for(const n of [1.99,4.31])block(root,[n,2.92,4.83],[.17,.33,.28],roof,.035);
  const bellX=3.46;
  block(root,[bellX-.02,2.52,3.95],[.56,.20,.17],saltIron,.039);
  ring(root,[bellX-.02,2.46,3.799],.067,.018,bronze,[Math.PI/2,0,.1]);
  const bellRoot=animate?new T.Group():root;
  if(animate)root.add(bellRoot);
  const profile=[[.495,0],[.489,.045],[.458,.08],[.412,.137],[.377,.218],[.350,.355],[.306,.454],[.23,.521],[.14,.565],[.085,.626],[.059,.66],[.044,.627],[.112,.548],[.19,.511],[.282,.439],[.315,.355],[.344,.22],[.38,.132],[.424,.069],[.456,.034],[.462,-.014],[.495,0]];
  const bell=mount(bellRoot,new T.LatheGeometry(profile.map(([r,z])=>new T.Vector2(r,z)),84),castBronze);
  bell.rotation.x=Math.PI/2;
  bell.position.set(bellX,2.28,3.14);
  for(const [r,z,e,m] of [[.487,3.176,.025,brightBrass],[.418,3.271,.009,bronze],[.355,3.415,.01,brightBrass],[.291,3.596,.013,bronze]] as const){
    ring(bellRoot,[bellX,2.28,z],r,e,m);
  }
  for(let k=0;k<28;k++){
    const a=2*Math.PI*k/28;
    spherelet(bellRoot,[bellX+.373*Math.cos(a),2.28+.373*Math.sin(a),3.369],[.015,.015,.018],brightBrass);
  }

  const pivot:XYZ=[2.52,2.02,3.95];
  const armTip:XYZ=[2.649,1.999,3.417];
  const hammer:XYZ=[2.472,2.028,3.112];
  log(root,[2.27,2.28,3.97],[2.627,2.05,3.97],.071,.079,saltIron);
  log(root,[2.52,2.25,3.95],[2.52,1.94,3.95],.087,.087,bronze);
  const lever=animate?new T.Group():root;
  if(animate)root.add(lever);
  strand(lever,[pivot,[2.59,2.015,3.62],armTip,hammer],.046,animate?armLight:saltIron);
  log(lever,[2.449,2.017,3.112],[2.550,2.013,3.112],.077,.073,bronze);
  spherelet(lever,[2.553,2.010,3.112],[.089,.082,.087],animate?hammerLight:brightBrass);
  if(animate){
    strand(lever,[pivot,[2.476,1.95,4.081],rig.crank],.040,saltIron);
    ring(lever,rig.crank,.044,.014,brightBrass,[Math.PI/2,0,0]);
  }else ring(lever,armTip,.047,.014,brightBrass,[Math.PI/2,0,0]);

  const axle:XYZ=[2.36,1.973,3.32];
  log(root,[2.36,2.23,3.32],[2.36,1.86,3.32],.073,.073,saltIron);
  log(root,[2.36,2.057,3.32],[2.36,1.914,3.32],.15,.15,bronze);
  ring(root,[2.36,1.905,3.32],.126,.026,brightBrass,[Math.PI/2,0,0]);
  for(let k=0;k<5;k++){
    const angle=k*Math.PI*.4;
    log(root,[2.36,1.897,3.32],[2.36+.11*Math.cos(angle),1.897,3.32+.11*Math.sin(angle)],.017,.018,saltIron,10);
  }
  spherelet(root,axle,[.046,.084,.046],saltIron);
  return {wheel:axle,armTip,lever,bellRoot};
}

function floatCart(root:T.Group){
  const cart=new T.Group();root.add(cart);
  cart.position.set(-1.82,-1.09,0);
  cart.rotation.z=.23;
  block(cart,[0,0,.52],[2.92,1.28,.229],timber[2],.064);
  for(let j=0;j<8;j++){
    const y=-.567+j*.162;
    block(cart,[0,y,.661],[2.84,.151,.082],timber[j%4],.022);
    for(const x of [-1.28,-.43,.43,1.27])spherelet(cart,[x,y,.706],[.018,.019,.008],saltIron);
  }
  for(const y of [-.622,.620]){
    block(cart,[-.01,y,.650],[2.96,.157,.184],timber[1],.04);
    block(cart,[-.01,y,.514],[2.91,.120,.071],paint,.022);
    block(cart,[0,y*.96,.395],[2.82,.12,.078],tar,.04);
    for(const x of [-1.26,-.46,.49,1.27]){
      block(cart,[x,y,.668],[.09,.144,.18],saltIron,.021);
      spherelet(cart,[x,y*1.115,.658],[.028,.016,.025],brightBrass);
    }
    log(cart,[-1.45,y*.73,.313],[1.45,y*.73,.313],.185,.190,tar,36);
    for(const x of [-1.34,1.30]){
      ring(cart,[x,y*.73,.313],.173,.030,saltIron,[0,Math.PI/2,0]);
      spherelet(cart,[x*1.069,y*.73,.314],[.137,.187,.174],paint);
    }
  }
  function wheel(x:number,y:number){
    const sign=Math.sign(y);
    const z=.408,r=.354;
    log(cart,[x,y-sign*.101,z],[x,y+sign*.058,z],.075,.075,saltIron,22);
    ring(cart,[x,y,z],r,.039,saltIron,[Math.PI/2,0,0]);
    ring(cart,[x,y+sign*.027,z],r-.050,.046,timber[1],[Math.PI/2,0,0]);
    ring(cart,[x,y-sign*.024,z],r-.053,.040,timber[0],[Math.PI/2,0,0]);
    for(let k=0;k<9;k++){
      const a=k*Math.PI*2/9+x*.21;
      log(cart,[x+.046*Math.cos(a),y,z+.046*Math.sin(a)],[x+(r-.050)*Math.cos(a),y,z+(r-.052)*Math.sin(a)],.026,.032,timber[(k+2)%4],9);
      spherelet(cart,[x+(r-.054)*Math.cos(a),y+sign*.065,z+(r-.052)*Math.sin(a)],[.015,.010,.015],brightBrass);
    }
    log(cart,[x,y-sign*.057,z],[x,y+sign*.080,z],.091,.079,tar,27);
    log(cart,[x,y+sign*.078,z],[x,y+sign*.106,z],.069,.063,brightBrass,19);
    spherelet(cart,[x,y+sign*.110,z],[.026,.019,.027],saltIron);
  }
  for(const x of [-.95,.90])for(const y of [-.729,.729])wheel(x,y);
  const cleat:XYZ=[1.28,-.105,.793];
  block(cart,[1.247,-.105,.714],[.266,.24,.062],saltIron,.02);
  log(cart,[1.24,-.105,.729],[1.248,-.103,.808],.054,.047,brightBrass);
  const horn:XYZ[]=[[1.098,-.110,.812],[1.174,-.106,.835],cleat,[1.388,-.111,.828],[1.447,-.11,.852]];
  strand(cart,horn,.037,bronze);
  for(let i=0;i<3;i++){
    const coiled:XYZ[]=Array.from({length:26},(_,j)=>{
      const a=j*Math.PI*2/25;
      return [1.242+.078*Math.cos(a),-.106+(.078+i*.005)*Math.sin(a),.744+i*.025];
    });
    strand(cart,coiled,.022,i%2?ropeLit:rope);
  }
  strand(cart,[[1.29,-.161,.802],[1.21,-.222,.75],[1.025,-.228,.714],[.92,-.172,.718]],.022,ropeDull);
  cart.updateWorldMatrix(true,false);
  const knot=cart.localToWorld(at([1.293,-.133,.806]));
  return {knot:[knot.x,knot.y,knot.z] as XYZ,cart};
}

function tieLine(root:T.Group,knot:XYZ,mechanism:ReturnType<typeof tidePavilion>){
  const {wheel,armTip}=mechanism;
  const wheelEntry:XYZ=[wheel[0]-.106,wheel[1]-.029,wheel[2]+.101];
  const wheelExit:XYZ=[wheel[0]+.061,wheel[1]-.031,wheel[2]+.145];
  const linear=at(wheelEntry).sub(at(knot));
  const ropePath:XYZ[]=[knot,[knot[0]+linear.x*.27,knot[1]+linear.y*.27,knot[2]+linear.z*.272],
     [knot[0]+linear.x*.68,knot[1]+linear.y*.68,knot[2]+linear.z*.683],wheelEntry,
     [wheel[0]-.048,wheel[1]-.03,wheel[2]+.151],wheelExit,armTip];
  const axis=new T.CatmullRomCurve3(ropePath.map(at),false,'catmullrom',.08);
  strand(root,ropePath,.026,rope);
  const orth=linear.clone().normalize().cross(new T.Vector3(0,0,1)).normalize();
  const second=orth.clone().cross(linear).normalize();
  for(let rib=0;rib<3;rib++){
    const pts:XYZ[]=axis.getPoints(125).map((p,i)=>{
      const a=i/125*58*Math.PI+rib*2*Math.PI/3;
      p.addScaledVector(orth,.018*Math.cos(a)).addScaledVector(second,.018*Math.sin(a));
      return [p.x,p.y,p.z];
    });
    strand(root,pts,.0068,[rope,ropeLit,ropeDull][rib],6);
  }
}

function farHarbor(root:T.Group){
  for(let i=0;i<18;i++){
    const x=-24+i*2.83+(jitter()-.5)*.78,y=18.4+jitter()*7.2;
    const h=1.29+jitter()*2.15,w=1.57+jitter()*1.18;
    block(root,[x,y,-.02],[w+1.33,2.8,.91],ash[(i+1)%5],.10);
    if(i===3||i===9||i===12){
      for(let n=0;n<7;n++)spherelet(root,[x+(jitter()-.5)*2.7,y+.1,.5+jitter()*.77],[.33+jitter()*.55,.65,.47+jitter()*.79],paint);
      continue;
    }
    block(root,[x,y,h*.5+.23],[w,1.71,h],i%5===2?crown:ash[i%5],.10);
    const a=.45+jitter()*.33;
    for(const sign of [-1,1])block(root,[x,y+sign*.47,h+.57],[w+.25,1.08,.109],roof,.04,[-sign*a,0,0]);
    const window=i%6===3?glass:dullGlass;
    const z=h*.66+.25;
    for(const dx of i%3===0?[0]:[-.51,.57]){
      block(root,[x+dx,y-.881,z],[.37,.11,.61],window,.033);
      block(root,[x+dx,y-.93,z],[.035,.08,.602],timber[2],.009);
      block(root,[x+dx,y-.93,z],[.364,.08,.053],timber[2],.010);
    }
    if(i%3===0)block(root,[x+.57,y+.20,h+.817],[.31,.31,.68],ash[i%5],.037);
    if(i%2===0){
      const py=y-1.41;
      block(root,[x,py,.42],[w*.86,.60,.113],timber[2],.037);
      for(const dx of [-.74,.72])log(root,[x+dx,py,-.23],[x+dx,py,.62],.077,.069,postWood,12);
    }
  }
  block(root,[-2.7,26.9,2.28],[1.26,1.56,4.7],ash[2],.083);
  const spire=mount(root,new T.ConeGeometry(1.19,2.47,4),roof);
  spire.position.set(-2.7,26.9,5.72);spire.rotation.x=Math.PI/2;spire.rotateY(Math.PI/4);
  block(root,[-2.7,26.08,3.43],[.31,.080,.84],dullGlass,.032);
  for(let i=0;i<3;i++){
    const x=-10.5+i*6.1,y=14.6+.65*(i%2);
    log(root,[x,y,-.21],[x,y,2.47],.071,.042,postWood,12);
    log(root,[x-.57,y,1.86],[x+.69,y,1.88],.038,.037,postWood,9);
  }
}
function ridges(root:T.Group){
  const g=new T.PlaneGeometry(130,63,175,48);
  g.translate(0,48,0);
  const p=g.getAttribute('position');
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i);
    const z=-.9+Math.max(0.,y-27.)*.114+
      (.90*Math.sin(.11*x+.18*y)+1.45*Math.sin(.052*x-.18*y)+.32*Math.sin(.46*x+.29*y))*Math.min(1.,Math.max(0.,(y-27.)*.19));
    p.setZ(i,z);
  }
  g.computeVertexNormals();
  mount(root,g,finish('#4b6975','#647d80',.96,[1.8,2.2,3],0,0),false);
}

function movingLine(root:T.Group){
  const sections=64,sides=10;
  const p=new Float32Array((sections+1)*sides*3);
  const n=new Float32Array(p.length);
  const data=new T.BufferGeometry();
  data.setAttribute('position',new T.BufferAttribute(p,3).setUsage(T.DynamicDrawUsage));
  data.setAttribute('normal',new T.BufferAttribute(n,3).setUsage(T.DynamicDrawUsage));
  const ix:number[]=[];
  for(let i=0;i<sections;i++)for(let j=0;j<sides;j++){
    const a=i*sides+j,b=i*sides+(j+1)%sides;
    ix.push(a,a+sides,b,b,a+sides,b+sides);
  }
  data.setIndex(ix);
  const o=mount(root,data,rope);o.frustumCulled=false;
  return (keypoints:T.Vector3[])=>{
    const curve=new T.CatmullRomCurve3(keypoints,false,'centripetal');
    const frames=curve.computeFrenetFrames(sections,false);
    const cross=new T.Vector3(),position=new T.Vector3();
    for(let i=0;i<=sections;i++){
      const center=curve.getPointAt(i/sections);
      const normal=frames.normals[i],binormal=frames.binormals[i];
      for(let j=0;j<sides;j++){
        const theta=j*2*Math.PI/sides;
        cross.copy(normal).multiplyScalar(-Math.cos(theta)).addScaledVector(binormal,Math.sin(theta));
        position.copy(center).addScaledVector(cross,.029+.002*Math.cos(theta*3-i*.46));
        const offset=(i*sides+j)*3;
        position.toArray(p,offset);cross.toArray(n,offset);
      }
    }
    data.getAttribute('position').needsUpdate=true;
    data.getAttribute('normal').needsUpdate=true;
  };
}
const suspension=new T.Vector3(3.46,2.28,3.77);
const leverPivot=at(rig.pivot);
function rotateAround(group:T.Group,pivot:T.Vector3,angle:number){
  group.rotation.y=angle;
  group.position.copy(pivot).sub(pivot.clone().applyQuaternion(group.quaternion));
}
export function stageHarbor(scene:T.Scene,animate=false){
  const root=new T.Group();root.name='Bell crossing harbor in code';
  scene.add(root);
  quay(root);
  const mechanism=tidePavilion(root,animate);
  const {knot,cart}=floatCart(root);
  const moveLine=animate?movingLine(root):undefined;
  if(!animate)tieLine(root,knot,mechanism);
  farHarbor(root);
  ridges(root);
  block(root,[0.,11.,-.64],[101,71,.142],ash[2],.044);
  return {
    update(f:Frame){
      cart.position.copy(f.cart);cart.quaternion.copy(f.rotation);
      rotateAround(mechanism.lever,leverPivot,f.angle);
      rotateAround(mechanism.bellRoot,suspension,f.angularBell);
      moveLine?.(f.rope);
    }
  };
}
