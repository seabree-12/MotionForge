import * as THREE from 'three';

type Point = readonly [x: number, y: number, z: number];
type Section = readonly [width: number, depth: number];
type Digit = {
  open: readonly Point[];
  closed: readonly Point[];
  radius: number;
  thumb?: boolean;
};

const DIGITS: readonly Digit[] = [
  {
    open: [[.668, -.21, -.083], [.657, -.054, -.074], [.631, .082, -.042], [.615, .151, -.018]],
    closed: [[.668, -.21, -.083], [.635, -.079, -.088], [.590, .011, -.051], [.595, .074, -.027]],
    radius: .042,
  },
  {
    open: [[.739, -.178, -.086], [.749, -.017, -.083], [.765, .109, -.048], [.764, .199, -.020]],
    closed: [[.739, -.178, -.086], [.712, -.041, -.100], [.657, .054, -.063], [.631, .111, -.034]],
    radius: .045,
  },
  {
    open: [[.811, -.185, -.083], [.838, -.043, -.093], [.880, .068, -.064], [.892, .143, -.039]],
    closed: [[.811, -.185, -.083], [.798, -.064, -.100], [.753, .025, -.090], [.680, .070, -.067]],
    radius: .041,
  },
  {
    open: [[.876, -.224, -.083], [.934, -.124, -.092], [.985, -.038, -.070], [1.002, .026, -.045]],
    closed: [[.876, -.224, -.083], [.870, -.119, -.099], [.819, -.051, -.088], [.754, -.016, -.073]],
    radius: .034,
  },
  {
    open: [[.819, -.352, -.058], [.705, -.285, .015], [.641, -.229, .047], [.585, -.210, .053]],
    closed: [[.819, -.352, -.058], [.702, -.284, .027], [.634, -.206, .049], [.552, -.149, .034]],
    radius: .048,
    thumb: true,
  },
];

const SECTION_SIDES = 12;
const GUIDE = new THREE.Vector3(0, 0, 1);

function grainTexture() {
  const size = 64;
  const pixels = new Uint8Array(size * size * 4);
  let state = 1929;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      const fibers = Math.sin(x * .31 + y * .74) * Math.cos(y * 1.57 - x * .21);
      const value = 128 + 16 * fibers + (state / 4294967296 - .5) * 37;
      const i = (y * size + x) * 4;
      pixels.set([value, value, value, 255], i);
    }
  }
  const texture = new THREE.DataTexture(pixels, size, size, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function interpolateSection(sections: readonly Section[], t: number): Section {
  const f = Math.min(t * (sections.length - 1), sections.length - 1);
  const i = Math.min(Math.floor(f), sections.length - 2);
  const [widthA, depthA] = sections[i];
  const [widthB, depthB] = sections[i + 1];
  return [THREE.MathUtils.lerp(widthA, widthB, f - i), THREE.MathUtils.lerp(depthA, depthB, f - i)];
}

/** A skinned surface follows the curved centerline without gaps between phalanges. */
function makeTube(material: THREE.Material, rings: number) {
  const stride = SECTION_SIDES + 1;
  const points = new THREE.BufferAttribute(new Float32Array((rings + 1) * stride * 3), 3);
  points.setUsage(THREE.DynamicDrawUsage);
  const uv = new Float32Array((rings + 1) * stride * 2);
  const indices = [];
  for (let row = 0; row <= rings; row++) {
    for (let column = 0; column <= SECTION_SIDES; column++) {
      const vertex = row * stride + column;
      uv[vertex * 2] = column / SECTION_SIDES;
      uv[vertex * 2 + 1] = row / rings;
      if (row < rings && column < SECTION_SIDES) {
        indices.push(vertex, vertex + 1, vertex + stride, vertex + 1, vertex + stride + 1, vertex + stride);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position', points);
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const mesh = new THREE.Mesh(geometry, material);
  const center = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const across = new THREE.Vector3();
  const thickness = new THREE.Vector3();
  const surface = new THREE.Vector3();
  function apply(curve: THREE.CatmullRomCurve3, section: (t: number) => Section) {
    for (let row = 0; row <= rings; row++) {
      const t = row / rings;
      curve.getPoint(t, center);
      curve.getTangent(t, tangent).normalize();
      across.crossVectors(tangent, GUIDE);
      if (across.lengthSq() < 1e-6) across.crossVectors(tangent, THREE.Object3D.DEFAULT_UP);
      across.normalize();
      thickness.crossVectors(tangent, across).normalize();
      const [width, depth] = section(t);
      for (let column = 0; column <= SECTION_SIDES; column++) {
        const radians = column / SECTION_SIDES * Math.PI * 2;
        surface.copy(center)
          .addScaledVector(across, Math.cos(radians) * width)
          .addScaledVector(thickness, Math.sin(radians) * depth);
        points.setXYZ(row * stride + column, surface.x, surface.y, surface.z);
      }
    }
    points.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
  }
  return { mesh, apply };
}

function fixedTube(
  group: THREE.Group,
  points: readonly Point[],
  crossSections: readonly Section[],
  material: THREE.Material,
) {
  const curve = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
  const tube = makeTube(material, 18);
  tube.apply(curve, value => interpolateSection(crossSections, value));
  group.add(tube.mesh);
}

function buildHand(skin: THREE.Material, cuff: THREE.Material, cloth: THREE.Material, seam: THREE.Material) {
  const group = new THREE.Group();
  fixedTube(group,
    [[.45, -.24, -.96], [.47, -.23, -.77], [.48, -.22, -.65],
      [.53, -.23, -.47], [.73, -.39, -.30], [.91, -.55, -.17]],
    [[.174, .14], [.151, .122], [.136, .106],
      [.125, .100], [.112, .095], [.101, .084]], cloth,
  );
  fixedTube(group,
    [[.882, -.542, -.26], [.902, -.541, -.208], [.914, -.541, -.155]],
    [[.119, .100], [.114, .097], [.107, .091]], cuff,
  );
  fixedTube(group,
    [[.910, -.541, -.168], [.915, -.540, -.148], [.915, -.540, -.136]],
    [[.106, .090], [.107, .089], [.104, .087]], seam,
  );
  fixedTube(group,
    [[.914, -.541, -.16], [.880, -.473, -.105], [.830, -.360, -.071], [.776, -.240, -.073], [.756, -.153, -.080], [.742, -.110, -.080]],
    [[.069, .063], [.082, .064], [.126, .060], [.146, .052], [.115, .047], [.006, .005]], skin,
  );
  const articulations = DIGITS.map(digit => {
    const tube = makeTube(skin, 20);
    const controls = digit.open.map(point => new THREE.Vector3(...point));
    const start = digit.open.map(point => new THREE.Vector3(...point));
    const end = digit.closed.map(point => new THREE.Vector3(...point));
    const curve = new THREE.CatmullRomCurve3(controls);
    group.add(tube.mesh);
    return (grip: number) => {
      controls.forEach((point, index) => point.lerpVectors(start[index], end[index], grip));
      tube.apply(curve, t => {
        const dome = Math.sqrt(Math.max(.0003, 1 - Math.pow(Math.max(0, (t - .83) / .17), 2)));
        const taper = (1 - .31 * t) * dome;
        const radius = digit.radius * taper;
        return [radius, radius * (digit.thumb ? .90 : .81)];
      });
    };
  });
  let previous = -1;
  return {
    group,
    pose(grip: number) {
      if (previous === grip) return;
      articulations.forEach(poseDigit => poseDigit(grip));
      previous = grip;
    },
  };
}

export function createReceivingHands() {
  const group = new THREE.Group();
  group.name = 'Paper hands reaching from the window';
  const texture = grainTexture();
  const skin = new THREE.MeshStandardMaterial({
    color: '#cb9275', roughness: .86, bumpMap: texture, bumpScale: .006,
  });
  const cloth = new THREE.MeshStandardMaterial({
    color: '#594657', roughness: .97, bumpMap: texture, bumpScale: .013,
  });
  const cuff = new THREE.MeshStandardMaterial({
    color: '#7c5966', roughness: .88, bumpMap: texture, bumpScale: .010, side: THREE.DoubleSide,
  });
  const seam = new THREE.MeshStandardMaterial({
    color: '#937077', roughness: .92, bumpMap: texture, bumpScale: .008,
  });
  const hands = [buildHand(skin, cuff, cloth, seam), buildHand(skin, cuff, cloth, seam)];
  hands[1].group.scale.x = -1;
  group.add(...hands.map(hand => hand.group));

  function pose(reach: number, grip: number) {
    const near = THREE.MathUtils.clamp(reach, 0, 1);
    const catchProgress = THREE.MathUtils.clamp(grip, 0, 1);
    const resting = 1 - near;
    hands.forEach((hand, index) => {
      const side = index === 0 ? 1 : -1;
      hand.group.position.set(-side * .235 * resting, .13 * resting, -.77 * resting);
      hand.group.rotation.x = .025 * resting;
      hand.pose(catchProgress);
    });
  }

  pose(0, 0);
  return { group, pose };
}
