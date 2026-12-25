// Essence · centimetres
export const output = {
  size: [1280, 720],
  spp: 256,
  denoise: 'oidn',
  render: { bounces: 16, caustics: { lightTracing: true } },
  display: { toneMapping: 'agx', toneMappingExposure: 0.8, agxContrast: 1.3 },
}
export const ui = { layout: 'bar', theme: 'dark', accent: '#dd994b' }
const choice = (label, options) => ({ type: 'choice', label, options, default: options[0] })
export const controls = {
  level: choice('Fill', ['75%', '30%', '55%', '90%']),
  tint: choice('Essence', ['Amber', 'Rose', 'Jade']),
  cap: choice('Stopper', ['Garnet', 'Onyx', 'Gold']),
  ribs: choice('Flutes', ['24', '16', '8', 'Smooth']),
  sun: { type: 'number', label: 'Sun °', min: -15, max: 45, step: 1, default: 38 },
}
const { sin, cos, PI } = Math
export function frame({ scene, state: s }) {
  const get = (n) => scene.getObjectByName(n)
  for (let i = 0; i < 4; i++) {
    get('Crystal ' + i).visible = i === s.ribs
    const fill = get('Parfum ' + i)
    fill.visible = i === s.level
    fill.material.attenuationColor.set([0xffdf07, 0xff5674, 0x42d7b2][s.tint])
  }
  for (let i = 0; i < 3; i++) get('Stopper ' + i).visible = i === s.cap
  const a = (s.sun * PI) / 180
  get('Rim')
    .position.set(-cos(a - 0.51), 0.475, sin(a - 0.51))
    .multiplyScalar(35)
    .add(get('Rim').target.position)
  get('Sun').position.set(-cos(a), 0.88, sin(a)).normalize().multiplyScalar(48)
}
// Sweep a rounded rectangle. Flutes follow the four corner arcs.
function vessel(T, x, z, r, lo, hi, b, t, count = 0, inside = false, liquid = false) {
  const p = [],
    idx = [],
    N = 72,
    steps = count ? 60 : 1,
    M = 4 * (N + 1) + 2 * (steps - 1)
  function ring(y, d, w = 1, scale = 1) {
    const start = p.length
    for (let q = 0; q < 4; q++) {
      for (let i = 0; i <= N; i++) {
        const a = ((q + i / N) * PI) / 2
        const radius = r - d + w * 0.089 * (Math.sqrt(1.04 - cos(((i / N) * count * PI) / 2)) - 0.2)
        p.push(
          (q === 0 || q === 3 ? 1 : -1) * (x - r) + radius * cos(a),
          y,
          (q < 2 ? 1 : -1) * (z - r) + radius * sin(a)
        )
      }
      // Three shallow cylindrical facets across each side split the transmitted beam.
      if (q % 2 === 1) {
        const sign = q === 1 ? -1 : 1
        for (let j = 1; j < steps; j++) {
          const zSide = (z - r) * ((2 * j) / steps - 1)
          const half = (z - r) / 3
          const local = zSide - 2 * half * Math.round(zSide / (2 * half))
          p.push(
            sign *
              (x -
                d +
                w * ((half ** 2 - local ** 2) / 11 + 0.058 * Math.min(2 * half, z - r - Math.abs(zSide)))),
            y,
            sign * zSide
          )
        }
      }
    }
    if (scale !== 1)
      for (let k = start; k < p.length; k += 3) {
        p[k] *= scale
        p[k + 2] *= scale
      }
  }
  // Molded recess leaves a flat perimeter in contact with the plinth.
  const punt = inside || liquid ? 0 : 0.18
  if (punt) {
    for (let j = 1; j <= 16; j++) {
      const u = j / 16
      ring(lo + punt * cos((u * PI) / 2) ** 2, b + 0.015, 0, 0.85 * u)
    }
  }
  ring(lo, b + 0.015, 0)
  for (let i = 0; i <= 12; i++) {
    const a = (i * PI) / 24
    ring(lo + b * (1 - cos(a)), b * (1 - sin(a)), sin(a) ** 1.5)
  }
  if (liquid) {
    ring(hi, 0)
    ring(hi - 0.04, 0.016)
    ring(hi - 0.055, 0.055)
    ring(hi - 0.055, 0.105)
  } else {
    for (let i = 0; i <= 12; i++) {
      const a = (i * PI) / 24
      ring(hi - t * (1 - sin(a)), t * (1 - cos(a)), cos(a) ** 1.5)
    }
    ring(hi, t + 0.015, 0)
  }
  const last = p.length / 3 - M
  for (let i = 0; i < M; i++) {
    const j = (i + 1) % M
    for (let k = 0; k < last; k += M) idx.push(k + i, k + i + M, k + j, k + j, k + i + M, k + j + M)
    idx.push(last + M, i, j, last + M + 1, last + j, last + i)
  }
  p.push(0, lo + punt, 0, 0, liquid ? hi - 0.055 : hi, 0)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setIndex(inside ? idx.reverse() : idx)
  g.computeVertexNormals()
  return g
}
export async function setup({ THREE: T, rng, progress }) {
  await progress?.(0, 'Shaping glass bottle')
  const scene = new T.Scene()
  scene.background = new T.Color(0x09080a)
  const camera = new T.PerspectiveCamera(13.6, 16 / 9, 0.05, 200)
  camera.position.set(3.2, 11.3, 46)
  camera.lookAt(3.2, 5.02, 0)
  const mat = (color, roughness = 0.6, opts = {}) => new T.MeshPhysicalMaterial({ color, roughness, ...opts })
  const clear = (ior, attenuationColor = 0xffffff, attenuationDistance = 5) =>
    mat(0xffffff, 0.002, { ior, transmission: 1, thickness: 1, attenuationColor, attenuationDistance })
  const glass = clear(1.52),
    juice = clear(1.37, 0xffdf07, 1.75),
    gold = mat(0xffc461, 0.097, { metalness: 1 })
  function add(name, g, m, x = 0, y = 0, z = 0, parent = scene) {
    const o = new T.Mesh(g, m)
    o.name = name
    o.position.set(x, y, z)
    parent.add(o)
    return o
  }
  const body = new T.Group()
  body.rotation.y = 0.215
  body.position.y = 1.35
  scene.add(body)
  const part = (n, g, m, y = 0) => add(n, g, m, 0, y, 0, body)
  ;[24, 16, 8, 0].forEach((n, i) =>
    part('Crystal ' + i, vessel(T, 2.56, 1.62, 1.25, 0, 5.68, 0.94, 0.91, n), glass)
  )
  part('Cavity', vessel(T, 2.02, 1.08, 0.76, 1.1, 5.34, 0.58, 0.54, 0, true), glass)
  // Separate the two dielectric boundaries to avoid coincident intersections.
  ;[0.75, 0.3, 0.55, 0.9].forEach((f, i) =>
    part('Parfum ' + i, vessel(T, 2.01, 1.07, 0.75, 1.11, 1.11 + 4.18 * f, 0.57, 0, 0, false, true), juice)
  )
  const path = new T.CubicBezierCurve3(
    ...[
      [0, 5.1, 0],
      [0, 3.2, 0],
      [-0.45, 2.2, 0],
      [-1.15, 1.19, 0],
    ].map((a) => new T.Vector3(...a))
  )
  part('Dip tube', new T.TubeGeometry(path, 48, 0.041, 20), clear(1.44))
  function turn(name, profile, m) {
    part(
      name,
      new T.LatheGeometry(
        profile.map((a) => new T.Vector2(...a)),
        144
      ),
      m
    )
  }
  turn(
    'Ferrule',
    [
      [0, 5.68],
      [0.84, 5.68],
      [0.89, 5.72],
      [0.89, 5.76],
      [0.86, 5.78],
      [0.86, 5.81],
      [0.89, 5.83],
      [0.89, 6.28],
      [0.85, 6.32],
      [0, 6.32],
    ],
    gold
  )
  turn(
    'Valve',
    [
      [0, 4.93],
      [0.085, 4.93],
      [0.085, 5.18],
      [0.16, 5.2],
      [0.16, 5.33],
      [0, 5.33],
    ],
    gold
  )
  await progress?.(0.18, 'Fitting stopper')
  const profile = [new T.Vector2(0, -1.119), new T.Vector2(0.79, -1.119)]
  for (let i = 96; i >= 0; i--) {
    const a = (2.5 * i) / 96
    profile.push(new T.Vector2(1.39 * sin(a), 1.39 * cos(a)))
  }
  const orb = new T.LatheGeometry(profile, 144)
  ;[clear(1.51, 0xba0014, 1.14), mat(0x180e14, 0.09), gold].forEach((m, i) =>
    part('Stopper ' + i, orb, m, 7.44)
  )
  await progress?.(0.25, 'Carving travertine')
  add('Plinth', ...await travertine(T, rng, progress), -0.68, 0.675, -0.2).rotation.y = -0.325
  await progress?.(0.96, 'Lighting the studio')
  add('Table', new T.PlaneGeometry(80, 80), mat(0xc99870)).rotation.x = -PI / 2
  add('Wall', new T.PlaneGeometry(90, 50), mat(0xffefcf), 0, 10, -21)
  const sun = new T.SpotLight(0xffead3, 9 * 48 ** 2, 0, 0.54, 0.42)
  sun.name = 'Sun'
  sun.userData.mutracerRadius = 0.038
  scene.add(sun)
  // A narrow grazing light travels through the fluted sides toward the tabletop.
  const rim = new T.SpotLight(0xffdf47, 465 * 35 ** 2, 0, 0.046, 0.4)
  rim.name = 'Rim'
  rim.userData.mutracerRadius = 0.008
  rim.target.position.set(0, 3.67, 0)
  scene.add(rim, rim.target)
  const box = new T.RectAreaLight(0xfff4e8, 35, 2.8, 4)
  box.position.set(-9, 14, 6)
  box.lookAt(0, 4, 0)
  scene.add(box)
  const flag = add('Flag', new T.BoxGeometry(22, 12, 0.15), mat(0x29231d), -18.4, 32.4, 11)
  flag.rotation.z = -0.52
  const edge = new T.RectAreaLight(0xffecd5, 32, 0.35, 7)
  edge.position.set(7, 5, 3)
  edge.lookAt(0, 4, 0)
  scene.add(edge)
  const card = new T.RectAreaLight(0xfff4d9, 3, 6, 10)
  card.position.set(-10, 6, 14)
  card.lookAt(0, 5, 0)
  scene.add(card)
  await progress?.(1, 'Studio ready')
  return { scene, camera }
}

async function travertine(T, rng, progress) {
  // Top and edges share a cut from a porous slab. Cluster the voids in beds.
  const size = 768
  const height = new Float32Array(size * size)
  const pixels = new Uint8ClampedArray(size * size * 4)
  const normals = new Uint8Array(pixels.length)
  const grid = Float32Array.from({ length: 65536 }, () => rng() - 0.5)
  function noise(x, y) {
    const u = Math.floor(x),
      v = Math.floor(y)
    const i = u + v * 256,
      a = x - u,
      b = y - v
    return (
      (1 - b) * ((1 - a) * grid[i & 65535] + a * grid[(i + 1) & 65535]) +
      b * ((1 - a) * grid[(i + 256) & 65535] + a * grid[(i + 257) & 65535])
    )
  }
  function voidAt(x, y, r) {
    const ry = r * (0.45 + 0.52 * rng())
    for (let v = Math.max(0, Math.floor(y - ry)); v < Math.min(size, y + ry); v++) {
      for (let u = Math.max(0, Math.floor(x - r)); u < Math.min(size, x + r); u++) {
        const d = ((u - x) / r) ** 2 + ((v - y) / ry) ** 2 + 0.46 * noise(u * 0.37, v * 0.37) + 0.17 * rng()
        if (d < 1)
          height[v * size + u] = Math.max(height[v * size + u], Math.min(5, r * 0.65) * Math.sqrt(1 - d))
      }
    }
  }
  for (let i = 0; i < 4700; i++) {
    const x = rng() * size,
      y = rng() * size
    const bed = noise(x * 0.006, y * 0.032)
    const r = (0.65 + 10 * rng() ** 6) * (0.84 + bed)
    voidAt(x, y, r)
    for (let j = 0; j < r; j++)
      voidAt(x + r * (rng() - 0.5) * 4, y + r * (rng() - 0.5) * 1.6, r * (0.06 + 0.4 * rng()))
  }
  for (let i = 0; i < height.length; i++) {
    const x = i % size,
      y = Math.floor(i / size)
    const s = y + 9 * noise(x * 0.008, y * 0.014) + 4 * noise(x * 0.05, y * 0.05)
    const vein = noise(x * 0.012, s * 0.07)
    const grain = noise(x * 0.18, y * 0.2)
    const k = 0.95 + 0.21 * vein + 0.13 * grain + 0.13 * (rng() - 0.5) + 0.18 * noise(x * 0.011, s * 0.018)
    const shade = k * (1 - 0.52 * (1 - Math.exp(-height[i] * 0.55)))
    pixels[4 * i] = 214 * shade
    pixels[4 * i + 1] = 167 * shade
    pixels[4 * i + 2] = 127 * shade
    pixels[4 * i + 3] = 255
    height[i] += grain * 0.44 + vein * 0.55 + 0.26 * rng()
  }
  await progress?.(0.67, 'Texturing stone')
  for (let i = 0; i < height.length; i++) {
    const dx = height[(i + 1) % height.length] - height[i],
      dy = height[(i + size) % height.length] - height[i]
    const scale = 127 / Math.hypot(dx, dy, 1)
    normals[4 * i] = 128 + scale * dx
    normals[4 * i + 1] = 128 + scale * dy
    normals[4 * i + 2] = 128 + scale
    normals[4 * i + 3] = 255
  }
  function texture(data) {
    const t = new T.DataTexture(data, size, size)
    t.needsUpdate = true
    return t
  }
  const map = texture(new Uint8Array(pixels.buffer))
  map.colorSpace = T.SRGBColorSpace
  await progress?.(0.8, 'Shaping plinth')
  const g = new T.BoxGeometry(6.98, 1.35, 5.62, 168, 36, 136)
  const p = g.attributes.position,
    uv = g.attributes.uv
  const limit = new T.Vector3(3.42, 0.605, 2.74)
  const min = limit.clone().negate()
  const v = new T.Vector3(),
    c = v.clone()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    c.copy(v).clamp(min, limit)
    const side = Math.abs(g.attributes.normal.getY(i)) < 0.5
    const u = uv.getX(i) * 0.998,
      w = side ? 0.78 + 0.196 * uv.getY(i) : 0.77 * uv.getY(i)
    uv.setXY(i, u, w)
    const pit = height[Math.floor(w * size) * size + Math.floor(u * size)]
    const edge = Math.max(0, Math.min(1, (v.distanceTo(c) - 0.07) * 37))
    const chip = Math.max(0, noise(13 * v.x + 9 * v.y, 16 * v.z + 19 * v.y) - 0.15)
    const erosion = edge * Math.min(0.061, chip * 0.22 + 0.014) + (1 - edge) * Math.max(0, pit - 0.32) * 0.008
    v.sub(c)
      .setLength(0.07 - erosion)
      .add(c)
    p.setXYZ(i, v.x, v.y, v.z)
  }
  g.computeVertexNormals()
  return [g, new T.MeshStandardMaterial({ map, normalMap: texture(normals), roughness: 0.78 })]
}
