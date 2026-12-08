/** A small original score, synthesised in the browser without audio assets. */
import { FILM_DURATION, WIND_RETURNS } from './timeline';

type Note = { time: number; midi: number; length: number; velocity: number };

// The spare space in the middle lets the falling letter and the river breathe.
const melody: Note[] = [
  [0.5, 64], [2.0, 67], [3.7, 72], [5.3, 71], [7.0, 67],
  [8.6, 69], [9.6, 72], [10.8, 76], [12.2, 74], [13.6, 72],
  [15.0, 69], [16.2, 67], [17.5, 69], [18.7, 72],
  [20.2, 71], [22.0, 67], [24.0, 64],
  [WIND_RETURNS, 64], [31.6, 67], [33.0, 69], [34.5, 72], [36.0, 74],
  [37.5, 76], [39.1, 74], [40.5, 72], [42.0, 71], [43.6, 69],
  [45.0, 67], [46.2, 72],
].map(([time, midi]) => ({ time, midi, length: 1.8, velocity: 0.28 }));

const accompaniment: Note[] = [
  [0.5, 48], [4.0, 53], [8.6, 48], [12.4, 55], [16.2, 57],
  [20.2, 53], [24.1, 50], [WIND_RETURNS, 48], [33.2, 53], [36.2, 55],
  [39.1, 57], [42.0, 53], [45.0, 48], [47.2, 48], [47.2, 55],
  [47.2, 60], [47.2, 64], [47.2, 67],
].map(([time, midi]) => ({ time, midi, length: time === 47.2 ? 2.7 : 2.4, velocity: time === 47.2 ? 0.17 : 0.19 }));

const score = [...melody, ...accompaniment].sort((a, b) => a.time - b.time);
const SCORE_GAIN = 0.75;
const START_DELAY = 0.04;

function scheduleScore(
  context: BaseAudioContext,
  output: AudioNode,
  offset: number,
  end: number,
  voices?: Set<OscillatorNode>,
): void {
  const start = context.currentTime + START_DELAY;
  for (const note of score) {
    if (note.time < offset || note.time >= end) continue;
    const when = start + note.time - offset;
    const fundamental = 440 * Math.pow(2, (note.midi - 69) / 12);
    // A fundamental and a shorter overtone make a soft struck tone.
    for (const [ratio, strength, decay] of [[1, 1, 1], [2, 0.23, 0.38]] as const) {
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      const release = when + Math.max(0.08, note.length * decay);
      oscillator.type = 'sine';
      oscillator.frequency.value = fundamental * ratio;
      envelope.gain.setValueAtTime(0.0001, when);
      envelope.gain.exponentialRampToValueAtTime(note.velocity * strength, when + 0.012);
      envelope.gain.exponentialRampToValueAtTime(0.0001, release);
      oscillator.connect(envelope);
      envelope.connect(output);
      oscillator.onended = () => {
        voices?.delete(oscillator);
        oscillator.disconnect();
        envelope.disconnect();
      };
      voices?.add(oscillator);
      oscillator.start(when);
      oscillator.stop(release + 0.02);
    }
  }
}

/** Procedural, piano-like sound; callers control the film clock and pass its offset. */
export class FilmAudio {
  private context: AudioContext | null = null;
  private output: GainNode | null = null;
  private voices = new Set<OscillatorNode>();
  private muted = false;
  private generation = 0;
  private disposed = false;

  async start(offsetSeconds = 0): Promise<void> {
    if (this.disposed) return;
    this.stopVoices();
    const generation = ++this.generation;
    const context = this.context ?? new AudioContext();
    if (!this.context) {
      this.context = context;
      this.output = context.createGain();
      this.output.gain.value = this.muted ? 0 : SCORE_GAIN;
      this.output.connect(context.destination);
    }
    if (context.state !== 'running') await context.resume();
    if (generation !== this.generation || this.disposed || !this.output) return;
    const offset = Math.max(0, Math.min(FILM_DURATION, offsetSeconds));
    scheduleScore(context, this.output, offset, FILM_DURATION, this.voices);
  }

  pause(): void {
    this.generation++;
    this.stopVoices();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.context && this.output) {
      this.output.gain.setTargetAtTime(muted ? 0 : SCORE_GAIN, this.context.currentTime, 0.02);
    }
  }

  dispose(): void {
    this.generation++;
    this.disposed = true;
    this.stopVoices();
    this.output?.disconnect();
    if (this.context && this.context.state !== 'closed') void this.context.close();
    this.context = null;
    this.output = null;
  }

  private stopVoices(): void {
    for (const voice of this.voices) {
      try { voice.stop(); } catch { /* A naturally ended voice may already be stopped. */ }
    }
    this.voices.clear();
  }
}

/** Render the same score to a mono PCM WAV for the frame-by-frame exporter. */
export async function renderFilmAudio(duration: number): Promise<string> {
  const sampleRate = 48000;
  const frameCount = Math.round(duration * sampleRate);
  if (!Number.isFinite(duration) || frameCount < 1 || duration > FILM_DURATION) {
    throw new RangeError('Audio duration must be within the film timeline.');
  }

  const context = new OfflineAudioContext(1, frameCount, sampleRate);
  const output = context.createGain();
  output.gain.value = SCORE_GAIN;
  output.connect(context.destination);
  scheduleScore(context, output, 0, duration);
  const audio = await context.startRendering();
  const samples = audio.getChannelData(0);
  const dataSize = samples.length * Int16Array.BYTES_PER_ELEMENT;
  const headerSize = 44;
  const file = new ArrayBuffer(headerSize + dataSize);
  const header = new DataView(file);

  header.setUint32(0, 0x52494646); // RIFF
  header.setUint32(4, file.byteLength - 8, true);
  header.setUint32(8, 0x57415645); // WAVE
  header.setUint32(12, 0x666d7420); // fmt
  header.setUint32(16, 16, true);
  header.setUint16(20, 1, true); // Linear PCM
  header.setUint16(22, 1, true);
  header.setUint32(24, audio.sampleRate, true);
  header.setUint32(28, audio.sampleRate * Int16Array.BYTES_PER_ELEMENT, true);
  header.setUint16(32, Int16Array.BYTES_PER_ELEMENT, true);
  header.setUint16(34, 16, true);
  header.setUint32(36, 0x64617461); // data
  header.setUint32(40, dataSize, true);
  for (let i = 0; i < samples.length; i++) {
    const sample = Math.max(-1, Math.min(1, samples[i]));
    header.setInt16(headerSize + i * 2, sample * (sample < 0 ? 32768 : 32767), true);
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(new Blob([file], { type: 'audio/wav' }));
  });
}
