import * as T from 'three';
import { at, type XYZ } from './forms';

export const DURATION = 7.6;
export const cues = {
  waterLift:1.70, waterAgainstHull:2.28, ropeTaut:3.65, bellStrike:4.433333333333334,
} as const;

export const rig = {
  pivot:[2.52,2.02,3.95] as XYZ,
  crank:[2.44,1.90,4.22] as XYZ,
  bell:[3.46,2.28,3.14] as XYZ,
  hammer:[2.553,2.010,3.112] as XYZ,
  hammerRadius:.089,
  cartKnot:[1.293,-.133,.806] as XYZ,
  wheel:[2.36,1.973,3.32] as XYZ,
  guideStart:[2.254,1.944,3.421] as XYZ,
  guideMiddle:[2.312,1.943,3.471] as XYZ,
  guideEnd:[2.421,1.942,3.465] as XYZ,
};

const bellProfile=[[.495,0],[.489,.045],[.458,.080],[.412,.137],[.377,.218],[.350,.355],[.306,.454],[.23,.521],[.14,.565]];
const worldUp=new T.Vector3(0,1,0);
const lowCart = new T.Vector3(-2.05,-.65,-.085);
const tautCart = new T.Vector3(-1.87,-1.57,.295);
const fixedGuide=at(rig.guideStart),guideEnd=at(rig.guideEnd);

function ease(a:number,b:number,t:number) {
  const x=T.MathUtils.clamp((t-a)/(b-a),0,1);
  return x*x*(3-2*x);
}
function yawAt(t:number) { return .16+.10*ease(1.93,3.65,t); }
function attitude(t:number){
  const float=ease(1.54,2.37,t);
  return new T.Quaternion().setFromEuler(new T.Euler(
    float*(.024*Math.sin((t-1.85)*2.75)+.021*Math.sin((t-2.25)*5.)*Math.exp(-.56*Math.max(0,t-2.25))),
    float*.031*Math.sin((t-1.62)*2.23),yawAt(t),'ZYX'));
}
function rotated(point:XYZ,angle:number) {
  return at(point).sub(at(rig.pivot)).applyAxisAngle(worldUp,angle).add(at(rig.pivot));
}
function knotAt(p:T.Vector3,q:T.Quaternion) {return at(rig.cartKnot).applyQuaternion(q).add(p);}
const tautKnot = knotAt(tautCart,attitude(cues.ropeTaut));
const budget = tautKnot.distanceTo(fixedGuide)+at(rig.crank).distanceTo(guideEnd);
const chordDirection = tautKnot.clone().sub(fixedGuide);chordDirection.z=0;chordDirection.normalize();

export function hammerClearance(angle:number){
  const point=rotated(rig.hammer,angle).sub(at(rig.bell));
  const x=Math.hypot(point.x,point.y);
  let d=Infinity;
  for(let i=0;i<bellProfile.length-1;i++){
    const [r,z]=bellProfile[i], [r1,z1]=bellProfile[i+1];
    const dr=r1-r,dz=z1-z;
    const f=T.MathUtils.clamp(((x-r)*dr+(point.z-z)*dz)/(dr*dr+dz*dz),0,1);
    d=Math.min(d,Math.hypot(x-r-dr*f,point.z-z-dz*f));
  }
  return d-rig.hammerRadius;
}
function contactAngle(){
  let below=0;
  for(let above=.008;above<1.05;above+=.008){
    if(hammerClearance(-above)>0){below=above;continue;}
    for(let i=0;i<22;i++){
      const middle=(above+below)*.5;
      if(hammerClearance(-middle)>0)below=middle;
      else above=middle;
    }
    return -above;
  }
  throw new Error('The hammer has no bell contact on its swing.');
}
export const STRIKE_ANGLE = contactAngle();

function ropeCurve(knot:T.Vector3,slack:number){
  const points=[knot.clone()];
  let low=0,high=1.8;
  const span=knot.distanceTo(fixedGuide);
  for(let i=0;i<15;i++){
    const sag=(low+high)/2;
    let last=knot.clone(), length=0;
    for(let j=1;j<=14;j++){
      const u=j/14;
      const next=knot.clone().lerp(fixedGuide,u);next.z-=sag*4*u*(1-u);
      length+=next.distanceTo(last);last=next;
    }
    if(length>span+slack)high=sag;else low=sag;
  }
  const sag=slack<.003?0:(low+high)*.5;
  for(let j=1;j<=18;j++){
    const u=j/18;
    const next=knot.clone().lerp(fixedGuide,u);
    next.z-=sag*4*u*(1-u);
    points.push(next);
  }
  return points;
}

export function sampleAt(input:number) {
  const t=T.MathUtils.clamp(input,0,DURATION);
  const lifted=ease(1.05,2.83,t);
  const drift=ease(2.20,cues.ropeTaut,t);
  const settle=ease(cues.ropeTaut,6.2,t);
  const after=t-cues.bellStrike;
  const drive=T.MathUtils.clamp((t-cues.ropeTaut)/(cues.bellStrike-cues.ropeTaut),0,1);
  const swing=drive**2;
  const rebound=after<0?0:.47*Math.exp(-after*5.6)*Math.sin(after*9.0)+.39*ease(0,.39,after);
  const angle=STRIKE_ANGLE*Math.max(0,swing-rebound);
  const crank=rotated(rig.crank,angle);
  const rotation=attitude(t);
  const waterZ=.10+.423*lifted+.011*Math.sin(3.7*t)*ease(1.15,2.86,t)*(1-.68*settle);
  const cart=lowCart.clone().lerp(tautCart,drift);
  cart.z=T.MathUtils.lerp(lowCart.z,tautCart.z,lifted)+.011*Math.sin(3.7*t)*ease(1.2,2.90,t)*(1-.58*settle);
  if(t>=cues.ropeTaut){
    const required=budget-guideEnd.distanceTo(crank);
    const mounted=at(rig.cartKnot).applyQuaternion(rotation);
    const dz=cart.z+mounted.z-fixedGuide.z;
    const horizontal=Math.sqrt(Math.max(.02,required**2-dz**2));
    cart.x=fixedGuide.x+chordDirection.x*horizontal-mounted.x;
    cart.y=fixedGuide.y+chordDirection.y*horizontal-mounted.y;
  }
  const knot=knotAt(cart,rotation);
  const slack=Math.max(0,budget-guideEnd.distanceTo(crank)-knot.distanceTo(fixedGuide));
  const rope=ropeCurve(knot,slack);
  rope.push(at(rig.guideMiddle),guideEnd.clone(),crank);
  const angularBell=after<0?0:.069*Math.exp(-after*2.2)*Math.sin(after*20.3);
  return {t,waterZ,animationTime:t,cart,rotation,yaw:yawAt(t),angle,angularBell,rope,knot,slack,
    hammerClearance:hammerClearance(angle),hammer:rotated(rig.hammer,angle),crank};
}
export type Frame=ReturnType<typeof sampleAt>;
