// Port of examples/dining-table.ts (web) to a MuTracer video CLI shot module
// for the Node frontend (cli/). Geometry, materials, lights and the camera move
// follow the web scene; see ../README.md for the differences.
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const DURATION = 5;

const dlc = process.env.DINING_DLC;
if (dlc !== undefined && !/^(?:[1-9]|1[0-6])$/.test(dlc)) throw new Error('DINING_DLC must be an integer from 1 to 16.');

/**
 * A/B switches for caustics. DINING_CAUSTICS=0 off, lt light tracing only, pm photon mapping only,
 * otherwise both. DINING_LT_PHOTONS / DINING_PM_PHOTONS set photons per sample (0 or unset: default).
 */
function causticSettings() {
  const mode = process.env.DINING_CAUSTICS;
  if (mode === '0') return {};
  const caustics = {lightTracing: mode !== 'pm', photonMapping: mode !== 'lt'};
  if (process.env.DINING_LT_PHOTONS) caustics.lightPhotons = Number(process.env.DINING_LT_PHOTONS);
  if (process.env.DINING_PM_PHOTONS) caustics.photonMapPhotons = Number(process.env.DINING_PM_PHOTONS);
  return {caustics};
}

export const output = {
  duration: DURATION,
  fps: 24,
  size: [1280, 720],
  spp: 32,
  // The web record path: 10 bounces, caustics by light tracing and photon mapping.
  render: {bounces: 10, ...(dlc === undefined ? {} : {directLightCandidates: Number(dlc)}), ...causticSettings()},
  display: {toneMapping: 'agx', toneMappingExposure: 1.9},
  denoise: 'temporal',
  sampleSequence: 'frame',
};

// Camera move progress covered by the clip: the second half of the web move
// (wide shot -> vase), slowed to five seconds.
const PROGRESS = [0.4, 1];

let seed = 7;
const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

const mtlx = name => readFileSync(new URL(`./materialx/${name}.mtlx`, import.meta.url), 'utf8');

/** A small software rasterizer standing in for the web scene's 2D canvas painting. */
function createPainting(load, width, height) {
  const W = width, H = height;
  const rgb = new Float32Array(W * H * 3);
  const parse = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const blend = (x, y, c, a) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const o = (y * W + x) * 3;
    for (let k = 0; k < 3; k++) rgb[o + k] += (c[k] - rgb[o + k]) * a;
  };
  // Fills pixels whose centers satisfy inside(px, py) within a bounding box.
  const fill = (x0, y0, x1, y1, inside, c, a = 1) => {
    for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(H - 1, Math.ceil(y1)); y++)
      for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(W - 1, Math.ceil(x1)); x++)
        if (inside(x + 0.5, y + 0.5)) blend(x, y, c, a);
  };
  const rect = (x, y, w, h, c) => fill(x, y, x + w, y + h, (px, py) => px >= x && px < x + w && py >= y && py < y + h, c);
  const ellipse = (cx, cy, rx, ry, rot, c, a) => {
    const cs = Math.cos(rot), sn = Math.sin(rot), r = Math.max(rx, ry);
    fill(cx - r, cy - r, cx + r, cy + r, (px, py) => {
      const dx = px - cx, dy = py - cy, u = dx * cs + dy * sn, v = -dx * sn + dy * cs;
      return (u / rx) ** 2 + (v / ry) ** 2 <= 1;
    }, c, a);
  };
  const polygon = (points, c) => {
    const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
    fill(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), (px, py) => {
      let inside = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [xi, yi] = points[i], [xj, yj] = points[j];
        if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) inside = !inside;
      }
      return inside;
    }, c);
  };
  const polyline = (points, lineWidth, c) => {
    const r = lineWidth / 2;
    for (let i = 1; i < points.length; i++) {
      const [x0, y0] = points[i - 1], [x1, y1] = points[i];
      fill(Math.min(x0, x1) - r, Math.min(y0, y1) - r, Math.max(x0, x1) + r, Math.max(y0, y1) + r, (px, py) => {
        const dx = x1 - x0, dy = y1 - y0, t = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / (dx * dx + dy * dy)));
        return Math.hypot(px - x0 - t * dx, py - y0 - t * dy) <= r;
      }, c);
    }
  };
  const arcPoints = (cx, cy, r, a0, a1, n = 64) => Array.from({length: n + 1}, (_, i) => {
    const a = a0 + (a1 - a0) * i / n;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
  // Same random sequence and calls as the web canvas version.
  const strokes = (color, x, y, w, h, count = 260) => {
    const c = parse(color);
    for (let i = 0; i < count; i++) {
      const alpha = 0.05 + random() * 0.08;
      const sx = x + random() * w, sy = y + random() * h;
      ellipse(sx, sy, 8 + random() * w * 0.12, 3 + random() * 10, (random() - 0.5) * 0.4, c, alpha);
    }
  };
  rect(0, 0, W, H, parse('#e9e1d0'));
  strokes('#d8ccb4', 0, 0, W, H, 500);
  rect(W * 0.06, H * 0.55, W * 0.5, H * 0.36, parse('#2f4f57'));
  strokes('#3b6068', W * 0.06, H * 0.55, W * 0.5, H * 0.36);
  polygon([[W * 0.45, H * 0.91], [W * 0.45, H * 0.45], ...arcPoints(W * 0.62, H * 0.45, W * 0.17, Math.PI, 2 * Math.PI), [W * 0.79, H * 0.91]], parse('#c4673f'));
  strokes('#d27a50', W * 0.45, H * 0.3, W * 0.34, H * 0.6);
  ellipse(W * 0.27, H * 0.32, H * 0.17, H * 0.17, 0, parse('#e0a63c'), 1);
  strokes('#eab752', W * 0.12, H * 0.16, H * 0.32, H * 0.32, 120);
  rect(W * 0.82, H * 0.12, W * 0.1, H * 0.62, parse('#e9e1d0'));
  rect(W * 0.84, H * 0.16, W * 0.06, H * 0.3, parse('#7d8f78'));
  const ink = parse('#1e1c1a'), lw = H * 0.008;
  polyline(arcPoints(W * 0.62, H * 0.45, W * 0.23, Math.PI * 1.05, Math.PI * 1.95), lw, ink);
  const bezier = Array.from({length: 65}, (_, i) => {
    const t = i / 64, u = 1 - t;
    const p = [[W * 0.04, H * 0.47], [W * 0.3, H * 0.42], [W * 0.4, H * 0.6], [W * 0.7, H * 0.52]];
    return [0, 1].map(k => u * u * u * p[0][k] + 3 * u * u * t * p[1][k] + 3 * u * t * t * p[2][k] + t * t * t * p[3][k]);
  });
  polyline(bezier, lw, ink);
  for (let i = 0; i < 5; i++) ellipse(W * (0.56 + i * 0.045), H * 0.78, H * 0.012, H * 0.012, 0, ink, 1);
  // Canvas row 0 is the top of the image; a DataTexture's first row is v = 0.
  const bytes = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const s = (y * W + x) * 3, d = ((H - 1 - y) * W + x) * 4;
    for (let k = 0; k < 3; k++) bytes[d + k] = Math.round(Math.min(1, Math.max(0, rgb[s + k])) * 255);
    bytes[d + 3] = 255;
  }
  return load.pixels(W, H, bytes);
}

/** examples/shared/sky.ts without the sun disk, in Three.js equirect row order (nadir first). */
function createSky(load, {width = 1024, height = 512, sunElevation, sunAzimuth}) {
  const data = new Float32Array(width * height * 4);
  const elevation = sunElevation * Math.PI / 180, azimuth = sunAzimuth * Math.PI / 180;
  const sun = [Math.cos(elevation) * Math.cos(azimuth), Math.sin(elevation), Math.cos(elevation) * Math.sin(azimuth)];
  const zenith = [0.18, 0.36, 0.78], horizon = [0.85, 0.85, 0.82], ground = [0.16, 0.15, 0.14];
  for (let row = 0; row < height; row++) {
    const theta = ((row + 0.5) / height) * Math.PI;
    const y = Math.cos(theta);
    const outRow = height - 1 - row;
    for (let col = 0; col < width; col++) {
      const phi = ((col + 0.5) / width) * 2 * Math.PI;
      const x = -Math.sin(theta) * Math.cos(phi), z = -Math.sin(theta) * Math.sin(phi);
      let color;
      if (y >= 0) { const t = Math.pow(1 - y, 4); color = zenith.map((c, i) => c + (horizon[i] - c) * t); }
      else { const t = Math.min(1, -y * 8); color = horizon.map((c, i) => c + (ground[i] - c) * t); }
      const glow = Math.pow(Math.max(x * sun[0] + y * sun[1] + z * sun[2], 0), 64) * 2;
      const o = (outRow * width + col) * 4;
      data[o] = color[0] + glow; data[o + 1] = color[1] + glow * 0.9; data[o + 2] = color[2] + glow * 0.75; data[o + 3] = 1;
    }
  }
  return load.pixels(width, height, data, {environment: true});
}

// Camera move state shared by setup() and frame().
const table = {x: -0.3, z: -0.55, w: 1.5, d: 0.9, top: 0.76};
const shots = {
  wide: {target: new THREE.Vector3(0.1, 0.96, -0.85), camera: new THREE.Vector3(1.35, 1.52, 2.45)},
  close: {target: new THREE.Vector3(table.x - 0.02, 0.93, table.z - 0.02), camera: new THREE.Vector3(-0.78, 1.1, 0.33)}
};
const startOffset = new THREE.Spherical().setFromVector3(shots.wide.camera.clone().sub(shots.wide.target));
const endOffset = new THREE.Spherical().setFromVector3(shots.close.camera.clone().sub(shots.close.target));
const fStopAt = t => 8 * Math.pow(2.2 / 8, t * t * (3 - 2 * t));

export async function setup({load,progress}) {
  seed = 7;
  const scene = new THREE.Scene();

  const materialXCache = new Map();
  async function materialX(name, values = {}, doubleSided = false) {
    let text = mtlx(name);
    for (const [key, value] of Object.entries(values)) {
      const pattern = new RegExp(`(<input name="${key}" type="[^"]+" value=")[^"]*"`);
      if (!pattern.test(text)) throw new Error(`MaterialX input ${key} not found`);
      text = text.replace(pattern, `$1${[value].flat().join(', ')}"`);
    }
    const material = new THREE.MeshStandardMaterial({side: doubleSided ? THREE.DoubleSide : THREE.FrontSide});
    material.name = name;
    const parsed = await load.materialX({source: text});
    // A/B switch: DINING_GRAPHS=0 keeps only the document's constant values (no node graph).
    material.userData.mutracerMaterialX = process.env.DINING_GRAPHS === '0' ? {...parsed, graph: undefined} : parsed;
    materialXCache.set(material, true);
    return material;
  }

  await progress?.(0, 'Preparing table linens and finishes');
  const linen = await materialX('tartan-velvet', {
    ground_color: [0.8, 0.77, 0.7], block_color: [0.72, 0.68, 0.6], band_color: [0.55, 0.16, 0.12],
    line_color: [0.86, 0.84, 0.78], pin_color: [0.6, 0.3, 0.25], repeats: [5, 5], threads: 96,
    weave_depth: 0.35, fuzz_weight: 0.35, fuzz_roughness: 0.6
  }, true);
  const oak = await materialX('varnished-wood', {
    earlywood: [0.55, 0.36, 0.2], latewood: [0.3, 0.17, 0.08], ring_density: 110, distortion: 0.08, coat_weight: 0.5, coat_roughness: 0.22
  });
  const walnut = await materialX('varnished-wood', {earlywood: [0.3, 0.16, 0.075], latewood: [0.1, 0.045, 0.018], ring_density: 90, distortion: 0.08, coat_roughness: 0.12});
  const marble = await materialX('marble', {scale: 2.5, accent_amount: 0.2});
  const glaze = await materialX('crackle-glaze', {glaze_color: [0.55, 0.6, 0.52], crack_scale: 24});
  const wax = await materialX('candle-wax', {wax_color: [0.85, 0.8, 0.7], bloom_color: [0.95, 0.92, 0.85]});
  const tweed = await materialX('herringbone-tweed', {
    warp_color: [0.3, 0.27, 0.22], weft_color: [0.55, 0.5, 0.42], fleck_color: [0.32, 0.13, 0.08], tiles: [380, 270], band: 14
  });
  const paper = await materialX('ogee-wallpaper');

  const plaster = new THREE.MeshStandardMaterial({color: 0xe6e0d4, roughness: 0.92});
  const paint = new THREE.MeshPhysicalMaterial({color: 0xf2f0ea, roughness: 0.35, clearcoat: 0.3});
  const porcelain = new THREE.MeshPhysicalMaterial({color: 0xf6f4ef, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03});
  const steel = new THREE.MeshPhysicalMaterial({color: 0xd6d6d4, metalness: 1, roughness: 0.12});
  const brass = new THREE.MeshPhysicalMaterial({color: 0xe0b46a, metalness: 1, roughness: 0.22});
  const glass = new THREE.MeshPhysicalMaterial({color: 0xffffff, metalness: 0, roughness: 0, transmission: 1, ior: 1.5, thickness: 0.01});
  const wine = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, roughness: 0, transmission: 1, ior: 1.34,
    attenuationColor: new THREE.Color(0.4, 0.01, 0.035), attenuationDistance: 0.006
  });
  const water = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, roughness: 0, transmission: 1, ior: 1.33,
    attenuationColor: new THREE.Color(0.9, 0.96, 0.97), attenuationDistance: 0.3
  });
  water.userData.mutracerOpenPBR = {transmissionScatter: [0.5, 0.5, 0.5]};
  const juice = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, roughness: 0, transmission: 1, ior: 1.35,
    attenuationColor: new THREE.Color(0.85, 0.2, 0.01), attenuationDistance: 0.012
  });
  juice.userData.mutracerOpenPBR = {transmissionScatter: [0.97, 0.88, 0.6], transmissionScatterAnisotropy: 0.4};
  if (process.env.DINING_LIQUID === 'absorb') {
    water.userData.mutracerOpenPBR.transmissionScatter = [0, 0, 0];
    juice.userData.mutracerOpenPBR.transmissionScatter = [0, 0, 0];
  }
  const napkinCloth = new THREE.MeshPhysicalMaterial({color: 0xf0ece2, roughness: 0.85, sheen: 0.6, sheenRoughness: 0.5, sheenColor: 0xffffff});
  const sheer = new THREE.MeshPhysicalMaterial({
    color: 0xfbf8f2, roughness: 0.8, sheen: 0.5, sheenColor: 0xffffff, transparent: true, opacity: 0.45, side: THREE.DoubleSide
  });
  const stemGreen = new THREE.MeshPhysicalMaterial({color: 0x3f6a2a, roughness: 0.55, sheen: 0.3, sheenColor: 0x9fc27a});
  const leafGreen = new THREE.MeshPhysicalMaterial({color: 0x37612a, roughness: 0.45, side: THREE.DoubleSide});
  const petalWhite = new THREE.MeshPhysicalMaterial({color: 0xf5efe8, roughness: 0.6, sheen: 0.5, sheenColor: 0xffffff, side: THREE.DoubleSide});
  const petalPink = new THREE.MeshPhysicalMaterial({color: 0xe68aa6, roughness: 0.6, sheen: 0.5, sheenColor: 0xffd6e2, side: THREE.DoubleSide});
  const pollen = new THREE.MeshStandardMaterial({color: 0xe0a21a, roughness: 0.85});
  const orange = new THREE.MeshPhysicalMaterial({color: 0xf07d12, roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.3});
  const ceramicMatte = new THREE.MeshPhysicalMaterial({color: 0xece6da, roughness: 0.55, clearcoat: 0.2});
  const terracotta = new THREE.MeshStandardMaterial({color: 0xb0603c, roughness: 0.85});
  const cord = new THREE.MeshStandardMaterial({color: 0x2a2622, roughness: 0.7});
  const bookColors = [0x7a2e24, 0x2f4a5a, 0xc9b48a, 0x3e5a3a, 0xe8e0cc, 0x8a6a3a, 0x24303c, 0xb5523a];
  const bookCloth = bookColors.map(color => new THREE.MeshStandardMaterial({color, roughness: 0.75}));
  const canvasPaint = new THREE.MeshStandardMaterial({map: createPainting(load, 1024, 720), roughness: 0.85});

  // -------------------------------------------------------------------------
  // Geometry helpers (as in the web scene)
  const add = (geometry, material, x = 0, y = 0, z = 0, parent = scene) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const lathe = (points, segments = 96) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segments);

  function woodBox(w, h, d, material, axis = 'y') {
    const size = axis === 'y' ? [w, h, d] : axis === 'x' ? [h, w, d] : [w, d, h];
    const geometry = new THREE.BoxGeometry(size[0], size[1], size[2]);
    const offset = new THREE.Vector3(random() * 0.6 - 0.3, random() * 4, random() * 0.6 - 0.3);
    geometry.translate(offset.x, offset.y, offset.z);
    const mesh = new THREE.Mesh(geometry, material);
    if (axis === 'x') mesh.rotation.z = Math.PI / 2;
    if (axis === 'z') mesh.rotation.x = Math.PI / 2;
    mesh.updateMatrix();
    mesh.position.copy(offset.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(mesh.rotation))).negate();
    const group = new THREE.Group();
    group.add(mesh);
    return group;
  }

  function roundedRect(w, d, r, count) {
    const straightX = w - 2 * r, straightZ = d - 2 * r, arc = Math.PI * r / 2;
    const total = 2 * (straightX + straightZ) + 4 * arc;
    const result = [];
    for (let i = 0; i < count; i++) {
      let s = (i / count) * total;
      const segments = [
        [straightX, t => [-straightX / 2 + t, d / 2, 0, 1, 0]],
        [arc, t => { const a = t / r; return [straightX / 2 + r * Math.sin(a), straightZ / 2 + r * Math.cos(a), Math.sin(a), Math.cos(a), 1]; }],
        [straightZ, t => [w / 2, straightZ / 2 - t, 1, 0, 0]],
        [arc, t => { const a = t / r; return [straightX / 2 + r * Math.cos(a), -straightZ / 2 - r * Math.sin(a), Math.cos(a), -Math.sin(a), 1]; }],
        [straightX, t => [straightX / 2 - t, -d / 2, 0, -1, 0]],
        [arc, t => { const a = t / r; return [-straightX / 2 - r * Math.sin(a), -straightZ / 2 - r * Math.cos(a), -Math.sin(a), -Math.cos(a), 1]; }],
        [straightZ, t => [-w / 2, -straightZ / 2 + t, -1, 0, 0]],
        [arc, t => { const a = t / r; return [-straightX / 2 - r * Math.cos(a), straightZ / 2 + r * Math.sin(a), -Math.cos(a), Math.sin(a), 1]; }]
      ];
      for (const [length, at] of segments) {
        if (s <= length) {
          const [x, z, nx, nz, corner] = at(s);
          result.push({p: new THREE.Vector2(x, z), n: new THREE.Vector2(nx, nz), corner});
          break;
        }
        s -= length;
      }
    }
    return result;
  }

  function createTablecloth(w, d, drop) {
    const radius = 0.03, count = 720, rows = 24, roll = 0.008;
    const ring = roundedRect(w, d, radius, count);
    const shape = new THREE.Shape(ring.map(({p}) => new THREE.Vector2(p.x, -p.y)));
    const top = new THREE.ShapeGeometry(shape);
    top.rotateX(-Math.PI / 2);
    const topUv = top.attributes.uv;
    for (let i = 0; i < topUv.count; i++) topUv.setXY(i, top.attributes.position.getX(i), top.attributes.position.getZ(i));
    const total = ring.length;
    const cornerWeight = ring.map((_, i) => {
      let weight = 0;
      for (let k = -40; k <= 40; k++) weight += ring[(i + k + total) % total].corner * Math.exp(-(k * k) / 400);
      return weight / 20;
    });
    const phases = [random(), random(), random()].map(v => v * Math.PI * 2);
    const positions = [], uvs = [], indices = [];
    let arc = 0;
    for (let i = 0; i <= count; i++) {
      const {p, n} = ring[i % count];
      if (i > 0) arc += p.distanceTo(ring[i - 1].p);
      const corner = cornerWeight[i % count];
      for (let j = 0; j <= rows; j++) {
        const rollRows = 4;
        let out, down;
        if (j <= rollRows) {
          const a = (j / rollRows) * Math.PI / 2;
          out = roll * Math.sin(a); down = roll * (1 - Math.cos(a));
        } else {
          const h = (j - rollRows) / (rows - rollRows);
          down = roll + h * (drop - roll);
          const waves = 0.006 * Math.sin(arc * 34 + phases[0]) + 0.004 * Math.sin(arc * 71 + phases[1]) +
            0.003 * Math.sin(arc * 13 + phases[2]);
          out = roll + Math.pow(h, 1.4) * (waves * (1 + 2.5 * corner) + 0.035 * corner + 0.008);
        }
        positions.push(p.x + n.x * out, -down, p.y + n.y * out);
        const unfolded = out + down;
        uvs.push(p.x + n.x * unfolded, p.y + n.y * unfolded);
      }
    }
    for (let i = 0; i < count; i++) for (let j = 0; j < rows; j++) {
      const a = i * (rows + 1) + j, b = a + rows + 1;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
    const skirt = new THREE.BufferGeometry();
    skirt.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    skirt.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    skirt.setIndex(indices);
    skirt.computeVertexNormals();
    return {top, skirt};
  }

  function resample(outline, step = 0.002) {
    const result = [];
    outline.forEach(([x0, y0], i) => {
      const [x1, y1] = outline[(i + 1) % outline.length];
      const count = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / step));
      for (let k = 0; k < count; k++) result.push([x0 + (x1 - x0) * k / count, y0 + (y1 - y0) * k / count]);
    });
    return result;
  }
  const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  function flatware(outline, shape) {
    const bevel = 0.0004, depth = 0.001, span = depth + 2 * bevel;
    const geometry = new THREE.ExtrudeGeometry(new THREE.Shape(resample(outline).map(([x, y]) => new THREE.Vector2(x, y))), {
      depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: 0.0007, bevelSegments: 3, curveSegments: 8
    });
    geometry.rotateX(-Math.PI / 2);
    const p = geometry.attributes.position, n = geometry.attributes.normal, e = 1e-4, normal = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), along = -p.getZ(i), t = (p.getY(i) + bevel) / span;
      const height = (s, u) => { const f = shape(s, u); return f.lift + t * f.thickness; };
      const y = height(along, x);
      const dx = (height(along, x + e) - height(along, x - e)) / (2 * e);
      const dz = -(height(along + e, x) - height(along - e, x)) / (2 * e);
      const dy = shape(along, x).thickness / span;
      p.setY(i, y);
      normal.fromBufferAttribute(n, i);
      normal.set(normal.x - dx * normal.y / dy, normal.y / dy, normal.z - dz * normal.y / dy).normalize();
      n.setXYZ(i, normal.x, normal.y, normal.z);
    }
    return geometry;
  }
  const arch = (s, a, b) => s <= a || s >= b ? 0 : Math.sin(Math.PI * (s - a) / (b - a));
  const rounded = (x, w, thickness) => thickness * (0.55 + 0.45 * Math.sqrt(Math.max(0, 1 - (x / w) ** 2)));
  const mix = (a, b, t) => a + (b - a) * t;
  const handle = [
    [0, 0], [0.0035, 0.0006], [0.0056, 0.0035], [0.0062, 0.01], [0.006, 0.04], [0.0048, 0.08], [0.0034, 0.11], [0.0027, 0.124]
  ];
  const leftOf = half => half.slice().reverse().filter(([x]) => x > 0).map(([x, y]) => [-x, y]);

  const knifeGeometry = flatware([
    ...handle.slice(0, -1), [0.0034, 0.112],
    [0.0072, 0.117], [0.0092, 0.125], [0.0094, 0.16], [0.0086, 0.188], [0.0068, 0.205], [0.004, 0.215], [0.0012, 0.2195], [0, 0.22],
    [-0.0025, 0.2185], [-0.0048, 0.212], [-0.0062, 0.195], [-0.0067, 0.13], [-0.0058, 0.118], [-0.0034, 0.112],
    ...leftOf(handle.slice(0, -1))
  ], (s, x) => ({
    lift: 0.005 * arch(s, 0, 0.165),
    thickness: mix(rounded(x, 0.0062, 0.0036), 0.0017 - 0.001 * smoothstep(-0.004, 0.0094, x), smoothstep(0.106, 0.118, s))
  }));
  const forkGeometry = (() => {
    const outline = [...handle, [0.004, 0.136], [0.0085, 0.148], [0.0118, 0.157], [0.0128, 0.163]];
    const tineTop = 0.207, tineBase = 0.167, half = 0.0128, tine = 0.0028, gap = (2 * half - 4 * tine) / 3;
    for (let k = 3; k >= 0; k--) {
      const right = -half + k * (tine + gap) + tine, left = right - tine, mid = (left + right) / 2;
      outline.push([right, tineTop - 0.003], [right - tine * 0.15, tineTop - 0.001], [mid, tineTop], [left + tine * 0.15, tineTop - 0.001], [left, tineTop - 0.003]);
      if (k > 0) outline.push([left, tineBase + 0.001], [left - gap * 0.5, tineBase], [left - gap, tineBase + 0.001]);
    }
    outline.push([-0.0128, 0.163], [-0.0118, 0.157], [-0.0085, 0.148], [-0.004, 0.136], ...leftOf(handle));
    return flatware(outline, (s, x) => ({
      lift: 0.008 * arch(s, 0, 0.17) + 0.003 * smoothstep(0.17, 0.207, s) ** 2 + 8 * x * x * smoothstep(0.145, 0.165, s),
      thickness: mix(rounded(x, 0.0062, 0.003), 0.0015, smoothstep(0.12, 0.155, s))
    }));
  })();
  const spoonGeometry = flatware([
    ...handle, [0.0035, 0.133], [0.008, 0.141], [0.0135, 0.151], [0.0182, 0.165], [0.0205, 0.18], [0.0202, 0.194],
    [0.0172, 0.206], [0.011, 0.2135], [0.0045, 0.2162], [0, 0.2165],
    [-0.0045, 0.2162], [-0.011, 0.2135], [-0.0172, 0.206], [-0.0202, 0.194], [-0.0205, 0.18], [-0.0182, 0.165],
    [-0.0135, 0.151], [-0.008, 0.141], [-0.0035, 0.133], ...leftOf(handle)
  ], (s, x) => {
    const dish = 0.009 * Math.min(1, (x / 0.0205) ** 2 + ((s - 0.181) / 0.037) ** 2);
    return {
      lift: s < 0.144 ? Math.min(0.009 * Math.sin(Math.PI * s / 0.288), dish) : dish,
      thickness: mix(rounded(x, 0.0062, 0.003), 0.0013, smoothstep(0.125, 0.15, s))
    };
  });

  function rim(rOuter, rInner, y, steps = 10) {
    const c = (rOuter + rInner) / 2, r = (rOuter - rInner) / 2;
    return Array.from({length: steps + 1}, (_, i) => {
      const a = (i / steps) * Math.PI;
      return [c + r * Math.cos(a), y + r * 1.2 * Math.sin(a)];
    });
  }
  function wallRadius(wall, y) {
    for (let i = 1; i < wall.length; i++) {
      const [r0, y0] = wall[i - 1], [r1, y1] = wall[i];
      if (y <= y1) return r0 + (r1 - r0) * (y - y0) / (y1 - y0);
    }
    return wall[wall.length - 1][0];
  }
  function liquid(wall, floor, level) {
    const gap = 0.0003, points = [[0, floor + gap]];
    for (const [r, y] of wall) if (y > floor + gap && y < level) points.push([r - gap, y]);
    const edge = wallRadius(wall, level) - gap;
    points.push([edge, level + 0.0016], [edge - 0.0006, level + 0.0008], [edge - 0.0015, level + 0.0003], [edge - 0.003, level + 0.00005], [0, level]);
    return lathe(points, 128);
  }
  const wineGlassOuter = [
    [0, 0], [0.037, 0], [0.0392, 0.0018], [0.0378, 0.0048], [0.013, 0.0075], [0.006, 0.014], [0.0046, 0.05],
    [0.005, 0.082], [0.0085, 0.09], [0.02, 0.098], [0.034, 0.112], [0.0415, 0.135], [0.0405, 0.16],
    [0.036, 0.185], [0.0335, 0.2]
  ];
  const wineGlassInner = [
    [0, 0.0955], [0.007, 0.0962], [0.0182, 0.1015], [0.0318, 0.114], [0.0393, 0.135], [0.0383, 0.16],
    [0.0338, 0.185], [0.0313, 0.2]
  ];
  const wineGlassGeometry = lathe([...wineGlassOuter, ...rim(0.0335, 0.0313, 0.2).slice(1, -1), ...wineGlassInner.slice().reverse()], 128);
  const wineGeometry = level => liquid(wineGlassInner, 0.0955, level);
  const tumblerOuter = [[0, 0], [0.027, 0], [0.0302, 0.0012], [0.031, 0.0045], [0.033, 0.11]];
  const tumblerInner = [[0, 0.012], [0.025, 0.012], [0.0274, 0.0128], [0.0283, 0.016], [0.0302, 0.11]];
  const tumblerGeometry = lathe([...tumblerOuter, ...rim(0.033, 0.0302, 0.11).slice(1, -1), ...tumblerInner.slice().reverse()], 128);
  const tumblerLiquid = level => liquid(tumblerInner, 0.012, level);

  await progress?.(0.15, 'Building the dining room');
  // -------------------------------------------------------------------------
  // Room
  const room = {left: -2.6, right: 2.6, back: -1.6, front: 3.4, height: 2.7};
  const win = {left: -1.1, right: 0.5, bottom: 0.9, top: 2.35};
  for (let x = room.left; x < room.right - 0.01; x += 0.15) {
    let z = room.back - random() * 1.2;
    while (z < room.front) {
      const length = 0.9 + random() * 1.3;
      const end = Math.min(z + length, room.front);
      const start = Math.max(z, room.back);
      if (end - start > 0.02) {
        const plank = woodBox(0.148, 0.02, end - start - 0.002, oak, 'z');
        plank.position.set(x + 0.075, -0.01, (start + end) / 2);
        scene.add(plank);
      }
      z += length;
    }
  }
  const wall = 0.15;
  add(box(room.right - room.left, wall, room.front - room.back), plaster, 0, room.height + wall / 2, (room.back + room.front) / 2);
  add(box(wall, room.height, room.front - room.back), plaster, room.left - wall / 2, room.height / 2, (room.back + room.front) / 2);
  add(box(wall, room.height, room.front - room.back), plaster, room.right + wall / 2, room.height / 2, (room.back + room.front) / 2);
  add(box(room.right - room.left, room.height, wall), plaster, 0, room.height / 2, room.front + wall / 2);
  const backZ = room.back - wall / 2;
  add(box(win.left - room.left, room.height, wall), plaster, (room.left + win.left) / 2, room.height / 2, backZ);
  add(box(room.right - win.right, room.height, wall), plaster, (win.right + room.right) / 2, room.height / 2, backZ);
  add(box(win.right - win.left, win.bottom, wall), plaster, (win.left + win.right) / 2, win.bottom / 2, backZ);
  add(box(win.right - win.left, room.height - win.top, wall), plaster, (win.left + win.right) / 2, (win.top + room.height) / 2, backZ);
  {
    const width = room.right - room.left, depth = room.front - room.back, midZ = (room.back + room.front) / 2;
    add(box(width, 0.1, 0.016), paint, 0, 0.05, room.back + 0.008);
    add(box(0.016, 0.1, depth), paint, room.left + 0.008, 0.05, midZ);
    add(box(0.016, 0.1, depth), paint, room.right - 0.008, 0.05, midZ);
    add(box(width, 0.07, 0.05), paint, 0, room.height - 0.035, room.back + 0.025);
    add(box(width, 0.03, 0.03), paint, 0, room.height - 0.085, room.back + 0.015);
    add(box(0.05, 0.07, depth), paint, room.left + 0.025, room.height - 0.035, midZ);
    add(box(0.03, 0.03, depth), paint, room.left + 0.015, room.height - 0.085, midZ);
    add(box(0.05, 0.07, depth), paint, room.right - 0.025, room.height - 0.035, midZ);
    const railY = 0.86;
    add(box(win.left - room.left, 0.04, 0.025), paint, (room.left + win.left) / 2, railY, room.back + 0.0125);
    add(box(room.right - win.right, 0.04, 0.025), paint, (win.right + room.right) / 2, railY, room.back + 0.0125);
    add(box(0.025, 0.04, depth), paint, room.left + 0.0125, railY, midZ);
    const panelBack = (x0, x1) => {
      const count = Math.max(1, Math.round((x1 - x0) / 0.6)), w = (x1 - x0) / count;
      for (let i = 0; i < count; i++) {
        const cx = x0 + (i + 0.5) * w, pw = w - 0.12, y0 = 0.2, y1 = railY - 0.1, z = room.back + 0.006;
        add(box(pw, 0.018, 0.012), paint, cx, y0, z); add(box(pw, 0.018, 0.012), paint, cx, y1, z);
        add(box(0.018, y1 - y0, 0.012), paint, cx - pw / 2, (y0 + y1) / 2, z); add(box(0.018, y1 - y0, 0.012), paint, cx + pw / 2, (y0 + y1) / 2, z);
      }
    };
    panelBack(room.left, win.left);
    panelBack(win.left, win.right);
    panelBack(win.right, room.right);
    const count = Math.round(depth / 0.6), w = depth / count;
    for (let i = 0; i < count; i++) {
      const cz = room.back + (i + 0.5) * w, pw = w - 0.12, y0 = 0.2, y1 = railY - 0.1, x = room.left + 0.006;
      add(box(0.012, 0.018, pw), paint, x, y0, cz); add(box(0.012, 0.018, pw), paint, x, y1, cz);
      add(box(0.012, y1 - y0, 0.018), paint, x, (y0 + y1) / 2, cz - pw / 2); add(box(0.012, y1 - y0, 0.018), paint, x, (y0 + y1) / 2, cz + pw / 2);
    }
  }
  {
    const tile = 0.53, bottom = 0.88, top = room.height - 0.07;
    const panel = (axis, a0, a1, y0, y1, wallAt, facing) => {
      const geometry = new THREE.PlaneGeometry(a1 - a0, y1 - y0);
      if (axis === 'z') geometry.rotateY(facing * Math.PI / 2);
      else if (facing < 0) geometry.rotateY(Math.PI);
      geometry.translate(axis === 'x' ? (a0 + a1) / 2 : wallAt, (y0 + y1) / 2, axis === 'x' ? wallAt : (a0 + a1) / 2);
      const p = geometry.attributes.position, uv = geometry.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, (axis === 'x' ? p.getX(i) : -facing * p.getZ(i)) / tile, p.getY(i) / tile);
      add(geometry, paper);
    };
    const back = room.back + 0.001;
    panel('x', room.left, win.left, bottom, top, back, 1);
    panel('x', win.right, room.right, bottom, top, back, 1);
    panel('x', win.left, win.right, win.top, top, back, 1);
    panel('z', room.back, room.front, bottom, top, room.left + 0.001, 1);
    panel('z', room.back, room.front, bottom, top, room.right - 0.001, -1);
  }
  {
    const shelfY = 1.62, shelfZ = -0.4, x = room.left;
    const shelf = woodBox(0.24, 0.035, 1.1, oak, 'z');
    shelf.position.set(x + 0.12, shelfY, shelfZ);
    scene.add(shelf);
    let z = shelfZ - 0.5;
    for (let i = 0; i < 9; i++) {
      const h = 0.18 + random() * 0.07, t = 0.025 + random() * 0.02, d = 0.15 + random() * 0.04;
      const book = add(new RoundedBoxGeometry(d, h, t, 1, 0.003), bookCloth[i % bookCloth.length], x + 0.02 + d / 2, shelfY + 0.0175 + h / 2, z + t / 2);
      if (i === 8) { book.rotation.x = -0.25; book.position.z += 0.03; book.position.y -= 0.01; }
      z += t + 0.002;
    }
    for (let i = 0; i < 3; i++) add(new RoundedBoxGeometry(0.16, 0.028, 0.22, 1, 0.003), bookCloth[(i + 5) % bookCloth.length], x + 0.11, shelfY + 0.0175 + 0.014 + i * 0.029, shelfZ + 0.05).rotation.y = i * 0.07;
    add(lathe([[0, 0], [0.03, 0], [0.04, 0.05], [0.032, 0.1], [0.014, 0.13], [0.016, 0.15], [0.011, 0.15], [0.011, 0.12], [0, 0.12]]), ceramicMatte, x + 0.11, shelfY + 0.105, shelfZ + 0.05);
    const potX = x + 0.12, potZ = shelfZ + 0.38, potY = shelfY + 0.0175;
    add(lathe([[0, 0], [0.05, 0], [0.065, 0.11], [0.07, 0.115], [0.07, 0.13], [0.06, 0.13], [0.056, 0.12], [0, 0.12]]), terracotta, potX, potY, potZ);
    const leaf = new THREE.SphereGeometry(0.016, 12, 8);
    for (let vine = 0; vine < 8; vine++) {
      const hanging = vine % 2 === 0;
      const a = hanging ? (random() - 0.5) * 1.6 : (vine / 8) * Math.PI * 2;
      const drop = 0.2 + random() * 0.4;
      for (let k = 0; k < 20; k++) {
        const t = k / 19;
        const out = hanging ? Math.min(t / 0.4, 1) * 0.19 : 0.05 + t * 0.07;
        const py = potY + 0.14 + 0.025 * Math.sin(Math.min(t / 0.4, 1) * Math.PI) - (hanging ? Math.max(0, t - 0.4) / 0.6 * drop : t * 0.05);
        const m = add(leaf, leafGreen, potX + Math.cos(a) * out + (hanging ? 0.01 : 0), py, potZ + Math.sin(a) * out * (hanging ? 0.5 : 1));
        m.scale.set(1, 0.35, 0.8);
        m.rotation.set(random() * 1.2 - 0.6, random() * 6.28, random() * 1.2 - 0.6);
      }
    }
    for (const [dz, color] of [[-0.25, 0x3e5a6a], [0.25, 0xb88a52]]) {
      const print = woodBox(0.022, 0.38, 0.3, walnut);
      print.position.set(x + 0.011, 1.22, shelfZ + dz);
      scene.add(print);
      add(box(0.004, 0.34, 0.26), paint, x + 0.024, 1.22, shelfZ + dz);
      add(box(0.004, 0.2, 0.15), new THREE.MeshStandardMaterial({color, roughness: 0.9}), x + 0.027, 1.24, shelfZ + dz);
    }
  }
  add(box(2.5, 0.01, 1.8), tweed, -0.3, 0.005, -0.5);
  {
    const lampX = -0.32, lampZ = -0.55, shadeY = 1.66;
    add(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 32), ceramicMatte, lampX, room.height - 0.01, lampZ);
    add(new THREE.CylinderGeometry(0.003, 0.003, room.height - shadeY - 0.2, 8), cord, lampX, (room.height + shadeY + 0.2) / 2, lampZ);
    add(lathe([
      [0.015, 0.2], [0.03, 0.2], [0.04, 0.18], [0.06, 0.12], [0.14, 0.03], [0.17, 0], [0.168, -0.004],
      [0.136, 0.026], [0.056, 0.115], [0.036, 0.172], [0.015, 0.19]
    ]), ceramicMatte, lampX, shadeY, lampZ);
    add(new THREE.SphereGeometry(0.035, 24, 16), new THREE.MeshPhysicalMaterial({color: 0xffffff, roughness: 0.3, transmission: 0.6, thickness: 0.01}), lampX, shadeY + 0.04, lampZ);
  }
  {
    const frameZ = room.back - 0.06, bar = 0.055, depth = 0.06;
    const width = win.right - win.left, height = win.top - win.bottom, cx = (win.left + win.right) / 2;
    add(box(width, bar, depth), paint, cx, win.bottom + bar / 2, frameZ);
    add(box(width, bar, depth), paint, cx, win.top - bar / 2, frameZ);
    add(box(bar, height, depth), paint, win.left + bar / 2, (win.bottom + win.top) / 2, frameZ);
    add(box(bar, height, depth), paint, win.right - bar / 2, (win.bottom + win.top) / 2, frameZ);
    add(box(0.035, height, depth * 0.8), paint, cx, (win.bottom + win.top) / 2, frameZ);
    for (const t of [0.36, 0.68]) add(box(width, 0.03, depth * 0.8), paint, cx, win.bottom + t * height, frameZ);
    add(new RoundedBoxGeometry(width + 0.16, 0.035, wall + 0.08, 2, 0.008), paint, cx, win.bottom - 0.0175, room.back - wall / 2 + 0.04);
  }
  function curtain(width, height, folds) {
    const geometry = new THREE.PlaneGeometry(width, height, Math.round(folds * 16), 8);
    const position = geometry.attributes.position;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i);
      const sway = 1 + 0.25 * (0.5 - y / height);
      position.setZ(i, 0.035 * sway * Math.sin((x / width) * folds * Math.PI * 2));
    }
    geometry.computeVertexNormals();
    return geometry;
  }
  {
    const rodY = 2.48, curtainZ = room.back + 0.12;
    const rod = add(new THREE.CylinderGeometry(0.012, 0.012, win.right - win.left + 1.0, 24), brass, (win.left + win.right) / 2, rodY, curtainZ);
    rod.rotation.z = Math.PI / 2;
    for (const side of [-1, 1]) {
      const x = side < 0 ? win.left - 0.05 : win.right + 0.05;
      add(new THREE.SphereGeometry(0.025, 24, 16), brass, x + side * 0.47, rodY, curtainZ);
      add(curtain(0.55, rodY - 0.05, 4.5), sheer, x, (rodY - 0.03) / 2 + 0.015, curtainZ);
    }
  }

  await progress?.(0.35, 'Setting the table');
  // -------------------------------------------------------------------------
  // Table and tablecloth
  const tableGroup = new THREE.Group();
  tableGroup.position.set(table.x, 0, table.z);
  scene.add(tableGroup);
  {
    const top = woodBox(table.w, 0.035, table.d, walnut, 'x');
    top.position.y = table.top - 0.0175;
    tableGroup.add(top);
    const apron = 0.1;
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const leg = woodBox(0.06, table.top - 0.035, 0.06, walnut);
      leg.position.set(x * (table.w / 2 - 0.09), (table.top - 0.035) / 2, z * (table.d / 2 - 0.09));
      tableGroup.add(leg);
    }
    const front = woodBox(table.w - 0.2, apron, 0.025, walnut, 'x');
    front.position.set(0, table.top - 0.035 - apron / 2, table.d / 2 - 0.1);
    tableGroup.add(front);
    const {top: clothTop, skirt} = createTablecloth(table.w + 0.04, table.d + 0.04, 0.3);
    add(clothTop, linen, 0, table.top + 0.002, 0, tableGroup);
    add(skirt, linen, 0, table.top + 0.002, 0, tableGroup);
  }
  const surface = table.top + 0.003;
  function placeSetting(withWine, drink) {
    const group = new THREE.Group();
    add(lathe([
      [0, 0.0055], [0.07, 0.0055], [0.074, 0], [0.081, 0], [0.084, 0.004], [0.1, 0.0115], [0.126, 0.0195],
      [0.134, 0.0215], [0.1355, 0.0245], [0.133, 0.026], [0.125, 0.023], [0.1, 0.0155], [0.084, 0.009], [0.072, 0.0088], [0, 0.0088]
    ]), porcelain, 0, 0, 0, group);
    add(lathe([
      [0, 0.0098], [0.05, 0.0098], [0.053, 0.0092], [0.058, 0.0092], [0.06, 0.012], [0.08, 0.0185], [0.098, 0.024],
      [0.1035, 0.0262], [0.102, 0.0278], [0.096, 0.026], [0.08, 0.0215], [0.06, 0.016], [0.052, 0.0128], [0, 0.0128]
    ]), porcelain, 0, 0, 0, group);
    const napkin = add(new RoundedBoxGeometry(0.11, 0.008, 0.2, 2, 0.003), napkinCloth, -0.215, 0.004, 0.0, group);
    napkin.rotation.y = 0.02;
    const fork = add(forkGeometry, steel, -0.215, 0.0085, 0.1, group);
    fork.rotation.y = 0.015;
    const knife = add(knifeGeometry, steel, 0.165, 0, 0.1, group);
    knife.rotation.y = -0.01;
    add(spoonGeometry, steel, 0.205, 0, 0.1, group);
    add(wineGlassGeometry, glass, 0.2, 0, -0.17, group);
    if (process.env.DINING_NOLIQUID !== '1' && withWine > 0) add(wineGeometry(withWine), wine, 0.2, 0, -0.17, group);
    add(tumblerGeometry, glass, 0.105, 0, -0.215, group);
    if (process.env.DINING_NOLIQUID !== '1') add(tumblerLiquid(0.075), drink, 0.105, 0, -0.215, group);
    return group;
  }
  {
    const near = placeSetting(0.142, juice);
    near.position.set(table.x + 0.05, surface, table.z + 0.24);
    scene.add(near);
    const far = placeSetting(0, water);
    far.position.set(table.x - 0.1, surface, table.z - 0.24);
    far.rotation.y = Math.PI;
    scene.add(far);
  }

  await progress?.(0.55, 'Building chairs');
  // -------------------------------------------------------------------------
  // Chairs
  const cushionCloth = new THREE.MeshPhysicalMaterial({color: 0xcdc1aa, roughness: 0.9, sheen: 0.7, sheenRoughness: 0.5, sheenColor: 0xf4ecdc});
  function chair() {
    const group = new THREE.Group();
    const seatY = 0.45, half = 0.2, leg = 0.036;
    const part = (piece, x, y, z) => { piece.position.set(x, y, z); group.add(piece); return piece; };
    part(woodBox(0.44, 0.028, 0.42, walnut, 'x'), 0, seatY - 0.014, 0);
    for (const x of [-half + leg / 2, half - leg / 2]) {
      part(woodBox(leg, seatY - 0.028, leg, walnut), x, (seatY - 0.028) / 2, -0.19);
      const post = part(woodBox(leg, 0.93, leg, walnut), x, 0.465, 0.19);
      post.rotation.x = 0.05;
      part(woodBox(0.022, 0.06, 0.34, walnut, 'z'), x, seatY - 0.058, 0);
      part(woodBox(0.018, 0.022, 0.34, walnut, 'z'), x, 0.14, 0);
    }
    for (const z of [-0.19, 0.19]) part(woodBox(0.33, 0.06, 0.022, walnut, 'x'), 0, seatY - 0.058, z);
    const back = new THREE.Group();
    back.position.set(0, 0.465, 0.19);
    back.rotation.x = 0.05;
    group.add(back);
    const rail = woodBox(0.33, 0.075, 0.026, walnut, 'x');
    rail.position.set(0, 0.39, 0);
    back.add(rail);
    const lower = woodBox(0.33, 0.035, 0.022, walnut, 'x');
    lower.position.set(0, 0.07, 0);
    back.add(lower);
    for (const x of [-0.09, 0, 0.09]) {
      const slat = woodBox(0.028, 0.29, 0.012, walnut);
      slat.position.set(x, 0.22, 0);
      back.add(slat);
    }
    add(new RoundedBoxGeometry(0.4, 0.045, 0.37, 3, 0.018), cushionCloth, 0, seatY + 0.022, -0.015, group);
    return group;
  }
  {
    const near = chair();
    near.position.set(table.x + 0.12, 0, table.z + 0.68);
    near.rotation.y = -0.22;
    scene.add(near);
    const far = chair();
    far.position.set(table.x - 0.12, 0, table.z - 0.6);
    far.rotation.y = Math.PI + 0.08;
    scene.add(far);
  }

  await progress?.(0.68, 'Arranging flowers');
  // -------------------------------------------------------------------------
  // Vase with cosmos flowers
  function petalGeometry(length, width) {
    const geometry = new THREE.PlaneGeometry(1, 1, 4, 8);
    const position = geometry.attributes.position;
    for (let i = 0; i < position.count; i++) {
      const u = position.getX(i), v = position.getY(i) + 0.5;
      const profile = Math.sin(Math.min(1, v * 1.15) * Math.PI * 0.62) * (1 - 0.15 * Math.max(0, Math.cos(u * 14)) * v * v);
      const x = u * width * profile;
      position.setXYZ(i, x, (x / width) ** 2 * width * 0.6 + v * v * length * 0.18, v * length);
    }
    geometry.computeVertexNormals();
    return geometry;
  }
  const petals = [petalGeometry(0.032, 0.019), petalGeometry(0.026, 0.016)];
  function flower(material, size) {
    const head = new THREE.Group();
    const count = 8;
    for (let i = 0; i < count; i++) {
      const petal = new THREE.Mesh(petals[i % 2], material);
      petal.rotation.order = 'YXZ';
      petal.rotation.y = (i / count) * Math.PI * 2 + random() * 0.15;
      petal.rotation.x = -0.15 - random() * 0.15;
      petal.scale.setScalar(size * (0.92 + random() * 0.16));
      head.add(petal);
    }
    const disc = add(new THREE.SphereGeometry(0.009 * size, 20, 12), pollen, 0, 0.002, 0, head);
    disc.scale.y = 0.55;
    return head;
  }
  {
    const vase = new THREE.Group();
    vase.position.set(table.x - 0.02, surface, table.z - 0.02);
    scene.add(vase);
    add(lathe([
      [0, 0], [0.045, 0], [0.05, 0.004], [0.065, 0.05], [0.068, 0.09], [0.058, 0.14], [0.034, 0.175],
      [0.03, 0.19], [0.036, 0.2], [0.033, 0.203], [0.025, 0.195], [0.025, 0.17], [0, 0.17]
    ]), glaze, 0, 0, 0, vase);
    const flowers = [
      [petalWhite, 0.27, 0.12, 0.3], [petalPink, 0.32, 0.05, 2.0], [petalWhite, 0.24, 0.32, 3.4],
      [petalPink, 0.22, 0.38, 4.9], [petalPink, 0.29, 0.25, 1.1], [petalWhite, 0.2, 0.45, 5.8], [petalPink, 0.19, 0.5, 2.7]
    ];
    for (const [material, height, lean, azimuth] of flowers) {
      const dir = new THREE.Vector3(Math.cos(azimuth) * lean, 1, Math.sin(azimuth) * lean).normalize();
      const start = new THREE.Vector3(Math.cos(azimuth) * 0.01, 0.12, Math.sin(azimuth) * 0.01);
      const tip = start.clone().addScaledVector(dir, height);
      const curve = new THREE.CatmullRomCurve3([
        start, start.clone().lerp(tip, 0.5).add(new THREE.Vector3(Math.cos(azimuth), 0, Math.sin(azimuth)).multiplyScalar(-0.012)), tip
      ]);
      add(new THREE.TubeGeometry(curve, 24, 0.0018, 8), stemGreen, 0, 0, 0, vase);
      const head = flower(material, 1 + random() * 0.25);
      head.position.copy(tip);
      head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), curve.getTangent(1).lerp(new THREE.Vector3(0.3, 0.3, 0.9), 0.3).normalize());
      vase.add(head);
      const leaf = new THREE.Mesh(petalGeometry(0.06, 0.008), leafGreen);
      leaf.position.copy(curve.getPoint(0.45));
      leaf.rotation.set(-0.9, azimuth + 1.2, 0);
      vase.add(leaf);
    }
    for (const [azimuth, height] of [[1.6, 0.25], [4.2, 0.21]]) {
      const dir = new THREE.Vector3(Math.cos(azimuth) * 0.3, 1, Math.sin(azimuth) * 0.3).normalize();
      const start = new THREE.Vector3(0, 0.12, 0), tip = start.clone().addScaledVector(dir, height);
      add(new THREE.TubeGeometry(new THREE.LineCurve3(start, tip), 4, 0.0015, 8), stemGreen, 0, 0, 0, vase);
      const bud = add(new THREE.SphereGeometry(0.007, 16, 12), petalPink, tip.x, tip.y + 0.004, tip.z, vase);
      bud.scale.y = 1.5;
    }
  }

  await progress?.(0.81, 'Furnishing the sideboard');
  // -------------------------------------------------------------------------
  // Sideboard
  {
    const w = 1.3, h = 0.78, d = 0.44, legs = 0.14;
    const board = new THREE.Group();
    board.position.set(1.5, 0, room.back + d / 2 + 0.02);
    scene.add(board);
    const body = h - legs - 0.03;
    const carcass = woodBox(w, body, d - 0.02, walnut, 'x');
    carcass.position.set(0, legs + body / 2, -0.01);
    board.add(carcass);
    for (let i = 0; i < 3; i++) {
      const doorW = (w - 0.04) / 3 - 0.004;
      const x = -w / 2 + 0.02 + (i + 0.5) * (doorW + 0.004);
      const door = woodBox(doorW, body - 0.04, 0.018, walnut);
      door.position.set(x, legs + body / 2, d / 2 - 0.011);
      board.add(door);
      const knob = add(new THREE.SphereGeometry(0.012, 24, 16), brass, x + (i === 1 ? 0 : (i === 0 ? 1 : -1) * (doorW / 2 - 0.04)), legs + body * 0.62, d / 2 + 0.004, board);
      knob.scale.z = 0.8;
    }
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const leg = add(new THREE.CylinderGeometry(0.018, 0.011, legs, 16), walnut, x * (w / 2 - 0.06), legs / 2, z * (d / 2 - 0.06), board);
      leg.rotation.z = x * 0.06;
    }
    add(new RoundedBoxGeometry(w + 0.04, 0.03, d + 0.03, 2, 0.004), marble, 0, h - 0.015, 0.005, board);
    const bowl = new THREE.Group();
    bowl.position.set(0.22, h, 0.03);
    board.add(bowl);
    add(lathe([
      [0, 0], [0.05, 0], [0.055, 0.008], [0.1, 0.05], [0.13, 0.085], [0.132, 0.09], [0.127, 0.089],
      [0.096, 0.055], [0.05, 0.016], [0, 0.014]
    ]), porcelain, 0, 0, 0, bowl);
    for (const [x, y, z, r] of [[0, 0.055, 0, 0.04], [0.06, 0.06, 0.02, 0.038], [-0.05, 0.06, 0.035, 0.037], [0.01, 0.065, -0.06, 0.039], [0.02, 0.115, 0.01, 0.036]]) {
      const fruit = add(new THREE.SphereGeometry(r, 32, 24), orange, x, y, z, bowl);
      fruit.scale.y = 0.94;
    }
    const candle = new THREE.Group();
    candle.position.set(-0.38, h, 0.02);
    board.add(candle);
    add(lathe([
      [0, 0], [0.045, 0], [0.047, 0.004], [0.04, 0.01], [0.012, 0.02], [0.009, 0.08], [0.014, 0.14],
      [0.022, 0.15], [0.023, 0.155], [0.012, 0.157], [0, 0.157]
    ], 64), brass, 0, 0, 0, candle);
    add(new THREE.CylinderGeometry(0.011, 0.011, 0.22, 32), wax, 0, 0.157 + 0.11, 0, candle);
    add(new THREE.CylinderGeometry(0.0009, 0.0009, 0.012, 8), new THREE.MeshStandardMaterial({color: 0x1a1612, roughness: 0.9}), 0, 0.157 + 0.226, 0, candle);
    const frame = woodBox(0.86, 0.66, 0.03, walnut);
    frame.position.set(0, 1.6, -d / 2 + 0.005);
    board.add(frame);
    add(box(0.8, 0.6, 0.004), paint, 0, 1.6, -d / 2 + 0.021, board);
    add(new THREE.PlaneGeometry(0.6, 0.42), canvasPaint, 0, 1.6, -d / 2 + 0.0235, board);
  }

  // -------------------------------------------------------------------------
  // Sun and sky through the window
  const sunElevation = 28, sunAzimuth = -80;
  const sky = createSky(load, {sunElevation, sunAzimuth});
  scene.environment = sky;
  scene.background = sky;
  const sun = new THREE.DirectionalLight(0xffe9cc, 14);
  {
    const e = THREE.MathUtils.degToRad(sunElevation), a = THREE.MathUtils.degToRad(sunAzimuth);
    sun.target.position.set(table.x, table.top, table.z);
    sun.position.set(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)).multiplyScalar(10).add(sun.target.position);
  }
  scene.add(sun, sun.target);

  await progress?.(0.91, 'Assembling meshes');
  // Merge ordinary meshes per material; MaterialX meshes stay separate because
  // their patterns use object-space positions.
  scene.updateMatrixWorld(true);
  const byMaterial = new Map();
  const merged = [];
  scene.traverse(object => {
    if (!object.isMesh || Array.isArray(object.material) || materialXCache.has(object.material)) return;
    let geometry = object.geometry.clone().applyMatrix4(object.matrixWorld);
    if (geometry.index) geometry = geometry.toNonIndexed();
    for (const name of Object.keys(geometry.attributes)) if (!['position', 'normal', 'uv'].includes(name)) geometry.deleteAttribute(name);
    geometry.clearGroups();
    const list = byMaterial.get(object.material) ?? [];
    list.push(geometry);
    byMaterial.set(object.material, list);
    merged.push(object);
  });
  for (const mesh of merged) mesh.removeFromParent();
  for (const [material, geometries] of byMaterial) scene.add(new THREE.Mesh(mergeGeometries(geometries), material));

  const layerFields = {
    coat: ['clearcoat', 'coatWeight'],
    fuzz: ['sheen', 'fuzzWeight'],
    metal: ['metalness', 'baseMetalness'],
    specular: ['specularIntensity', 'specularWeight'],
    transmission: ['transmission', 'transmissionWeight'],
  };
  if (process.env.DINING_STRIP) {
    if (process.env.DINING_GRAPHS !== '0') throw new Error('Use DINING_GRAPHS=0 for layer comparisons.');
    const five = Object.keys(layerFields);
    layerFields.sss = ['subsurfaceWeight', 'subsurfaceWeight'];
    const strip = process.env.DINING_STRIP;
    const layers = strip === 'all' ? five : strip === 'six' ? [...five, 'sss'] : strip.split('+');
    const materials = new Set();
    scene.traverse(o => { if (o.isMesh) for (const m of [o.material].flat()) materials.add(m); });
    for (const m of materials) {
      const mx = m.userData.mutracerMaterialX;
      for (const layer of layers) {
        const [threeField, pbrField] = layerFields[layer];
        if (mx) mx.values = {...mx.values, [pbrField]: 0};
        else {
          if (threeField in m) m[threeField] = 0;
          // The adapter supplies default specular for standard materials and pure metals.
          if (layer === 'specular') m.userData.mutracerOpenPBR = {...m.userData.mutracerOpenPBR, specularWeight: 0};
        }
      }
    }
  }
  // A/B switch: DINING_DOUBLESIDED=1 makes every material double-sided (HWRT opaque eligibility).
  if (process.env.DINING_DOUBLESIDED === '1') scene.traverse(o => { if (o.isMesh) o.material.side = THREE.DoubleSide; });
  // A/B switches: DINING_PLAIN=1 replaces every material with plain diffuse; DINING_NOCURTAIN=1 hides the sheer curtains.
  // DINING_PLAIN=1 grey 0.6 everywhere, =bright grey 0.8 everywhere, =keepclear keeps transmissive materials.
  if (process.env.DINING_PLAIN) {
    const mode = process.env.DINING_PLAIN;
    const plain = new THREE.MeshStandardMaterial({color: mode === '1' ? 0x999999 : 0xcccccc, roughness: 0.8});
    scene.traverse(o => { if (o.isMesh && !(mode === 'keepclear' && o.material.transmission > 0)) o.material = plain; });
  }
  if (process.env.DINING_NOCURTAIN === '1') scene.traverse(o => { if (o.isMesh && o.material === sheer) o.visible = false; });
  const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.05, 100);
  await progress?.(1, 'Dining room ready');
  return {scene, camera};
}

/** The web placeCamera(t) plus its lens: f/8 on the wide shot opening to f/2.2, focus on the target. */
export function frame({t, camera}) {
  const p = PROGRESS[0] + (PROGRESS[1] - PROGRESS[0]) * Math.min(1, t / DURATION);
  const e = p * p * p * (p * (6 * p - 15) + 10);
  const target = new THREE.Vector3().lerpVectors(shots.wide.target, shots.close.target, e);
  const offset = new THREE.Spherical(
    startOffset.radius * Math.pow(endOffset.radius / startOffset.radius, e),
    THREE.MathUtils.lerp(startOffset.phi, endOffset.phi, e),
    THREE.MathUtils.lerp(startOffset.theta, endOffset.theta, e)
  );
  camera.position.setFromSpherical(offset).add(target);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  // The web camera's sensor is its Three.js film height: 35 mm gauge / 16:9.
  camera.userData.mutracerLens = {fStop: process.env.DINING_PINHOLE === '1' ? 0 : fStopAt(p), focusDistance: camera.position.distanceTo(target), sensorHeight: 35 / (16 / 9)};
}
