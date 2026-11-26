// Step 1 of the temporal-stress OpenUSD export: run the MuTracer shot module
// (sources/temporal-stress/temporalStressShot.ts) with MuTracer's own scene
// classes and write everything build_usd.py needs: geometry, OpenPBR values
// per frame, textures, lights and two camera paths.
//
//   node extract.mjs --mutracer /path/to/mutracer --out work/temporal-stress-usd
//
// MuTracer's TypeScript sources are bundled with its own esbuild; nothing is
// written inside the MuTracer checkout.
import {mkdir, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {dirname, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';
import {deflateSync} from 'node:zlib';
import {promoCamera, promoDuration, promoLens} from '../../sources/temporal-stress/promoCamera.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const {values} = parseArgs({options: {
  mutracer: {type: 'string', default: process.env.MUTRACER_ROOT ?? resolve(here, '../../../mutracer')},
  shot: {type: 'string', default: resolve(here, '../../sources/temporal-stress/temporalStressShot.ts')},
  out: {type: 'string'},
}});
if (!values.out) throw new Error('Specify --out DIR.');
const root = resolve(values.mutracer), out = resolve(values.out);
await mkdir(resolve(out, 'textures'), {recursive: true});

const {build} = createRequire(root + '/package.json')('esbuild');
const bundlePath = resolve(out, '.extract-bundle.mjs');
await build({
  stdin: {
    contents: `export * as mutracer from ${JSON.stringify(root + '/src/main.ts')};
export {openPbrSchema} from ${JSON.stringify(root + '/src/scene/openPbrSchema.ts')};
export * as shot from ${JSON.stringify(resolve(values.shot))};`,
    resolveDir: root, sourcefile: 'entry.ts', loader: 'ts',
  },
  outfile: bundlePath, bundle: true, platform: 'node', format: 'esm', target: 'node22',
  nodePaths: [root + '/node_modules'], logLevel: 'error',
});
const {mutracer, openPbrSchema, shot: module} = await import(pathToFileURL(bundlePath).href);
const shot = module.createTemporalStressShot(mutracer);
const {fps} = module.temporalStressTiming;

const frames = Math.round(promoDuration * fps) + 1;

// ---------------------------------------------------------------------------
// Names. Materials are anonymous in the shot module; they are named after the
// first mesh that uses them, or after the source variable where that is clearer.
const meshes = shot.scene.meshes;
// Textured materials are told apart by their image; the rest by mesh name or base colour.
const byTexture = {'64x64': 'tiles', '64x4@6.25': 'wallpaper', '128x8': 'varnished_wood', '64x4@1': 'ball_paint'};
const byMesh = {blinds: 'blind_paint', mirror: 'mirror', screen: 'screen', led: 'led', 'chrome sphere': 'chrome',
  candlestick: 'brass', flame: 'flame', glass: 'glass', vase: 'vase_glaze', bowl: 'ceramic', 'toy block': 'toy_paint',
  'lamp shade': 'lamp_shade', plant: 'leaf_green', 'pendulum cord': 'cord'};
const byColor = {'0.78,0.76,0.72': 'plaster', '0.16,0.09,0.05': 'dark_wood', '0.03,0.03,0.04': 'black_plastic',
  '0.92,0.9,0.84': 'wax', '0.55,0.25,0.14': 'terracotta'};
const materialNames = new Map();
const taken = new Set();
for (const mesh of meshes) {
  const material = mesh.materials[0];
  if (materialNames.has(material)) continue;
  let name;
  if (material.map) {
    const {width, height} = material.map.image;
    name = byTexture[`${width}x${height}`] ?? byTexture[`${width}x${height}@${Math.round(material.map.uvScale[0] * 100) / 100}`];
  }
  name ??= byMesh[mesh.name];
  if (!name && material.emissionLuminance > 0) name = 'bulb';
  name ??= byColor[material.baseColor.map(v => Math.round(v * 100) / 100).join(',')] ?? `material_${materialNames.size}`;
  if (taken.has(name)) throw new Error(`Two materials named ${name}.`);
  taken.add(name);
  materialNames.set(material, name);
}
const meshNames = new Map();
const takenMesh = new Set();
for (const [index, mesh] of meshes.entries()) {
  const base = (mesh.name || materialNames.get(mesh.materials[0])).replace(/\W+/g, '_');
  let unique = base, n = 2;
  while (takenMesh.has(unique)) unique = `${base}_${n++}`;
  takenMesh.add(unique);
  meshNames.set(index, unique);
}

// ---------------------------------------------------------------------------
// Geometry, as authored (meshes are already welded triangle lists).
const parts = [];
let length = 0;
const push = typed => { const offset = length; parts.push(Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength)); length += typed.byteLength; return offset; };
let triangles = 0;
const meshRecords = meshes.map((mesh, index) => {
  const g = mesh.geometry;
  const indices = Uint32Array.from(g.indexArray);
  triangles += indices.length / 3;
  return {
    name: meshNames.get(index), material: materialNames.get(mesh.materials[0]),
    vertices: g.position.array.length / 3, indices: indices.length,
    positions: push(g.position.array), normals: push(g.normal.array), uvs: g.uv ? push(g.uv.array) : null,
    triangleIndices: push(indices), transforms: [],
  };
});
await writeFile(resolve(out, 'geometry.bin'), Buffer.concat(parts));

// ---------------------------------------------------------------------------
// Per-frame sampling: transforms, material values, lights and both cameras.
const materials = [...materialNames.keys()];
const fields = openPbrSchema.filter(field => field.type !== 'texture');
const toArray = value => (ArrayBuffer.isView(value) || Array.isArray(value) ? [...value] : value);
const materialFrames = materials.map(() => []);
const [sun, sky, lamp] = shot.scene.lights;
const lampFrames = [], stressCamera = [], promo = [];
for (let i = 0; i < frames; i++) {
  const t = i / fps;
  shot.setTime(t);
  meshes.forEach((mesh, index) => meshRecords[index].transforms.push([...mesh.transform]));
  materials.forEach((material, index) => materialFrames[index].push(Object.fromEntries(fields.map(f => [f.key, toArray(material[f.key])]))));
  lampFrames.push({intensity: lamp.intensity, position: lamp.position});
  const c = shot.camera;
  stressCamera.push({matrix: [...c.transform], fov: c.fov, fStop: c.fStop, focusDistance: c.focusDistance, sensorHeight: c.sensorHeight});
  promo.push(promoCamera(t));
}

// Constant fields keep one value; changing fields keep every frame.
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const materialRecords = {};
materials.forEach((material, index) => {
  const name = materialNames.get(material), framesOf = materialFrames[index];
  const values = {}, animated = {};
  for (const field of fields) {
    const series = framesOf.map(frame => frame[field.key]);
    if (series.every(value => same(value, series[0]))) {
      if (!same(series[0], toArray(field.default)) && typeof series[0] !== 'string') values[field.key] = series[0];
    } else animated[field.key] = series;
  }
  const record = {values, animated, doubleSided: false};
  if (material.map) record.texture = {file: `textures/${name}.png`, uvScale: [...material.map.uvScale], width: material.map.image.width, height: material.map.image.height};
  materialRecords[name] = record;
});

// Byte textures (row 0 is v = 0, which MuTracer samples as the top row) -> PNG.
function png(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) Buffer.from(rgba.buffer, rgba.byteOffset + y * width * 4, width * 4).copy(raw, y * (width * 4 + 1) + 1);
  const table = Array.from({length: 256}, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = buf => { let c = 0xffffffff; for (const b of buf) c = table[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const head = Buffer.alloc(4); head.writeUInt32BE(data.length);
    const tail = Buffer.alloc(4); tail.writeUInt32BE(crc(body));
    return Buffer.concat([head, body, tail]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, {level: 9})), chunk('IEND', Buffer.alloc(0))]);
}
for (const material of materials) {
  if (!material.map) continue;
  const {width, height, data} = material.map.image;
  await writeFile(resolve(out, `textures/${materialNames.get(material)}.png`), png(width, height, data));
}

// Mesh transforms: keep a single matrix for static meshes.
for (const record of meshRecords) {
  if (record.transforms.every(m => same(m, record.transforms[0]))) record.transforms = [record.transforms[0]];
}

const description = {
  fps, frames, duration: frames / fps, triangles, bufferBytes: length,
  stressDuration: module.temporalStressTiming.duration, cutFrame: shot.cutFrame,
  meshes: meshRecords, materials: materialRecords,
  lights: {
    sun: {intensity: sun.intensity, color: [...sun.color], matrix: [...sun.transform]},
    sky: {intensity: sky.intensity, color: [...sky.color]},
    lamp: {color: [...lamp.color], radius: lamp.radius, frames: lampFrames},
  },
  cameras: {
    stress: {near: shot.camera.near, far: shot.camera.far, frames: stressCamera},
    promo: {...promoLens, near: shot.camera.near, far: shot.camera.far, frames: promo},
  },
};
await writeFile(resolve(out, 'scene.json'), JSON.stringify(description));
console.log(JSON.stringify({meshes: meshRecords.length, materials: Object.keys(materialRecords),
  animatedMeshes: meshRecords.filter(m => m.transforms.length > 1).map(m => m.name),
  animatedMaterials: Object.fromEntries(Object.entries(materialRecords).filter(([, m]) => Object.keys(m.animated).length).map(([n, m]) => [n, Object.keys(m.animated)])),
  triangles, bytes: length}));
