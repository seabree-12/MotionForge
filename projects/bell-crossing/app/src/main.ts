import * as T from 'three';
import { createAudio, wavBytes } from './audio';
import { createScene } from './scene';
import { DURATION_SEC, sampleAt } from './timeline';

declare global {
  interface Window {
    filmCapture?: {
      frameAt: (seconds: number) => number;
      setGray: (on: boolean) => void;
      setCapture: (on: boolean) => void;
      wav: () => number[];
      status: () => { running: boolean; audio: string; seconds: number };
    };
  }
}

function mount(renderer: T.WebGLRenderer) {
  const stage = document.querySelector<HTMLElement>('#stage')!;
  const play = document.querySelector<HTMLButtonElement>('#play')!;
  const mute = document.querySelector<HTMLButtonElement>('#mute')!;
  const progress = document.querySelector<HTMLInputElement>('#progress')!;
  const time = document.querySelector<HTMLElement>('#time')!;
  const world = createScene();
  const audio = createAudio();
  let current = 0;
  let running = false;
  let videoClock = 0;
  let requestId = 0;
  let change = 0;
  let muted = false;

  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  stage.append(renderer.domElement);

  function draw(t: number) {
    const f = sampleAt(t);
    world.update(f);
    renderer.render(world.scene, world.camera);
    current = f.t;
    time.textContent = current.toFixed(1) + ' / ' + DURATION_SEC.toFixed(1);
    progress.value = current.toFixed(2);
    return current;
  }

  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.setSize(stage.clientWidth, stage.clientHeight, false);
    world.camera.aspect = stage.clientWidth / Math.max(1, stage.clientHeight);
    world.camera.fov = world.camera.aspect > 1 ? 43 : 58;
    world.camera.updateProjectionMatrix();
    draw(current);
  }

  function pause() {
    change++;
    running = false;
    audio.stop();
    cancelAnimationFrame(requestId);
    play.textContent = current >= DURATION_SEC ? '重播' : '播放';
  }

  function tick() {
    if (!running) return;
    draw(audio.time() ?? (performance.now() / 1000 - videoClock));
    if (current >= DURATION_SEC) pause();
    else requestId = requestAnimationFrame(tick);
  }

  async function start(t: number) {
    const token = ++change;
    const offset = t >= DURATION_SEC ? 0 : t;
    running = true;
    videoClock = performance.now() / 1000 - offset;
    play.textContent = '暂停';
    try { await audio.start(offset); } catch { videoClock = performance.now() / 1000 - offset; }
    if (token !== change) {
      if (!running) audio.stop();
      return;
    }
    cancelAnimationFrame(requestId);
    tick();
  }

  play.addEventListener('click', () => running ? pause() : void start(current));
  mute.addEventListener('click', () => {
    muted = !muted;
    audio.mute(muted);
    mute.setAttribute('aria-pressed', String(muted));
    mute.textContent = muted ? '取消静音' : '静音';
  });
  progress.addEventListener('input', () => {
    const t = Number(progress.value);
    const resume = running;
    pause();
    draw(t);
    if (resume && t < DURATION_SEC) void start(t);
    else if (t >= DURATION_SEC) play.textContent = '重播';
  });
  window.addEventListener('resize', resize);
  window.addEventListener('pagehide', e => {
    if (e.persisted) return;
    pause();
    audio.dispose();
    const materials = new Set<T.Material>();
    const geometries = new Set<T.BufferGeometry>();
    world.scene.traverse(node => {
      if (!(node instanceof T.Mesh)) return;
      geometries.add(node.geometry);
      for (const m of [node.material, node.userData.colorMaterial].flat()) if (m) materials.add(m);
    });
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    renderer.dispose();
  });
  resize();
  window.filmCapture = {
    frameAt: t => { pause(); return draw(t); },
    setGray: on => { world.setGray(on); draw(current); },
    setCapture: on => document.body.toggleAttribute('data-capture', on),
    wav: () => Array.from(wavBytes(audio.samples)),
    status: () => ({ running, audio: audio.status(), seconds: current }),
  };
}

let renderer: T.WebGLRenderer | undefined;
try { renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); }
catch {
  document.querySelector<HTMLElement>('#fallback')!.hidden = false;
  document.querySelector<HTMLElement>('.controls')!.hidden = true;
}
if (renderer) mount(renderer);
