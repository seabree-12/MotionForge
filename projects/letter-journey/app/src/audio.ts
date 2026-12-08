/** A small original score, synthesised in the browser without audio assets. */
type Note = { time: number; midi: number; length: number; velocity: number };

// The spare space in the middle lets the falling letter and the river breathe.
const melody: Note[] = [
  [0.5, 64], [2.0, 67], [3.7, 72], [5.3, 71], [7.0, 67],
  [8.6, 69], [9.6, 72], [10.8, 76], [12.2, 74], [13.6, 72],
  [15.0, 69], [16.2, 67], [17.5, 69], [18.7, 72],
  [20.2, 71], [22.0, 67], [24.0, 64], [27.3, 62],
  [30.1, 64], [31.6, 67], [33.0, 69], [34.5, 72], [36.0, 74],
  [37.5, 76], [39.1, 74], [40.5, 72], [42.0, 71], [43.6, 69],
  [45.0, 67], [46.2, 72],
].map(([time, midi]) => ({ time, midi, length: 1.8, velocity: 0.28 }));

const accompaniment: Note[] = [
  [0.5, 48], [4.0, 53], [8.6, 48], [12.4, 55], [16.2, 57],
  [20.2, 53], [24.1, 50], [30.1, 48], [33.2, 53], [36.2, 55],
  [39.1, 57], [42.0, 53], [45.0, 48], [47.2, 48], [47.2, 55],
  [47.2, 60], [47.2, 64], [47.2, 67],
].map(([time, midi]) => ({ time, midi, length: time === 47.2 ? 2.7 : 2.4, velocity: time === 47.2 ? 0.17 : 0.19 }));

const score = [...melody, ...accompaniment].sort((a, b) => a.time - b.time);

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
      this.output.gain.value = this.muted ? 0 : 0.75;
      this.output.connect(context.destination);
    }
    if (context.state !== 'running') await context.resume();
    if (generation !== this.generation || this.disposed) return;
    const offset = Math.max(0, Math.min(50, offsetSeconds));
    const start = context.currentTime + 0.04;
    for (const note of score) {
      if (note.time < offset || note.time >= 50) continue;
      this.playNote(context, note, start + note.time - offset);
    }
  }

  pause(): void {
    this.generation++;
    this.stopVoices();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.context && this.output) {
      this.output.gain.setTargetAtTime(muted ? 0 : 0.75, this.context.currentTime, 0.02);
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

  private playNote(context: AudioContext, note: Note, when: number): void {
    if (!this.output) return;
    const fundamental = 440 * Math.pow(2, (note.midi - 69) / 12);
    // Two rapidly decaying partials create a soft struck tone, not a sampled piano.
    for (const [ratio, strength, decay] of [[1, 1, 1], [2, 0.23, 0.38]] as const) {
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = fundamental * ratio;
      envelope.gain.setValueAtTime(0.0001, when);
      envelope.gain.exponentialRampToValueAtTime(note.velocity * strength, when + 0.012);
      envelope.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(0.08, note.length * decay));
      oscillator.connect(envelope);
      envelope.connect(this.output);
      oscillator.onended = () => { this.voices.delete(oscillator); oscillator.disconnect(); envelope.disconnect(); };
      this.voices.add(oscillator);
      oscillator.start(when);
      oscillator.stop(when + Math.max(0.08, note.length * decay) + 0.02);
    }
  }

  private stopVoices(): void {
    for (const voice of this.voices) {
      try { voice.stop(); } catch { /* A naturally ended voice may already be stopped. */ }
    }
    this.voices.clear();
  }
}
