import { cues, DURATION_SEC, ease } from './timeline';

const RATE = 48000;
const TAU = 2 * Math.PI;
export function soundtrack() {
  const frames = Math.round(DURATION_SEC * RATE);
  const samples = new Float32Array(frames);
  let seed = 619;
  let wind = 0;
  let grain = 0;
  for (let i = 0; i < frames; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const n = seed / 2 ** 31 - 1;
    const t = i / RATE;
    wind += .019 * (n - wind);
    grain += .32 * (n - grain);
    const wet = ease(cues.wet - .26, cues.lift + .35, t);
    const fade = ease(0, .14, t) * (1 - ease(11.76, 12, t));
    const wheels = (1 - ease(cues.wet, cues.lift, t)) * (.48 + .52 * Math.sin(TAU * 7.9 * t) ** 2);
    const water = .36 + .64 * Math.sin(t * 4.3 + Math.sin(t * 1.6)) ** 4;
    samples[i] = fade * (.135 * wind + wheels * (.095 * grain + .013 * Math.sin(TAU * 74 * t))
      + wet * water * (.129 * grain + .20 * wind));
  }
  function strike(at: number, volume: number, decay: number, f1: number, f2: number, rasp: number) {
    const start = Math.round(at * RATE);
    for (let i = start; i < Math.min(frames, start + RATE * decay * 5); i++) {
      const u = (i - start) / RATE;
      const e = ease(0, .004, u) * Math.exp(-u / decay);
      const texture = Math.sin(TAU * (390 * u + 5 * Math.sin(u * 96)));
      samples[i] = Math.max(-.98, Math.min(.98, samples[i] + volume * e * (
        .55 * Math.sin(TAU * f1 * u) + .27 * Math.sin(TAU * f2 * u) + rasp * texture
      )));
    }
  }
  strike(cues.stoneFirst, .42, .065, 136, 268, .32);
  strike(cues.stoneSecond, .33, .053, 162, 244, .29);
  strike(cues.lift, .24, .14, 59, 91, .23);
  strike(cues.brace, .27, .098, 92, 289, .08);
  strike(cues.grip, .29, .061, 310, 556, .42);
  return samples;
}

export function wavBytes(samples: Float32Array) {
  const data = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(data.buffer);
  for (const [at, word] of [[0,'RIFF'], [8,'WAVE'], [12,'fmt '], [36,'data']] as const) {
    for (let i = 0; i < word.length; i++) data[at + i] = word.charCodeAt(i);
  }
  view.setUint32(4, data.length - 8, true);
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => view.setInt16(44 + i * 2, Math.round(s * 32767), true));
  return data;
}

export function createAudio() {
  let ctx: AudioContext | undefined;
  let buffer: AudioBuffer | undefined;
  let node: AudioBufferSourceNode | undefined;
  let level: GainNode | undefined;
  let startTime = 0;
  let muted = false;
  const samples = soundtrack();

  async function start(offset: number) {
    ctx ??= new AudioContext();
    if (!buffer) {
      buffer = ctx.createBuffer(1, samples.length, RATE);
      buffer.getChannelData(0).set(samples);
      level = ctx.createGain();
      level.connect(ctx.destination);
      level.gain.value = muted ? 0 : 1;
    }
    await ctx.resume();
    node?.stop();
    node = ctx.createBufferSource();
    node.buffer = buffer;
    node.connect(level!);
    startTime = ctx.currentTime - offset;
    node.start(0, offset);
  }

  function stop() {
    if (!node) return;
    node.stop();
    node.disconnect();
    node = undefined;
  }

  return {
    start, stop, samples,
    status: () => ctx?.state ?? 'idle',
    time: () => ctx && node ? ctx.currentTime - startTime : undefined,
    mute(value: boolean) {
      muted = value;
      if (level) level.gain.value = muted ? 0 : 1;
    },
    dispose() { stop(); void ctx?.close(); },
  };
}
