// Moonlit Grove · 月夜菌林 · Y up, metres (local modelling coordinates in cm)
export const output = {
  size: [1600, 900],
  spp: 256,
  denoise: 'oidn',
  render: { bounces: 8 },
  display: {
    toneMapping: 'agx',
    toneMappingExposure: 1,
    agxContrast: 1.23,
    saturation: 1.14,
    vignette: 0.22,
    bloomIntensity: 0.055,
    bloomThreshold: 1.5,
    bloomRadius: 0.26,
  },
}

const moods = [
  { name: 'Night', sky: 0x152437, fill: null, key: null, mist: [0.66, 0.8, 0.94], density: 0.91, glow: 1 },
  { name: 'Dusk', sky: 0x351f48, fill: [0x959dda, 0.96], key: [0xffa5a5, 0.88], mist: [0.84, 0.77, 0.94], density: 1.12, glow: 1.15 },
  { name: 'Jade', sky: 0x08242a, fill: [0x83b7d3, 0.92], key: [0x9ee6ce, 0.83], mist: [0.75, 0.94, 0.89], density: 1.35, glow: 0.82 },
  { name: 'Dawn', sky: 0x9b6854, fill: [0xadcfff, 1.68], key: [0xffba66, 2.1], mist: [0.99, 0.85, 0.63], density: 1.23, glow: 0.35 },
]
const slider = { type: 'number', min: 0, max: 2, step: 0.05, default: 1, transition: { duration: 0.4, ease: 'inOutSine' } }
export const controls = {
  mood: { type: 'choice', label: 'Mood', options: moods.map(m => m.name), default: moods[0].name },
  fireflies: { ...slider, label: 'Fireflies', icon: 'sparkles' },
  mist: { ...slider, label: 'Mist', icon: 'wind' },
}
export const ui = { layout: 'card', theme: 'dark', accent: '#ffb675' }
const rigs = new WeakMap()

const { PI, sin, cos, exp, sqrt, pow, abs, max, min } = Math
const tau = 2 * PI
const clamp = (t) => min(1, max(t, 0))
const smooth = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t))
const cm = 0.01

export async function setup({ THREE: T, rng, load, progress }) {
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(22.2, 16 / 9, 0.001, 15)
  camera.position.set(0, -0.042, 0.27)
  camera.lookAt(0, 0.03, 0)
  camera.userData.mutracerLens = { focusDistance: 0.248, fStop: 15.5, sensorHeight: 24 }
  scene.background = new T.Color(moods[0].sky)
  const root = new T.Group()
  root.name = 'Moonlit grove'
  root.scale.setScalar(cm)
  scene.add(root)
  const V = (x, y, z) => new T.Vector3(x, y, z)
  const rand = (a, b) => a + rng() * (b - a)
  const mat = (color, roughness = 0.6, props) => new T.MeshStandardMaterial({ color, roughness, ...props })
  function add(parent, name, geometry, material, x = 0, y = 0, z = 0) {
    const mesh = new T.Mesh(geometry, material)
    mesh.name = name
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  const sphere = new T.SphereGeometry(1, 24, 16)
  function oval(parent, name, material, p, x, y, z) {
    const o = add(parent, name, sphere, material, ...p)
    o.scale.set(x, y, z)
    return o
  }
  function surface(vertices, indices) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    g.setIndex(indices)
    g.computeVertexNormals()
    return g
  }

  // Follow the skin from the crown, around the lip, down the gills and into
  // the stipe. Each ring shares vertices with the next, including at the seam.
  function mushroom(name, x, y, z, scale, lean, capHeight, tilt, phase, count = 60) {
    const n = count * 12,
      vertices = [],
      indices = []
    const steps = count > 80 ? 86 : 40
    const section = new T.CatmullRomCurve3(
      [
        [0, 0.79],
        [0.135, 0.76],
        [0.273, 0.687],
        [0.49, 0.46],
        [0.75, 0.224],
        [0.91, 0.132],
        [0.976, 0.07],
        [1, 0.018],
        [0.993, 0.001],
        [0.974, 0.025],
        [0.906, 0.079],
        [0.75, 0.135],
        [0.49, 0.147],
        [0.29, 0.148],
        [0.165, 0.061],
        [0.13, -0.01],
        [0.122, -0.2],
        [0.138, -0.42],
        [0.173, -0.603],
        [0.196, -0.71],
        [0, -0.73],
      ].map(([r, h]) => V(r, h, 0))
    )
    let last = 0
    const rows = [...Array(2 * steps + 1)].map((_, j) =>
      j < steps ? (j * 8) / steps : 8 + (12 * (j - steps)) / steps
    )
    for (const t of rows) {
      const { x: r, y: h } = section.getPoint(t / 20)
      const offset = vertices.length / 3
      const pole = t === 0 || t === 20
      const stem = smooth((t - 13) / 3)
      const foot = clamp(-h / 0.7)
      for (let i = 0; i < (pole ? 1 : n); i++) {
        const a = (tau * i) / n,
          b = a + phase
        const v = a + 0.117 * (1 - r) + 0.013 * sin(4 * b + 3 * r) + 0.011 * sin(9 * b - 2 * r) + 0.002 * sin(19 * b)
        const grooves = cos(count * v)
        const fibre = 0.5 * sin(2 * count * v + 2 * sin(43 * b)) + sin(125 * b + r) * 0.4 + 0.3 * sin(311 * b)
        const wave = 0.027 * sin(3 * b) + 0.015 * cos(5 * b + 1) + 0.008 * sin(10 * b) + 0.004 * sin(21 * b)
        const wall = smooth((t - 8) / 1.8) * smooth((16 - t) / 2)
        const blade = pow(0.5 + 0.5 * grooves, 3) * (0.83 + 0.17 * sin(0.5 * count * v + 1.5))
        const lamella = wall * (blade - 0.23) * 0.081
        const grain = (0.0024 * fibre + 0.00135 * grooves + rand(-0.001, 0.001)) * min(1, 7 * r)
        const radius =
          r *
            (1 +
              0.038 * sin(3 * b + 1) +
              0.025 * cos(5 * b) +
              0.008 * sin(13 * b) +
              0.003 * cos(29 * b) +
              0.001 * sin(77 * b)) +
          grain * (1 - wall) +
          lamella * smooth((t - 12) / 3)
        const lift = (1 - stem) * r * (tilt * sin(a) + 0.04 * cos(a) + 0.058 * sin(2 * a) + r * wave)
        const height = h * (h < 0 ? 1 : capHeight) + lift - lamella + grain * (t < 8 ? 1 : 0.18)
        vertices.push(
          radius * cos(a) - lean * foot ** 1.23 + 0.014 * sin(foot * 6),
          height,
          radius * sin(a) + 0.08 * foot
        )
      }
      if (t > 0)
        for (let i = 0; i < n; i++) {
          const k = (i + 1) % n
          if (last === 0) indices.push(0, offset + k, offset + i)
          else if (pole) indices.push(last + i, last + k, offset)
          else indices.push(last + i, last + k, offset + i, last + k, offset + k, offset + i)
        }
      last = offset
    }
    const milk = mat(0xf7e8d9, 0.548)
    milk.userData.mutracerOpenPBR = {
      subsurfaceWeight: 0.77,
      subsurfaceColor: [0.98, 0.91, 0.83],
      subsurfaceRadius: 0.00118 * scale,
      subsurfaceRadiusScale: [1, 0.52, 0.34],
    }
    add(root, name, surface(vertices, indices), milk, x, y, z).scale.setScalar(scale)
  }

  mushroom('Parasol', 1.42, 3.36, 0, 6.04, 0.32, 1.025, -0.021, 0.1, 96)
  mushroom('Left cluster', -7.52, 3.14, -3.1, 2.96, 0.02, 1.07, -0.025, 1.3)
  mushroom('Button', -2.85, 0.25, 1.88, 1.22, 0.31, 1.14, -0.11, 3)
  mushroom('Silver bonnet', -8.05, 1.24, 0.94, 1.54, 0.18, 1.3, -0.01, 4)
  mushroom('Distant bonnet', 2.35, 1.08, -6, 1.57, -0.1, 1, -0.02, 2)
  await progress?.(0.3, 'Opening caps')

  // Batch the fine geometry by material rather than creating a node per leaf.
  function batch(name, material) {
    const vertices = [],
      indices = []
    function point(p) {
      vertices.push(p.x, p.y, p.z)
      return vertices.length / 3 - 1
    }
    function tube(path, radius, sides = 6, rough = 0) {
      let axis = V(0, 0, 1)
      const phase = tau * rng()
      for (let j = 0; j < path.length; j++) {
        const tangent = path[min(path.length - 1, j + 1)]
          .clone()
          .sub(path[max(0, j - 1)])
          .normalize()
        if (abs(axis.dot(tangent)) > 0.99) axis = V(1, 0, 0)
        const across = V().crossVectors(tangent, axis).normalize()
        axis = V().crossVectors(across, tangent).normalize()
        const t = j / (path.length - 1),
          r = typeof radius === 'number' ? radius : radius(t)
        const first = vertices.length / 3
        for (let i = 0; i < sides; i++) {
          const a = (tau * i) / sides
          const w = r * (1 + rough * (sin(a * 5 + phase + t * 3) + 0.5 * sin(9 * a - t * 4) + rand(-0.6, 0.6)))
          point(
            path[j]
              .clone()
              .addScaledVector(axis, w * cos(a))
              .addScaledVector(across, w * sin(a))
          )
          if (j === 0) continue
          const u = first + i,
            v = first + ((i + 1) % sides)
          indices.push(u - sides, v - sides, u, u, v - sides, v)
        }
      }
    }
    function blade(base, direction, width, bend = V()) {
      const mid = base.clone().addScaledVector(direction, 0.55)
      const i = point(base)
      point(mid.clone().sub(width))
      point(mid.clone().addScaledVector(bend, -0.28))
      point(mid.add(width))
      point(base.clone().add(direction).add(bend))
      indices.push(i, i + 1, i + 2, i, i + 2, i + 3, i + 1, i + 4, i + 2, i + 2, i + 4, i + 3)
    }
    function flush() {
      if (vertices.length) add(root, name, surface(vertices, indices), material)
      vertices.length = indices.length = 0
    }
    return { point, indices, tube, blade, flush }
  }
  const seq = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n, i))
  const branch = batch('Old growth', mat(0x241c17, 0.87))
  const leaves = batch('Canopy', mat(0x15271a, 0.65, { side: T.DoubleSide }))
  function wood(start, end, r, depth) {
    const delta = end.clone().sub(start)
    const bend = V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(0.13 * delta.length())
    const path = seq(9, (t) =>
      start
        .clone()
        .addScaledVector(delta, t)
        .addScaledVector(bend, sin(PI * t))
        .addScaledVector(V(rand(-1, 1), rand(-1, 1), rand(-1, 1)), r * 0.22 * sin(PI * t))
    )
    branch.tube(path, (t) => r * (1 - 0.95 * t + 0.25 * exp(-25 * t)), depth ? 10 : 5, 0.18)
    if (!depth) {
      for (let j = 0; j < 13; j++) {
        const p = path[4 + Math.floor(rng() * 6)]
        const shoot = V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(0.68 + r)
        const side = V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize()
        const width = V().crossVectors(side, shoot).normalize()
        leaves.blade(p, shoot, width.clone().multiplyScalar(0.028))
        for (let k = 1; k <= 5; k++) {
          const bud = p.clone().addScaledVector(shoot, k / 5)
          const direction = shoot
            .clone()
            .multiplyScalar(0.33)
            .addScaledVector(side, k % 2 ? 0.44 : -0.44)
          leaves.blade(bud, direction, width.clone().multiplyScalar(0.122), V(0, -0.12, 0))
        }
      }
      return
    }
    for (let j = 0; j < 4; j++) {
      const p = path[3 + j * 2]
      const fork = V(rand(0.24, 0.57) * (j % 2 ? -1 : 1), rand(0.05, 0.48), rand(-0.25, 0.25))
      wood(p, p.clone().addScaledVector(fork, delta.length()), r * rand(0.22, 0.41), depth - 1)
    }
  }
  for (const [depth, xs] of [
    [58, [-0.83, -0.48, -0.19, 0.24, 1.28]],
    [98, [-1, -0.65, -0.27, 0.12, 0.41, 1.32]],
    [162, [-1, -0.75, -0.4, -0.22, 0.27, 0.7, 1.06]],
    [240, [-1, -0.8, -0.54, -0.29, 0.09, 0.44, 0.61, 1]],
  ]) {
    for (const x of xs) {
      const d = depth * rand(0.88, 1.09)
      const p = V(x * d * 0.342, -d * 0.15, 27 - d)
      const end = V(p.x + d * rand(-0.12, 0.12), d * rand(0.48, 0.75), p.z + rand(-4, 4))
      wood(p, end, d * rand(0.035, 0.079), 2)
    }
  }
  branch.flush()
  leaves.flush()
  const moon = mat(0xffffff, 1, { emissive: 0xb1d1ff, emissiveIntensity: 4.8 })
  oval(root, 'Full moon', moon, [13.76, 15.98, -18], 0.7, 0.7, 0.7)
  await progress?.(0.48, 'Growing trees')

  const pick = (list) => list[Math.floor(list.length * rng())]
  const bark = [0x150e0b, 0x382219, 0x17100d, 0x553525, 0x251711].map((c, i) =>
    batch('Split heartwood ' + (i + 1), mat(c, rand(0.29, 0.5), { side: T.DoubleSide }))
  )
  // Shallow longitudinal checks follow the same warped grain across each
  // sliver. Larger changes of slope are reserved for the crown of the log.
  const grain = (x, z) => z - 0.247 * x + 0.047 * sin(1.4 * x + z) + 0.019 * sin(3.7 * x - 2.1 * z)
  function ground(x, z) {
    const g = grain(x, z)
    const ridge = 0.137 * sin(6 * g + sin(0.9 * x)) + 0.054 * sin(19 * g - 1.7 * x) + 0.027 * sin(56 * g + sin(x * 7))
    const shoulder = 0.16 * sin(x * 1.3 - 0.4 * z) + 0.12 * cos(3.4 * x + z)
    return (
      -0.41 -
      0.164 * x -
      0.136 * max(0, z + 0.42) ** 2 -
      0.031 * min(0, z + 1) ** 2 +
      shoulder * (1 - 0.75 * smooth((z - 1) / 1.6)) +
      ridge +
      0.35 * exp(-((x + 3.26) ** 2 + (z - 1.86) ** 2) * 3)
    )
  }
  function bank(b, x0, x1, z0, z1, height, n, m) {
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= n; i++) {
        const x = x0 + ((x1 - x0) * i) / n,
          z = z0 + ((z1 - z0) * j) / m
        const k = b.point(V(x, height(x, z), z))
        if (i && j) b.indices.push(k - n - 2, k - 1, k, k - n - 2, k, k - n - 1)
      }
  }
  bank(bark[0], -13, 13, -5.7, 5, ground, 294, 202)
  bank(bark[0], -14, 14, -14, -5.5, (x, z) => -0.13 + 0.2 * sin(x) - 0.13 * (z + 7) ** 2, 80, 24)
  for (let j = 0; j < 3000; j++) {
    const x = rand(-11, 6),
      z = rand(0.82, 4.76),
      len = rand(0.34, 2.69)
    const w = 0.005 + 0.056 * rng() ** 3,
      twist = rand(-0.14, 0.14)
    const b = pick(bark),
      lift = rand(0.002, 0.082)
    for (let i = 0; i <= 14; i++) {
      const t = i / 14,
        u = x + len * t
      const v = z + twist * t + grain(x, z) - grain(u, z) + rand(-0.01, 0.01)
      const a = w * (0.08 + sin(PI * t) ** 0.55)
      const h = ground(u, v) + lift + rand(-0.026, 0.026)
      const k = b.point(V(u, h + a * 0.74, v - a))
      b.point(V(u, h + a * 0.44 + rand(0, 0.034), v))
      b.point(V(u, h - a * 1.13, v + a))
      if (i) b.indices.push(k - 3, k - 2, k, k, k - 2, k + 1, k - 2, k - 1, k + 1, k + 1, k - 1, k + 2)
    }
  }
  for (const b of bark) b.flush()
  await progress?.(0.56, 'Carving bark')
  const dew = []
  const moss = [0x5e7928, 0x8b9f35, 0xbab751, 0x3a521b, 0x6f8a26].map((color, i) =>
    batch('Haircap moss ' + (i + 1), mat(color, 0.42, { side: T.DoubleSide }))
  )
  const straw = batch('Moss stems', mat(0x60611e, 0.61, { side: T.DoubleSide }))
  const capsules = batch('Ripening sporophytes', mat(0x825126, 0.37))
  // Each tuft opens from a darker stem into a crown of pointed leaves.
  function shoot(base, h, dir) {
    const phase = rand(0, tau),
      m = pick(moss)
    const tip = base.clone().addScaledVector(dir, h)
    const across = V(cos(phase), 0, sin(phase))
    straw.blade(base, dir.clone().multiplyScalar(h), across.multiplyScalar(h * 0.032))
    for (let i = 0; i < 11; i++) {
      const phi = phase + i * 2.4
      const t = i / 11,
        len = h * rand(0.33, 0.6)
      const lateral = V(cos(phi), rand(-0.1, 0.35), sin(phi))
      const start = base.clone().addScaledVector(dir, h * (0.08 + t * 0.74))
      const off = lateral.multiplyScalar(len * (1.06 - 0.55 * t)).addScaledVector(dir, len * (0.47 + 0.36 * t))
      const blade = i < 4 ? moss[3] : m
      blade.blade(start, off, V(-sin(phi), 0, cos(phi)).multiplyScalar(len * 0.109), V(0, -0.094 * h, 0))
    }
    if (rng() < 0.076) dew.push([tip, rand(0.012, 0.038)])
  }
  function capsule(p, rise) {
    const tip = p.clone().add(V(rand(-0.19, 0.19), rise, rand(-0.26, 0.26)))
    const side = rand(-0.12, 0.12)
    const path = seq(5, (t) =>
      p
        .clone()
        .lerp(tip, t)
        .add(V(side * sin(PI * t), 0, 0.06 * sin(t * PI)))
    )
    straw.tube(path, 0.008, 4)
    const cap = V(rand(-0.07, 0.07), 0.077, 0.033)
    capsules.tube(
      seq(4, (t) => tip.clone().addScaledVector(cap, t)),
      (t) => 0.009 + 0.024 * sin(PI * t),
      6
    )
    if (rng() < 0.35) dew.push([tip.clone().add(V(0.018, -0.038, 0.018)), rand(0.032, 0.078)])
  }
  for (let i = 0; i < 7600; i++) {
    const x = rand(-10, 9),
      z = rand(-2.4, 0.76)
    const p = V(x, ground(x, z) - 0.01, z)
    const h = rand(0.18, 0.42) * (0.91 + 0.24 * sin(2 * x + 5 * z))
    shoot(p, h, V(rand(-0.4, 0.4), 1, rand(-0.3, 0.48)))
    if (rng() < 0.017) capsule(p, rand(0.48, 0.94))
  }
  await progress?.(0.77, 'Growing moss')
  const fronds = [0x4d7316, 0x62801b, 0x304d0d].map((color, i) =>
    batch('Bracken ' + (i + 1), mat(color, 0.32, { side: T.DoubleSide }))
  )
  const stalks = batch('Rachis', mat(0x6b7917, 0.37))
  function unfurl(x, z, h, s) {
    const base = V(x, ground(x, z) - 0.08, z)
    const arch = seq(14, (t) => base.clone().add(V(s * h * 0.24 * t * t, h * t, 0.14 * t)))
    const start = arch.at(-1)
    const coil = seq(55, (t) => {
      const a = 2.72 * PI * t
      const r = 0.23 * h * (1 - 0.87 * t)
      return start.clone().add(V(s * (0.23 * h - r * cos(a)), r * sin(a), 0.07 * t))
    })
    const line = arch.concat(coil.slice(1))
    stalks.tube(line, (t) => h * 0.043 * (1 - 0.74 * t), 9, 0.09)
    for (let i = 1; i < line.length; i++) {
      const p = line[i],
        a = (max(0, i - 14) / 55) * 2.72 * PI
      for (let k = 0; k < 5; k++) {
        const angle = k * 1.26 + rand(-0.5, 0.5)
        const dir = V(-s * cos(a) * cos(angle), sin(a) * cos(angle), sin(angle))
        const len = (i < 14 ? 0.21 : 0.13) * (1 - i / 86) * h
        pick(fronds).blade(
          p,
          dir
            .clone()
            .multiplyScalar(len)
            .add(V(s * sin(a) * 0.07, cos(a) * 0.07, 0)),
          V(sin(a), cos(a), 0.45).multiplyScalar(0.21 * len)
        )
        if (rng() < 0.15) dew.push([p.clone().addScaledVector(dir, len * 0.73), rand(0.01, 0.036)])
      }
    }
  }
  unfurl(4.17, 1, 1.29, 1)
  unfurl(6.16, 0.62, 1.49, -1)
  function fern(x, y, z, dx, dy, dz, width) {
    const path = seq(29, (t) => V(x + dx * (0.37 * t + 0.63 * t * t), y + dy * (1.68 * t - 0.68 * t * t), z + dz * t))
    stalks.tube(path, (t) => width * 0.046 * (1 - 0.92 * t), 7)
    const m = pick(fronds)
    for (let i = 4; i < path.length; i++)
      for (const side of [-1, 1]) {
        const p = path[i],
          t = i / path.length
        const l = width * (1 - t ** 2) * rand(0.75, 1.12)
        const along = p
          .clone()
          .sub(path[i - 1])
          .normalize()
        const across = V(along.y, -along.x, 0.45 * sin(2 * t)).normalize()
        const lateral = across.multiplyScalar(side * l)
        const center = p
          .clone()
          .addScaledVector(lateral, 0.48)
          .addScaledVector(along, 0.27 * l)
        const end = p
          .clone()
          .add(lateral)
          .addScaledVector(along, 0.34 * l)
        end.y -= 0.21 * l
        const vein = new T.QuadraticBezierCurve3(p, center, end)
        for (let j = 0; j <= 16; j++) {
          const u = j / 16,
            q = vein.getPoint(u)
          const w = width * 0.117 * sqrt(sin(PI * u)) * (1 - 0.55 * t) * (j % 2 ? 1 : 0.77)
          const k = m.point(q.clone().addScaledVector(along, -w))
          m.point(q.clone().add(V(0, 0, w * 0.38)))
          m.point(q.clone().addScaledVector(along, w))
          if (j) m.indices.push(k - 3, k - 2, k, k, k - 2, k + 1, k - 2, k - 1, k + 1, k + 1, k - 1, k + 2)
          if (rng() < 0.12) dew.push([q.clone().addScaledVector(along, w * 0.83), rand(0.012, 0.047)])
        }
      }
  }
  fern(8.7, -2.9, 1, -2.26, 3.35, -0.25, 0.94)
  fern(8.3, -2.9, 1.4, -3.31, 1.28, 1.54, 0.77)
  fern(11, -2.4, -2.1, -3.5, 3.6, -2.5, 1.36)
  fern(-10, -2, 2.6, 2.7, 2.6, 0.3, 0.87)
  const twig = batch('Hanging bough', mat(0x251b10, 0.59))
  const limb = seq(48, (t) => V(-9.7 + 6 * t, 3.31 + 5.48 * t + 0.12 * sin(12 * t), 3.1 - 1.2 * t))
  twig.tube(limb, (t) => 0.38 - 0.23 * t, 14, 0.22)
  for (let j = 0; j < 600; j++) {
    const p = pick(limb)
      .clone()
      .add(V(rand(-0.17, 0.18), 0, rand(-0.15, 0.28)))
    shoot(p, rand(0.19, 0.53), V(rand(-0.44, 0.75), rand(-1.6, 0.9), 0.75))
  }
  twig.flush()
  const silk = batch('Gossamer', mat(0xa9b5c8, 0.26))
  for (const [index, span, sag] of [
    [11, 2.7, 0.75],
    [17, 3.6, 0.64],
    [28, 3.2, 1.02],
    [33, 2.8, 0.72],
  ]) {
    const p = limb[index]
    const strand = seq(54, (t) => p.clone().add(V(span * t, span * 1.24 * t - sag * 4 * t * (1 - t), 0.2 * t)))
    silk.tube(strand, 0.005, 3)
    for (let k = 1; k < strand.length; k++)
      if (rng() < 0.35) {
        const r = rand(0.017, 0.065)
        dew.push([strand[k].clone().add(V(0, -r * 0.75, 0)), r])
      }
  }
  silk.flush()
  // Soil clinging to the base and rain on the upper surface.
  const dirt = batch('Clinging humus', mat(0x47291a, 0.73, { side: T.DoubleSide }))
  const main = root.getObjectByName('Parasol')
  main.updateMatrix()
  const skin = main.geometry.getAttribute('position')
  for (let i = 0; i < 2900; i++) {
    const p = V()
      .fromBufferAttribute(skin, Math.floor(rng() * skin.count))
      .applyMatrix4(main.matrix)
    if (p.z < 0 || p.y < ground(p.x, p.z)) continue
    if (p.y > 3.35 && rng() < 0.16) {
      dew.push([p, rand(0.009, 0.026)])
      continue
    }
    if (rng() > 0.034 + 0.53 * exp(-3 * max(0, p.y + 0.37))) continue
    for (let j = 0; j < 5; j++) {
      const a = p.clone().add(V(rand(-0.04, 0.04), rand(-0.04, 0.04), rand(-0.04, 0.04)))
      const r = rand(0.006, 0.023)
      dirt.blade(a, V(r, 1.7 * r, r), V(-r, 0.4 * r, 0), V(0, 0, r))
    }
  }
  dirt.flush()
  // Separate colonies flank the stipes and trail over the front of the log.
  const cushion = batch('Moss cushions', mat(0x485617, 0.82))
  const colonies = [
    [-8.1, 1.56, 1.4, 0.97],
    [-6.68, 1.2, 1.53, 1.32],
    [-5.1, 0.72, 0.77, 1.09],
    [-3.92, 0.57, 1.16, 0.84],
    [-1.85, 1.72, 0.91, 1.49],
    [-0.78, 1.6, 1.14, 0.99],
    [0.45, 0.6, 1.05, 0.98],
    [1.91, 0.88, 1.26, 1.14],
    [3.4, 0.6, 1.61, 1.28],
    [5.67, 0.76, 1.52, 1.08],
  ]
  function cover(x, z) {
    let d = 0
    for (const [cx, cz, w, l] of colonies) d = max(d, 1 - ((x - cx) / w) ** 2 - ((z - cz) / l) ** 2)
    const folds = 0.155 * sin(6 * x + sin(7 * z)) + 0.09 * cos(10 * z - 4 * x) + 0.07 * sin(15 * x + 11 * z)
    const rim = smooth((d + folds) / 0.43)
    return rim * max(0.02, 0.06 + 0.227 * d + 0.48 * folds + 0.027 * sin(24 * z + 5 * x))
  }
  bank(cushion, -10, 8, -0.68, 3.4, (x, z) => ground(x, z) + cover(x, z) - 0.025, 320, 85)
  cushion.flush()
  function plume(p, h, fall) {
    const yaw = rand(0, tau),
      curl = rand(-1.1, 1.1)
    const drift = V(0.53 * cos(yaw), 0.88 - 1.46 * fall, 0.42 * sin(yaw) + 0.95 * fall)
    const path = seq(8, (t) =>
      p
        .clone()
        .addScaledVector(drift, h * t)
        .add(V(h * curl * t * t * 0.35, h * (0.23 * sin(t * PI) - fall * t * t * 0.43), h * 0.16 * t * t))
    )
    const tone = pick(moss)
    const plane = yaw * 0.48
    for (let j = 0; j < 8; j++) {
      const step = path[j + 1].clone().sub(path[j])
      const across = V(cos(plane + (0.6 * j) / 8), sin(plane), sin(plane + (0.6 * j) / 8) * 0.42)
      const axis = V().crossVectors(step, across).normalize()
      across.crossVectors(axis, step).normalize()
      const span = h * (0.219 - 0.013 * j)
      const leaf = j < 3 ? moss[3] : tone
      straw.blade(path[j], step, across.clone().multiplyScalar(0.009))
      for (const side of [-1, 1]) {
        const dir = step
          .clone()
          .multiplyScalar(rand(1, 2))
          .addScaledVector(across, side * span)
          .addScaledVector(axis, rand(-0.07, 0.07))
        const width = V()
          .crossVectors(axis, dir)
          .normalize()
          .multiplyScalar(0.123 * span)
        leaf.blade(path[j], dir, width, axis.clone().multiplyScalar(0.038))
      }
    }
    if (rng() < 0.067) dew.push([path.at(-1), rand(0.018, 0.047)])
  }
  for (let i = 0; i < 11700; i++) {
    const x = rand(-9.1, 6.3),
      z = rand(-0.25, 3.23),
      h = cover(x, z)
    if (h < 0.03) continue
    const p = V(x, ground(x, z) + h - 0.059, z)
    const fall = smooth((z - 0.85) / 1.72)
    const size = rand(0.185, 0.436) * (0.93 + 0.18 * sin(7 * x + z * 3))
    if (rng() < 0.53) plume(p, 1.34 * size, fall)
    else shoot(p, size, V(rand(-0.4, 0.4), 1 - 0.86 * fall, 0.33 + fall))
    if (rng() < 0.008) capsule(p, rand(0.5, 0.88))
  }
  for (let j = 0; j < 72; j++) {
    const x = rand(-8.7, 4.2),
      z = rand(2.51, 3.84)
    if (cover(x, z) > 0.01) continue
    for (let i = 0; i < 14; i++) {
      const u = x + rand(-0.14, 0.14),
        v = z + rand(-0.06, 0.06)
      plume(V(u, ground(u, v) + 0.045, v), rand(0.11, 0.25), rand(0.34, 1))
    }
  }
  for (let i = 0; i < 260; i++) {
    const p = V()
      .fromBufferAttribute(skin, Math.floor(rand(0.84, 0.98) * skin.count))
      .applyMatrix4(main.matrix)
    if (p.z > 0 && p.y < ground(p.x, p.z) + rand(0.21, 0.81)) shoot(p, rand(0.076, 0.25), V(rand(-0.6, 0.4), 1, 0.57))
  }
  for (let j = 0; j < 38; j++) {
    const start = pick(limb)
    const length = rand(0.12, 1.18)
    const strand = seq(10, (t) => start.clone().add(V(-0.21 * t + 0.026 * sin(t * 12 + j), -length * t, 0.21 * t)))
    stalks.tube(strand, (t) => 0.018 * (1 - 0.82 * t), 4)
    for (const p of strand) if (rng() < 0.58) shoot(p, rand(0.045, 0.115), V(-0.35, -1, 0.1))
    if (rng() < 0.3) dew.push([strand.at(-1), rand(0.025, 0.044)])
  }
  // Short branching stems root in damp fissures below the cushions.
  for (const [x, z, w, l] of [
    [-6.4, 2.58, 0.69, 0.27],
    [-3.46, 2.4, 0.47, 0.25],
    [-2.12, 2.25, 0.62, 0.45],
    [0.33, 1.53, 0.52, 0.38],
    [2.04, 2.03, 0.68, 0.36],
  ]) {
    for (let j = 0; j < 140; j++) {
      const a = rand(0, tau),
        r = sqrt(rng())
      const u = x + w * cos(a) * r,
        v = z + l * sin(a) * r
      const p = V(u, ground(u, v) + max(0.038, cover(u, v) - 0.03), v)
      plume(p, rand(0.19, 0.44) * (1.16 - 0.44 * r), rand(0.4, 0.93))
    }
  }
  for (let j = 0; j < 56; j++) {
    const x = rand(-7.9, 3.6),
      z = rand(0.2, 1.43)
    const p = V(x, ground(x, z) + cover(x, z) - 0.02, z)
    const height = rand(0.24, 0.55)
    const tilt = V(rand(-0.4, 0.4), 1, rand(-0.3, 0.46))
    shoot(p, height, tilt)
    dew.push([p.clone().addScaledVector(tilt, height * 1.05), rand(0.033, 0.072)])
  }
  for (const b of [...fronds, ...moss, straw, capsules, stalks]) b.flush()
  const water = new T.MeshPhysicalMaterial({ color: 0xf5fcff, transmission: 1, ior: 1.333, roughness: 0.025 })
  const beads = new T.InstancedMesh(new T.SphereGeometry(1, 10, 7), water, dew.length)
  beads.name = 'Dew'
  const matrix = new T.Matrix4()
  dew.forEach(([p, r], i) => beads.setMatrixAt(i, matrix.makeScale(r, r * 1.08, r).setPosition(p)))
  root.add(beads)
  await progress?.(0.91, 'Catching dew')

  // All five fireflies share their geometry. Each has a separate luminous abdomen.
  const fly = new T.Group()
  const lantern = (await load.gltf('./lantern.glb')).scene.getObjectByName('lantern')
  lantern.scale.setScalar(100)
  const chitin = mat(0x241004, 0.26)
  oval(fly, 'Thorax', chitin, [0, 0.22, 0], 0.077, 0.119, 0.074)
  oval(fly, 'Head', chitin, [0, 0.348, 0], 0.069, 0.066, 0.062)
  // The elytra open in a shallow V above the membranous hindwings.
  const amber = mat(0x552c0c, 0.46)
  const wing = new T.MeshPhysicalMaterial({ color: 0x715333, roughness: 0.54, transmission: 0.065, ior: 1.43 })
  wing.userData.mutracerOpenPBR = { thinWalled: true }
  function wire(name, points, r, material = chitin) {
    const curve = new T.CatmullRomCurve3(points.map((p) => V(...p)))
    add(fly, name, new T.TubeGeometry(curve, 12, r, 5), material)
  }
  for (const d of [-1, 1]) {
    oval(fly, 'Eye', chitin, [d * 0.047, 0.36, 0.039], 0.038, 0.039, 0.025)
    wire(
      'Antenna',
      [
        [d * 0.03, 0.38, 0.02],
        [d * 0.073, 0.49, 0.06],
        [d * 0.17, 0.61, 0.027],
      ],
      0.006
    )
    for (let j = 0; j < 3; j++) {
      const y = 0.29 - j * 0.052,
        spread = 0.11 + j * 0.026
      wire(
        'Leg',
        [
          [0, y, 0.034],
          [d * spread, y + 0.031, 0.09],
          [d * (spread + 0.028), y + 0.06 - j * 0.084, 0.11],
          [d * (spread + 0.07), y + 0.086 - j * 0.084, 0.126],
        ],
        0.007
      )
    }
    const cover = oval(fly, 'Wing case', amber, [d * 0.154, 0.18, -0.024], 0.151, 0.039, 0.029)
    cover.rotation.z = -d * 0.55
    const wingspan = d > 0 ? 0.55 : 0.42
    const w = oval(fly, 'Wing', wing, [(d * wingspan) / 2, 0.2, -0.085], wingspan / 2, 0.077, 0.012)
    w.rotation.z = -d * 0.2
    for (const s of [-1, 0, 1]) {
      wire(
        'Wing vein',
        [
          [0, 0.25, -0.069],
          [d * wingspan * 0.62, 0.193 + s * 0.065, -0.071],
          [d * wingspan * 0.96, 0.15 + s * 0.025, -0.079],
        ],
        0.0028,
        amber
      )
    }
  }
  for (const y of [-0.066, 0.002, 0.068]) {
    const band = add(fly, 'Segment', new T.TorusGeometry(0.076, 0.0045, 5, 28), amber, 0, y, 0)
    band.rotation.x = PI / 2
  }
  const fireLights = [], lanterns = [], fill = [], key = []
  // Positions and light dimensions here use the same centimetres as the log.
  function spot(name, color, intensity, radius, angle, softness, from, to) {
    const light = new T.SpotLight(color, intensity, 0, angle, softness)
    light.name = name
    light.userData.mutracerRadius = radius * cm
    light.position.copy(from).multiplyScalar(cm)
    light.target.position.copy(to).multiplyScalar(cm)
    scene.add(light, light.target)
    return light
  }
  // A small sphere lights nearby moss. The soft cone points up through the gills.
  function firefly(name, position, rotation, size, color, power, aim) {
    const insect = fly.clone()
    insect.name = name
    insect.position.copy(position)
    insect.rotation.set(...rotation)
    insect.scale.setScalar(size)
    const abdomen = lantern.clone()
    abdomen.material = mat(0xfcab37, 0.3, { emissive: color, emissiveIntensity: 18 * size })
    insect.add(abdomen)
    root.add(insect)
    const emitter = position.clone().addScaledVector(V(0.045, 0.092, -0.216), size)
    const spill = new T.PointLight(color, 94)
    spill.name = name + ' spill'
    spill.userData.mutracerRadius = 0.089 * size * cm
    spill.position.copy(emitter).multiplyScalar(cm)
    scene.add(spill)
    const beam = spot(name + ' light', color, power, 0.14 * size, 1.55, 0.84, emitter, aim)
    fireLights.push(spill, beam)
    lanterns.push(abdomen.material)
  }
  firefly('Firefly', V(3.64, 1.86, 4.53), [0, 0, 0.63], 1, 0xff7e18, 0.041, V(4.6, 4.3, 5.25))
  firefly('Firefly by the cluster', V(-6.08, 2.47, -1.02), [0.15, -0.36, -0.84], 0.64, 0xff8b21, 0.0058, V(-5.88, 3.43, -0.89))
  firefly('Firefly behind the log', V(3.03, 0.66, -4.92), [0.32, -0.83, 0.37], 0.5, 0xff8229, 0.00127, V(3.18, 1.35, -4.82))

  firefly('Firefly in the moss', V(-3.42, -0.205, 2.6), [0.4, 0.66, 1.18], 0.44, 0xff9437, 0.00125, V(-3.46, 0.38, 2.89))
  firefly('Firefly by the fern', V(-7.92, 0.78, 2.22), [0.21, 0.47, -0.36], 0.43, 0xff7836, 0.00099, V(-7.59, 1.39, 2.42))

  const ambient = new T.AmbientLight(0xb1ccff, 0.122)
  scene.add(ambient)
  fill.push(ambient)
  function directional(name, color, intensity, x, y, z) {
    const light = new T.DirectionalLight(color, intensity)
    light.name = name
    light.position.set(x, y, z)
    scene.add(light)
    return light
  }
  function area(name, color, intensity, width, height, from, to) {
    const light = new T.RectAreaLight(color, intensity, width * cm, height * cm)
    light.name = name
    light.position.copy(from).multiplyScalar(cm)
    light.lookAt(to.clone().multiplyScalar(cm))
    scene.add(light)
    return light
  }
  key.push(directional('Moon', 0xb5d5ff, 3.5, 0.61, 1.3, -0.85))
  fill.push(directional('Sky', 0x90bbff, 0.59, -0.8, 1, 0.35))
  key.push(area('Canopy opening', 0xc6dfff, 6.5, 12.5, 3.5, V(13, 6.7, -11), V()))
  fill.push(area('Moonlit ridge', 0x87c8ff, 13, 8, 1.1, V(-9, 8.8, -4.6), V(-2, 4, 0)))
  fill.push(area('Reflected skylight', 0xa3caff, 0.75, 16, 6.1, V(-9.2, 4.5, 11), V()))
  fill.push(area('Light along the log', 0xf5efee, 4.1, 14.3, 1.4, V(-1.2, 2.3, 5.9), V(-1.2, -3, 4.7)))
  key.push(spot('Light on the moss', 0xffefcb, 0.106, 0.19, 0.56, 0.81, V(3.8, 2.3, -3.5), V(2.6, -0.7, 0.6)))
  fill.push(spot('Gap in the leaves', 0xbdddff, 0.008, 0.4, 0.69, 0.81, V(-4.1, 2.7, -1.4), V(-5.6, 0.5, 1.1)))
  key.push(spot('Through the ferns', 0x8dd4ff, 0.086, 0.36, 0.62, 0.92, V(9, 3.3, -3.1), V(6, -1.2, 0.2)))
  key.push(spot('Through the oak', 0xc3d8ff, 3.4, 5.5, 0.48, 0.96, V(48, 67, -72), V(11, -7, -14)))
  key.push(spot('Moonbeam', 0xa7d8ff, 26, 1.2, 0.057, 0.89, V(45, 54, -73), V(12, -5, -20)))
  // Only the luminous tips resolve in the distant canopy.
  const ember = mat(0x593510, 0.5, { emissive: 0xffaf3d, emissiveIntensity: 4.2 })
  for (const [x, y, z, r] of [
    [7.14, 2.64, -7, 0.039],
    [11.64, 6.09, -17, 0.061],
    [9.52, 5.14, -23, 0.033],
    [-9.2, 10.55, -11, 0.039],
    [-7.12, 16.32, -21, 0.038],
  ]) {
    oval(root, 'Distant firefly', ember, [x, y, z], r, r * 1.4, r)
  }
  scene.userData.mutracerVolumes = [
    {
      bounds: { min: [-3, -1, -2.5], max: [3, 2, -0.12] },
      density: moods[0].density,
      color: moods[0].mist,
      anisotropy: 0.54,
      noise: { size: [0.47, 0.23, 0.4], coverage: 0.6, warp: 0.15, octaves: 2 },
      edgeFade: 0.08,
    },
  ]
  const capture = light => ({ light, color: light.color.clone(), intensity: light.intensity })
  rigs.set(scene, {
    sky: scene.background, moon, moonColor: moon.emissive.clone(),
    fill: fill.map(capture), key: key.map(capture),
    lights: fireLights.map(light => [light, light.intensity]),
    tips: [...lanterns, ember].map(material => [material, material.emissiveIntensity]),
  })
  return { scene, camera }
}

// Always start from the authored lights, even if a slider is interrupted by a preset change.
function relight(group, palette) {
  for (const { light, color, intensity } of group) {
    if (palette) light.color.setHex(palette[0]).lerp(color, 0.16)
    else light.color.copy(color)
    light.intensity = intensity * (palette?.[1] ?? 1)
  }
}

export function frame({ scene, state }) {
  const { sky, moon, moonColor, fill, key, lights, tips } = rigs.get(scene)
  const mood = moods[state.mood]
  scene.background = sky.setHex(mood.sky)
  relight(fill, mood.fill)
  relight(key, mood.key)
  if (mood.key) moon.emissive.setHex(mood.key[0])
  else moon.emissive.copy(moonColor)
  const volume = scene.userData.mutracerVolumes[0]
  volume.color = mood.mist
  volume.density = mood.density * state.mist
  const gain = mood.glow * state.fireflies
  for (const [light, intensity] of lights) light.intensity = intensity * gain
  for (const [material, intensity] of tips) material.emissiveIntensity = intensity * gain
}
