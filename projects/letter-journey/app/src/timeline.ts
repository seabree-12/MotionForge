import { MathUtils } from 'three';

export const FILM_DURATION = 50;
export const OPENING_END = 20;
export const WIND_RETURNS = 30.1;
export const LETTER_CAUGHT = 44.6;

type EnvelopePose = readonly [x: number, y: number, tilt: number];
type EnvelopeKeyframe = readonly [time: number, x: number, y: number, tilt: number];

const envelopeTrack = [
  [0, -.15, 1.94, 0],
  [2.25, -.15, 1.94, 0],
  [4.4, .20, 2.28, -.13],
  [8.3, 3.15, 4.08, -.19],
  [15, 9, 5.1, .13],
  [OPENING_END, 17.5, 4.1, -.08],
] as const satisfies readonly EnvelopeKeyframe[];

export function smooth(value: number): number {
  const u = MathUtils.clamp(value, 0, 1);
  return u * u * (3 - 2 * u);
}

export function sampleEnvelope(time: number): EnvelopePose {
  const t = MathUtils.clamp(time, 0, OPENING_END);
  const end = envelopeTrack.findIndex(([at]) => at >= t);
  if (end <= 0) {
    const [, x, y, tilt] = envelopeTrack[0];
    return [x, y, tilt];
  }
  const [start, x1, y1, tilt1] = envelopeTrack[end - 1];
  const [finish, x2, y2, tilt2] = envelopeTrack[end];
  const u = smooth((t - start) / (finish - start));
  return [
    MathUtils.lerp(x1, x2, u),
    MathUtils.lerp(y1, y2, u),
    MathUtils.lerp(tilt1, tilt2, u),
  ];
}

type CameraPose = {
  x: number;
  y: number;
  height: number;
  offsetX: number;
  offsetY: number;
};

type Shot = {
  start: number;
  lead: number;
  targetY: number;
  height: number;
  side: number;
  elevation: number;
  rise?: number;
  pull?: number;
};

const shots: readonly Shot[] = [
  // Hold the mailbox as wind reaches the letter.
  { start: 0, lead: .05, targetY: 1.87, height: 1.42, side: 1.25, elevation: .32, pull: -.14 },
  // Let the letter cross the cut while it lifts, then reveal the skyline.
  { start: 4.4, lead: .54, targetY: 2.97, height: 2.63, side: 2.7, elevation: .44, rise: .68 },
  { start: 8.3, lead: 1.86, targetY: 4.25, height: 4.42, side: -2.2, elevation: 1.18 },
];

export function sampleCamera(time: number, envelopeX: number): CameraPose {
  let index = shots.length - 1;
  while (index > 0 && time < shots[index].start) index--;
  const shot = shots[index];
  const end = shots[index + 1]?.start ?? OPENING_END;
  const u = smooth((time - shot.start) / (end - shot.start));
  return {
    x: envelopeX + shot.lead,
    y: shot.targetY + (shot.rise ?? 0) * u,
    height: shot.height + (shot.pull ?? 0) * u,
    offsetX: shot.side,
    offsetY: shot.elevation,
  };
}

export function sampleFade(time: number): number {
  const opening = 1 - smooth(time / .82);
  const dipIn = smooth((time - (OPENING_END - .33)) / .33);
  const dipOut = 1 - smooth((time - OPENING_END) / .32);
  const ending = smooth((time - 48.45) / 1.43);
  return Math.max(opening, dipIn * dipOut * .91, ending);
}
