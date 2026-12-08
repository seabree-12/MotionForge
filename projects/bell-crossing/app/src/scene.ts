import * as T from 'three';
import { makePerformer } from './performer';
import { cues, ease, type FrameState } from './timeline';

const material = (color: number, roughness = .8, metalness = 0) => new T.MeshStandardMaterial({ color, roughness, metalness });

export function createScene() {
  const scene = new T.Scene();
  scene.background = new T.Color(0xa5b9bd);
  scene.fog = new T.FogExp2(0xa5b9bd, .067);
  const content = new T.Group();
  scene.add(content);
  const camera = new T.PerspectiveCamera(43, 16 / 9, .1, 60);
  const sky = new T.HemisphereLight(0xe6eef4, 0x555349, 2.4);
  scene.add(sky);
  const light = new T.DirectionalLight(0xffe1b4, 3.25);
  light.position.set(3.5, 8, -6);
  light.target.position.set(-2, 0, 1);
  light.castShadow = true;
  light.shadow.mapSize.set(1536, 1536);
  light.shadow.camera.left = -11; light.shadow.camera.right = 11;
  light.shadow.camera.top = 12; light.shadow.camera.bottom = -12;
  light.shadow.normalBias = .025;
  scene.add(light, light.target);
  const wood = material(0x493932, .63);
  const oldWood = material(0x73523b, .69);
  const iron = material(0x282d2c, .42, .5);
  const brass = material(0xb08341, .45, .42);
  const ropeMat = material(0xa32626, .88);
  const trim = material(0x56574e);
  const warm = new T.MeshStandardMaterial({ color: 0xb67740, emissive: 0xff9f48, emissiveIntensity: .32, roughness: .85 });
  const stones = [0x545a59, 0x636865, 0x62605a, 0x697674, 0x555755, 0x5d655f, 0x76756b].map(c => material(c, .86));
  const plaster = [0x918b77, 0x8e8272, 0x776f60, 0x7a7469, 0xa3987d].map(c => material(c));
  const boxGeo = new T.BoxGeometry(1, 1, 1);
  let seed = 137;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32;
  function mesh(parent: T.Group, geometry: T.BufferGeometry, m: T.Material) {
    const o = new T.Mesh(geometry, m);
    o.castShadow = true; o.receiveShadow = true; parent.add(o); return o;
  }
  function box(parent: T.Group, m: T.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    const o = mesh(parent, boxGeo, m); o.position.set(x, y, z); o.scale.set(w, h, d); return o;
  }
  function beam(parent: T.Group, m: T.Material, a: T.Vector3, b: T.Vector3, radius: number) {
    const o = mesh(parent, new T.CylinderGeometry(radius, radius, 1, 10), m);
    o.position.copy(a).lerp(b, .5);
    o.scale.y = a.distanceTo(b);
    o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    return o;
  }
  const cobble = new T.BoxGeometry(.61, .19, .57);
  for (let j = 0; j < 7; j++) {
    const p = new T.InstancedMesh(cobble, stones[j], 70);
    p.receiveShadow = p.castShadow = true;
    const dummy = new T.Object3D();
    for (let i = 0; i < 70; i++) {
      const r = Math.floor((i * 7 + j) / 14), c = (i * 7 + j) % 14;
      dummy.position.set((c - 6.5) * .64 + (r % 2) * .12, -.11 + .032 * random(), 8 - r * .59);
      dummy.rotation.y = (random() - .5) * .09;
      dummy.scale.set(.94 + random() * .075, 1, .94 + random() * .065);
      dummy.updateMatrix();
      p.setMatrixAt(i, dummy.matrix);
    }
    content.add(p);
  }
  box(content, stones[0], 0, -.25, -3.1, 9.4, .25, 24.8);
  for (const x of [-.74, .74]) {
    for (let j = 0; j < 27; j++) box(content, stones[j % stones.length], x, .014, 7.7 - j * .57, .17, .092, .548);
  }
  for (let i = 0; i < 9; i++) for (const side of [-1, 1]) {
    if (side === 1 && i < 4) continue;
    const z = 7.1 - 3.55 * i;
    const x = side * (side > 0 ? 5.75 : 4.65);
    const h = 3.1 + random() * 2.2;
    const face = x - side * 1.03;
    box(content, plaster[i % plaster.length], x, h / 2 - .1, z, 2.05, h, 3.36);
    box(content, trim, x, h -.03, z, 2.22, .16, 3.50);
    const roof = mesh(content, new T.CylinderGeometry(1.4, 2.0, 1.15, 4, 1), iron);
    roof.position.set(x, h + .56, z); roof.rotation.y = Math.PI / 4; roof.scale.z = 1.53;
    box(content, wood, face, 1.10, z + .53, .11, 2.25, .95);
    for (let n = 0; n < 5; n++) box(content, oldWood, face - side * .065, 1.1, z + .15 + n * .184, .035, 2.16, .165);
    box(content, trim, face - side * .19, .11, z + .53, .37, .20, 1.1);
    for (const shift of [-.94, .74]) {
      const y = h - 1.09;
      box(content, trim, face, y, z + shift, .18, .91, .76);
      box(content, i % 3 === 0 ? warm : iron, face - side * .10, y, z + shift, .06, .72, .58);
      box(content, wood, face - side * .15, y, z + shift, .06, .73, .024);
      box(content, wood, face - side * .15, y, z + shift, .06, .027, .57);
      box(content, plaster[(i + 1) % plaster.length], face - side * .19, y - .46, z + shift, .34, .12, .86);
    }
    for (let n = 0; n < 9; n++) {
      box(content, stones[n % stones.length], face - side * .035, .12 + random() * .91, z - 1.5 + random() * 3, .035, .09 + .11 * random(), .18 + .36 * random());
    }
    if (i % 2 === 0 && side === -1) {
      const awning = box(content, oldWood, face - side * .39, 2.31, z + .53, .90, .09, 1.39);
      awning.rotation.z = side * .19;
      for (const a of [-.61, .61]) beam(content, wood, new T.Vector3(face, 1.99, z + .53 + a), new T.Vector3(face - side * .73, 2.33, z + .53 + a), .036);
    }
  }
  const towerX = -2.65, towerZ = -6.2;
  for (const x of [towerX - .95, towerX + .95]) {
    box(content, plaster[2], x, 2.37, towerZ, .43, 4.73, .63);
    for (let i = 0; i < 12; i++) box(content, stones[i % 7], x, .37 + i * .357, towerZ + .32, .453, .315, .055);
  }
  box(content, wood, towerX, 4.63, towerZ, 2.65, .24, .78);
  const towerTop = mesh(content, new T.CylinderGeometry(.27, 1.83, 1.15, 4), iron);
  towerTop.position.set(towerX, 5.3, towerZ); towerTop.rotation.y = Math.PI / 4;
  const bellShape = [[.13,.26],[.26,.18],[.32,.04],[.35,-.18],[.43,-.33],[.51,-.40],[.45,-.45],[.37,-.39]];
  const bell = mesh(content, new T.LatheGeometry(bellShape.map(([x,y]) => new T.Vector2(x,y)), 40), brass);
  bell.position.set(towerX + .13, 3.96, towerZ + .05);
  const cart = new T.Group(); content.add(cart);
  box(cart, wood, 0, .06, 0, 1.44, .28, 2.35);
  for (let i = 0; i < 7; i++) box(cart, i % 3 === 1 ? oldWood : wood, (i - 3) * .202, .20, 0, .193, .08, 2.25);
  for (const x of [-.725, .725]) {
    box(cart, oldWood, x, .24, 0, .12, .17, 2.38);
    box(cart, iron, x, .02, 0, .03, .09, 2.38);
    for (const z of [-.95, -.43, .43, .95]) {
      const rivet = mesh(cart, new T.SphereGeometry(.035, 8, 6), iron); rivet.position.set(x, .334, z);
    }
  }
  const floatBody = material(0x5f6250, .66);
  for (const x of [-.50, .50]) {
    const pontoon = mesh(cart, new T.CapsuleGeometry(.181, 1.76, 5, 16), floatBody);
    pontoon.rotation.x = Math.PI / 2;
    pontoon.position.set(x, -.195, 0);
    for (const z of [-.69, .69]) {
      const binding = mesh(cart, new T.TorusGeometry(.185, .018, 8, 18), iron);
      binding.position.set(x, -.195, z);
    }
  }
  const wheels = [-.67, .67].flatMap(z => [-.74, .74].map(x => {
    const o = new T.Group(); cart.add(o); o.position.set(x, -.076, z);
    const tire = mesh(o, new T.CylinderGeometry(.31, .31, .13, 24), iron); tire.rotation.z = Math.PI / 2;
    const hub = mesh(o, new T.CylinderGeometry(.256, .256, .143, 24), oldWood); hub.rotation.z = Math.PI / 2;
    for (let i = 0; i < 4; i++) {
      const spoke = box(o, wood, x < 0 ? -.083 : .083, 0, 0, .018, .48, .043);
      spoke.rotation.x = i * Math.PI / 4;
    }
    const pin = mesh(o, new T.CylinderGeometry(.088, .088, .22, 14), brass); pin.rotation.z = Math.PI / 2;
    return o;
  }));
  const mallet = new T.Group(); cart.add(mallet);
  beam(mallet, oldWood, new T.Vector3(0,.04,.57), new T.Vector3(0,.04,-.28), .041);
  const copper = mesh(mallet, new T.CylinderGeometry(.125,.125,.38,18), brass);
  copper.position.set(0,.106,-.32); copper.rotation.z = Math.PI / 2;
  const figureGroup = new T.Group();
  content.add(figureGroup);
  const figure = makePerformer(figureGroup);
  const ropeTop = new T.Vector3(.86, 4.05, -4.65);
  const ropeLower = new T.Vector3(.96, 1.28, -4.53);
  beam(content, wood, new T.Vector3(-1.71,4.15,-6.20), ropeTop.clone().add(new T.Vector3(0,.1,0)), .13);
  beam(content, oldWood, new T.Vector3(-1.71,3.05,-6.2), new T.Vector3(-.04,4.16,-5.16), .081);
  const ropeMid = beam(content, ropeMat, ropeTop, ropeLower, .031);
  const ropeTail = beam(content, ropeMat, ropeLower, ropeLower.clone().addScalar(.1), .030);
  const knot = mesh(content, new T.SphereGeometry(.055, 10, 8), ropeMat);
  const water = new T.Mesh(
    new T.PlaneGeometry(65, 65),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { time: { value: 0 }, cart: { value: new T.Vector2() }, lift: { value: 0 } },
      vertexShader: 'varying vec3 world; void main(){ vec4 p=modelMatrix*vec4(position,1.); world=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
      fragmentShader: `
        varying vec3 world;
        uniform float time;
        uniform vec2 cart;
        uniform float lift;
        void main(){
          vec2 p=world.xz;
          float front=mix(-7.,9.5,smoothstep(2.2,6.1,time))+.22*sin(p.x*3.1+time*2.1);
          float inland=1.-smoothstep(front-.21,front+.07,p.y);
          float a=sin(p.x*8.5+p.y*6.6-time*3.1+.68*sin(p.y*4.2+time));
          float b=sin(p.y*11.0-p.x*4.8-time*3.7);
          float c=sin(p.y*3.0+time*1.8+sin(p.x*3.0));
          vec2 v=p-cart;
          float wakes=length(vec2(v.x*1.6,v.y));
          float wake=sin(wakes*15.5-time*8.)*exp(-length(v)*1.31)*lift;
          float rim=1.-smoothstep(.04,.19,abs(wakes-(1.31+.07*sin(3.4*time+v.y*5.))));
          float shore=exp(-45.*abs(abs(p.x)-3.58+.035*a));
          float horizon=smoothstep(1.,20.,distance(cameraPosition.xz,p));
          float gleam=pow(clamp(.50+.22*a+.15*b+.16*c+.29*wake,0.,1.),5.);
          float wall=smoothstep(1.0,5.5,abs(p.x+sin(p.y*3.7)*.38+a*.26));
          vec3 dim=mix(vec3(.28,.38,.38),vec3(.16,.22,.22),wall);
          vec3 pale=vec3(.67,.76,.70);
          vec3 col=mix(mix(dim,pale,.13+.62*gleam), vec3(.61,.69,.71),horizon*.75);
          col += (.16*rim*lift+.12*shore)*(.53+.47*a);
          float crest=(1.-smoothstep(.01,.19,abs(p.y-front)))*(.4+.6*abs(a));
          gl_FragColor=vec4(col+.24*crest,min(.95,.47+horizon*.22+gleam*.10+.27*lift)*inland);
        }
      `,
    }),
  );
  water.rotation.x = -Math.PI / 2; water.renderOrder = 2; scene.add(water);
  const gray = new T.MeshStandardMaterial({ color: 0x92989a, roughness: .96 });
  const grayWater = new T.MeshBasicMaterial({ color: 0x73828c, transparent: true, opacity: .52, depthWrite: false });
  const waterColor = water.material;
  function setGray(on: boolean) {
    scene.overrideMaterial = null;
    content.traverse(o => {
      if (!(o instanceof T.Mesh)) return;
      if (!o.userData.colorMaterial) o.userData.colorMaterial = o.material;
      o.material = on ? gray : o.userData.colorMaterial;
    });
    (water as T.Mesh).material = on ? grayWater : waterColor;
  }
  function moveRope(mesh: T.Mesh, a: T.Vector3, b: T.Vector3) {
    const d = b.clone().sub(a);
    mesh.position.copy(a).lerp(b, .5); mesh.scale.y = d.length();
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0), d.normalize());
  }
  function update(f: FrameState) {
    cart.position.copy(f.position); cart.quaternion.copy(f.rotation);
    for (const wheel of wheels) wheel.rotation.x = (5.4 - f.position.z) * -3.1 * (1 - .24 * f.lift);
    mallet.position.set(-.20, .233, .38 - .35 * f.bracing);
    mallet.rotation.y = .26 + .18 * ease(5.2, 6.8, f.t);
    figure.apply(f);
    const grasp = new T.Vector3(.94, 2.19, -4.57).lerp(f.grip, f.reach);
    const tension = ease(cues.grip, cues.grip + .07, f.t);
    const tail = ropeLower.clone().add(new T.Vector3(
      .038 * Math.sin(f.t * 2) - .10 * tension,
      -.13 * tension - .06 * f.settled,
      .09 * tension + .07 * f.settled,
    ));
    moveRope(ropeMid, ropeTop, grasp); moveRope(ropeTail, grasp, tail); knot.position.copy(grasp);
    water.position.y = f.waterY;
    waterColor.uniforms.time.value = f.t; waterColor.uniforms.cart.value.set(f.position.x, f.position.z);
    waterColor.uniforms.lift.value = f.lift;
    camera.position.copy(f.camera); camera.lookAt(f.target);
  }
  return { scene, camera, update, setGray };
}
