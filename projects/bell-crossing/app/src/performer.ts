import * as T from 'three';
import type { FrameState } from './timeline';

const up = new T.Vector3(0, 1, 0);
const material = (color: number, roughness = .8) => new T.MeshStandardMaterial({ color, roughness });
const cloth = material(0x566447);
const seam = material(0xa49967);
const pants = material(0x283037);
const leather = material(0x3f3025);
const skin = material(0xbb7951);
const hair = material(0x302d2a);

export function makePerformer(parent: T.Group) {
  function piece(g: T.BufferGeometry, m: T.Material) {
    const o = new T.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o;
  }
  function oval(rx: number, ry: number, rz: number, m: T.Material) {
    const o = piece(new T.SphereGeometry(1, 16, 12), m); o.scale.set(rx, ry, rz); return o;
  }
  function section(r1: number, r2: number, m: T.Material) {
    return piece(new T.CylinderGeometry(r1, r2, 1, 12, 2), m);
  }
  const torso = oval(.31, .36, .18, cloth);
  const hood = oval(.22, .105, .165, seam);
  const pack = oval(.19, .24, .12, leather);
  const lower = oval(.24, .17, .16, pants);
  const head = oval(.15, .18, .14, skin);
  const cap = oval(.158, .133, .147, hair);
  const nose = oval(.035, .047, .043, skin);
  const legs = [0, 1].map(() => ({
    thigh: section(.092, .113, pants), calf: section(.067, .087, pants), boot: oval(.093, .083, .152, leather),
  }));
  const arms = [0, 1].map(() => ({
    upper: section(.068, .103, cloth), lower: section(.053, .073, cloth), hand: oval(.067, .069, .070, skin),
  }));

  function span(mesh: T.Mesh, a: T.Vector3, b: T.Vector3) {
    const d = b.clone().sub(a);
    mesh.position.copy(a).addScaledVector(d, .5);
    mesh.quaternion.setFromUnitVectors(up, d.clone().normalize());
    mesh.scale.y = d.length() + .045;
  }
  function apply(f: FrameState) {
    const sideways = new T.Vector3(1, 0, 0).applyQuaternion(f.rotation);
    const forward = new T.Vector3(0, 0, -1).applyQuaternion(f.rotation);
    const upper = f.hip.clone().add(new T.Vector3(+.065 * f.reach, .39, -.08 - .10 * f.bracing));
    torso.position.copy(f.hip).lerp(upper, .71); torso.quaternion.copy(f.rotation);
    torso.rotateZ(.10 + .18 * f.reach); torso.rotateX(-.14 * f.bracing);
    lower.position.copy(f.hip); lower.quaternion.copy(f.rotation);
    hood.position.copy(upper).add(new T.Vector3(0, .14, .055));
    pack.position.copy(torso.position).addScaledVector(forward, -.19);
    pack.quaternion.copy(torso.quaternion);
    head.position.copy(upper).add(new T.Vector3(-.04 * f.reach, .28, -.045));
    cap.position.copy(head.position).add(new T.Vector3(.01, .075, .027));
    nose.position.copy(head.position).add(new T.Vector3(-.035 + .12 * f.reach, -.015, -.126 + .017 * f.reach));
    for (let i = 0; i < legs.length; i++) {
      const side = i * 2 - 1;
      const root = f.hip.clone().addScaledVector(sideways, side * .14);
      const foot = i === 0 ? f.brace : f.support;
      const knee = root.clone().lerp(foot, .48).addScaledVector(forward, .14 + .14 * f.bracing);
      const leg = legs[i];
      span(leg.thigh, root, knee); span(leg.calf, knee, foot);
      leg.boot.position.copy(foot).addScaledVector(forward, .044);
      leg.boot.quaternion.copy(f.rotation);
      const shoulder = upper.clone().addScaledVector(sideways, side * .22);
      const hand = i === 1 ? f.hand : f.hip.clone().addScaledVector(sideways, -.35 + .13 * f.settled)
        .addScaledVector(forward, .20 + .10 * f.bracing).add(new T.Vector3(0, .08 + .26 * f.bracing, 0));
      const elbow = shoulder.clone().lerp(hand, .57).add(new T.Vector3(side * .13, -.12, .09));
      const arm = arms[i];
      span(arm.upper, shoulder, elbow); span(arm.lower, elbow, hand);
      arm.hand.position.copy(hand);
    }
  }
  return { apply };
}
