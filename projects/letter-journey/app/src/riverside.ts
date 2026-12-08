/// <reference types="vite/client" />
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import buildingsUrl from './assets/riverside.glb?inline';
import letterUrl from '../../envelope-study/app/src/assets/envelope.glb?inline';
import { createReceivingHands } from './receiving-hands';
import { LETTER_CAUGHT, OPENING_END, WIND_RETURNS, smooth } from './timeline';

export const RIVER_ENTER = OPENING_END;
const WINDOW_APPROACH = 38.8;
const WINDOW_CUT = 42.25;
const windowYaw = THREE.MathUtils.degToRad(-89);
const windowCenter = new THREE.Vector3(5.4813, 3.70, -15.1231);
const catchDepth = .65;
const catchPoint = new THREE.Vector3(
  windowCenter.x + Math.sin(windowYaw) * catchDepth,
  windowCenter.y,
  windowCenter.z + Math.cos(windowYaw) * catchDepth,
);

const sunDirection = new THREE.Vector3(-.26, .19, -.94).normalize();
type Position = readonly [number, number, number];

const route: ReadonlyArray<{ time: number; point: Position }> = [
  { time: RIVER_ENTER, point: [-2.66, 1.7, -22.2] },
  { time: 22, point: [-2.52, 1.55, -18.6] },
  { time: 24.25, point: [-2.15, 1.19, -11.45] },
  { time: 26.6, point: [-1.49, .79, -5.6] },
  { time: 28.4, point: [-.98, .45, -3.24] },
  { time: WIND_RETURNS, point: [-.58, .36, -2.69] },
  { time: 31.7, point: [.16, 1.15, -2.16] },
  { time: 34.4, point: [1.62, 2.33, -3.82] },
  { time: WINDOW_APPROACH, point: [3.96, 3.12, -12.68] },
  { time: 40.7, point: [4.26, 3.62, -13.73] },
  { time: WINDOW_CUT, point: [4.43, 3.91, -14.28] },
  { time: LETTER_CAUGHT, point: [catchPoint.x, catchPoint.y, catchPoint.z] },
];

const letterCurve = new THREE.CatmullRomCurve3(
  route.map(({ point }) => new THREE.Vector3(...point)),
  false,
  'centripetal',
);

function sampleLetter(seconds: number, result: THREE.Vector3) {
  const index = route.findIndex(({ time }) => time >= seconds);
  if (index <= 0) {
    const edge = index === 0 ? route[0] : route[route.length - 1];
    return result.set(...edge.point);
  }
  const start = route[index - 1].time;
  const u = (seconds - start) / (route[index].time - start);
  const progress = index === 6 ? smooth(u) : index === route.length - 1 ? u * (2 - u) : u;
  return letterCurve.getPoint((index - 1 + progress) / (route.length - 1), result);
}

const waterShader = {
  name: 'Paper river reflection',
  uniforms: {
    color: { value: new THREE.Color('#32636d') },
    tDiffuse: { value: null },
    textureMatrix: { value: new THREE.Matrix4() },
    seconds: { value: 0 },
    lightDirection: { value: sunDirection },
  },
  vertexShader: `
    uniform mat4 textureMatrix;
    uniform float seconds;
    varying vec4 projected;
    varying vec3 worldPoint;

    void main() {
      vec3 local = position;
      projected = textureMatrix * vec4(local, 1.0);
      local.z += 0.026 * sin(local.x * 1.65 + local.y * 2.9 - seconds * 0.82);
      local.z += 0.018 * sin(local.y * 5.2 - local.x * 1.6 - seconds * 1.25);
      worldPoint = (modelMatrix * vec4(local, 1.0)).xyz;
      gl_Position = projectionMatrix * viewMatrix * vec4(worldPoint, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec3 color;
    uniform vec3 lightDirection;
    uniform float seconds;
    varying vec4 projected;
    varying vec3 worldPoint;

    void main() {
      vec2 p = worldPoint.xz;
      float longWave = cos(p.y * 3.2 + p.x * 1.3 + seconds * 0.9);
      float crossWave = cos(p.y * 5.8 - p.x * 2.5 + seconds * 1.5);
      float grain = sin(p.x * 44.0 + p.y * 25.0) * sin(p.y * 42.0 - p.x * 18.0);
      vec2 slope = vec2(0.048 * longWave + 0.019 * crossWave, 0.10 * longWave + 0.075 * crossWave);
      float age = max(0.0, seconds - 10.1);
      vec2 rippleOffset = p - vec2(-0.58, -2.69);
      float radius = length(rippleOffset);
      float ring = smoothstep(0.0, 0.24, age) * (1.0 - smoothstep(1.6, 3.1, age))
        * exp(-3.1 * abs(radius - age * 0.64)) * sin(radius * 18.0 - age * 11.0);
      slope += ring * rippleOffset / max(radius, 0.02) * 0.047;
      vec2 uv = clamp(projected.xy / projected.w + slope * 0.054, 0.008, 0.992);
      vec2 spread = vec2(.0055, .0024);
      vec3 reflected = texture2D(tDiffuse, uv).rgb * .40;
      reflected += texture2D(tDiffuse, uv + spread).rgb * .15;
      reflected += texture2D(tDiffuse, uv - spread).rgb * .15;
      reflected += texture2D(tDiffuse, uv + vec2(spread.x, -spread.y)).rgb * .15;
      reflected += texture2D(tDiffuse, uv + vec2(-spread.x, spread.y)).rgb * .15;
      vec3 eye = normalize(cameraPosition - worldPoint);
      vec3 normal = normalize(vec3(slope.x, 1.0, slope.y));
      float grazing = pow(1.0 - clamp(dot(eye, normal), 0.0, 1.0), 3.6);
      float glint = pow(max(dot(reflect(-lightDirection, normal), eye), 0.0), 74.0);
      vec3 result = mix(color * (1.0 + longWave * 0.13 + grain * 0.055),
        reflected, 0.16 + grazing * 0.29);
      result += vec3(0.95, 0.47, 0.16) * glint * 0.46;
      result += vec3(0.052, 0.044, 0.027) * max(0.0, ring);
      gl_FragColor = vec4(result, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
};

function skyBackdrop() {
  return new THREE.Mesh(
    new THREE.SphereGeometry(78, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { lightDirection: { value: sunDirection } },
      vertexShader: `
        varying vec3 worldDirection;
        void main() {
          worldDirection = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 lightDirection;
        varying vec3 worldDirection;
        void main() {
          vec3 ray = normalize(worldDirection);
          float up = smoothstep(-0.05, 0.69, ray.y);
          float towards = max(0.0, dot(ray, lightDirection));
          vec3 sky = mix(vec3(.70, .36, .25), vec3(.19, .25, .39), up);
          sky += vec3(.89, .33, .13) * pow(towards, 18.0) * (1.0 - up * .68);
          sky += vec3(2.9, 1.35, .52) * smoothstep(.9996, .99978, towards);
          gl_FragColor = vec4(sky, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    }),
  );
}

function aimCamera(camera: THREE.PerspectiveCamera, seconds: number, aspect: number, letter: THREE.Vector3) {
  const xz = new THREE.Vector3();
  const position = new THREE.Vector3();
  if (seconds < 26.6) {
    const u = smooth((seconds - RIVER_ENTER) / 6.6);
    position.set(1.12 - .62 * u, 2.42 - 1.06 * u, -9.0 + 12.25 * u);
    xz.set(-2.3 + 1.22 * u, 1.62 - .62 * u, -19.55 + 14.45 * u);
    camera.fov = 38;
  } else if (seconds < 31.7) {
    const u = smooth((seconds - 26.6) / 5.1);
    position.set(1.51 - .65 * u, .91 + .28 * smooth((seconds - WIND_RETURNS) / 1.6), .74 + .48 * u);
    xz.set(-1.37 + 1.22 * u, .71 + .24 * smooth((seconds - WIND_RETURNS) / 1.6), -4.88 + 2.33 * u);
    camera.fov = 36;
  } else if (seconds < WINDOW_APPROACH) {
    const u = smooth((seconds - 31.7) / (WINDOW_APPROACH - 31.7));
    position.set(-3.16 + 5.15 * u, 2.38 + 1.11 * u, 5.54 - 6.34 * u);
    xz.set(.16 + 3.61 * u, 1.41 + 1.52 * u, -3.60 - 7.22 * u);
    camera.fov = 37;
  } else if (seconds < WINDOW_CUT) {
    const u = smooth((seconds - WINDOW_APPROACH) / (WINDOW_CUT - WINDOW_APPROACH));
    position.set(1.99 + .13 * u, 3.49 + .34 * u, -.80 - 10.18 * u);
    xz.set(3.77 + 1.21 * u, 2.93 + .75 * u, -10.82 - 3.71 * u);
    camera.fov = 37;
  } else {
    const u = smooth((seconds - WINDOW_CUT) / 6.4);
    position.set(2.20 + .29 * u, 3.87 - .07 * u, -14.38 - .31 * u);
    xz.set(4.82 + .11 * u, 3.67 - .09 * u, -14.98 - .13 * u);
    const follow = .31 * (1 - smooth((seconds - WINDOW_CUT) / 2.3));
    xz.lerp(letter, follow);
    camera.fov = 43;
  }
  // A portrait close-up still needs room for the paper and both hands.
  const portraitWidth = seconds >= WINDOW_CUT ? 1.23 : .97;
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(
    Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.max(1, portraitWidth / aspect),
  ));
  camera.aspect = aspect;
  camera.position.copy(position);
  camera.lookAt(xz);
  camera.updateProjectionMatrix();
}

export async function createRiverside() {
  const loader = new GLTFLoader();
  const [town, model] = await Promise.all([loader.loadAsync(buildingsUrl), loader.loadAsync(letterUrl)]);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#b4a4ab', .016);
  const camera = new THREE.PerspectiveCamera(37, 16 / 9, .05, 100);
  const sky = skyBackdrop();
  scene.add(sky, town.scene, model.scene);

  const paper = model.scene;
  paper.scale.setScalar(.64);
  paper.rotation.order = 'YXZ';
  const window = new THREE.Group();
  window.position.copy(windowCenter);
  window.rotation.y = windowYaw;
  scene.add(window);
  const hands = createReceivingHands();
  window.add(hands.group);
  const warmWindow = new THREE.PointLight('#ffd0a7', 5.3, 4.8, 2);
  warmWindow.position.set(0, .48, -.56);
  window.add(warmWindow);
  const receiverFill = new THREE.PointLight('#ffdfc5', .78, 3.8, 2);
  receiverFill.position.set(-.71, .05, 1.64);
  window.add(receiverFill);
  const glow = new THREE.DirectionalLight('#ffbd8b', 2.55);
  glow.position.copy(sunDirection).multiplyScalar(40);
  scene.add(glow, new THREE.HemisphereLight('#e2ecff', '#a37a55', 1.56));
  const fill = new THREE.DirectionalLight('#ffdcbb', .54);
  fill.position.set(-4.1, 4.8, 7);
  scene.add(fill);

  const river = new Reflector(new THREE.PlaneGeometry(12.2, 82, 60, 208), {
    color: '#32636d',
    textureWidth: 640,
    textureHeight: 384,
    clipBias: .002,
    multisample: 0,
    shader: waterShader,
  });
  river.rotation.x = -Math.PI / 2;
  river.position.set(0, -.019, -21);
  scene.add(river);
  const riverMaterial = river.material as THREE.ShaderMaterial;

  return {
    draw(renderer: THREE.WebGLRenderer, time: number, aspect: number) {
      const reachStart = 40.98;
      const reach = smooth((time - reachStart) / (LETTER_CAUGHT - reachStart));
      const grip = smooth((time - (LETTER_CAUGHT - .16)) / .16);
      const settle = smooth((time - LETTER_CAUGHT) / 1.7);
      const lower = -.17 * settle;
      const depth = catchDepth - .18 * settle;
      hands.group.visible = time >= reachStart;
      hands.group.position.set(0, lower, depth);
      hands.group.rotation.z = -.048 * settle;
      hands.pose(reach, grip);

      const glide = (1 - .76 * smooth((time - 25) / 4)) + .72 * smooth((time - WIND_RETURNS) / 2);
      const arrival = smooth((time - 36.7) / (LETTER_CAUGHT - 36.7));
      const airbornePitch = -.18 - .47 * smooth((time - 24.5) / 4.7)
        + .74 * smooth((time - WIND_RETURNS) / 2.4);
      const airborneYaw = -.24 + .61 * smooth((time - WIND_RETURNS) / 5.2)
        + Math.sin(time * 1.91) * .14 * glide;
      const airborneRoll = -.10 + Math.sin(time * 2.28) * .19 * glide;
      if (time < LETTER_CAUGHT) {
        sampleLetter(time, paper.position);
      } else {
        paper.position.set(0, lower, depth);
        window.localToWorld(paper.position);
      }
      paper.rotation.set(
        THREE.MathUtils.lerp(airbornePitch, 0, arrival),
        THREE.MathUtils.lerp(airborneYaw, windowYaw, arrival),
        THREE.MathUtils.lerp(airborneRoll, -.048 * settle, arrival),
      );
      aimCamera(camera, time, aspect, paper.position);
      riverMaterial.uniforms.seconds.value = time - RIVER_ENTER;
      const toneMapping = renderer.toneMapping;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.render(scene, camera);
      renderer.toneMapping = toneMapping;
    },
    dispose() {
      const materials = new Set<THREE.Material>();
      const textures = new Set<THREE.Texture>();
      scene.traverse(object => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          if (object === river) return;
          for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
            materials.add(material);
            for (const value of Object.values(material)) {
              if (value instanceof THREE.Texture) textures.add(value);
            }
          }
        }
      });
      for (const material of materials) material.dispose();
      for (const texture of textures) texture.dispose();
      river.dispose();
    },
  };
}
