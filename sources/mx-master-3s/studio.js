// MX Master 3S · Y up, millimetres
import { graphite } from "./model/finish.js";
export const output = {
  size: [1600, 900],
  spp: 128,
  denoise: "oidn",
  render: { bounces: 4 },
};
export const ui = { layout: "bar", theme: "dark", accent: "#91d8ce" };
export const controls = {
  view: {
    type: "choice",
    label: "Camera",
    camera: true,
    options: ["Studio", "Profile", "Scroll wheel", "Rear", "Top"],
    default: "Studio",
  },
  finish: {
    type: "choice",
    label: "Finish",
    options: ["Graphite", "Porcelain"],
    default: "Graphite",
  },
};
const scenes = new WeakMap();
export async function generate(runtime, signal, inspect = false, progress) {
  signal?.throwIfAborted();
  const url = URL.createObjectURL(
    new Blob([WORKER_SOURCE], { type: "text/javascript" })
  );
  let worker, abort;
  try {
    worker = new Worker(url, { type: "module" });
    return await new Promise((resolve, reject) => {
      abort = () => reject(signal.reason);
      signal?.addEventListener("abort", abort, { once: true });
      worker.onerror = (e) => reject(Error(e.message || "Model worker failed"));
      worker.onmessageerror = () => reject(Error("Invalid mesh buffers"));
      worker.onmessage = ({ data }) => {
        if (data.progress !== undefined) progress?.(data.progress, data.label);
        else if (data.error) reject(Error(data.error));
        else resolve(data);
      };
      worker.postMessage({ runtime, inspect });
    });
  } finally {
    if (abort) signal?.removeEventListener("abort", abort);
    worker?.terminate();
    URL.revokeObjectURL(url);
  }
}

function finishes(T) {
  const palette = {
    rubber: [0x323439, 0.535],
    key: [0x32353b, 0.395],
    base: [0x37383c, 0.57],
    chassis: [0x4a4d52, 0.48, 0.1],
    housing: [0x292c31, 0.55],
    rim: [0x33353a, 0.53],
    indicator: [0x41454b, 0.47, 0.09],
    seal: [0x040507, 0.85],
    switch: [0x282a30, 0.46],
    thumbKey: [0x22252a, 0.4],
    silver: [0xf3f4f7, 0.15, 0.98],
    metal: [0xe1e3e7, 0.225, 0.98],
    led: [0xaed986, 0.29],
    skate: [0x14151a, 0.35],
  };
  const mats = {};
  for (const [name, [color, roughness, metalness = 0]] of Object.entries(
    palette
  ))
    mats[name] = new T.MeshStandardMaterial({
      name,
      color,
      roughness,
      metalness,
      side: T.DoubleSide,
    });
  graphite(T, mats.rubber);
  return mats;
}

function stage(T, scene) {
  function disc(name, r, depth, y, color, roughness, metalness = 0) {
    const mesh = new T.Mesh(
      new T.CylinderGeometry(r, r, depth, 192),
      new T.MeshStandardMaterial({ name, color, roughness, metalness })
    );
    mesh.name = name;
    mesh.position.set(-9, y, 0);
    scene.add(mesh);
  }
  disc("Slate sweep", 8800, 3, -13, 0x1c2936, 0.98);
  disc("Recessed foot", 79, 4, -9.5, 0x111317, 0.53);
  disc("Brushed nickel", 86.9, 0.58, -7.21, 0xacaca9, 0.32, 0.8);
  const profile = [
    [0, -6.92],
    [86.65, -6.92],
    [87, -6.57],
    [87, -2.62],
  ];
  for (let i = 1; i <= 12; i++) {
    const a = (Math.PI * i) / 24;
    profile.push([85.6 + 1.4 * Math.cos(a), -2.62 + 1.4 * Math.sin(a)]);
  }
  profile.push([84, -1.22], [0, -1.22]);
  const basalt = new T.Mesh(
    new T.LatheGeometry(
      profile.map(([r, y]) => new T.Vector2(r, y)),
      256
    ),
    new T.MeshStandardMaterial({
      name: "Basalt",
      color: 0x354051,
      roughness: 0.52,
      metalness: 0.26,
    })
  );
  basalt.name = "Basalt turntable";
  basalt.position.x = -9;
  scene.add(basalt);
  scene.background = new T.Color(0x020306);
  for (const [name, x, y, z, w, h, i, c] of [
    ["Axle", -200, 78, -52, 29, 90, 9, 0xfafcff],
    ["Long key", -40, 190, -144, 243, 82, 10, 0xfff3e4],
    ["Shoulder", 161, 166, 62, 49, 170, 19, 0xc7ddff],
    ["Sapphire", -78, 111, 215, 198, 28, 26, 0x9dccff],
    ["Warm rim", -181, 124, -110, 43, 76, 8.2, 0xffdbbc],
    ["Front strip", 116, 101, -181, 158, 23, 15, 0xffffff],
    ["Grip", -196, 92, 20, 108, 18, 7.1, 0xd3eaff],
  ]) {
    // Preserve angular size while keeping the complete panels outside the orbit.
    const reach = 2.15;
    const light = new T.RectAreaLight(c, i, w * reach, h * reach);
    light.name = name;
    light.position.set((x + 6) * reach - 6, (y - 20) * reach + 20, z * reach);
    light.lookAt(-6, 20, 0);
    scene.add(light);
  }
}
export function product(T, meshes) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(24, 16 / 9, 1, 4000);
  const mats = finishes(T),
    white = new T.MeshStandardMaterial({
      name: "Porcelain",
      color: 0xe5e5e1,
      roughness: 0.53,
      side: T.DoubleSide,
    });
  const model = new T.Group();
  model.name = "MX Master 3S";
  scene.add(model);
  const names = [
    "Left button",
    "Left lip",
    "Left return",
    "Left liner",
    "Right button",
    "Right lip",
    "Right return",
    "Right liner",
    "Bridge",
    "Grip",
    "Reveal",
    "Thumb rim",
    "Thumb base",
  ];
  for (const [j, { m, p, n, i, u }] of meshes.entries()) {
    const g = new T.BufferGeometry();
    for (const [key, a, size] of [
      ["position", p, 3],
      ["normal", n, 3],
      ["uv", u, 2],
    ])
      if (a) g.setAttribute(key, new T.BufferAttribute(a, size));
    g.setIndex(new T.BufferAttribute(i, 1));
    if (!mats[m]) throw Error("Unknown finish " + m);
    const mesh = new T.Mesh(g, mats[m]);
    mesh.name = names[j] || m + " " + j;
    model.add(mesh);
  }
  stage(T, scene);
  scenes.set(scene, {
    model,
    white,
    materials: model.children.map((o) => o.material),
  });
  frame({ scene, camera, state: {} });
  return { scene, camera };
}
export async function setup({ THREE, load, signal, progress }) {
  if (!load?.usdBrep)
    throw Error("This sketch needs the MuTracer web viewer with USD BRep.");
  await progress?.(0, "Loading CAD tools");
  const { meshes } = await generate(await load.usdBrep(), signal, false, progress);
  await progress?.(0.96, "Assembling the mouse");
  const result = product(THREE, meshes);
  await progress?.(1, "Mouse ready");
  return result;
}
export function cameraAt(
  camera,
  angle,
  elevation,
  distance,
  x = -8,
  y = 20,
  z = 0
) {
  const r = distance * Math.cos(elevation);
  camera.position.set(
    x - Math.sin(angle) * r,
    y + Math.sin(elevation) * distance,
    z - Math.cos(angle) * r
  );
  camera.lookAt(x, y, z);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
export function frame({ scene, camera, state }) {
  const { model, white, materials } = scenes.get(scene);
  model.children.forEach(
    (o, j) =>
      (o.material =
        state.finish === 1 && materials[j].name !== "seal"
          ? white
          : materials[j])
  );
  const views = [
    [1.07, 0.41, 231, -8, 19, 0],
    [1.57, 0.25, 236],
    [0.87, 0.5, 139, -12, 30, -14],
    [-2.49, 0.61, 273],
    [0.02, 1.53, 399],
  ];
  cameraAt(camera, ...views[state.view || 0]);
}

// One turn per unit. All passes use the same path, including the overlaps.
export function turntable(camera, turns) {
  const cycle = 2 * Math.PI * turns;
  const phase = cycle - 0.19 * Math.sin(cycle);
  const elev = 0.54 + 0.305 * Math.sin(phase * 2 - 0.342);
  const az = 1.03 - phase;
  const axial = Math.cos(az) ** 2;
  const distance = 233 + 40 * axial + 147 * (elev - 0.41);
  cameraAt(
    camera,
    az,
    elev,
    distance,
    -8,
    18 - 4 * axial + 1.5 * Math.cos(az),
    0
  );
}
