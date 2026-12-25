// Headphones · millimetres, Y up, earcups on the X axis.
export const output = {
  size: [1600, 900],
  spp: 256,
  denoise: 'oidn',
  render: { bounces: 6 },
  display: { toneMapping: 'aces', toneMappingExposure: 1 },
}
const finishes = {
  // textile, shell, yoke, wheel, cyclorama
  Crimson: [0xb91c30, 0xb3424b, 0x762936, 0xa84340, 0xd6b4b2],
  Graphite: [0x393a3e, 0x828487, 0x737478, 0x666870, 0xbfc1c6],
  Porcelain: [0xede4d5, 0xe9dece, 0xc4ae92, 0x946549, 0xc3a997],
  Cobalt: [0x193db0, 0xd3d5de, 0xa6aabd, 0xff6014, 0xa69fdb],
  Forest: [0x234b43, 0x59776e, 0x91a19a, 0xd49d61, 0x9ab4a8],
}
const views = {
  Studio: [[451, 138, 449], [0, 100, 0], 20.8],
  Profile: [[568, 105, 108], [0, 100, 0], 23],
  Grille: [[303, 103, 119], [80, 65, 0], 31],
  Weave: [[13, 136, 198], [-44, 69, 0], 26],
  Hinge: [[270, 123, 149], [76, 103, 6], 19],
  Macro: [[0, 90, 110], [-42, 65, 40], 7.4],
}
const choice = (label, table) => ({
  type: 'choice',
  label,
  options: Object.keys(table),
  default: Object.keys(table)[0],
})
export const controls = {
  view: { ...choice('View', views), camera: true },
  finish: {
    ...choice('Finish', finishes),
    swatches: Object.values(finishes).map(([textile]) => '#' + textile.toString(16).padStart(6, '0')),
  },
}
export const ui = { layout: 'bar', theme: 'dark', accent: '#acbccd' }
const { PI, sin, cos, abs, sign, pow } = Math
const tau = PI * 2
const round = (x, e) => sign(x) * pow(abs(x), e)
const rigs = new WeakMap()

// Closed cross sections sampled along a path. Average the normals at the UV seam.
function surface(T, n, m, sample) {
  const xyz = [],
    uv = [],
    index = []
  for (let j = 0; j <= m; j++) {
    for (let i = 0; i <= n; i++) {
      const [x, y, z, u = i / n, v = j / m] = sample((tau * i) / n, j / m, j)
      xyz.push(x, y, z)
      uv.push(u, v)
      if (i && j) {
        const b = j * (n + 1) + i,
          a = b - n - 2
        index.push(a, a + 1, b, a, b, b - 1)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(index)
  geo.computeVertexNormals()
  const normals = geo.attributes.normal
  for (let a = 0; a < normals.count; a += n + 1) {
    const p = new T.Vector3().fromBufferAttribute(normals, a)
    p.add(new T.Vector3().fromBufferAttribute(normals, a + n)).normalize()
    for (const k of [a, a + n]) normals.setXYZ(k, p.x, p.y, p.z)
  }
  return geo
}

// Project interlocking courses of yarn into a periodic height field. Coordinates
// are in stitch pitches. Keep the upper strand at crossings.
async function knitHeight(n, count, progress) {
  const pitch = n / count
  const height = new Float32Array(n * n).fill(-1)
  const fibre = new Float32Array(n * n)
  let seed = 7241
  function jitter() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296 - 0.5
  }
  const steps = 80 * count
  function tangent(a) {
    return [1 + 0.322 * tau * cos(2 * a), -0.62 * tau * sin(a)]
  }
  // Fit a whole number of twists to the periodic course.
  const travel = new Float32Array(steps + 1)
  for (let k = 0; k < steps; k++) {
    const a = (tau * k * count) / steps
    travel[k + 1] = travel[k] + (Math.hypot(...tangent(a)) * count) / steps
  }
  const twist = Math.round(travel[steps] * 0.79) / travel[steps]
  for (let row = 0; row < count; row++) {
    await progress?.(0.54 * row / count, 'Knitting fabric')
    const phase = tau * jitter()
    for (let k = 0; k < steps; k++) {
      const t = (tau * k) / steps
      const a = t * count
      const x = pitch * ((count * k) / steps + 0.161 * sin(2 * a) + 0.026 * sin(3 * t + phase))
      const y = pitch * (row + 0.62 * cos(a) + 0.036 * cos(4 * t + phase))
      const z = 0.097 * sin(2 * a) + 0.02 * sin(7 * t + phase)
      const [dx, dy] = tangent(a)
      const speed = Math.hypot(dx, dy)
      const r = 0.223 + 0.011 * sin(11 * t + phase) + 0.006 * sin(17 * a)
      const rad = pitch * r
      for (let j = Math.ceil(y - rad); j <= y + rad; j++) {
        const line = ((j + n) % n) * n
        for (let i = Math.ceil(x - rad); i <= x + rad; i++) {
          const u = (i - x) / pitch,
            v = (j - y) / pitch
          const d = r * r - u * u - v * v
          if (d <= 0) continue
          const p = line + ((i + n) % n)
          const top = Math.sqrt(d) + z
          if (top <= height[p]) continue
          height[p] = top
          // Three twisted plies with fine parallel filaments.
          const angle = Math.atan2((v * dx - u * dy) / speed, top - z)
          const spin = angle + tau * (travel[k] + (u * dx + v * dy) / speed) * twist + phase
          fibre[p] = 0.021 * cos(3 * spin) + 0.007 * sin(13 * spin + sin(3 * spin)) + 0.012 * jitter()
        }
      }
    }
  }
  for (let i = 0; i < height.length; i++) height[i] = Math.max(-0.08, height[i]) + fibre[i]
  return { height, fibre }
}

function tile(T, n, bytes) {
  const map = new T.DataTexture(bytes, n, n)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.minFilter = map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

const stitches = 16
async function yarnMaps(T, progress) {
  const n = 1024
  const { height, fibre } = await knitHeight(n, stitches, progress)
  await progress?.(0.54, 'Shading yarn fibres')
  const rgb = new Uint8ClampedArray(n * n * 4),
    normal = rgb.slice(),
    rough = rgb.slice()
  const strength = (0.43 * n) / stitches
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = y * n + x
      const u = strength * (height[y * n + ((x + n - 1) % n)] - height[y * n + ((x + 1) % n)])
      const v = strength * (height[((y + n - 1) % n) * n + x] - height[((y + 1) % n) * n + x])
      const inv = 127 / Math.hypot(u, v, 1)
      const c = 82 + 460 * height[i] + 1550 * fibre[i]
      rgb.set([c, c, c, 255], i * 4)
      normal.set([128 + u * inv, 128 + v * inv, 128 + inv, 255], i * 4)
      rough.set([255, 255 - 172 * height[i], 255, 255], i * 4)
    }
  const texture = (bytes) => tile(T, n, new Uint8Array(bytes.buffer))
  return { map: texture(rgb), normalMap: texture(normal), roughnessMap: texture(rough) }
}

const textileSurface = `<materialx version="1.39">
  <open_pbr_surface name="Knitted" type="surfaceshader">
    <input name="base_diffuse_roughness" type="float" value="0.48"/>
    <input name="specular_weight" type="float" value="0.52"/>
    <input name="fuzz_weight" type="float" value="0.26"/>
    <input name="fuzz_color" type="color3" value="0.35,0.34,0.33"/>
    <input name="fuzz_roughness" type="float" value="0.62"/>
  </open_pbr_surface>
  <surfacematerial name="Jersey" type="material">
    <input name="surfaceshader" type="surfaceshader" nodename="Knitted"/>
  </surfacematerial>
</materialx>`

// Height and reflectance tiles in linear space. Stagger the holes in the perforated sheet.
function relief(T, metal) {
  const n = 128,
    rgb = new Uint8Array(n * n * 4),
    normal = rgb.slice()
  function height(u, v) {
    if (metal) {
      const y = Math.round(4 * v)
      const x = 4 * u + y * 0.5
      return Math.min(1, Math.max(0, (Math.hypot(x - Math.round(x), 4 * v - y) - 0.18) * 10))
    }
    return 0.5 + 0.28 * cos(tau * (8 * u + 0.42 * sin(4 * tau * v))) + 0.2 * sin(tau * 8 * v) * cos(4 * tau * u)
  }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const u = i / n,
        v = j / n,
        h = height(u, v),
        k = 4 * (j * n + i)
      const c = metal ? 6 + 249 * h * h : 82 + 172 * h
      rgb.set([c, c, c, 255], k)
      const scale = metal ? 5 : 3
      const p = new T.Vector3(
        (h - height(u + 1 / n, v)) * scale,
        (h - height(u, v + 1 / n)) * scale,
        1
      ).normalize()
      normal.set([128 + 126 * p.x, 128 + 126 * p.y, 128 + 126 * p.z, 255], k)
    }
  return { map: tile(T, n, rgb), normalMap: tile(T, n, normal) }
}

// Sweep a soft rectangular section between two tangent-continuous rails.
// The last quarter turn closes the toe over the pivot without a separate cap.
function forkBlade(T) {
  const rail = (points) => {
    const p = points.map(([x, y]) => new T.Vector2(x, y))
    const segments = [0, 3, 6].map((i) => new T.CubicBezierCurve(...p.slice(i, i + 4)))
    return (u) => {
      const i = Math.min(2, Math.floor(u))
      return segments[i].getPoint(u - i)
    }
  }
  const inside = rail([
    [0.11, 71],
    [0.11, 64],
    [0.11, 57],
    [0.11, 53.6],
    [0.11, 50.9],
    [12, 52.45],
    [24, 43.4],
    [36, 34.35],
    [42.1, 20],
    [42.1, 0],
  ])
  const outside = rail([
    [7.15, 71],
    [7.15, 65],
    [7.45, 62],
    [9.7, 57.5],
    [14.2, 48.5],
    [19, 51],
    [29, 42],
    [39, 33],
    [46.6, 20],
    [46.6, 0],
  ])
  const sections = []
  for (const [h, scale] of [
    [0.72, 0],
    [0.72, 0.83],
    [0.62, 0.92],
    [0.37, 0.98],
  ])
    sections.push([0, h, scale, scale])
  for (let i = 0; i <= 144; i++) sections.push([i / 48, 0, 1, 1])
  for (let i = 1; i <= 16; i++) {
    const b = (i * PI) / 32
    sections.push([3, -4.65 * sin(b), 1 - 0.13 * sin(b) ** 6, cos(b)])
  }
  sections.push([3, -4.65, 0, 0])
  const rings = sections.map(([u, offset, w, d]) => ({
    inner: inside(u),
    outer: outside(u),
    offset,
    w,
    d,
  }))
  return surface(T, 48, rings.length - 1, (a, t, j) => {
    const { inner, outer, offset, w, d } = rings[j]
    const f = 0.5 + 0.5 * w * round(cos(a), 0.44)
    const x = inner.x + (outer.x - inner.x) * f
    const y = inner.y + (outer.y - inner.y) * f + offset
    const h = Math.max(0, Math.min(1, y / 71))
    const z = 14 * (h + 0.88 * h * (1 - h)) + d * (4.65 + 0.45 * h) * round(sin(a), 0.44)
    return [x, y, z]
  })
}

export async function setup({ THREE: T, load, progress }) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(21, 1, 1, 5000)
  const colors = []
  function material(name, slot, roughness, metalness = 0, extra = {}) {
    const mat = new T.MeshStandardMaterial({ name, roughness, metalness, side: T.DoubleSide, ...extra })
    if (slot != null) colors.push({ color: mat.color, slot })
    return mat
  }
  const knit = material('Knitted fabric', 0, 0.81, 0, await yarnMaps(T, progress))
  knit.userData.mutracerMaterialX = await load.materialX({ source: textileSurface })
  const alloy = material('Satin aluminium', 1, 0.39, 0.9)
  const fork = material('Brushed yoke', 2, 0.32, 0.94)
  await progress?.(0.63, 'Perforating grilles')
  const grille = material('Microperforated metal', 1, 0.36, 0.9, relief(T, true))
  const wheel = material('Knurled wheel', 3, 0.34, 0.76)
  const gasket = material('Gasket', null, 0.65, 0, { color: 0x16171c })
  await progress?.(0.68, 'Weaving ear cushions')
  const lining = material('Acoustic scrim', null, 0.88, 0, { color: 0x25262a, ...relief(T, false) })
  const ground = material('Studio sweep', 4, 0.87)
  function mesh(parent, name, geo, mat) {
    const obj = new T.Mesh(geo, mat)
    obj.name = name
    parent.add(obj)
    return obj
  }
  // Local +Z faces outwards. Each row describes depth and the horizontal and vertical radii.
  function lathe(parent, name, mat, rows) {
    let distance = 0
    const arc = rows.map(([z, w], i) => {
      if (i) distance += Math.hypot(z - rows[i - 1][0], w - rows[i - 1][1])
      return distance
    })
    const geo = surface(T, 192, rows.length - 1, (a, v, j) => {
      const [z, w, h] = rows[j],
        x = w * round(cos(a), 0.93),
        y = h * round(sin(a), 0.93)
      if (mat === welt) return [x, y, z, (a / tau) * 172, arc[j] * 0.72]
      if (mat === knit) return [x, y, z, (a / tau) * 19, arc[j] / 14]
      return [x, y, z, x / 5.8, y / 5.8]
    })
    return mesh(parent, name, geo, mat)
  }
  // Short satin stitches wrap across the binding and sink into the cushion.
  const thread = material('Binding thread', 0, 0.56)
  await progress?.(0.72, 'Stitching seams')
  const welt = material('Cord', 0, 0.72, 0, relief(T, false))
  const stitchCount = 260
  const binding = surface(T, 12, stitchCount * 18, (a, t, j) => {
    const k = j % 18
    const u = k / 17
    const b = ((Math.floor(j / 12) + 0.32 * u) * tau) / stitchCount
    const r = k === 0 || k === 17 ? 0 : 0.091 + 0.011 * cos(3 * a + u * tau * 5)
    const radial = 0.28 - 1.1 * (2 * u - 1) ** 6 + r * cos(a)
    const x = (41.95 + radial) * round(cos(b), 0.93)
    const y = (51.95 + radial) * round(sin(b), 0.93)
    return [x - r * sin(a) * sin(b), y + r * sin(a) * cos(b), -23.27 + 1.68 * u]
  })
  const blade = forkBlade(T)
  function ear(side) {
    const group = new T.Group()
    group.name = side > 0 ? 'Right' : 'Left'
    scene.add(group)
    group.position.set(side * 65, 53, 0)
    group.rotation.order = 'YXZ'
    group.rotation.set(0.25, (side * PI) / 2, 0)
    lathe(
      group,
      'Earpad',
      knit,
      [
        [-9, 36, 46],
        [-10, 38, 48],
        [-12, 40, 50],
        [-16, 41, 51],
        [-21, 41.4, 51.4],
        [-26, 41, 51],
        [-30, 40, 50],
        [-33, 38, 48],
        [-35, 35, 45],
        [-36, 31, 41],
        [-36, 28, 38],
        [-35, 25, 35],
        [-33, 23, 33],
        [-30, 21.5, 31.5],
        [-26, 21, 31],
        [-19, 21, 31],
        [-14, 21.5, 31.5],
        [-11, 22, 32],
        [-9, 24, 34],
        [-9, 36, 46],
      ].reverse()
    )
    mesh(group, 'Topstitch', binding, thread)
    lathe(group, 'Pad piping', welt, [
      [-23.2, 41.15, 51.15],
      [-22.9, 41.8, 51.8],
      [-22.45, 42, 52],
      [-22, 41.8, 51.8],
      [-21.7, 41, 51],
    ])
    lathe(group, 'Lining', lining, [
      [-11, 0, 0],
      [-11, 30, 40],
    ])
    lathe(group, 'Cushion seat', gasket, [
      [-10, 0, 0],
      [-10, 39, 49],
      [-9, 40, 50],
      [-6, 40, 50],
    ])
    lathe(group, 'Rear housing', alloy, [
      [-8, 39, 49],
      [-7, 40.5, 50.5],
      [-5, 41, 51],
      [1, 41, 51],
      [2, 40.6, 50.6],
    ])
    lathe(group, 'Housing joint', gasket, [
      [1, 40.5, 50.5],
      [4, 40.5, 50.5],
    ])
    lathe(group, 'Bezel', alloy, [
      [2.5, 40.6, 50.6],
      [3, 41, 51],
      [7, 40.8, 50.8],
      [10, 40.3, 50.3],
      [12.6, 38.8, 48.8],
      [14, 36, 46],
      [15.6, 32, 42],
      [15.7, 31, 41],
      [15.4, 30.6, 40.6],
    ])
    lathe(group, 'Trim', gasket, [
      [15.3, 31.5, 41.5],
      [15.7, 30.5, 40.5],
      [15.6, 29.8, 39.8],
    ])
    lathe(group, 'Grille', grille, [
      [15.3, 30.5, 40.5],
      [16, 30, 40],
      [16.5, 29, 39],
      [16.9, 24, 32],
      [17.4, 16, 21],
      [17.7, 8, 11],
      [17.8, 0, 0],
    ])
    // Both blades seat under the same ferrule. Their inside edges separate
    // below the straight split, leaving clearance for the tilted cup.
    const support = new T.Group()
    support.position.copy(group.position)
    support.rotation.y = group.rotation.y
    support.name = group.name + ' hanger'
    scene.add(support)
    for (const dir of [-1, 1]) {
      const arm = mesh(support, 'Fork', blade, fork)
      arm.scale.x = dir
      const pivot = mesh(
        support,
        'Pivot',
        new T.LatheGeometry(
          [
            [0, 40],
            [4.5, 40],
            [4.5, 42],
            [4.3, 42.4],
            [4.3, 43],

            [0, 43],
          ].map(([r, y]) => new T.Vector2(r, y)),
          64
        ),
        fork
      )
      pivot.rotation.z = (-dir * PI) / 2
    }
    if (side > 0) {
      const dial = mesh(
        group,
        'Volume',
        surface(T, 192, 4, (a, t) => {
          const r = 5.1 + (t > 0 && t < 1 ? 0.45 + 0.25 * cos(64 * a) : 0)
          return [r * cos(a), r * sin(a), 6 * t - 3]
        }),
        wheel
      )
      dial.position.set(-29.6, -32.9, 5)
      const recess = mesh(group, 'Dial surround', new T.CylinderGeometry(6.4, 6.4, 7.4, 64), gasket)
      recess.rotation.x = PI / 2
      recess.position.set(-28.65, -32.2, 5)
      mesh(dial, 'Hub', new T.CircleGeometry(5.1, 64), wheel).position.z = 3
    }
  }
  await progress?.(0.76, 'Building left earcup')
  ear(-1)
  await progress?.(0.84, 'Building right earcup')
  ear(1)
  function arch(a, t) {
    const b = PI * (t - 0.5),
      r = round(cos(a), 0.77) * (6 + 3.6 * cos(b))
    return [
      (79 + r) * sin(b),
      135 + (64 + r) * cos(b),
      (12 + 7 * cos(b)) * round(sin(a), 0.77),
      (a / tau) * 6,
      18 * t,
    ]
  }
  await progress?.(0.92, 'Fitting headband')
  mesh(scene, 'Headband', surface(T, 80, 144, arch), knit)
  for (const sign of [-1, 1]) {
    const seam = surface(T, 12, 144, (a, t) => {
      const [x, y, z] = arch(sign * 1.03, t)
      const b = PI * (t - 0.5)
      return [x + 0.5 * cos(a) * sin(b), y + 0.5 * cos(a) * cos(b), z + 0.45 * sin(a), a / tau, 24 * t]
    })
    mesh(scene, 'Bound seam', seam, knit)
  }
  for (const side of [-1, 1]) {
    const profile = [
      [124.65, 0, 0],
      [124.65, 5.1, 7.2],
      [124.8, 5.4, 7.6],
      [125.1, 5.55, 7.85],
      ...Array.from({ length: 21 }, (_, i) => [125.5 + i * 0.19, 5.6 + i * 0.0125, 8 + i * 0.079]),
      [133.9, 6.15, 11.5],
      [134.65, 6.05, 11.65],
      [135, 5.75, 11.5],
      [135, 0, 0],
    ]
    const collar = surface(T, 144, profile.length - 1, (a, t, j) => {
      const [y, w, d] = profile[j]
      const z = d * round(sin(a), 0.58)
      // Shallow recessed release on the outer wall of the sleeve.
      const distance = Math.hypot(Math.max(0, abs(z) - 1.4), Math.max(0, y - 127.1))
      const inset = cos(a) * side > 0 && w > 0 ? 0.21 * T.MathUtils.smoothstep(1.28 - distance, 0, 0.42) : 0
      return [side * 79 + w * round(cos(a), 0.58) - side * inset, y, z]
    })
    mesh(scene, 'Ferrule', collar, fork)
    const seal = mesh(scene, 'Swivel seat', new T.CylinderGeometry(1, 1, 1.4, 64), gasket)
    seal.scale.set(4.8, 1, 6.75)
    seal.position.set(side * 79, 124.25, 0)
  }
  const bounds = new T.Box3().setFromObject(scene, true)
  const sweep = surface(T, 128, 34, (a, t, j) => {
    const b = (Math.max(0, Math.min(32, j - 1)) * PI) / 64
    const r = j === 0 ? 0 : 420 + 310 * sin(b)
    return [r * cos(a), j === 34 ? 950 : 310 * (1 - cos(b)), -r * sin(a)]
  })
  mesh(scene, 'Backdrop', sweep, ground).position.y = bounds.min.y + 0.35
  const wash = new T.RectAreaLight(0xffffff, 3.8, 430, 260)
  wash.position.set(-195, 365, -205)
  wash.lookAt(-430, 180, -520)
  scene.add(wash)
  for (const [x, y, z, w, h, p] of [
    [-230, 340, 260, 290, 320, 3],
    [280, 280, 120, 110, 350, 4],
    [80, 290, -270, 350, 150, 5],
    [-320, 205, -110, 110, 260, 2],
    [60, 150, 390, 300, 250, 1.9],
  ]) {
    const light = new T.RectAreaLight(0xffffff, p, w, h)
    light.position.set(x, y, z)
    light.lookAt(0, 90, 0)
    scene.add(light)
  }
  const palettes = Object.values(finishes).map((row) => row.map((hex) => new T.Color(hex)))
  rigs.set(scene, { colors, palettes })
  frame({ scene, camera, state: { view: 0, finish: 0 } })
  await progress?.(1, 'Headphones ready')
  return { scene, camera }
}

export function frame({ scene, camera, state }) {
  const [pos, target, fov] = Object.values(views)[state.view]
  camera.position.set(...pos)
  camera.lookAt(...target)
  camera.fov = fov
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  const rig = rigs.get(scene)
  if (!rig.live) for (const { color, slot } of rig.colors) color.copy(rig.palettes[state.finish][slot])
}

export function behavior({ scene, state }) {
  const rig = rigs.get(scene)
  rig.live = true
  let last = state.finish,
    time = 1
  return {
    advance(dt) {
      if (last !== state.finish) {
        last = state.finish
        time = 0
        for (const item of rig.colors) item.start = item.color.clone()
      }
      if (time >= 1) return false
      time = Math.min(1, time + dt / 0.6)
      for (const { color, slot, start } of rig.colors)
        color.lerpColors(start, rig.palettes[last][slot], time * time * (3 - 2 * time))
      return time < 1
    },
  }
}
