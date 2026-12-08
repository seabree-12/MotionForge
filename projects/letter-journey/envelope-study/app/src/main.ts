/// <reference types="vite/client" />

import {
  ACESFilmicToneMapping, DirectionalLight, Group, HemisphereLight, Mesh, MeshStandardMaterial,
  PCFShadowMap, PerspectiveCamera, Scene, SRGBColorSpace, WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import envelopeUrl from './assets/envelope.glb?inline';
import './style.css';

const host = document.querySelector<HTMLElement>('#scene')!;
const status = document.querySelector<HTMLElement>('#status')!;

async function showEnvelope() {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ alpha: true, antialias: true });
  } catch (error) {
    status.textContent = '当前浏览器无法启用 WebGL 2，请换一个支持 WebGL 2 的浏览器打开。';
    console.error(error);
    return;
  }

  renderer.setClearColor(0, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.24;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  host.append(renderer.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(33, 1, 0.1, 30);
  const stage = new Group();
  stage.rotation.set(-0.11, -0.11, 0.30);
  scene.add(stage);

  const sundown = new DirectionalLight('#ffc08a', 4.3);
  sundown.position.set(-1.75, 3.6, -0.31);
  scene.add(sundown);
  const fill = new HemisphereLight('#d9e4ff', '#827568', 1.34);
  scene.add(fill);

  const paperLight = new DirectionalLight('#ffe3cc', 1.14);
  paperLight.position.set(-2.6, 2.4, 2.3);
  paperLight.castShadow = true;
  paperLight.shadow.mapSize.set(2048, 2048);
  paperLight.shadow.camera.left = -1.6;
  paperLight.shadow.camera.right = 1.6;
  paperLight.shadow.camera.top = 1.6;
  paperLight.shadow.camera.bottom = -1.6;
  paperLight.shadow.camera.near = 0.7;
  paperLight.shadow.camera.far = 8;
  paperLight.shadow.bias = -0.00009;
  paperLight.shadow.normalBias = 0.0008;
  paperLight.shadow.radius = 1.6;
  scene.add(paperLight);

  try {
    const envelope = await new GLTFLoader().loadAsync(envelopeUrl);
    envelope.scene.traverse((object) => {
      if (object instanceof Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
        // The thin fibres pick up a little transmitted sunset light.
        const material = object.material;
        if (material instanceof MeshStandardMaterial && material.name === 'Pale pulp fibers') {
          material.emissive.set('#ffbd77');
          material.emissiveIntensity = 0.34;
        }
      }
    });
    stage.add(envelope.scene);
  } catch (error) {
    status.textContent = '信封模型加载失败，请重新打开原始 HTML 文件。';
    console.error(error);
    return;
  }

  function draw() {
    const width = host.clientWidth;
    const height = host.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.position.set(0.03, -0.04, Math.max(4.03, 4.7 / camera.aspect));
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    renderer.render(scene, camera);
  }

  draw();
  window.addEventListener('resize', draw);
  status.hidden = true;
  host.dataset.ready = 'true';
}

void showEnvelope();
