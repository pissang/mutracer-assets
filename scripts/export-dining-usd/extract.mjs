// Step 1 of the dining-room OpenUSD export: run the Three.js shot module with
// MuTracer's own loaders and Three.js converter, then write everything the USD
// writer (build_usd.py) needs: geometry, converted OpenPBR constants,
// patched MaterialX documents, the sky, the painting and the camera path.
//
//   node extract.mjs --mutracer /path/to/mutracer --out work/dining-usd
//
// MuTracer's TypeScript sources are bundled with its own esbuild; nothing is
// written inside the MuTracer checkout.
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {dirname, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';

const here = dirname(fileURLToPath(import.meta.url));
const {values} = parseArgs({options: {
  mutracer: {type: 'string', default: process.env.MUTRACER_ROOT ?? resolve(here, '../../../mutracer')},
  shot: {type: 'string', default: resolve(here, '../../sources/dining-table/dining-table.mjs')},
  out: {type: 'string'},
}});
if (!values.out) throw new Error('Specify --out DIR.');
const root = resolve(values.mutracer), shotPath = resolve(values.shot), out = resolve(values.out);
await mkdir(out, {recursive: true});

if (process.argv.includes('--bundled')) throw new Error('unreachable');

// ---------------------------------------------------------------------------
// Bundle: MuTracer sources + the shot module (import.meta.url pinned).
const {build} = createRequire(root + '/package.json')('esbuild');
const entry = `
import * as THREE from 'three';
import * as mutracer from ${JSON.stringify(root + '/src/main.ts')};
import {THREESync} from ${JSON.stringify(root + '/src/three.ts')};
import {openPbrSchema} from ${JSON.stringify(root + '/src/scene/openPbrSchema.ts')};
import {loaders} from ${JSON.stringify(root + '/cli/src/load.mjs')};
import * as shot from ${JSON.stringify(shotPath)};
export {THREE, mutracer, THREESync, openPbrSchema, loaders, shot};
`;
const bundlePath = resolve(out, '.extract-bundle.mjs');
await build({
  stdin: {contents: entry, resolveDir: root, sourcefile: 'entry.mjs', loader: 'js'},
  outfile: bundlePath, bundle: true, platform: 'node', format: 'esm', target: 'node22',
  nodePaths: [root + '/node_modules'], logLevel: 'error',
  plugins: [{
    name: 'pin-import-meta-url',
    setup(b) {
      b.onLoad({filter: /dining-table\.mjs$/}, async args => ({
        contents: (await readFile(args.path, 'utf8')).replaceAll('import.meta.url', JSON.stringify(pathToFileURL(args.path).href)),
        loader: 'js', resolveDir: dirname(args.path),
      }));
    },
  }],
});
const {THREE, mutracer, THREESync, openPbrSchema, loaders, shot} = await import(pathToFileURL(bundlePath).href);

// ---------------------------------------------------------------------------
// Run setup() with MuTracer's loaders; record the patched MaterialX sources.
const stubWorker = {request() { throw new Error('This scene decodes no image files.'); }};
const load = loaders(stubWorker, pathToFileURL(shotPath), new Map());
const mtlxSources = new Map();
const wrappedLoad = {...load, async materialX(source, options) {
  const parsed = await load.materialX(source, options);
  mtlxSources.set(parsed, {source: source.source, index: mtlxSources.size});
  return parsed;
}};
const fps = 24, duration = shot.output.duration, frames = Math.round(duration * fps);
const {scene, camera} = await shot.setup({THREE, load: wrappedLoad, mutracer, rng: () => 0});

// MuTracer's own conversion: one OpenPBRMaterial per Three.js material.
const sink = {};
const converted = new Map();
const sync = new THREESync(sink, {
  scene, camera,
  onMeshConverted(mesh, source) {
    const original = source.material;
    const materialX = original.userData.mutracerMaterialX;
    if (materialX === undefined) { converted.set(original, mesh.materials[0]); return; }
    const converted_ = new mutracer.OpenPBRMaterial();
    Object.assign(converted_, mesh.materials[0], materialX.values);
    converted.set(original, converted_);
  },
});
const frameAt = i => shot.frame({t: i / fps, frame: i, scene, camera});
frameAt(0);
scene.updateMatrixWorld(true);
sync.update();

// ---------------------------------------------------------------------------
// Names for the Three.js materials (source-code variable names).
const known = {
  e6e0d4: 'plaster', f2f0ea: 'paint', f6f4ef: 'porcelain', d6d6d4: 'steel', e0b46a: 'brass',
  f0ece2: 'napkin_cloth', fbf8f2: 'sheer_curtain', '3f6a2a': 'stem_green', '37612a': 'leaf_green',
  f5efe8: 'petal_white', e68aa6: 'petal_pink', e0a21a: 'pollen', f07d12: 'orange', ece6da: 'ceramic_matte',
  b0603c: 'terracotta', '2a2622': 'cord', cdc1aa: 'cushion_cloth', '1a1612': 'wick',
  '3e5a6a': 'print_blue', b88a52: 'print_ochre',
};
['7a2e24', '2f4a5a', 'c9b48a', '3e5a3a', 'e8e0cc', '8a6a3a', '24303c', 'b5523a'].forEach((h, i) => { known[h] = `book_cloth_${i + 1}`; });
// load.materialX() call order in the shot module.
const mtlxNames = ['tablecloth_tartan', 'oak_varnish', 'walnut_varnish', 'marble', 'crackle_glaze', 'candle_wax', 'herringbone_tweed', 'ogee_wallpaper'];
const materialNames = new Map();
const takenNames = new Set();
function nameOf(material) {
  if (materialNames.has(material)) return materialNames.get(material);
  let name;
  const mx = material.userData.mutracerMaterialX;
  if (mx) name = mtlxNames[mtlxSources.get(mx).index];
  else if (material.map) name = 'painting';
  else if (material.transmission > 0 && material.attenuationDistance !== Infinity && material.ior < 1.4) {
    name = {1.34: 'wine', 1.33: 'water', 1.35: 'juice'}[Math.round(material.ior * 100) / 100];
  } else if (material.transmission === 1 && material.ior === 1.5) name = 'glass';
  else if (material.transmission > 0) name = 'lamp_bulb';
  else name = known[material.color.getHexString()] ?? `material_${materialNames.size}`;
  let unique = name, n = 2;
  while (takenNames.has(unique)) unique = `${name}_${n++}`;
  takenNames.add(unique);
  materialNames.set(material, unique);
  return unique;
}

// ---------------------------------------------------------------------------
// Geometry. Weld identical (position, normal, uv) vertices, triangles only.
const bufferParts = [];
let bufferLength = 0;
const push = (typed) => {
  const offset = bufferLength;
  bufferParts.push(Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength));
  bufferLength += typed.byteLength;
  return offset;
};
function weld(geometry) {
  const p = geometry.attributes.position, n = geometry.attributes.normal, uv = geometry.attributes.uv;
  const index = geometry.index;
  const count = index ? index.count : p.count;
  const keyToIndex = new Map(), positions = [], normals = [], uvs = [], indices = [];
  for (let i = 0; i < count; i++) {
    const v = index ? index.getX(i) : i;
    const key = `${p.getX(v)},${p.getY(v)},${p.getZ(v)}|${n ? `${n.getX(v)},${n.getY(v)},${n.getZ(v)}` : ''}|${uv ? `${uv.getX(v)},${uv.getY(v)}` : ''}`;
    let id = keyToIndex.get(key);
    if (id === undefined) {
      id = keyToIndex.size;
      keyToIndex.set(key, id);
      positions.push(p.getX(v), p.getY(v), p.getZ(v));
      if (n) normals.push(n.getX(v), n.getY(v), n.getZ(v));
      if (uv) uvs.push(uv.getX(v), uv.getY(v));
    }
    indices.push(id);
  }
  return {positions: new Float32Array(positions), normals: n ? new Float32Array(normals) : null, uvs: uv ? new Float32Array(uvs) : null, indices: new Uint32Array(indices)};
}

const meshes = [], perMaterialCount = new Map();
const materialsUsed = new Map();
let triangles = 0;
scene.traverseVisible(object => {
  if (!object.isMesh) return;
  const material = object.material;
  if (Array.isArray(material)) throw new Error('Multi-material mesh found; export expects one material per mesh.');
  const matName = nameOf(material);
  materialsUsed.set(matName, material);
  const g = weld(object.geometry);
  triangles += g.indices.length / 3;
  const count = (perMaterialCount.get(matName) ?? 0) + 1;
  perMaterialCount.set(matName, count);
  meshes.push({
    material: matName, ordinal: count, matrix: object.matrixWorld.elements.slice(),
    vertices: g.positions.length / 3, indices: g.indices.length,
    positions: push(g.positions), normals: g.normals ? push(g.normals) : null, uvs: g.uvs ? push(g.uvs) : null, triangleIndices: push(g.indices),
  });
});
// Materials with one mesh keep the bare name; the rest are numbered in the writer.
await writeFile(resolve(out, 'geometry.bin'), Buffer.concat(bufferParts));

// ---------------------------------------------------------------------------
// Materials.
await mkdir(resolve(out, 'materials'), {recursive: true});
await mkdir(resolve(out, 'textures'), {recursive: true});
const toArray = value => (Array.isArray(value) ? [...value] : ArrayBuffer.isView(value) ? [...value] : value);
const materials = {};
for (const [name, three] of materialsUsed) {
  const mx = three.userData.mutracerMaterialX;
  const pbr = converted.get(three);
  const entry = {doubleSided: three.side === THREE.DoubleSide, threeType: three.type};
  if (mx) {
    const {source} = mtlxSources.get(mx);
    entry.kind = 'materialx';
    entry.file = `materials/${name}.mtlx`;
    await writeFile(resolve(out, entry.file), source);
  } else {
    entry.kind = 'openpbr';
    entry.values = {};
    entry.dropped = {};
    const inactive = key => (
      /^fuzz[A-Z]/.test(key) && !pbr.fuzzWeight || /^coat[A-Z]/.test(key) && key !== 'coatWeight' && !pbr.coatWeight ||
      /^thinFilm[A-Z]/.test(key) && !pbr.thinFilmWeight || /^emission/.test(key) && pbr.emissionColor.every(c => c === 0) ||
      /^specularAnisotropy(Model|Rotation)$/.test(key) && !pbr.specularAnisotropy);
    for (const field of openPbrSchema) {
      if (field.type === 'texture') {
        if (pbr[field.key]) (entry.textures ??= []).push(field.key);
        continue;
      }
      const value = toArray(pbr[field.key]);
      if (JSON.stringify(value) === JSON.stringify(field.default) || inactive(field.key)) continue;
      if (field.key === 'alphaMode' && value === 'opaque' && pbr.opacity === 1) continue;
      // The importer reads numeric, vector and boolean OpenPBR inputs only.
      if (typeof value === 'string') entry.dropped[field.key] = value;
      else entry.values[field.key] = value;
    }
  }
  // Values the converter derived from Three.js beyond the MaterialX document: report the diff.
  if (mx) {
    const base = new mutracer.OpenPBRMaterial();
    entry.mtlxDocumentValues = Object.keys(mx.values);
    entry.convertedBeyondDocument = {};
    for (const field of openPbrSchema) {
      if (field.type === 'texture' || field.key in mx.values) continue;
      const value = toArray(pbr[field.key]);
      if (JSON.stringify(value) !== JSON.stringify(toArray(base[field.key]))) entry.convertedBeyondDocument[field.key] = value;
    }
  }
  const extra = three.userData.mutracerOpenPBR;
  if (extra) entry.userData = extra;
  materials[name] = entry;
}

// The painting texture (sRGB bytes, bottom row first) becomes a PNG.
async function encodePng(width, height, rgbaBottomFirst) {
  const {deflateSync} = await import('node:zlib');
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    Buffer.from(rgbaBottomFirst.buffer, rgbaBottomFirst.byteOffset + (height - 1 - y) * width * 4, width * 4)
      .copy(raw, y * (width * 4 + 1) + 1);
  }
  const crcTable = Array.from({length: 256}, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = buf => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const head = Buffer.alloc(4); head.writeUInt32BE(data.length);
    const tail = Buffer.alloc(4); tail.writeUInt32BE(crc(body));
    return Buffer.concat([head, body, tail]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, {level: 9})), chunk('IEND', Buffer.alloc(0))]);
}
for (const [name, three] of materialsUsed) {
  if (!three.map) continue;
  const {width, height, data} = three.map.image;
  await writeFile(resolve(out, 'textures', `${name}.png`), await encodePng(width, height, data));
  materials[name].texture = {file: `textures/${name}.png`, width, height, colorSpace: three.map.colorSpace};
}

// Radiance RGBE (flat scanlines) for the sky. Data rows run nadir first.
function encodeHdr(width, height, rgbaNadirFirst) {
  const header = Buffer.from(`#?RADIANCE\n# Procedural sky, CC0 1.0 (Yi Shen)\nFORMAT=32-bit_rle_rgbe\n\n-Y ${height} +X ${width}\n`);
  const pixels = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    const src = (height - 1 - y) * width * 4;
    for (let x = 0; x < width; x++) {
      const r = rgbaNadirFirst[src + x * 4], g = rgbaNadirFirst[src + x * 4 + 1], b = rgbaNadirFirst[src + x * 4 + 2];
      const max = Math.max(r, g, b), o = (y * width + x) * 4;
      if (max < 1e-32) continue;
      const exponent = Math.ceil(Math.log2(max) + 1e-9);
      const scale = 256 / 2 ** exponent;
      pixels[o] = Math.min(255, Math.round(r * scale)); pixels[o + 1] = Math.min(255, Math.round(g * scale));
      pixels[o + 2] = Math.min(255, Math.round(b * scale)); pixels[o + 3] = exponent + 128;
    }
  }
  return Buffer.concat([header, pixels]);
}
const sky = scene.environment;
if (!sky || scene.background !== sky) throw new Error('Expected one sky used as environment and background.');
const {width: skyW, height: skyH, data: skyData} = sky.image;
await writeFile(resolve(out, 'sky.hdr'), encodeHdr(skyW, skyH, skyData));

// ---------------------------------------------------------------------------
// Lights, camera path and the animation check.
const lights = [];
scene.traverseVisible(object => {
  if (!object.isLight) return;
  if (!object.isDirectionalLight) throw new Error(`Unexpected light ${object.type}.`);
  const eye = object.getWorldPosition(new THREE.Vector3()), target = object.target.getWorldPosition(new THREE.Vector3());
  lights.push({
    type: 'DirectionalLight', name: 'sun', intensity: object.intensity, color: object.color.toArray(),
    matrix: new THREE.Matrix4().lookAt(eye, target, new THREE.Vector3(0, 1, 0)).setPosition(eye).elements.slice(),
    eye: eye.toArray(), target: target.toArray(),
  });
});

const signature = () => {
  scene.updateMatrixWorld(true);
  const parts = [];
  scene.traverse(o => { parts.push(o.matrixWorld.elements.join(',')); });
  return parts.join(';');
};
const lookAt = (position, target) => new THREE.Matrix4().lookAt(position, target, new THREE.Vector3(0, 1, 0)).setPosition(position);
const staticSignature = signature();
const cameraFrames = [];
let animatedObjects = false;
for (let i = 0; i < frames; i++) {
  frameAt(i);
  scene.updateMatrixWorld(true);
  const lens = camera.userData.mutracerLens;
  // Camera matrix as authored by lookAt() in frame().
  cameraFrames.push({
    frame: i, matrix: camera.matrixWorld.elements.slice(),
    fStop: lens.fStop, focusDistance: lens.focusDistance, sensorHeight: lens.sensorHeight,
  });
  // Object transforms must not change: compare every non-camera matrix.
  const current = (() => { const parts = []; scene.traverse(o => { if (o !== camera) parts.push(o.matrixWorld.elements.join(',')); }); return parts.join(';'); })();
  if (i === 0) globalThis.__first = current;
  else if (current !== globalThis.__first) animatedObjects = true;
}
void staticSignature; void lookAt;

const description = {
  fps, frames, duration, size: shot.output.size, spp: shot.output.spp,
  output: shot.output,
  animatedObjectTransforms: animatedObjects,
  camera: {fovY: camera.fov, near: camera.near, far: camera.far, aspect: 16 / 9, frames: cameraFrames},
  environment: {file: 'sky.hdr', width: skyW, height: skyH, intensity: scene.environmentIntensity ?? 1, sameAsBackground: true},
  lights, materials, meshes, bufferBytes: bufferLength, triangles,
  sinkBackground: JSON.parse(JSON.stringify(sink.scene?.background ?? null, (k, v) => (ArrayBuffer.isView(v) ? `<${v.constructor.name} ${v.length}>` : v))),
};
await writeFile(resolve(out, 'scene.json'), JSON.stringify(description, null, 1));
console.log(JSON.stringify({meshes: meshes.length, materials: Object.keys(materials).length, triangles, bytes: bufferLength, animatedObjects}));
