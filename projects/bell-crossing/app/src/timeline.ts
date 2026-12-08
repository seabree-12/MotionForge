import { Euler, Quaternion, Vector3 } from 'three';

export const DURATION_SEC = 12;
export const cues = {
  stoneFirst: 1.2, stoneSecond: 1.7, wet: 3.9,
  lift: 5.4, brace: 6.8, grip: 8.9, settle: 11.5,
} as const;

export const mix = (a: number, b: number, x: number) => a + (b - a) * x;
export function ease(a: number, b: number, t: number) {
  const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
}

export function sampleAt(seconds: number) {
  const t = Math.min(DURATION_SEC, Math.max(0, seconds));
  const lift = ease(4.8, 6.8, t);
  const reach = ease(7.2, cues.grip, t);
  const bracing = ease(5.7, cues.brace, t);
  const settled = ease(cues.grip, cues.settle, t);
  const waterY = -.26 + .31 * ease(2.4, 3.9, t) + .82 * ease(3.9, 10.8, t);
  const progression = (speed: number, stop: number) => {
    const partial = Math.min(t, stop);
    return speed * (partial - partial ** 3 / (3 * stop ** 2));
  };
  const position = new Vector3(
    -.49 * lift + .14 * settled,
    mix(.43, waterY + .24, lift),
    5.4 - progression(1.6, 9.7),
  );
  const yaw = -.48 * lift + .25 * settled;
  const bump = (s: number) => Math.exp(-((t - s) ** 2) / .016);
  const roll = (.18 * lift - .12 * settled) * Math.sin(.85 * (t - 4.6)) + .038 * bracing - .022 * settled;
  const pitch = .045 * (bump(cues.stoneFirst) - bump(cues.stoneSecond)) + .067 * lift * Math.sin(2.1 * t);
  const rotation = new Quaternion().setFromEuler(new Euler(pitch, yaw, roll, 'YXZ'));
  const floorPoint = (x: number, y: number, z: number) => new Vector3(x, y, z).applyQuaternion(rotation).add(position);
  const support = floorPoint(.22, .19, .50);
  const brace = new Vector3(-.19, .19 + .17 * bracing, mix(.45, -.09, bracing));
  brace.applyQuaternion(rotation).add(position);
  const hip = floorPoint(.025 - .18 * reach, 1.01 - .22 * bracing + .10 * settled, .60 - .12 * reach);
  const grip = new Vector3(.76, 2.19, -4.53);
  const handAdvance = .84 * ease(7.2, 8.75, t) + .16 * ease(8.856, cues.grip, t);
  const hand = floorPoint(.35, 1.20, .22).lerp(grip, handAdvance);
  const camera = new Vector3(mix(3.9, 4.65, lift), mix(2.4, 3.08, reach), position.z + mix(4.0, 3.65, lift));
  const target = position.clone().add(new Vector3(-.20 + .13 * reach, .74 + .12 * reach, -.64));
  return { t, position, rotation, waterY, support, brace, hip, grip, hand, camera, target, lift, reach, bracing, settled };
}
export type FrameState = ReturnType<typeof sampleAt>;
