import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import './style.css';

const container = document.querySelector<HTMLDivElement>('#scene')!;
const errorMessage = document.querySelector<HTMLParagraphElement>('#error')!;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

try {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.35;
  container.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, container.clientWidth / container.clientHeight, 0.1, 100);
  camera.position.set(0, 0, 5.8);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.035);
  scene.environment = environment.texture;
  room.dispose();
  pmrem.dispose();
  const geometry = new THREE.SphereGeometry(1, 128, 96);
  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  const original = new Float32Array(position.array as Float32Array);
  const material = new THREE.MeshStandardMaterial({ color: 0xe8e9e7, metalness: 1, roughness: 0.19, envMapIntensity: 1.5 });
  const sphere = new THREE.Mesh(geometry, material);
  scene.add(sphere);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x88817a, 1.1));
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const clock = new THREE.Clock();
  const referenceSphere = new THREE.Sphere(new THREE.Vector3(), 1);
  const intersection = new THREE.Vector3();
  type Ripple = { direction: THREE.Vector3; start: number; amplitude: number };
  const ripples: Ripple[] = [];
  let previousPoint: THREE.Vector3 | null = null;
  let lastRipple = -1, elapsed = 0, frame = 0;
  let settled = true;
  function addRipple(event: PointerEvent) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    if (!raycaster.ray.intersectSphere(referenceSphere, intersection)) { previousPoint = null; return; }
    const local = intersection.clone().normalize();
    const distance = previousPoint ? local.distanceTo(previousPoint) : 1;
    if (distance > 0.09 && elapsed - lastRipple > 0.16) {
      ripples.push({ direction: local, start: elapsed, amplitude: reducedMotion.matches ? 0.002 : 0.006 });
      if (ripples.length > 3) ripples.shift();
      previousPoint = local; lastRipple = elapsed; settled = false;
    }
  }
  renderer.domElement.addEventListener('pointermove', addRipple);
  renderer.domElement.addEventListener('pointerdown', addRipple);
  renderer.domElement.addEventListener('pointerleave', () => { previousPoint = null; });
  renderer.domElement.addEventListener('pointerup', () => { previousPoint = null; });
  function resize() {
    const width = container.clientWidth, height = container.clientHeight;
    camera.aspect = width / height;
    camera.position.z = Math.max(5.8, 1.42 / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect));
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5)); renderer.setSize(width, height);
  }
  window.addEventListener('resize', resize); resize();
  function render() {
    frame = requestAnimationFrame(render);
    elapsed += Math.min(clock.getDelta(), 0.05);
    while (ripples.length && elapsed - ripples[0].start > 2.8) ripples.shift();
    if (!settled) {
      for (let i = 0; i < position.count; i++) {
        const j = i * 3, x = original[j], y = original[j + 1], z = original[j + 2];
        let offset = 0;
        for (const ripple of ripples) {
          const age = elapsed - ripple.start;
          const distance = Math.acos(THREE.MathUtils.clamp(x * ripple.direction.x + y * ripple.direction.y + z * ripple.direction.z, -1, 1));
          const wave = distance - age * 1.15;
          offset += ripple.amplitude * Math.sin(wave * 13) * Math.exp(-wave * wave * 15) * Math.exp(-age * 1.5);
        }
        position.setXYZ(i, x * (1 + offset), y * (1 + offset), z * (1 + offset));
      }
      position.needsUpdate = true; geometry.computeVertexNormals(); settled = ripples.length === 0;
    }
    renderer.render(scene, camera);
  }
  render();
  window.addEventListener('pagehide', () => { cancelAnimationFrame(frame); window.removeEventListener('resize', resize); geometry.dispose(); material.dispose(); environment.dispose(); renderer.dispose(); }, { once: true });
} catch (error) {
  console.error('Unable to initialize 3D scene:', error); errorMessage.hidden = false;
}
