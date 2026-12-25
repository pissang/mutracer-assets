// Night desk. Dimensions in centimetres inside the furniture group, cameras in metres.
export const views = [
  [[-0.025, 0.51, 2.58], [0, 0.33, 0.04], 29],
  [[0.47, 0.82, 2.34], [0, 0.32, 0.07], 36],
  [[-0.49, 1.12, 1.08], [0, 0.19, 0.1], 36],
  [[0.3, 0.31, 0.69], [0.077, 0.041, 0.14], 35],
  [[-0.33, 0.442, 0.39], [-0.59, 0.39, -0.31], 36],
  [[-0.062, 0.43, 0.45], [0, 0.02, 0.15], 32],
  [[0.063, 0.228, 0.256], [0.249, 0.026, 0.15], 26],
  [[0.30, 0.166, 0.30], [0.485, 0.04, 0.005], 24, 1.5, 4, 0.39133],
  [[0.26, 0.32, 0.201], [0.253, 0.025, 0.15], 31],
  [[0.083, 0.166, 0.048], [0.253, 0.026, 0.15], 25],
  [[-0.137, 0.224, 0.246], [-0.097, 0.032, 0.148], 29],
  [[-0.62, 0.505, 0.072], [-0.455, 0.46, -0.279], 35],
  [[0.294, 0.6396, 2.478], [0, 0.27, 0], 26.5, 16 / 9, 3.5],
  [[0.302, 0.513, -0.252], [0.03, 0.393, -0.219], 38],
  [[0.05, 0.194, 0.38], [0.03, 0.099, -0.195], 32],
  [[0.32, 0.49, 1.24], [0.145, 0.257, 0], 32, 16 / 9],
  [[-0.61, 0.257, 0.47], [-0.62, 0.053, 0.04], 29, 1.5, 6.3],
  [[0.435, 0.443, 0.03], [0.555, 0.429, -0.36], 33],
  [[-0.38, 0.215, 0.532], [-0.49, 0.044, 0.145], 32],
  [[0.21, 0.71, 0.233], [0.415, 0.057, -0.185], 39],
  [[0.568, 0.597, -0.338], [0.297, 0.127, -0.208], 50],
  [[0.39, 0.237, 0.277], [0.555, 0.014, 0.076], 35],
  [[0.299, 0.134, 0.241], [0.485, 0.047, -0.016], 24],
]
export const ui = { layout: 'bar', theme: 'dark', accent: '#e8913a' }
export const controls = {
  view: { type: 'choice', label: 'View', camera: true, default: 'Front',
    options: [
      'Front',
      'Right',
      'Overhead',
      'Keyboard and mouse',
      'Mountain print',
      'Keyboard',
      'Mouse',
      'Laptop',
      'Mouse from above',
      'Mouse from the side',
      'Keycaps',
      'Headphones',
      'Panorama',
      'Behind the monitor',
      'Monitor base',
      'Screens',
      'Coffee mug',
      'Lighthouse print',
      'Elephant glass', 'Laptop power', 'Display power',
      'Notebook keyboard',
      'Display corner',
    ] },
  roomLights: { type: 'toggle', label: 'Room lights', icon: 'lightbulb', default: true, transition: { duration: 0.3 } },
  lamp: { type: 'toggle', label: 'Desk lamp', icon: 'lamp', default: true, transition: { duration: 0.3 } },
  monitor: { type: 'toggle', label: 'Monitor', icon: 'monitor', default: true, transition: { duration: 0.4 } },
  lid: { type: 'toggle', label: 'Laptop', icon: 'laptop', default: true, transition: { duration: 1.2, ease: 'inOutSine' } },
}
const updates = new WeakMap()
export const output = {
  size: [1536, 1024],
  spp: 64,
  render: { bounces: 14, caustics: { lightTracing: true, photonMapping: true } },
  denoise: 'oidn',
  display: { toneMapping: 'agx', toneMappingExposure: 1 },
}
export function frame({ scene, camera, state }) {
  if (scene && state) updates.get(scene)(state)
  const [eye, target, fov, aspect = 1.5, fStop = 0, focusDistance] = views[state?.view ?? 0]
  camera.position.set(...eye)
  camera.lookAt(...target)
  camera.userData.mutracerLens = { fStop, focusDistance: focusDistance ?? camera.position.distanceTo(camera.position.clone().fromArray(target)) }
  camera.aspect = aspect
  camera.fov = fov
  camera.updateProjectionMatrix()
}

const { sin, cos, PI, abs, floor, hypot } = Math
const clamp = (x) => Math.min(1, Math.max(0, x))
const blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * clamp(t))
function hash(x, y) {
  let n = Math.imul(x, 745991) ^ Math.imul(y, 131071)
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}
function noise(x, y) {
  const i = floor(x),
    j = floor(y),
    u = x - i,
    v = y - j
  return (1 - v) * ((1 - u) * hash(i, j) + u * hash(i + 1, j)) + v * ((1 - u) * hash(i, j + 1) + u * hash(i + 1, j + 1))
}
async function texture(T, w, h, pixel, report) {
  const bytes = new Uint8ClampedArray(w * h * 4)
  for (let j = 0; j < h; j++) {
    if (report && j % 64 === 0) await report(j / h)
    for (let i = 0; i < w; i++) {
      const k = 4 * ((h - j - 1) * w + i)
      bytes.set(pixel(i / w, j / h, i, j), k)
      bytes[k + 3] = 255
    }
  }
  const map = new T.DataTexture(new Uint8Array(bytes.buffer), w, h)
  map.colorSpace = T.SRGBColorSpace
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

function mountainPrint(T) {
  const w = 640, h = 700
  const ridges = Array.from({ length: 5 }, (_, l) =>
    Array.from({ length: w }, (_, i) => {
      const x = i / w
      let y = 0.34 + l * 0.093 + 0.054 * sin(9 * x + l * 2) + 0.031 * cos(16 * x + 4 * l)
      for (let f = 8; f < 950; f *= 2.12) y += ((noise(x * f + 1.13, 37 + l) - 0.5) * 1.47) / f
      if (l >= 3) y -= hash(i, l) * 0.025
      return y * 1.24
    })
  )
  return texture(T, w, h, (x, y, i, j) => {
    const grain = hash(i, j)
    const d = hypot(((x - 0.68) * w) / h, y - 0.295)
    let c = d < 0.164 ? blend([173, 43, 14], [255, 142, 51], y * 3 - 0.35) : [246, 220, 176]
    for (let l = 0; l < ridges.length; l++) {
      if (y < ridges[l][i]) continue
      c = blend(
        [13, 39, 56],
        [245, 218, 172],
        0.46 - 0.121 * l + (y - (0.34 + l * 0.093) * 1.24) * 2.2 + noise(x * 5, y * 18) * 0.11
      )
    }
    // A crooked trunk and tiers of windswept needles.
    const trunk = (t) => 0.14 + 0.056 * sin(11 * t) - 0.25 * (t - 0.51)
    if (y > 0.354 && abs(x - trunk(y)) < 0.004 + 0.036 * (y - 0.35)) c = [15, 31, 39]
    for (let n = 0; n < 9; n++) {
      const base = 0.4 + n * 0.063,
        length = (n % 2 ? -1 : 1) * (0.16 + 0.032 * n)
      const u = (x - trunk(base)) / length
      if (u < 0 || u > 1) continue
      const v = y - base + 0.054 * u + 0.018 * sin(5 * u)
      if (
        abs(v) < 0.008 * (1 - u) ||
        (u > 0.27 && abs(v + 0.017) < 0.041 * Math.sin(4.3 * (u - 0.27)) * (0.48 + noise(x * 52, y * 76) + grain * 0.31))
      )
        c = [12, 34, 47]
    }
    return c.map((v) => v + (grain - 0.5) * 21)
  })
}

export async function setup({ THREE: T, load, progress }) {
  await progress?.(0, 'Loading desk textures')
  const [editor, homepage, keyPrint, coast, wallNormal, wallRoughness] = await Promise.all([
    load.texture('./editor.webp'), load.texture('./desktop.webp'), load.texture('./key-legends.webp'), load.texture('./lighthouse.webp'),
    load.texture('./wall-normal.jpg'), load.texture('./wall-roughness.webp'),
  ])
  let moveLid
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(30, 1.5, 0.04, 12)
  function put(parent, obj, x = 0, y = 0, z = 0) {
    parent.add(obj)
    obj.position.set(x, y, z)
    return obj
  }
  const group = (p, name, ...pos) => Object.assign(put(p, new T.Group(), ...pos), { name })
  const root = group(scene, 'Night desk')
  root.scale.setScalar(0.01)
  const mat = (color, roughness = 0.48, metalness = 0, extra = {}) =>
    new T.MeshStandardMaterial({ color, roughness, metalness, ...extra })
  const black = mat(0x171921, 0.37, 0.36),
    rubber = mat(0x101118, 0.69),
    alloy = mat(0x555463, 0.28, 0.82)
  const ivory = mat(0xf4edda),
    brass = mat(0xd7a04d, 0.25, 0.84),
    green = mat(0x65853e)
  const mesh = (p, g, m, ...pos) => put(p, new T.Mesh(g, m), ...pos)
  const shapes = new Map()
  function box(p, m, x, y, z, w, h, d, r = 0) {
    const key = [w, h, d, r].join(',')
    if (!shapes.has(key)) {
      const g = new T.BoxGeometry(w, h, d, ...[w, h, d].map(() => (r ? 5 : 1)))
      if (r) {
        const a = g.attributes.position,
          n = g.attributes.normal
        const half = new T.Vector3(w / 2 - r, h / 2 - r, d / 2 - r),
          low = half.clone().negate()
        for (let i = 0; i < a.count; i++) {
          const v = new T.Vector3().fromBufferAttribute(a, i)
          for (const axis of ['x', 'y', 'z']) {
            const span = half[axis] + r
            const j = Math.round((abs(v[axis]) / span) * 5)
            v[axis] = Math.sign(v[axis]) * (half[axis] + (r * (j - 1)) / 4)
          }
          const core = v.clone().clamp(low, half)
          v.sub(core).normalize()
          n.setXYZ(i, v.x, v.y, v.z)
          core.addScaledVector(v, r)
          a.setXYZ(i, core.x, core.y, core.z)
        }
      }
      shapes.set(key, g)
    }
    return mesh(p, shapes.get(key), m, x, y, z)
  }
  const vec = (...xyz) => new T.Vector3(...xyz)
  function rod(p, m, a, b, r, top = r, sides = 32) {
    const axis = vec(...b).sub(vec(...a))
    const o = mesh(p, new T.CylinderGeometry(top, r, axis.length(), sides), m, ...a)
    o.position.addScaledVector(axis, 0.5)
    o.quaternion.setFromUnitVectors(vec(0, 1, 0), axis.normalize())
    return o
  }
  function cord(p, m, points, r, segments = 48, sides = 12) {
    const path = new T.CatmullRomCurve3(points.map((v) => vec(...v)))
    return mesh(p, new T.TubeGeometry(path, segments, r, sides, false), m)
  }
  const walnut = await texture(T, 1536, 896, (x, y, i, j) => {
    const v = y + 0.009 * sin(x * 7 + y * 22) + noise(x * 4, y * 11) * 0.011
    const t = 0.46 * noise(x * 3, v * 47) + 0.32 * noise(x * 9, v * 300) + 0.17 * noise(x * 26, v * 720) + 0.1 * hash(i, j)
    return blend([38, 21, 17], [110, 72, 54], t)
  }, u => progress?.(0.1 + 0.13 * u, 'Generating walnut grain'))
  const wood = mat(0xffffff, 0.49, 0, { map: walnut })
  const paint = await texture(T, 1536, 1024, (x, y, i, j) => {
    const t = 0.45 * noise(x * 7, y * 5) + 0.15 * noise(x * 54, y * 36) + 0.4 * hash(i, j)
    const fade = clamp(16 * Math.min(x, y, 1 - x, 1 - y))
    return blend([61, 66, 71], [80, 85, 90], 0.5 + fade * (t - 0.5))
  }, u => progress?.(0.23 + 0.12 * u, 'Painting walls'))
  // White Plaster 02 by Rob Tuytel, Poly Haven (CC0). One repeat covers one metre.
  for (const map of [wallNormal, wallRoughness]) {
    map.colorSpace = T.NoColorSpace
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.flipY = true
    map.generateMipmaps = true
    map.minFilter = T.LinearMipmapLinearFilter
    map.magFilter = T.LinearFilter
    map.needsUpdate = true
  }
  paint.wrapS = paint.wrapT = T.RepeatWrapping
  function wallFinish(color) {
    return mat(color, 0.8, 0, {
      map: paint, normalMap: wallNormal, normalScale: new T.Vector2(0.85, 0.85), roughnessMap: wallRoughness,
    })
  }
  const grain = await texture(T, 2048, 1024, (x, y, i, j) => {
    const v = y + 0.015 * noise(5 * x, 14 * y) + 0.004 * sin(14 * x + y * 26)
    const pores = noise(92 * x, v * 850)
    const t = 0.35 * noise(4 * x, v * 24) + 0.29 * noise(11 * x, v * 138)
      + 0.18 * noise(24 * x, v * 470) + 0.18 * hash(i, j) - 0.24 * pores ** 5
    return blend([57, 36, 24], [151, 110, 78], t)
  }, u => progress?.(0.35 + 0.22 * u, 'Generating oak grain'))
  await progress?.(0.57, 'Finishing the desktop')
  const finish = await texture(T, 1024, 512, (x, y, i, j) => {
    const pore = noise(x * 50, (y + 0.015 * noise(x * 5, y * 14)) * 390)
    const value = 168 + 52 * pore + 20 * hash(i, j)
    return [value, value, value]
  })
  finish.colorSpace = T.NoColorSpace
  const oak = mat(0xffffff, 0.37, 0, { map: grain, roughnessMap: finish })
  function studyCorner() {
    const room = group(root, 'Study')
    const wallZ = -38
    const enamel = mat(0x555456, 0.44, 0.24)
    const framePaint = mat(0x47464b, 0.41, 0.26)
    const floorY = -74
    const width = 160
    const corner = -width / 2
    const trim = mat(0x282627, 0.57)
    // Keep the far corners in frame for the keyboard and power inlet close-ups.
    const right = 208, top = 114, plankCount = 14, plankPitch = 18
    const span = right - corner, depth = plankCount * plankPitch
    const height = top - floorY + 2
    const midX = corner + span / 2, midY = top - height / 2, midZ = wallZ + depth / 2
    const rear = box(room, wallFinish(0xffffff), midX, midY, wallZ - 2, span, height, 4)
    const sideWall = box(room, wallFinish(0xdad8d5), corner - 2, midY, midZ - 2, 4, height, depth + 4)
    for (const [wall, length] of [[rear, span], [sideWall, depth + 4]]) {
      const uv = wall.geometry.attributes.uv
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * length / 100, uv.getY(i) * height / 100)
    }
    box(room, trim, midX, floorY + 4, wallZ + 0.7, span, 8, 1.4, 0.17)
    box(room, trim, corner + 0.7, floorY + 4, midZ, 1.4, 8, depth, 0.17)
    function woodBoard(parent, material, x, y, z, width, height, depth, edge, offset) {
      const board = box(parent, material, x, y, z, width, height, depth, edge)
      board.geometry = board.geometry.clone()
      const { position, uv } = board.geometry.attributes
      for (let j = 0; j < position.count; j++) {
        uv.setXY(j, 0.5 + position.getX(j) / width, offset + (position.getY(j) - position.getZ(j)) / 100)
      }
      return board
    }
    for (let i = 0; i < plankCount; i++) {
      woodBoard(room, wood, midX, floorY - 1, wallZ + (i + 0.5) * plankPitch, span, 2, plankPitch - 0.06, 0.07, 0.12 + 0.75 * hash(i, 22))
    }
    const shelfY = 78
    woodBoard(room, oak, 0, shelfY, wallZ + 8, 154, 3, 16, 0.32, 0.43)
    box(room, black, 0, shelfY - 1.65, wallZ + 12, 146, 0.32, 1.64, 0.14)
    const table = group(root, 'Writing desk')
    woodBoard(table, oak, 0, -1.6, 0, width, 3.2, 72, 0.44, 0.5)
    box(table, framePaint, 0, -6, -6, 144, 5.4, 9, 0.46)
    box(table, framePaint, 0, -7, -26, 108, 6, 12, 0.65)
    for (const side of [-1, 1]) {
      const leg = group(table, 'Lift column', side * 69, 0, 0)
      box(leg, framePaint, 0, -4.4, 0, 9, 2.6, 58, 0.55)
      box(leg, enamel, 0, -19, -4, 7, 28, 9, 0.7)
      box(leg, framePaint, 0, -44, -4, 6.55, 23, 8.55, 0.62)
      box(leg, enamel, 0, -62, -4, 6.13, 18, 8.13, 0.58)
      for (const y of [-33, -55.5]) box(leg, alloy, 0, y, -4, 6.7, 0.34, 8.65, 0.16)
      box(leg, enamel, 0, -71.7, 0, 8.2, 3.18, 64, 1.18)
      for (const z of [-27, 27]) rod(leg, rubber, [0, floorY, z], [0, -73, z], 2.46)
    }
    // Height controller tucked under the front edge.
    box(table, black, 65, -4.3, 33, 13, 2.2, 5, 0.52)
    for (let i = 0; i < 4; i++) box(table, alloy, 65.5 + 1.47 * i, -4.32, 35.5, 1.04, 0.66, 0.15, 0.07)
    box(table, mat(0x233140, 0.5, 0, { emissive: 0x6b9dcc }), 61.65, -4.3, 35.51, 2.8, 0.43, 0.08)
  }
  await progress?.(0.61, 'Building the study')
  studyCorner()
  function coffeeMug() {
    const cup = group(root, 'Coffee mug', -62, 0, 4)
    cup.rotation.y = 0.38
    const glaze = mat(0xafa99e, 0.235)
    const clay = mat(0xa37f62, 0.74)
    function lathe(material, profile) {
      const shape = new T.LatheGeometry(profile.map(([r, y]) => new T.Vector2(r, y)), material === glaze ? 480 : 144)
      if (material === glaze) {
        const p = shape.attributes.position
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), z = p.getZ(i), y = p.getY(i)
          if (i % profile.length > 8) continue
          const flute = 0.5 + 0.5 * cos(40 * Math.atan2(x, z))
          const fade = clamp((y - 0.85) / 0.75) * clamp((8.6 - y) / 0.85)
          const scale = 1 - 0.027 * flute ** 2 * fade
          p.setXYZ(i, x * scale, y, z * scale)
        }
        shape.computeVertexNormals()
      }
      mesh(cup, shape, material, 0, 0, 0)
    }
    lathe(clay, [[0, 0.18], [2.86, 0.18], [2.96, 0.02], [3.05, 0], [3.44, 0], [3.53, 0.1], [3.55, 0.68]])
    lathe(glaze, [
      [3.55, 0.68], [3.77, 0.71], [3.94, 0.89], [4.02, 1.21], [4.04, 1.72], [4.12, 7.7], [4.13, 8.19], [4.13, 8.6],
      [4.13, 8.9], [4.16, 9.25], [4.14, 9.35], [4.07, 9.41], [3.98, 9.42],
      [3.89, 9.39], [3.83, 9.31], [3.82, 9.24], [3.68, 1.54], [3.56, 1.17], [3.28, 0.91], [2.85, 0.83], [0, 0.83],
    ])
    lathe(mat(0xf3e5c7, 0.25), [[3.808, 9.24], [3.667, 1.55], [3.54, 1.17], [0, 1.1]])
    const handle = new T.CubicBezierCurve3(vec(-3.97, 7.6, 0), vec(-8.19, 8.63, 0), vec(-7.44, 2.55, 0), vec(-3.92, 2.23, 0))
    mesh(cup, new T.TubeGeometry(handle, 72, 0.52, 28, false), glaze, 0, 0, 0)
    lathe(mat(0x251008, 0.12), [[3.8, 7.95], [3.74, 7.87], [3.58, 7.84], [0, 7.84]])
    const foam = mat(0xb8783d, 0.34)
    for (let i = 0; i < 72; i++) {
      const angle = -1.8 + hash(i, 1) * 1.4
      const radius = 3.64 + hash(i, 2) * 0.09
      mesh(cup, new T.SphereGeometry(0.018 + 0.052 * hash(i, 3), 10, 6), foam,
        radius * cos(angle), 7.87, radius * sin(angle))
    }
  }
  function memoRail() {
    const rail = group(root, 'Memo rail', 56, 49, -38)
    box(rail, alloy, 0, 0, 0.64, 31, 1.12, 1.28, 0.22)
    const note = group(rail, 'Sketch', -6.8, -7.2, 1.36)
    note.rotation.z = 0.06
    box(note, mat(0xe9dfc7, 0.89), 0, 0, 0, 12.4, 16, 0.07, 0.03)
    coast.colorSpace = T.SRGBColorSpace
    coast.flipY = true
    coast.needsUpdate = true
    mesh(note, new T.PlaneGeometry(10.6, 13.25), mat(0xffffff, 0.65, 0, { map: coast }), 0, 0.53, 0.05)
    const swatch = group(rail, 'Color study', 6.74, -5.5, 1.38)
    swatch.rotation.z = -0.09
    box(swatch, mat(0xf7f0e2, 0.84), 0, 0, 0, 10.6, 12.6, 0.07, 0.03)
    for (const [i, color] of [0x314556, 0x627c80, 0xc1b49a, 0xb06c42].entries())
      box(swatch, mat(color, 0.89), 0, 3.6 - i * 2.36, 0.05, 8.4, 2.24, 0.025)
    for (const x of [-6.8, 6.74]) rod(rail, brass, [x, 0, 1.42], [x, 0, 1.94], 0.81, 0.76)
  }
  coffeeMug()
  function elephantGlass() {
    const glass = group(root, 'Elephant glass', -47.5, 0, 14.5)
    glass.rotation.y = 0.32
    const crystal = new T.MeshPhysicalMaterial({
      color: 0xffffff, transmission: 1, thickness: 0.003, roughness: 0.012,
      ior: 1.51, side: T.DoubleSide, attenuationColor: 0xcce4dc, attenuationDistance: 0.32,
    })
    // A single closed shell, from the recessed underside over the lip to the inner floor.
    const radial = 5.2 / 4.52
    const vertical = 9.4 / 11.49
    const glassPoint = ([r, h]) => new T.Vector2(r * radial, h * vertical)
    const profile = [
      [0, 0.14], [2.87, 0.14], [3.04, 0.105], [3.17, 0.018], [3.23, 0], [3.48, 0],
      [3.58, 0.035], [3.67, 0.13], [3.74, 0.34], [3.78, 0.72], [3.8, 1],
      [3.98, 9.8], [4.01, 10.15], [4.08, 10.46], [4.21, 10.79], [4.39, 11.09],
      [4.49, 11.24], [4.52, 11.32], [4.51, 11.39], [4.47, 11.46], [4.39, 11.49],
      [4.32, 11.48], [4.26, 11.44], [4.23, 11.36], [4.21, 11.29], [4.06, 11.02],
      [3.92, 10.68], [3.84, 10.33], [3.8, 9.8], [3.61, 1.18], [3.58, 0.98],
      [3.5, 0.83], [3.37, 0.72], [3.12, 0.66], [2.65, 0.64], [0, 0.64],
    ]
    mesh(glass, new T.LatheGeometry(profile.map(glassPoint), 256), crystal, 0, 0, 0)
    const water = new T.MeshPhysicalMaterial({
      color: 0xffffff, transmission: 1, thickness: 0.06, roughness: 0, ior: 1.333, side: T.DoubleSide,
    })
    const liquid = [[0, 0.645], [2.64, 0.645], [3.11, 0.666], [3.36, 0.726], [3.49, 0.84],
      [3.57, 0.99], [3.604, 1.18], [3.766, 8.72], [3.71, 8.66], [3.55, 8.63], [0, 8.63]]
    mesh(glass, new T.LatheGeometry(liquid.map(glassPoint), 256), water, 0, 0, 0)
    const ink = mat(0xac4936, 0.34)
    const enamel = mat(0xffe6c4, 0.4)
    // Wrap the screen print around the tapered outside of the glass.
    function wrap(x, y) {
      const radius = (3.8 + (y / vertical - 1) * 0.18 / 8.8) * radial + 0.016
      return vec(radius * sin(x / (3.9 * radial)), y, radius * cos(x / (3.9 * radial)))
    }
    function print(points, fill, width = 0.036) {
      const path = new T.CatmullRomCurve3(points.map(([x, y]) => vec(x, y - 0.79, 0)), !!fill, 'centripetal')
      const samples = path.getPoints(points.length * 5)
      const outline = new T.CatmullRomCurve3(samples.map(({x,y}) => wrap(x, y)))
      mesh(glass, new T.TubeGeometry(outline, samples.length, width, 7, !!fill), ink, 0, 0, 0)
      if (!fill) return
      const shape = new T.Shape(samples.map(({x,y}) => new T.Vector2(x, y)))
      const geometry = new T.ShapeGeometry(shape)
      const pos = geometry.attributes.position
      // Subdivide long triangles before bending so their chords stay outside the glass.
      const vertices = []
      function triangle(a, b, c) {
        if (Math.abs(a.x - b.x) > 0.45) {
          const m = a.clone().lerp(b, 0.5)
          triangle(a, m, c)
          triangle(m, b, c)
        } else if (Math.abs(b.x - c.x) > 0.45) triangle(b, c, a)
        else if (Math.abs(c.x - a.x) > 0.45) triangle(c, a, b)
        else for (const p of [a,b,c]) vertices.push(...wrap(p.x, p.y).toArray())
      }
      const vertex = (i) => vec().fromBufferAttribute(pos, geometry.index.getX(i))
      for (let i = 0; i < geometry.index.count; i += 3) triangle(vertex(i), vertex(i+1), vertex(i+2))
      const face = new T.BufferGeometry()
      face.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
      face.computeVertexNormals()
      mesh(glass, face, fill, 0, 0, 0)
    }
    function inscription(text, y, height, spacing) {
      const strokes = text.split('').map((c) => c === ' ' ? null : stamp(c))
      const scale = height / 66
      const widths = strokes.map((g) => g ? 2 * g.boundingBox.max.x * scale : height * 0.64)
      let left = -(widths.reduce((sum, w) => sum + w, 0) + spacing * (text.length - 1)) / 2
      for (const [i, stroke] of strokes.entries()) {
        const x = left + widths[i] / 2
        left += widths[i] + spacing
        if (!stroke) continue
        const part = mesh(glass, stroke, ink, ...wrap(x, y).toArray())
        part.scale.setScalar(scale)
        part.rotation.set(-0.0204 * radial / vertical, x / (3.9 * radial), 0, 'YXZ')
      }
    }
    inscription('CAPTAIN GEORGE', 7.04, 0.319, 0.075)
    inscription('PINK ELEPHANT', 1.96, 0.365, 0.133)
    inscription('BLEND', 1.32, 0.232, 0.146)
    print([[-2.07,5.8],[-2.42,5.33],[-2.55,4.35],[-2.73,4.1]], null)
    print([[-2.23,5.12],[-2.16,5.81],[-1.65,6.25],[-0.4,6.36],[0.63,6.38],[1.12,6.73],
      [1.88,6.64],[2.25,6.14],[2.27,5.17],[2.37,4.3],[2.58,4.39],[2.69,4.24],[2.46,3.97],
      [2.12,4.02],[1.87,4.54],[1.7,5.1],[1.26,4.83],[1.22,3.57],[0.51,3.54],[0.42,4.43],
      [-0.93,4.43],[-1.12,3.54],[-1.94,3.55],[-2.06,4.49]], enamel)
    print([[1.17,6.4],[0.65,6.48],[0.29,6.07],[0.4,5.43],[0.83,5.1],[1.24,5.4]], null)
    print([[-1.44,6.29],[-1.49,5.36],[-1.31,5.23],[0.22,5.26]], null)
    print([[1.32,6.67],[1.49,7.01],[1.98,7.02],[2.09,6.77],[2.36,6.71],[2.15,6.59],[1.59,6.56]], ink)
    print([[1.76,6.07],[1.78,5.99]], null, 0.068)
    print([[1.6,5.48],[1.77,5.56]], null)
  }
  memoRail()
  // Project in centimetres so the bevel doesn't stretch the weave across the pad.
  await progress?.(0.67, 'Weaving desk mat')
  const fabric = await texture(T, 512, 512, (x, y, i, j) => {
    const warp = cos(2 * PI * 64 * (x + y))
    const weft = cos(2 * PI * 96 * (x - y))
    const yarn = 3.2 * warp + 2.1 * weft + 4 * (hash(i, j) - 0.5)
    return [51 + yarn, 52 + yarn, 57 + yarn]
  })
  fabric.wrapS = fabric.wrapT = T.RepeatWrapping
  fabric.generateMipmaps = true
  fabric.minFilter = T.LinearMipmapLinearFilter
  const centerX = 3
  const deskMat = group(root, 'Graphite desk mat', 0, 0, 14)
  function padLayer(material, inset, bottom, top, bevel) {
    const r = 1.46 - inset - bevel
    const shape = new T.Shape()
    for (let i = 0; i < 4; i++) {
      const x = (i === 0 || i === 3 ? 1 : -1) * (40 - 1.46)
      const y = (i < 2 ? 1 : -1) * (18 - 1.46)
      shape.absarc(x, y, r, (i * PI) / 2, ((i + 1) * PI) / 2)
    }
    shape.closePath()
    const g = new T.ExtrudeGeometry(shape, {
      depth: top - bottom - 2 * bevel,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 4,
    })
    const { position, uv } = g.attributes
    for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) / 4, position.getY(i) / 4)
    mesh(deskMat, g, material, 0, bottom + bevel, 0).rotation.x = -PI / 2
  }
  padLayer(mat(0x222329, 0.77), 0, 0, 0.29, 0.065)
  padLayer(mat(0xffffff, 0.79, 0, { map: fabric }), 0.035, 0.285, 0.42, 0.055)
  function screen(map, intensity) {
    map.colorSpace = T.SRGBColorSpace
    map.flipY = true
    map.generateMipmaps = true
    map.minFilter = T.LinearMipmapLinearFilter
    map.magFilter = T.LinearFilter
    map.needsUpdate = true
    return mat(0x030406, 0.13, 0, { emissive: 0xffffff, emissiveMap: map, emissiveIntensity: intensity })
  }
  // Each capital is 66 units high. The traced labels have
  // separate islands and counters, so no system font is needed at render time.
  const stamps = new Map()
  function stamp(label) {
    if (!stamps.has(label)) {
      const points = (line) => line.split(' ').map((pair) => new T.Vector2(...pair.split(',').map(Number)))
      const shapes = artwork[label].split(';').map((island) => {
        const [outer, ...holes] = island.split('/').map(points)
        const shape = new T.Shape(outer)
        shape.holes = holes.map((hole) => new T.Path(hole))
        return shape
      })
      const g = new T.ShapeGeometry(shapes)
      g.computeBoundingBox()
      g.center()
      stamps.set(label, g)
    }
    return stamps.get(label)
  }
  await progress?.(0.72, 'Building monitor and accessories')
  elephantGlass()
  const monitor = group(root, 'Desktop monitor', centerX, 0, 0)
  const books = group(monitor, 'Clothbound books', 0, 0, -19)
  const paper = mat(0xeadbbf, 0.86)
  let stackHeight = 0
  function hardcover(width, depth, height, color, angle, spineFront) {
    const book = group(books, 'Hardcover', 0, stackHeight, 0)
    book.rotation.y = angle + (spineFront ? PI : 0)
    const cloth = mat(color, 0.82)
    const cover = 0.21
    for (const y of [cover / 2, height - cover / 2])
      box(book, cloth, 0, y, 0, width, cover, depth, 0.09)
    box(book, paper, 0, height / 2, -0.04, width - 0.48, height - 2 * cover, depth - 0.54, 0.06)
    box(book, cloth, 0, height / 2, -depth / 2 + 0.14, width, height, 0.48, 0.23)
    if (spineFront) {
      for (const x of [-1, 1]) for (const inset of [1.48, 1.72])
        box(book, brass, x * (width / 2 - inset), height / 2, -depth / 2 - 0.106, 0.067, height - 0.49, 0.02)
    } else {
      const ribbon = mat(0x963e29, 0.74)
      box(book, ribbon, 7.6, height / 2, depth / 2 + 0.04, 0.83, 0.045, 0.84)
    }
    stackHeight += height
  }
  hardcover(30.6, 23.9, 2.45, 0x40594e, -0.021, true)
  hardcover(29.1, 22.7, 1.95, 0xb48e60, 0.014, false)
  const pedestalHeight = 34.4
  const screenHeight = stackHeight + pedestalHeight
  const silver = mat(0xb4b6b9, 0.31, 0.88)
  const graphite = mat(0x505156, 0.35, 0.56)
  const stand = group(monitor, 'Pedestal', 0, stackHeight, -20)
  // The front of the foot projects beyond the upright, underneath the panel.
  for (const x of [-10, 10]) for (const z of [-8, 10])
    box(stand, rubber, x, 0.09, z, 3.8, 0.18, 1.6, 0.08)
  const anodized = mat(0x535456, 0.42, 0.62)
  const upright = mat(0x383a3c, 0.46, 0.48)
  box(stand, rubber, 0, 0.39, 1, 26.05, 0.42, 20.35, 0.14)
  box(stand, black, 0, 0.66, 1, 26.28, 0.12, 20.58, 0.05)

  // Recess the swivel into the foot, leaving a narrow annular gap.
  const pivotZ = -1.35, pivotRadius = 6.7
  const foot = new T.Shape()
  foot.moveTo(-13.15, -11.3)
  foot.lineTo(13.15, -11.3).lineTo(13.15, 9.3).lineTo(-13.15, 9.3).closePath()
  foot.holes.push(new T.Path().absarc(0, -pivotZ, pivotRadius + 0.105, 0, 2 * PI, true))
  mesh(stand, new T.ExtrudeGeometry(foot, {
    depth: 0.39, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 3, curveSegments: 64,
  }), anodized, 0, 0.77, 0).rotation.x = -PI / 2
  rod(stand, anodized, [0, 0.72, pivotZ], [0, 1.18, pivotZ], pivotRadius, pivotRadius, 128)

  // Square shoulders and a circular bore through the full column thickness.
  const columnDepth = 1.55, edge = 0.05
  const profile = new T.Shape()
  profile.moveTo(-4.38, 1.23)
  profile.lineTo(4.38, 1.23).lineTo(4.38, 32.65).lineTo(-4.38, 32.65).closePath()
  profile.holes.push(new T.Path().absarc(0, 8.65, 2.44, 0, 2 * PI, true))
  mesh(stand, new T.ExtrudeGeometry(profile, {
    depth: columnDepth - 2 * edge, bevelThickness: edge, bevelSize: edge, bevelSegments: 3, curveSegments: 56,
  }), upright, 0, 0, -4 - columnDepth / 2 + edge)
  box(stand, black, 0, 32.75, -4, 8.74, 0.14, columnDepth - 0.08, 0.05)
  const slideHeight = pedestalHeight - 32.8
  box(stand, alloy, 0, 32.8 + slideHeight / 2, -4, 6.48, slideHeight + 0.36, columnDepth - 0.32, 0.12)
  const head = group(stand, 'Tilt hinge', 0, pedestalHeight, 0)
  box(head, graphite, 0, 0, -2.05, 6.48, 4.1, 4.2, 0.5)
  rod(head, black, [-3.35, 0, 0], [3.35, 0, 0], 2.12)
  for (const x of [-3.65, 3.65]) {
    box(head, graphite, x, 0, 1.24, 0.6, 4.45, 5.24, 0.28)
    rod(head, alloy, [x - 0.39, 0, 0], [x + 0.39, 0, 0], 0.9)
  }
  box(head, black, 0, 0, 4.1, 11.8, 11.8, 0.8, 0.34)
  for (const x of [-5, 5]) for (const y of [-5, 5])
    rod(head, silver, [x, y, 3.47], [x, y, 3.7], 0.4, 0.4, 8)
  const bezel = mat(0x121316, 0.29)
  box(monitor, silver, 0, screenHeight, -13.75, 57, 31, 3.5, 1.17)
  box(monitor, bezel, 0, screenHeight, -12, 61.2, 35.55, 1.24, 0.32)
  const desktop = mesh(monitor, new T.PlaneGeometry(59.7, 33.58), screen(editor, 1.42), 0, screenHeight + 0.28, -11.32)
  const indicator = box(monitor, mat(0xffffff, 0.4, 0, { emissive: 0xffffff }), 29.51, screenHeight - 17.43, -11.36, 0.32, 0.071, 0.044)
  const shiftedSymbols = Object.fromEntries([..."`1234567890-=[]\\;',./"].map((ch, i) => [ch, '~!@#$%^&*()_+{}|:"<>?'[i]]))
  async function power(laptop, plate) {
    const mains = group(root, 'Desk power')
    const porcelain = mat(0xe5e3df, 0.32)
    // Two crossing sets of yarns alternate over and under at each intersection.
    function weave(u, v) {
      const a = PI * (u + v), b = PI * (u - v)
      const depth = 0.42 * cos(a) * cos(b)
      return Math.max(cos(2 * a) + depth, cos(2 * b) - depth)
    }
    const normalMap = await texture(T, 128, 128, (u, v) => {
      const x = u * 4, y = -v * 4, step = 4 / 128
      const dx = weave(x - step, y) - weave(x + step, y)
      const dy = weave(x, y - step) - weave(x, y + step)
      return vec(dx, dy, 1).normalize().toArray().map((n) => 127.5 * (1 + n))
    })
    normalMap.colorSpace = T.NoColorSpace
    normalMap.wrapS = normalMap.wrapT = T.RepeatWrapping
    normalMap.generateMipmaps = true
    normalMap.minFilter = T.LinearMipmapLinearFilter
    normalMap.anisotropy = 8
    const braid = mat(0x26282e, 0.59, 0, { normalMap, normalScale: new T.Vector2(0.46, 0.46) })
    const strip = group(mains, 'Power strip', 37, 0, -30.6)
    box(strip, graphite, 0, 1.52, 0, 25.8, 3.04, 5.6, 0.49)
    box(strip, black, 0, 3.02, 0, 25.1, 0.13, 4.96, 0.06)
    for (const x of [-2.8, 3.1]) {
      for (const s of [-1, 1]) {
        box(strip, rubber, x + 0.63 * s, 3.09, -0.83, 0.26, 0.07, 0.82, 0.03)
        box(strip, rubber, x + 0.72 * s, 3.09, 1.08, 0.28, 0.07, 0.86, 0.03).rotation.y = 0.47 * s
      }
      box(strip, rubber, x, 3.09, 0.17, 0.24, 0.07, 0.64, 0.03)
    }
    box(strip, black, -9.1, 4.36, 0, 3.55, 2.6, 3.42, 0.54)
    rod(strip, rubber, [-9.1, 5.6, 0], [-9.1, 7.18, 0], 0.76, 0.47)
    const plug = group(mains, 'Display power inlet', 17.5, screenHeight - 12, -15.5)
    box(plug, black, 0, 0, -0.63, 3.3, 2.56, 1.49, 0.25)
    box(plug, rubber, 0, 0, -2.54, 2.66, 1.81, 2.55, 0.32)
    rod(plug, rubber, [0, 0, -3.75], [0, 0, -5.65], 0.74, 0.46)
    const inlet = plug.position.y
    cord(mains, rubber, [[17.5, inlet, -21], [17.5, inlet - 0.55, -23.55], [18, inlet - 4, -25.2],
      [19.8, 7, -25], [22, 3.1, -25.7], [24.9, 4.8, -27.6], [26.7, 8.7, -29.9], [27.77, 8.45, -30.6],
      [27.9, 7.05, -30.6]], 0.39)
    const brick = group(strip, 'Notebook charger', 8.4, 3.08, 0)
    box(brick, porcelain, 0, 3.83, 0, 4.92, 7.66, 4.12, 0.74)
    box(brick, mat(0xbbbabc, 0.5), 0, 1.66, 0, 4.94, 0.045, 4.14, 0.022)
    box(brick, alloy, 0, 5.84, 2.07, 1.23, 0.56, 0.14, 0.06)
    box(brick, graphite, 0, 5.84, 2.95, 1.21, 0.61, 1.75, 0.23)
    rod(brick, rubber, [0, 5.84, 3.7], [0, 5.84, 4.75], 0.32, 0.21)
    const tip = group(laptop, 'Magnetic power connector', -15.64, 0.72, -8.1)
    // Extrude the rounded cross section without softening the two end faces.
    plate(tip, graphite, -0.76, 0, 0, 1.75, 0.59, 1.55, 0.294, 0).rotation.y = PI / 2
    rod(tip, mat(0x193f29, 0.28, 0, { emissive: 0x58ff78, emissiveIntensity: 3 }), [-0.81, 0.29, 0], [-0.81, 0.305, 0], 0.079)
    const lead = (x) => vec(x, 0, 0).add(tip.position).applyQuaternion(laptop.quaternion).add(laptop.position).toArray()
    const cable = cord(mains, braid, [lead(-1.49), lead(-2.7), [41.3, 0.48, -3.87], [37, 0.19, -6.9], [36.2, 0.19, -12],
      [39.2, 0.24, -15], [44.4, 3.7, -17.6], [45.4, 8.3, -22], [45.4, 8.92, -25.94]], 0.186, 144, 32)
    // Keep the yarn pitch constant along the curve and close the seam at the circumference.
    const { path, radius } = cable.geometry.parameters
    const uv = cable.geometry.attributes.uv
    const repeats = 4
    const along = repeats * path.getLength() / (2 * PI * radius)
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * along, uv.getY(i) * repeats)
    box(mains, graphite, 66, 9, -37.51, 8.6, 8.6, 0.98, 0.36)
    box(mains, black, 66, 9, -35.61, 4.3, 4.4, 3.02, 0.64)
    rod(mains, rubber, [66, 7.1, -35.55], [66, 5.46, -35.55], 0.74, 0.53)
    rod(mains, rubber, [49.8, 1.5, -30.6], [51.96, 1.5, -30.6], 0.69, 0.51)
    cord(mains, rubber, [[51.8, 1.5, -30.6], [55, 0.76, -30.77], [59, 0.48, -31.65],
      [63.6, 0.68, -33.58], [65.8, 2.88, -35.36], [66, 5.63, -35.55]], 0.447)
  }
  async function notebook() {
    const laptop = group(root, 'Laptop', 59.4, 0, 10)
    laptop.rotation.y = -0.29
    const aluminum = mat(0x51525a, 0.355, 0.77)
    const obsidian = mat(0x101114, 0.3)
    const keycap = mat(0x151519, 0.41)
    keyPrint.flipY = true
    keyPrint.colorSpace = T.SRGBColorSpace
    keyPrint.generateMipmaps = true
    keyPrint.minFilter = T.LinearMipmapLinearFilter
    keyPrint.magFilter = T.LinearFilter
    keyPrint.needsUpdate = true
    const printed = mat(0x151519, 0.41, 0, { emissive: 0xe9ecff, emissiveMap: keyPrint, emissiveIntensity: 0.91 })
    const shapes = new Map()
    function outline(w, h, r, notch = false) {
      const p = new T.Shape()
      const a = w / 2, b = h / 2
      p.moveTo(-a + r, -b)
      if (notch) {
        p.lineTo(-3.45, -b)
        p.bezierCurveTo(-3.07, -b, -3.18, -b + 0.37, -2.78, -b + 0.37)
        p.lineTo(2.78, -b + 0.37)
        p.bezierCurveTo(3.18, -b + 0.37, 3.07, -b, 3.45, -b)
      }
      p.absarc(a - r, -b + r, r, -PI / 2, 0)
      p.absarc(a - r, b - r, r, 0, PI / 2)
      p.absarc(-a + r, b - r, r, PI / 2, PI)
      p.absarc(-a + r, -b + r, r, PI, 1.5 * PI)
      p.closePath()
      return p
    }
    function plate(parent, m, x, y, z, w, h, d, r, bevel, notch = false) {
      const key = [w,h,d,r,bevel,notch].join()
      if (!shapes.has(key)) {
        const profile = outline(w - 2 * bevel, h - 2 * bevel, r - bevel, notch)
        if (notch) {
          // Mill the keyboard and trackpad wells through the upper case.
          for (const [width, depth, center, radius] of [[27.64, 11.49, 3.89, 0.42], [13.18, 8.26, -6.22, 0.56]]) {
            const points = outline(width, depth, radius).getPoints(8)
            profile.holes.push(new T.Path(points.map((p) => new T.Vector2(p.x, p.y + center))))
          }
        }
        const g = new T.ExtrudeGeometry(profile, {
          bevelEnabled: bevel > 0,
          depth: d - 2 * bevel, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4,
          curveSegments: bevel === 0 && !notch ? 48 : 6,
        })
        g.translate(0, 0, bevel - d / 2)
        shapes.set(key, g)
      }
      const part = mesh(parent, shapes.get(key), m, x, y, z)
      if (parent === laptop) part.rotation.x = -PI / 2
      return part
    }
    for (const x of [-13, 13]) for (const z of [-9, 9])
      rod(laptop, rubber, [x, 0, z], [x, 0.13, z], 0.73)
    plate(laptop, aluminum, 0, 0.38, 0, 31.23, 22.09, 0.53, 1.28, 0.197)
    plate(laptop, aluminum, 0, 0.87, 0, 31.26, 22.12, 0.56, 1.29, 0, true)
    plate(laptop, obsidian, 0, 0.834, -3.89, 27.64, 11.49, 0.32, 0.37, 0.012)
    const rows = [
      [['Esc', 1.5], ...Array.from({length: 12}, (_, i) => 'F' + (i + 1)), ['Touch', 1.5]],
      [...'\u00601234567890-=', ['Delete', 2]],
      [['Tab', 1.5], ...'QWERTYUIOP[]', ['\\', 1.5]],
      [['Caps Lock', 1.75], ..."ASDFGHJKL;'", ['Enter', 2.25]],
      [['Shift', 2.25], ...'ZXCVBNM,./', ['Shift', 2.75]],
      ['fn', 'Ctrl', 'Alt', ['cmd', 1.25], ['Space', 5.5], ['cmd', 1.25], 'Alt', '←', '↓', '→'],
    ]
    function notebookKey(x, z, width, depth) {
      const key = plate(laptop, keycap, x, 1.072, z, width, depth, 0.2, 0.196, 0.048)
      // Sample one continuous keyboard atlas only on the flat top of each key.
      const face = new T.ShapeGeometry(outline(width - 0.104, depth - 0.104, 0.142), 6)
      const { uv, position } = face.attributes
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, 0.5 + (x + position.getX(i)) / (15 * 1.816), 0.5 + (position.getY(i) - z - 3.9) / (6 * 1.864))
      }
      mesh(key, face, printed, 0, 0, 0.101)
    }
    for (const [row, keys] of rows.entries()) {
      let u = 0
      for (const item of keys) {
        const [label, units] = Array.isArray(item) ? item : [item, 1]
        const x = (u + units / 2 - 7.5) * 1.816
        const z = -8.56 + row * 1.864
        const w = units * 1.816 - 0.164
        u += units
        if ('←↓→'.includes(label)) {
          for (const offset of label === '↓' ? [-0.46, 0.46] : [0.46]) {
            notebookKey(x, z + offset, w, 0.77)
          }
          continue
        }
        notebookKey(x, z, w, 1.68)
        if (label === 'Touch') {
          rod(laptop, alloy, [x, 1.173, z], [x, 1.184, z], 0.674)
          rod(laptop, obsidian, [x, 1.184, z], [x, 1.193, z], 0.638)
        }
      }
    }
    const holes = await texture(T, 80, 700, (_, __, i, j) => {
      const dx = (i + (floor(j / 5) % 2) * 2) % 5 - 2
      return hypot(dx, j % 5 - 2) < 1.58 ? [2, 3, 4] : [81, 82, 90]
    })
    const grille = mat(0xffffff, 0.36, 0.77, { map: holes })
    for (const x of [-14.7, 14.7])
      mesh(laptop, new T.PlaneGeometry(1.26, 11.18), grille, x, 1.157, -3.91).rotation.x = -PI / 2
    plate(laptop, black, 0, 0.85, 6.22, 13.18, 8.26, 0.32, 0.53, 0.009)
    plate(laptop, mat(0x52535c, 0.43, 0.54), 0, 1.072, 6.22, 12.98, 8.06, 0.132, 0.49, 0.025)
    for (const [side, z, length, height] of [[-1,-8.1,1.62,0.39],[-1,-5.75,0.93,0.34],[-1,-4.15,0.93,0.34],
      [1,-7.8,1.48,0.47],[1,-5.33,0.93,0.34],[1,-2.54,2.66,0.21]]) {
      plate(laptop, obsidian, side * 15.632, 0.72, z, length, height, 0.04, height * 0.48, 0.015)
        .rotation.set(0, side * PI / 2, 0)
      if (length === 0.93) box(laptop, alloy, side * 15.66, 0.72, z, 0.025, 0.075, 0.6)
    }
    rod(laptop, black, [-15.64, 0.72, -1.98], [-15.62, 0.72, -1.98], 0.188)
    rod(laptop, obsidian, [-13.66, 1.15, -10.55], [13.66, 1.15, -10.55], 0.31)
    plate(laptop, obsidian, 0, 1.156, -10.28, 25.1, 0.85, 0.042, 0.12, 0.014)
    const lid = group(laptop, 'Display hinge', 0, 0.85, -10.89)
    lid.rotation.x = -0.295
    // The shell wraps below the hinge. Only the upper corners of the LCD curve.
    plate(lid, aluminum, 0, 10.82, -0.044, 31.26, 21.88, 0.344, 1.24, 0.068)
    plate(lid, obsidian, 0, 10.82, 0.14, 31.1, 21.72, 0.064, 1.16, 0.003)
    const width = 30.26, height = 19.65, radius = 0.735
    const bottom = 1.45
    const active = new T.Shape()
    active.moveTo(-width / 2, 0)
    active.lineTo(width / 2, 0)
    active.absarc(width / 2 - radius, height - radius, radius, 0, PI / 2)
    active.absarc(-width / 2 + radius, height - radius, radius, PI / 2, PI)
    active.closePath()
    const panel = new T.ShapeGeometry(active, 18)
    const { position, uv } = panel.attributes
    for (let i = 0; i < position.count; i++)
      uv.setXY(i, position.getX(i) / width + 0.5, position.getY(i) / height)
    const lcd = mesh(lid, panel, screen(homepage, 1.35), 0, bottom, 0.174)
    const top = bottom + height
    moveLid = open => {
      lid.rotation.x = (1 - open) * PI / 2 - open * 0.295
      lid.position.y = 0.85 + (1 - open) * 0.7
      lcd.material.emissiveIntensity = 1.35 * clamp((open - 0.25) / 0.5)
    }
    plate(lid, obsidian, 0, top - 0.19, 0.19, 3.67, 0.91, 0.018, 0.22, 0.005)
    plate(lid, black, 0, 0.675, 0.174, 30.64, 0.86, 0.004, 0.425, 0.001)
    box(lid, graphite, 0, 1.118, 0.175, 30.97, 0.018, 0.006)
    rod(lid, alloy, [0, top - 0.32, 0.2], [0, top - 0.32, 0.206], 0.127)
    rod(lid, mat(0x0a1223, 0.12), [0, top - 0.32, 0.206], [0, top - 0.32, 0.21], 0.102)
    await power(laptop, plate)
  }
  await progress?.(0.78, 'Assembling laptop')
  await notebook()

  const board = group(root, 'Perforated panel', -56.5, 38, -35)
  board.scale.setScalar(0.84)
  const panel = new T.Shape()
  panel.moveTo(-23, -23)
  panel.lineTo(23, -23).quadraticCurveTo(25, -23, 25, -21)
  panel.lineTo(25, 21).quadraticCurveTo(25, 23, 23, 23)
  panel.lineTo(-23, 23).quadraticCurveTo(-25, 23, -25, 21)
  panel.lineTo(-25, -21).quadraticCurveTo(-25, -23, -23, -23)
  for (let i = -11; i <= 11; i++)
    for (let j = -6; j <= 6; j++) {
      const x = i * 2.09,
        y = j * 3.34 + (i % 2) * 0.65
      const slot = new T.Path()
      slot.absarc(x, y + 0.47, 0.25, 0, PI)
      slot.absarc(x, y - 0.47, 0.25, PI, 2 * PI)
      panel.holes.push(slot)
    }
  mesh(board, new T.ExtrudeGeometry(panel, { depth: 0.55, bevelEnabled: false, curveSegments: 4 }), ivory)
  for (const x of [-24, 24]) for (const y of [-22, 22]) rod(board, alloy, [x, y, -3 / board.scale.z], [x, y, 0.74], 0.34)
  await progress?.(0.82, 'Printing artwork')
  mesh(board, new T.PlaneGeometry(26, 28.5), mat(0xffffff, 0.86, 0, { map: await mountainPrint(T) }), -8, 3.6, 0.88)
  for (const x of [-17, 1]) {
    box(board, brass, x, 17.68, 1.2, 2.6, 0.83, 0.69, 0.15)
    box(board, brass, x, 18.8, 1.15, 1.22, 2.2, 0.73, 0.2)
    rod(board, brass, [x - 1.4, 17.5, 1.49], [x + 1.4, 17.5, 1.49], 0.21)
  }
  box(board, ivory, -8, -17, 4, 27, 0.6, 7, 0.23)
  box(board, ivory, -8, -16, 7.35, 27, 2, 0.5, 0.24)
  for (const x of [-21.25, 5.25]) box(board, ivory, x, -16, 4, 0.5, 2, 7, 0.23)
  rod(board, ivory, [16, -19, 4], [16, -10, 4], 3.4, 3.6)
  rod(board, rubber, [16, -10, 4], [16, -9.94, 4], 3.08)
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4,
      end = [16 + 4 * cos(a), -4 + sin(i * 14) * 1.6, 4 + 3 * sin(a)]
    const m = [green, black, brass, alloy][i % 4]
    rod(board, m, [16 + cos(a), -16, 4 + sin(a)], end, 0.39, 0.39, 6)
    rod(board, mat(0xdfb883), end, [end[0], end[1] + 1.2, end[2]], 0.39, 0.06, 6)
  }
  function hangHeadphones() {
    const hanger = group(board, 'Headphone hook', 13.55, 19, 7)
    const phones = group(hanger, 'Over-ear headphones', 0, 1.26, 0)
    const satin = mat(0x28292e, 0.46),
      leather = mat(0x212227, 0.68, 0, { roughnessMap: finish }),
      charcoal = mat(0x101115, 0.82)
    const copper = mat(0xd1a378, 0.32, 0.53)
    rod(hanger, brass, [0, 0, -6.5], [0, 0, 2], 0.52)
    rod(hanger, brass, [0, 0, 1.98], [0, 0.96, 1.98], 0.52)
    rod(hanger, brass, [0, 0, -6.5], [0, 0, -6.12], 1.16)
    // Padded arch with a flattened cross section.
    const arch = new T.PlaneGeometry(1, 1, 32, 96)
    for (let j = 0; j <= 96; j++) {
      const t = (PI * j) / 96
      for (let i = 0; i <= 32; i++) {
        const a = (i * PI) / 16
        const radius = 0.745 * cos(a)
        arch.attributes.position.setXYZ(j * 33 + i, -(7.87 + radius) * cos(t), (7.72 + radius) * sin(t) - 7.72, -1.14 * sin(a))
      }
    }
    arch.computeVertexNormals()
    mesh(phones, arch, leather)
    for (const s of [-1, 1]) {
      const x = s * 7.87
      rod(phones, satin, [x, -8.04, 0], [x, -7.6, 0], 0.71, 0.76).scale.z = 1.5
      rod(phones, black, [x, -9.87, 0], [x, -7.96, 0], 0.48)
      const cup = group(phones, s < 0 ? 'Left earcup' : 'Right earcup', s * 5.77, -15.06, 0)
      cup.rotation.order = 'ZYX'
      cup.rotation.z = -s * 0.235
      cup.rotation.y = s * 1.47
      // Oval shells, recessed microphone ring and rolled ear cushion.
      function oval(material, profile, aspect = 1.235) {
        const geometry = new T.LatheGeometry(
          profile.map(([z, r]) => new T.Vector2(r, z)),
          96
        )
        const o = mesh(cup, geometry, material)
        o.rotation.x = PI / 2
        o.scale.z = aspect
        return o
      }
      oval(satin, [
        [-0.92, 0],
        [-0.92, 3.65],
        [-0.85, 3.96],
        [-0.75, 4.07],
        [-0.54, 4.12],
        [0.15, 4.09],
        [0.5, 4.01],
        [1.08, 3.83],
        [1.63, 3.48],
        [1.92, 3.1],
        [2.04, 2.6],
        [2.12, 1.55],
        [2.15, 0],
      ])
      oval(black, [
        [-0.99, 3.86],
        [-0.94, 4.02],
        [-0.76, 4.06],
        [-0.72, 4.03],
      ])
      oval(
        leather,
        [
          [-0.9, 3.86],
          [-1.12, 4.1],
          [-1.54, 4.15],
          [-2.14, 4.06],
          [-2.5, 3.88],
          [-2.76, 3.59],
          [-2.9, 3.12],
          [-2.89, 2.72],
          [-2.75, 2.44],
          [-2.55, 2.22],
          [-2.28, 2.13],
          [-1.07, 2.11],
          [-0.9, 2.26],
          [-0.9, 3.86],
        ].reverse()
      )
      oval(charcoal, [
        [-1.19, 2.25],
        [-1.22, 0],
      ])
      oval(black, [
        [-1.45, 4.15],
        [-1.41, 4.166],
        [-1.37, 4.15],
      ])
      const pivot = group(cup, 'Swivel', 0, 4.5, 0.54)
      box(pivot, satin, 0, 0.01, 0, 2.14, 1.81, 1.39, 0.64)
      rod(pivot, black, [0, 0.79, 0], [0, 1, 0], 0.66)
      const joint = group(phones, 'Slider', x, -9.71, 0)
      box(joint, satin, 0, 0, 0, 1.8, 2.56, 2.01, 0.39)
      const arc = []
      for (let i = 0; i <= 20; i++) {
        const t = -0.48 + (0.83 * i) / 20
        arc.push([s * 3.78 * cos(t), 4.67 * sin(t), 1.199])
      }
      cord(cup, charcoal, arc, 0.065)
      for (const angle of [2.2, 3.96]) {
        const port = group(cup, 'Microphone', 3.99 * cos(angle), 4.93 * sin(angle), 0.43)
        port.rotation.z = angle
        box(port, black, 0, 0, 0, 0.19, 0.76, 0.21, 0.09)
        box(port, copper, 0.093, 0, 0, 0.025, 0.59, 0.07, 0.012)
      }
    }
  }
  hangHeadphones()

  const kb = group(root, 'Tenkeyless keyboard', centerX, 0.42, 15)
  const ink = mat(0x324626),
    cream = mat(0xfff4d3, 0.57)
  const pitch = 1.9
  const deck = group(kb, 'Sloped case', 0, 1.89, 0)
  deck.rotation.x = 0.062
  box(kb, ivory, 0, 0.55, 0, 35.38, 1.04, 13.35, 0.27)
  box(deck, ivory, 0, -0.64, 0, 35.7, 1.31, 13.7, 0.21)
  box(deck, cream, 0, 0.04, 0, 35.54, 0.2, 13.52, 0.09)
  for (const [x, z, w, d] of [
    [-3.325, 1.42, 28.62, 9.64],
    [14.725, -1.43, 5.83, 3.92],
    [14.725, 5.225, 5.83, 2],
    [14.725, 3.32, 2, 1.9],
    [-16.625, -5.23, 2, 2],
    [-10, -5.23, 7.77, 2],
    [-1.42, -5.23, 7.77, 2],
    [7.13, -5.23, 7.77, 2],
    [14.725, -5.23, 5.83, 2],
  ])
    box(deck, ink, x, 0.143, z, w, 0.04, d)
  await progress?.(0.87, 'Moulding keycaps')
  // A cylindrical dish and row-specific tilt on each moulded key.
  const profiles = new Map()
  function key(row, u, width, name, accent) {
    const w = width * pitch - 0.105
    const x = (u + width / 2 - 9.25) * pitch
    const z = row === 0 ? -5.225 : (row - 2.25) * pitch
    const space = name === 'Space'
    const h = [1.16, 1.16, 1.09, 1.04, 1.08, 1.13][row]
    const tilt = [0.11, 0.11, 0.06, 0, -0.08, -0.11][row]
    const curve = (t) => (space ? -0.09 : 0.072) * t * t
    const id = [width, row, space].join()
    if (!profiles.has(id)) {
      const g = new T.BoxGeometry(w, h, 1.8, 16, 6, 10)
      const a = g.attributes.position
      for (let i = 0; i < a.count; i++) {
        const v = vec().fromBufferAttribute(a, i)
        const t = v.y / h + 0.5
        const half = vec(w / 2 - 0.115, h / 2 - 0.115, 0.785)
        for (const [axis, n] of [
          ['x', 16],
          ['y', 6],
          ['z', 10],
        ]) {
          const j = Math.round(((abs(v[axis]) / (half[axis] + 0.115)) * n) / 2)
          v[axis] = Math.sign(v[axis]) * (j >= n / 2 - 2 ? half[axis] + 0.0575 * (j - n / 2 + 2) : (half[axis] * j) / (n / 2 - 2))
        }
        const c = v.clone().clamp(half.clone().negate(), half)
        v.sub(c).normalize().multiplyScalar(0.115).add(c)
        v.x *= 1 - (t * 0.44) / w
        v.z *= 1 - t * 0.225
        v.y += t * (curve(v.x / (w / 2 - 0.22)) - tilt * v.z)
        a.setXYZ(i, v.x, v.y, v.z)
      }
      g.computeVertexNormals()
      profiles.set(id, g)
    }
    const cap = mesh(deck, profiles.get(id), accent ? green : cream, x, 0.19 + h / 2, z)
    cap.name = name
    if (space) return
    const half = w / 2 - 0.22
    function printLegend(label, height, dz, align = 'left') {
      const g = stamp(label).clone()
      const scale = Math.min(height / 66, (2 * half - 0.38) / (2 * g.boundingBox.max.x))
      const offset = align === 'center' ? 0 : (align === 'right' ? 1 : -1) * (half - 0.2 - g.boundingBox.max.x * scale)
      const a = g.attributes.position
      for (let i = 0; i < a.count; i++) {
        const dx = offset + a.getX(i) * scale
        const depth = dz - a.getY(i) * scale
        a.setXYZ(i, dx, h / 2 + 0.006 + curve(dx / half) - tilt * depth, depth)
      }
      g.computeVertexNormals()
      g.computeBoundingBox()
      mesh(cap, g, accent ? cream : ink)
    }
    const shifted = shiftedSymbols[name]
    if (shifted) {
      printLegend(shifted, 0.292, -0.316)
      printLegend(name, 0.292, 0.218)
    } else if ('←↑↓→'.includes(name)) {
      printLegend(name, 0.39, 0, 'center')
    } else if (name.endsWith('Icon')) {
      printLegend(name, 0.285, -0.23)
    } else {
      const lines = name.split(' ')
      const right = ['Backspace', 'Enter'].includes(name) || (name === 'Shift' && u > 0)
      const stacked = lines.length > 1 && width === 1
      if (stacked) {
        printLegend(lines[0], 0.234, -0.287)
        printLegend(lines[1], 0.234, 0.108)
      } else {
        const height = name.length === 1 ? 0.36 : row === 0 ? 0.29 : 0.259
        printLegend(name, height, -0.252, right ? 'right' : 'left')
      }
    }
  }
  function keyRow(row, u, items, accent = false) {
    for (const item of items) {
      const [name, w = 1] = Array.isArray(item) ? item : [item]
      key(row, u, w, name, accent || (w !== 1 && name !== 'Space' && !shiftedSymbols[name]))
      u += w
    }
  }
  keyRow(0, 0, ['Esc'], true)
  for (let i = 0; i < 3; i++)
    keyRow(
      0,
      2 + i * 4.5,
      Array.from({ length: 4 }, (_, j) => 'F' + (i * 4 + j + 1)),
      i === 1
    )
  keyRow(1, 0, [...'\u00601234567890-=', ['Backspace', 2]])
  keyRow(2, 0, [['Tab', 1.5], ...'QWERTYUIOP[]', ['\\', 1.5]])
  keyRow(3, 0, [['Caps Lock', 1.75], ..."ASDFGHJKL;'", ['Enter', 2.25]])
  keyRow(4, 0, [['Shift', 2.25], ...'ZXCVBNM,./', ['Shift', 2.75]])
  keyRow(5, 0, [
    ['Ctrl', 1.25],
    ['MetaIcon', 1.25],
    ['Alt', 1.25],
    ['Space', 6.25],
    ['Alt', 1.25],
    ['MetaIcon', 1.25],
    ['MenuIcon', 1.25],
    ['Ctrl', 1.25],
  ])
  keyRow(0, 15.5, ['Print Screen', 'Scroll Lock', 'Pause Break'], true)
  keyRow(1, 15.5, ['Insert', 'Home', 'Page Up'], true)
  keyRow(2, 15.5, ['Delete', 'End', 'Page Down'], true)
  keyRow(4, 16.5, ['↑'], true)
  keyRow(5, 15.5, ['←', '↓', '→'], true)
  for (const x of [13.8, 14.7])
    rod(deck, x === 13.8 ? mat(0x192421, 0.25, 0, { emissive: 0x337ccc }) : black, [x, 0.14, 1.43], [x, 0.19, 1.43], 0.122)
  await progress?.(0.93, 'Shaping the mouse')
  buildMouse()
  function buildMouse() {
    const mouse = new T.Group()
    mouse.name = 'Ergonomic mouse'
    const graphite = mat(0x414347, 0.52),
      grip = mat(0x35383c, 0.78, 0, { roughnessMap: finish })
    const lip = mat(0x505359, 0.37, 0.31),
      gap = mat(0x08090b, 0.68),
      steel = mat(0xd8dbdf, 0.24, 0.74)
    // Longitudinal stations: z, left shoulder, right flank, crown height,
    // drop to little finger, left edge of foot, base height, inset of thumb well.
    const stations = [
      [-6.24, -1.69, 1.37, 1.64, 0.5, -1.64, 1.31, 0],
      [-6.08, -2.22, 1.97, 1.82, 0.66, -2.06, 1.13, 0],
      [-5.6, -2.62, 2.41, 2.15, 0.82, -2.35, 0.73, 0.06],
      [-4.3, -2.69, 2.59, 2.99, 1.12, -2.29, 0.27, 0.25],
      [-3.2, -2.72, 2.7, 3.62, 1.34, -2.23, 0.14, 0.45],
      [-2.42, -2.75, 2.76, 4.03, 1.51, -2.63, 0.09, 0.68],
      [-1.8, -2.79, 2.8, 4.33, 1.64, -3.81, 0.07, 0.82],
      [-1.16, -2.82, 2.85, 4.59, 1.76, -4.66, 0.06, 0.95],
      [0, -2.85, 2.97, 4.94, 1.84, -5.06, 0.05, 0.94],
      [1.14, -2.79, 3.11, 5.06, 1.78, -5.32, 0.05, 0.71],
      [2.28, -2.68, 3.22, 4.82, 1.52, -5.46, 0.06, 0.24],
      [3.1, -2.49, 3.19, 4.42, 1.35, -5.39, 0.08, 0.06],
      [3.89, -2.27, 3.02, 3.85, 1.16, -4.45, 0.1, 0],
      [4.76, -1.96, 2.64, 3.04, 0.89, -3.06, 0.18, 0],
      [5.51, -1.49, 1.99, 2.14, 0.61, -1.91, 0.31, 0],
      [6.04, -0.84, 1.06, 1.33, 0.31, -0.97, 0.47, 0],
      [6.24, -0.08, 0.1, 0.97, 0.05, -0.09, 0.84, 0],
    ]
    function section(z) {
      const i = Math.max(
        0,
        Math.min(
          stations.length - 2,
          stations.findLastIndex((row) => row[0] <= z)
        )
      )
      const a = stations[Math.max(0, i - 1)],
        b = stations[i],
        c = stations[i + 1],
        d = stations[Math.min(i + 2, stations.length - 1)]
      const span = c[0] - b[0],
        t = clamp((z - b[0]) / span)
      return b.map(
        (v, k) =>
          v +
          (c[k] - v) * t * t * (3 - 2 * t) +
          span * t * (1 - t) * (((1 - t) * (c[k] - a[k])) / (c[0] - a[0]) - (t * (d[k] - v)) / (d[0] - b[0]))
      )
    }
    const mix = (a, b, t) => a + (b - a) * t
    function crown(s, u, lift = 0) {
      const [z, left, right, h, drop] = s
      const nose = clamp((-z - 3.35) / 2.89)
      return vec(
        mix(left, right, u),
        h - drop * (0.25 * u + 0.75 * u * u) - (0.07 + 0.24 * clamp((z - 1) / 2)) * (1 - u) ** 12 + lift,
        z + nose * (0.08 + 0.69 * u * u)
      )
    }
    // A patch runs clockwise around the cross section and from nose to heel.
    function skin(p, m, n, k, sample) {
      const g = new T.PlaneGeometry(1, 1, n, k)
      const a = g.attributes.position
      for (let j = 0; j <= k; j++) {
        const at = sample(j / k)
        for (let i = 0; i <= n; i++) {
          const v = at(i / n)
          a.setXYZ(j * (n + 1) + i, v.x, v.y, v.z)
        }
      }
      g.computeVertexNormals()
      return mesh(p, g, m)
    }
    function shell(t) {
      const s = section(mix(-6.24, 6.24, t))
      const [z, l, r, h, drop, foot, bottom, inset] = s
      const A = crown(s, 0),
        B = crown(s, 1)
      const fade = clamp((z - 1.03) / 2.93)
      const heel = fade * fade * (3 - 2 * fade) * clamp((l - foot) / 2)
      const f = clamp((r - l) / 4) * clamp((h - bottom) / 2.2)
      const leftAt = (x, v) => vec(x, mix(A.y, bottom, v), A.z)
      const rightAt = (x, v) => vec(x, mix(B.y, bottom, v), B.z)
      const thumb = new T.CatmullRomCurve3(
        [
          A,
          leftAt(l - (0.13 + 0.21 * heel) * f, 0.045),
          leftAt(l - (0.17 + 0.44 * heel) * f, 0.16),
          leftAt(l - (0.14 + 0.71 * heel) * f, 0.29),
          leftAt(l + (0.12 - 1.07 * heel) * f, 0.38),
          leftAt(l + inset * 0.53 - 1.2 * f * heel, 0.57),
          leftAt(l + inset * 0.47 - 1.42 * f * heel, 0.7),
          leftAt(mix(l, foot, 0.49 + 0.29 * heel) + inset * 0.21, 0.81),
          leftAt(foot + 0.18 * f, 0.88),
          leftAt(foot, 0.93),
        ],
        false,
        'catmullrom',
        0.4
      )
      const flank = new T.CatmullRomCurve3([
        B,
        rightAt(r + 0.16 * f, 0.07),
        rightAt(r + 0.18 * f, 0.45),
        rightAt(r + 0.085 * f, 0.75),
        rightAt(r - 0.04 * f, 0.91),
      ])
      const L = thumb.getPoint(1),
        R = flank.getPoint(1)
      return { s, L, R, thumb, flank, bottom, f }
    }
    const slices = 160
    const sections = Array.from({ length: slices + 1 }, (_, i) => shell(i / slices))
    const slice = (t) => sections[Math.round(t * slices)]
    skin(mouse, graphite, 60, slices, (t) => {
      const { s } = slice(t)
      return (u) => crown(s, u, -0.017 * clamp((s[0] - 1.35) * 1.7) * sin(14 * u + 7 * s[0]) * sin(PI * u))
    })
    for (const left of [true, false]) {
      skin(mouse, grip, 84, slices, (t) => {
        const { s, thumb, flank, f } = slice(t)
        return (u) => {
          const v = left ? 1 - u : u
          const a = (left ? thumb : flank).getPoint(v)
          const phase = 2 * PI * (s[0] * 0.74 + a.y * 1.18 - a.x * 0.56)
          const depth =
            (0.5 + 0.5 * cos(phase)) ** 3 * 0.028 * f * clamp((v - 0.36) * 6) * clamp((1 - v) * 10) * clamp((s[0] + 2.3) * 2)
          a.x += depth * (left ? 1 : -1)
          a.y -= depth * v
          return a
        }
      })
    }
    skin(mouse, lip, 14, slices, (t) => {
      const { L, R, bottom, f } = slice(t)
      const curve = new T.CatmullRomCurve3(
        [R, vec(R.x - 0.14 * f, bottom, R.z), vec((R.x + L.x) / 2, bottom, (R.z + L.z) / 2), vec(L.x + 0.16 * f, bottom, L.z), L],
        false,
        'catmullrom',
        0.2
      )
      return (u) => curve.getPoint(u)
    })
    for (const t of [0, 1]) {
      const { s, thumb, flank, L, R } = slice(t)
      const rim = []
      for (let i = 0; i < 32; i++) rim.push(crown(s, i / 32))
      for (let i = 0; i <= 32; i++) rim.push(flank.getPoint(i / 32))
      for (let i = 0; i <= 32; i++) rim.push(thumb.getPoint(1 - i / 32))
      rim.push(rim[0])
      if (!t) rim.reverse()
      skin(
        mouse,
        graphite,
        rim.length - 1,
        1,
        (v) => (u) => rim[Math.round(u * (rim.length - 1))].clone().lerp(L.clone().lerp(R, 0.5), v)
      )
    }

    // Two independent paddles wrap around the wheel cassette.
    function paddle(right, u, t, lift) {
      const gapWidth = 0.008 + 0.121 * clamp((t - 0.263) * 31)
      const x = right ? mix(0.5 + gapWidth, 0.974, u) : mix(0.013, 0.5 - gapWidth, u)
      const end = -1.54 + 0.46 * (1 - abs(2 * x - 1))
      return crown(section(mix(-6.21, end, t)), x, lift)
    }
    for (const right of [false, true]) {
      skin(mouse, graphite, 36, 88, (t) => (u) => paddle(right, u, t, 0.105))
      for (const side of [0, 1]) {
        skin(mouse, gap, 1, 88, (t) => (u) => paddle(right, side, t, 0.105 * (side ? 1 - u : u)))
        skin(mouse, gap, 36, 1, (v) => (u) => paddle(right, u, side, 0.105 * (side ? 1 - v : v)))
      }
      // Black shadow line where the paddles meet the palm and centre strip.
      for (const edge of [0, 1]) {
        skin(mouse, gap, 1, 88, (t) => (v) => {
          const p = paddle(right, edge, t, 0.103)
          p.x += (edge ? v : v - 1) * 0.042
          return p
        })
      }
      skin(mouse, gap, 36, 1, (v) => (u) => {
        const p = paddle(right, u, 1, 0.104)
        p.z += v * 0.054
        return p
      })
    }
    const mag = group(mouse, 'Scroll wheel', -0.045, 2.66, -3.74)
    mag.rotation.x = -0.527
    mag.rotation.z = -0.19
    box(mag, gap, 0, 0.27, 0, 1.15, 0.55, 2.28, 0.24)
    function roller(p, width, r, count) {
      rod(p, steel, [-width / 2, 0, 0], [width / 2, 0, 0], r, r, 80)
      for (let i = 0; i < count; i++) {
        const a = (2 * PI * i) / count
        for (const s of [-1, 1]) {
          const y = r * cos(a),
            z = r * sin(a)
          rod(p, silver, [s * 0.085, y, z], [s * (width / 2 - 0.04), y, z], 0.021, 0.021, 6)
        }
      }
      rod(p, lip, [-0.085, 0, 0], [0.085, 0, 0], r + 0.006, r + 0.006, 80)
    }
    roller(mag, 0.81, 1.08, 72)
    const mode = group(mouse, 'Mode shift', ...crown(section(-1.44), 0.5, 0.025).toArray())
    mode.rotation.x = -0.422
    mode.rotation.z = -0.27
    box(mode, gap, 0, 0, 0, 0.68, 0.16, 1.03, 0.079)
    box(mode, graphite, 0, 0.086, 0, 0.57, 0.14, 0.88, 0.067)
    const side = group(mouse, 'Thumb controls', -2.94, 3.85, -0.37)
    side.rotation.x = -0.34
    function capsule(y, z, length, height, x, m) {
      const shape = new T.Shape()
      const half = (length - height) / 2
      shape.absarc(half, 0, height / 2, -PI / 2, PI / 2)
      shape.absarc(-half, 0, height / 2, PI / 2, PI * 1.5)
      shape.closePath()
      const g = new T.ExtrudeGeometry(shape, { depth: 0.36, bevelThickness: 0.045, bevelSize: 0.035, bevelSegments: 4 })
      mesh(side, g, m, x + 0.36, y, z).rotation.y = -PI / 2
    }
    capsule(0, 0, 4, 1.16, -0.07, gap)
    capsule(0, 0, 3.92, 1.07, -0.092, graphite)
    const barrel = group(side, 'Horizontal scroll', 0.04, 0, -0.42)
    barrel.rotation.y = PI / 2
    roller(barrel, 1.89, 0.49, 36)
    box(side, mat(0x96f039, 0.3, 0, { emissive: 0x639913 }), -0.158, 0.015, 1.14, 0.057, 0.105, 0.42, 0.028)
    for (const z of [-0.91, 0.55]) {
      capsule(-0.97, z, 1.44, 0.426, -0.006, gap)
      box(side, graphite, 0.011, -0.97, z, 0.26, 0.33, 1.31, 0.128)
    }
    // Match the product envelope before posing it on the desk mat.
    const bounds = new T.Box3().setFromObject(mouse, true)
    mouse.scale.set(8.43, 5.1, 12.49).divide(bounds.getSize(vec()))
    mouse.rotation.y = -0.115
    put(root, mouse, centerX + 26, 0.42 - bounds.min.y * mouse.scale.y, 15)
  }

  function light(color, intensity, w, h, pos, aim) {
    const lamp = put(scene, new T.RectAreaLight(color, intensity, w, h), ...pos)
    lamp.lookAt(...aim)
    return lamp
  }
  const diffuser = box(root, mat(0x0, 0.4, 0, { emissive: 0xffb45b, emissiveIntensity: 18 }), 0, 76, -26, 145, 0.6, 1, 0.24)
  const deskLight = light(0xffb764, 37, 1.45, 0.05, [0, 0.75, -0.25], [0, 0.18, -0.26])
  const roomLights = [
    light(0xffeddd, 8.2, 0.79, 1.04, [1.34, 0.86, 0.43], [0, 0.24, 0]),
    light(0xbacfff, 3.3, 0.82, 0.52, [-0.31, 1.18, 0.87], [-0.34, 0.36, 0]),
    light(0xbacbff, 1.4, 1.4, 0.56, [-0.5, -0.35, 1.27], [0, -0.47, 0]),
  ].map(light => ({ light, intensity: light.intensity }))
  const spot = put(scene, new T.SpotLight(0xffedcf, 4, 0, 0.21, 0.82, 2), 0.05, 0.327, -0.02)
  spot.target = group(scene, 'Reading light target', -0.475, 0.05, 0.145)
  const stripEmission = diffuser.material.emissiveIntensity
  const deskIntensity = deskLight.intensity
  const spotIntensity = spot.intensity
  function setLighting({ roomLights: level = 1, lamp = 1 }) {
    for (const { light, intensity } of roomLights) light.intensity = intensity * level
    diffuser.material.emissiveIntensity = stripEmission * lamp
    deskLight.intensity = deskIntensity * lamp
    spot.intensity = spotIntensity * lamp
  }
  updates.set(scene, (state) => {
    const { monitor, lid } = state
    setLighting(state)
    desktop.material.emissiveIntensity = 1.42 * monitor
    indicator.material.emissiveIntensity = monitor
    moveLid(lid)
  })
  frame({ camera })
  await progress?.(1, 'Desk ready')
  return { scene, camera, setLighting }
}

// Printed legends, traced from rendered labels. Coordinates are relative to the centre of each print.
const artwork = {
  A: '-7,32 -32,-33 -20,-33 -15,-18 -13,-16 12,-16 18,-33 31,-33 6,32/-1,19 2,15 9,-6 8,-7 -9,-7 -10,-6 -3,16',
  B: '-26,32 -26,-33 12,-33 22,-29 26,-25 28,-20 28,-9 26,-4 22,0 17,2 23,7 25,11 25,22 23,26 14,32/-15,-5 -13,-3 11,-4 16,-9 17,-12 16,-18 11,-23 7,-24 -14,-24 -15,-23/-15,22 -14,23 8,23 13,19 14,16 13,10 7,5 -14,5 -15,6',
  C: '-4,34 -15,30 -25,20 -30,7 -30,-8 -25,-21 -18,-29 -7,-34 4,-35 17,-31 25,-23 29,-13 29,-8 18,-8 15,-18 10,-23 6,-25 -4,-25 -10,-22 -15,-16 -19,-4 -18,8 -14,17 -9,22 -5,24 3,25 11,22 16,16 17,12 29,12 29,14 24,25 18,30 7,34',
  D: '-27,32 -27,-33 7,-33 17,-29 26,-19 29,-9 29,9 27,16 23,23 16,29 8,32/-14,23 6,22 11,19 16,13 18,5 17,-11 15,-15 7,-22 -1,-24 -14,-24 -15,-23 -15,22',
  E: '-23,32 -23,-32 -22,-33 25,-33 25,-23 -10,-23 -11,-22 -11,-5 -10,-4 22,-4 22,5 -10,5 -11,6 -11,22 -10,23 25,23 25,32',
  F: '25,32 -21,32 -21,-33 -9,-33 -9,-5 -8,-4 20,-4 20,5 -8,5 -9,6 -9,22 -8,23 25,23',
  G: '-18,29 -27,19 -31,8 -31,1 -32,0 -31,-9 -25,-23 -19,-29 -9,-34 -3,-35 8,-34 13,-32 19,-27 21,-30 21,-33 29,-33 29,1 1,1 1,-7 17,-7 18,-8 18,-12 15,-19 6,-25 -5,-25 -11,-22 -16,-17 -20,-6 -20,5 -16,16 -10,22 -1,25 6,24 10,22 15,17 17,12 28,12 27,18 23,25 17,30 6,34 -6,34',
  H: '-27,32 -27,-33 -16,-33 -16,-5 -15,-4 13,-4 14,-5 14,-33 26,-33 26,32 14,32 14,7 13,6 -14,6 -16,8 -16,32',
  I: '-6,32 -6,-33 5,-33 5,32',
  J: '17,32 6,32 6,-14 4,-22 0,-25 -7,-25 -11,-22 -13,-10 -24,-10 -23,-23 -21,-27 -16,-32 -8,-35 4,-34 11,-31 15,-26 17,-19',
  K: '-25,32 -25,-33 -14,-33 -14,-12 -5,-3 -1,-6 17,-33 32,-33 4,6 30,32 15,32 -12,4 -14,5 -14,32',
  L: '-20,32 -20,-33 25,-33 25,-23 -8,-23 -9,-22 -9,32',
  M: '-35,32 -35,-33 -24,-33 -24,14 -23,15 -6,-33 4,-33 20,12 22,14 23,13 23,-33 33,-33 33,32 17,32 0,-17 -2,-15 -18,32',
  N: '-27,32 -27,-33 -16,-33 -16,12 -15,13 12,-31 14,-33 26,-33 26,32 15,32 15,-13 14,-14 -13,30 -15,32',
  O: '-6,34 -17,30 -27,20 -32,6 -32,-7 -29,-17 -23,-26 -12,-33 2,-35 8,-34 17,-30 25,-22 30,-11 31,5 28,16 20,27 9,33/-1,25 5,24 11,21 16,15 19,7 19,-8 17,-14 9,-23 4,-25 -6,-25 -10,-23 -17,-16 -20,-8 -20,7 -17,15 -9,23',
  P: '16,31 13,32 -24,32 -24,-33 -13,-33 -13,-9 -12,-8 11,-8 19,-5 24,0 27,7 26,21 23,26/-13,22 -12,23 8,23 12,21 15,17 16,12 14,6 12,4 4,1 -12,1 -13,2',
  Q: '-17,30 -27,20 -32,6 -32,-7 -28,-19 -23,-26 -12,-33 3,-35 15,-31 25,-39 30,-33 22,-25 27,-19 31,-6 31,5 27,18 20,27 9,33 -6,34/-1,25 5,24 11,21 16,15 19,7 19,-7 17,-14 13,-18 8,-13 5,-12 0,-18 5,-23 4,-25 -6,-25 -10,-23 -17,-16 -20,-8 -20,7 -17,15 -9,23',
  R: '-26,32 -26,-33 -15,-33 -15,-7 -14,-6 6,-6 9,-7 14,-12 15,-15 15,-24 17,-33 29,-33 26,-23 25,-9 23,-5 18,-2 24,3 27,10 27,19 24,26 14,32/-15,22 -14,23 8,23 11,22 15,18 15,9 9,3 -14,3 -15,4',
  S: '-6,34 -17,30 -22,25 -25,17 -24,8 -18,1 -14,-1 11,-8 15,-14 14,-19 11,-23 6,-25 -5,-25 -13,-20 -15,-17 -16,-11 -27,-11 -27,-17 -22,-27 -17,-31 -10,-34 5,-35 13,-33 19,-30 23,-26 26,-20 26,-9 24,-5 18,1 -9,9 -13,14 -13,19 -9,23 -2,25 7,23 12,18 13,13 24,13 24,19 21,25 16,30 5,34',
  T: '-27,32 -27,23 -7,23 -6,22 -6,-33 5,-33 5,21 7,23 26,23 26,32',
  U: '-28,32 -28,-9 -27,-10 -27,-17 -23,-26 -13,-33 -4,-35 9,-34 19,-29 23,-24 26,-17 26,32 15,32 15,-12 13,-18 8,-23 2,-25 -7,-24 -13,-20 -16,-13 -16,32',
  V: '-29,32 -8,-32 -7,-33 6,-33 28,32 16,32 0,-17 -2,-16 -16,31 -17,32',
  W: '-43,32 -26,-33 -14,-33 -1,15 1,12 12,-33 24,-33 25,-32 42,32 30,32 20,-12 18,-15 14,-3 6,32 -7,32 -17,-9 -20,-15 -24,-2 -31,31 -32,32',
  X: '-29,32 -8,2 -8,0 -30,-33 -17,-33 -1,-9 15,-33 30,-33 7,0 7,2 28,32 15,32 0,10 -15,32',
  Y: '-31,32 -6,-8 -6,-33 5,-33 5,-8 30,32 17,32 0,4 -17,32',
  Z: '-24,32 -24,23 9,23 10,22 -27,-23 -27,-33 26,-33 26,-23 -10,-23 -11,-22 26,24 26,31 25,32',
  1: '-3,31 -4,27 -9,23 -14,21 -21,21 -21,12 -6,12 -5,11 -5,-33 6,-33 6,31',
  2: '-9,31 -17,24 -20,18 -21,8 -11,8 -10,15 -8,19 -4,23 -1,24 5,23 9,20 11,16 11,9 3,-1 -13,-12 -19,-19 -22,-26 -22,-33 22,-33 22,-24 -8,-24 -9,-23 -2,-15 8,-9 17,-1 21,6 22,15 19,24 11,31 8,32',
  3: '-7,32 -12,30 -19,23 -22,11 -11,11 -10,18 -5,23 0,24 5,22 9,17 9,12 4,6 -5,4 -5,-3 7,-5 11,-9 12,-16 8,-23 0,-26 -6,-25 -11,-20 -13,-12 -23,-12 -23,-18 -19,-27 -15,-31 -8,-34 6,-34 15,-30 19,-26 22,-20 22,-9 18,-2 12,2 18,7 20,17 17,25 13,29 6,32',
  4: '3,31 -24,-7 -24,-18 3,-18 4,-19 4,-33 14,-33 14,-19 15,-18 22,-18 22,-10 15,-10 14,-9 14,31/3,17 4,16 4,-9 3,-10 -14,-10 -15,-9',
  5: '-15,31 -21,-4 -11,-4 -6,1 2,2 6,0 11,-7 11,-18 5,-25 -1,-26 -7,-24 -11,-20 -12,-15 -23,-15 -21,-24 -16,-30 -8,-34 9,-33 13,-31 18,-26 21,-20 22,-6 20,0 14,7 7,10 -2,10 -9,6 -10,8 -6,22 19,22 19,30 18,31',
  6: '-5,32 -10,30 -17,23 -21,15 -23,5 -22,-15 -19,-24 -13,-31 -7,-34 7,-34 16,-29 21,-21 22,-17 21,-4 15,5 7,9 -3,9 -11,4 -12,5 -11,13 -8,19 -1,24 5,23 9,19 10,15 21,15 21,17 17,26 12,30 7,32/-2,1 5,0 11,-7 11,-17 9,-21 2,-26 -1,-26 -7,-23 -11,-17 -11,-8 -9,-4',
  7: '21,31 -23,31 -23,22 9,22 10,21 3,13 -7,-4 -13,-22 -14,-33 -3,-33 -1,-19 2,-9 9,6 21,22',
  8: '-8,32 -13,30 -18,25 -20,21 -20,10 -18,6 -13,2 -22,-7 -23,-19 -20,-26 -15,-31 -8,-34 7,-34 14,-31 19,-26 22,-20 22,-9 20,-5 12,2 18,7 20,14 19,22 15,28 10,31/-6,-4 2,-3 7,-5 10,-8 12,-12 12,-16 10,-21 7,-24 3,-26 -4,-26 -11,-21 -13,-13 -11,-8/-4,24 3,24 9,18 10,15 9,10 3,5 -3,5 -7,7 -10,11 -10,18',
  9: '-8,32 -17,27 -22,19 -23,15 -22,2 -16,-7 -8,-11 2,-11 10,-6 11,-7 10,-15 8,-20 4,-24 -1,-26 -6,-25 -10,-21 -11,-17 -22,-17 -19,-26 -13,-32 -8,-34 4,-34 13,-29 19,-20 22,-8 21,14 17,24 11,30 6,32/-3,24 5,22 10,15 10,6 8,2 4,-2 1,-3 -6,-2 -12,6 -12,15 -10,19 -6,23',
  0: '-7,32 -16,26 -21,16 -23,4 -22,-14 -18,-25 -11,-32 -7,-34 6,-34 15,-28 20,-18 22,-8 21,12 17,23 12,29 6,32/-1,24 3,23 7,20 11,9 10,-16 7,-22 0,-26 -7,-23 -12,-11 -11,13 -7,21',
  '-': '-14,-3 -14,-13 13,-13 13,-3',
  '=': '-24,-15 -24,-23 -23,-24 23,-24 23,-15;-24,3 -24,-5 23,-5 23,4 -23,4',
  '[': '-7,34 -7,-51 13,-51 13,-43 3,-41 3,25 4,26 13,26 13,34',
  ']': '-14,34 -14,26 -4,26 -3,25 -3,-41 -4,-42 -13,-42 -14,-43 -14,-50 -13,-51 6,-51 7,-50 7,34',
  '\\': '-19,34 8,-35 17,-35 16,-29 -9,34',
  ';': '6,-21 -7,-21 -7,-33 -1,-34 -2,-39 -7,-43 -6,-48 -1,-46 5,-39;-7,13 -7,1 6,1 6,13',
  "'": '-5,32 -5,7 4,7 4,32',
  ',': '6,-21 -7,-21 -7,-33 -1,-34 -2,-39 -7,-43 -6,-48 -1,-46 5,-39',
  '.': '-7,-21 -7,-33 6,-33 6,-21',
  '/': '18,34 8,34 -19,-34 -18,-35 -9,-35',
  '`': '-14,34 -1,21 6,21 4,26 -2,34',
  '~': '-22,-10 -18,-18 -13,-12 -6,-12 4,-17 11,-18 16,-16 21,-9 18,-2 12,-8 7,-8 -7,-2 -12,-2 -17,-4',
  '!': '-7,-22 -7,-33 6,-33 6,-22;-6,32 -6,7 -5,6 -4,-11 -3,-15 2,-15 5,6 5,32',
  '@': '-5,34 -16,30 -27,20 -32,9 -33,3 -32,-9 -27,-20 -17,-30 -7,-34 6,-35 18,-31 29,-20 22,-20 18,-24 4,-29 -9,-27 -14,-24 -22,-15 -25,-6 -25,7 -21,16 -16,22 -10,26 -4,28 6,28 16,24 22,18 25,12 26,6 24,-4 22,-8 17,-13 14,-14 12,-12 12,-9 19,17 13,17 11,13 7,17 4,18 -3,18 -11,14 -17,6 -19,0 -19,-10 -16,-16 -10,-20 -2,-20 4,-16 8,-20 14,-20 24,-14 30,-5 32,3 32,10 28,21 20,29 7,34/3,11 8,6 8,-2 2,-11 -1,-13 -7,-13 -11,-8 -10,2 -3,10',
  '#': '-8,31 -10,14 -12,12 -20,12 -20,5 -13,5 -12,4 -13,-6 -14,-7 -23,-7 -23,-13 -14,-15 -17,-33 -9,-33 -8,-20 -6,-14 2,-14 3,-15 1,-33 8,-33 11,-15 20,-13 19,-7 12,-6 13,4 14,5 22,5 22,12 15,13 17,31 10,31 9,30 8,17 6,12 -2,12 -3,13 -1,31/-3,5 5,5 6,4 5,-5 3,-7 -5,-7 -6,-6 -5,2',
  $: '-2,41 -2,35 -11,33 -18,29 -23,20 -23,11 -20,5 -16,1 -2,-5 -2,-25 -3,-26 -9,-25 -13,-20 -14,-13 -24,-13 -24,-20 -18,-30 -13,-33 -3,-35 -2,-42 1,-42 3,-35 12,-33 20,-27 23,-21 24,-13 21,-4 16,1 2,7 2,25 3,26 10,22 12,16 22,16 21,23 19,27 13,32 3,34 2,41/3,-6 9,-8 13,-13 12,-21 6,-26 2,-25 2,-7/-4,26 -2,25 -2,9 -3,8 -9,10 -12,14 -12,21 -9,24',
  '%': '18,2 14,0 8,-8 7,-12 8,-24 13,-32 17,-34 28,-34 32,-32 37,-25 38,-11 36,-5 30,1/21,-4 24,-4 27,-6 30,-15 29,-23 25,-28 20,-28 16,-22 15,-16 16,-10 18,-6;-29,32 -33,30 -38,23 -39,19 -38,5 -35,0 -31,-3 -19,-4 -16,-3 -11,2 -8,10 -9,22 -12,28 -16,31/-26,26 -21,26 -17,20 -17,8 -22,2 -25,2 -28,4 -31,13 -30,21;20,33 13,33 -22,-35 -15,-35',
  '^': '-4,31 -20,-2 -11,-2 -5,11 0,19 10,-2 19,-2 3,31',
  '&': '-12,32 -17,27 -19,22 -19,16 -17,10 -13,4 -18,1 -25,-6 -27,-10 -26,-24 -20,-31 -13,-34 0,-34 7,-31 11,-27 17,-33 31,-33 18,-18 22,-10 23,-2 14,-2 13,-8 11,-9 3,0 3,2 11,9 13,13 14,20 11,28 7,32 1,34 -7,34/-7,-3 6,-19 -2,-26 -9,-26 -15,-22 -17,-16 -15,-9/-5,26 0,26 4,21 4,16 -2,9 -4,9 -9,16 -9,22',
  '*': '-4,32 -4,23 -5,22 -14,25 -16,20 -8,17 -6,15 -12,7 -8,4 -6,4 -1,12 7,4 11,8 5,15 7,17 15,19 13,25 11,25 4,22 3,23 3,32',
  '(': '4,34 -6,13 -9,-3 -9,-14 -5,-33 0,-44 5,-51 13,-51 5,-33 2,-19 2,2 4,12 13,34',
  ')': '-14,34 -8,22 -3,3 -3,-19 -5,-29 -9,-41 -14,-50 -13,-51 -5,-51 5,-30 8,-15 8,-2 4,16 -5,34',
  _: '-24,-41 -23,-45 22,-45 23,-44 22,-40 -23,-40',
  '+': '-5,13 -5,-4 -6,-5 -23,-5 -24,-6 -24,-14 -23,-15 -6,-15 -5,-16 -5,-33 4,-33 4,-16 5,-15 22,-15 23,-14 23,-5 5,-5 4,-4 4,13',
  '{': '4,34 -2,31 -5,27 -6,0 -8,-2 -14,-4 -14,-13 -9,-14 -6,-18 -6,-40 -4,-45 2,-50 14,-51 14,-43 7,-42 4,-38 4,-15 2,-11 -2,-9 4,-2 4,21 7,25 14,26 14,34',
  '}': '-15,34 -15,26 -10,26 -5,22 -5,-1 -4,-4 1,-8 -5,-15 -5,-39 -8,-42 -15,-42 -15,-51 -6,-51 1,-48 4,-44 5,-41 5,-18 8,-14 14,-12 14,-5 9,-3 5,1 5,25 3,29 -4,34',
  '|': '-5,39 -5,-53 4,-53 4,39',
  ':': '-7,-21 -7,-33 6,-33 6,-21;-7,13 -7,1 6,1 6,13',
  '"': '3,32 3,7 12,7 12,32;-13,32 -13,7 -4,7 -4,32',
  '<': '23,14 -23,-6 -24,-13 23,-34 23,-24 -10,-10 23,5',
  '>': '-24,14 -24,5 9,-10 -24,-25 -24,-34 23,-13 22,-6',
  '?': '-7,-22 -7,-33 5,-33 5,-22;-5,34 -12,31 -17,27 -21,19 -21,12 -11,12 -11,15 -8,22 -4,25 3,25 8,20 9,12 -2,0 -5,-7 -5,-15 4,-15 5,-9 8,-4 18,5 20,9 21,17 18,26 13,31 5,34',
  '←': '-11,33 -43,1 -11,-32 -6,-27 -29,-4 -28,-3 39,-3 39,4 -28,4 -29,5 -6,28',
  '↑': '-1,43 -33,11 -28,6 -5,29 -4,28 -4,-39 3,-39 3,28 4,29 27,6 32,11',
  '↓': '-4,40 -4,-27 -5,-28 -28,-5 -33,-10 0,-42 32,-10 27,-5 4,-28 3,-27 3,40',
  '→': '10,33 5,28 28,5 27,4 -40,4 -40,-3 27,-3 28,-4 5,-27 10,-32 42,0',
  F1: '25,31 24,28 18,23 13,21 7,21 6,20 6,12 21,12 22,11 22,-33 33,-33 33,31;-1,32 -46,32 -46,-33 -35,-33 -35,-5 -34,-4 -5,-4 -5,5 -34,5 -35,6 -35,22 -34,23 -1,23',
  F2: '15,29 8,20 6,8 17,8 17,14 19,19 23,23 26,24 32,23 37,19 38,9 36,5 29,-2 18,-9 9,-18 6,-24 5,-33 49,-33 49,-24 19,-24 18,-23 24,-16 38,-7 47,3 49,9 49,16 46,24 40,30 35,32 22,32;-1,32 -46,32 -46,-33 -35,-33 -35,-5 -34,-4 -5,-4 -5,5 -34,5 -35,6 -35,22 -34,23 -1,23',
  F3: '20,32 14,29 9,24 5,11 16,11 16,15 22,23 25,24 31,23 36,18 36,11 31,6 23,5 22,4 22,-3 34,-5 39,-11 39,-17 38,-20 32,-25 25,-26 20,-24 17,-21 15,-17 15,-12 4,-12 4,-16 7,-25 14,-32 19,-34 34,-34 41,-31 47,-25 49,-21 50,-15 47,-4 40,1 46,9 47,19 45,24 40,29 36,31;-1,32 -46,32 -46,-33 -35,-33 -35,-5 -34,-4 -5,-4 -5,5 -34,5 -35,6 -35,22 -34,23 -1,23',
  F4: '31,31 4,-6 3,-17 4,-18 30,-18 31,-19 31,-33 41,-33 41,-19 42,-18 49,-18 49,-10 42,-10 41,-9 41,31/30,17 31,16 31,-9 30,-10 13,-10 12,-9;-1,32 -46,32 -46,-33 -35,-33 -35,-5 -34,-4 -5,-4 -5,5 -34,5 -35,6 -35,22 -34,23 -1,23',
  F5: '12,31 6,-4 16,-4 21,1 29,2 32,1 37,-4 39,-13 37,-20 32,-25 29,-26 20,-24 17,-21 15,-15 4,-15 5,-21 9,-28 14,-32 20,-34 34,-34 40,-31 47,-23 49,-17 48,-2 46,2 41,7 37,9 25,10 19,7 18,12 21,22 46,22 46,31;-1,32 -46,32 -46,-33 -35,-33 -35,-5 -34,-4 -5,-4 -5,5 -34,5 -35,6 -35,22 -34,23 -1,23',
  F6: '22,32 16,29 11,24 7,17 4,1 5,-14 7,-21 13,-30 21,-34 34,-34 42,-30 48,-22 49,-18 48,-3 46,1 41,6 34,9 25,9 20,7 16,3 15,4 16,12 19,19 27,24 34,22 38,15 48,15 48,19 45,25 41,29 35,32/25,1 32,0 37,-5 39,-11 37,-20 32,-25 29,-26 23,-25 18,-20 16,-16 16,-9 18,-4;-1,32 -46,32 -46,-33 -35,-33 -35,-5 -34,-4 -5,-4 -5,5 -34,5 -35,6 -35,22 -34,23 -1,23',
  F7: '48,31 4,31 4,23 5,22 36,22 37,21 25,5 19,-7 14,-23 13,-33 25,-33 25,-26 30,-7 35,4 49,23 49,30;-1,32 -46,32 -46,-33 -35,-33 -35,-5 -34,-4 -5,-4 -5,5 -34,5 -35,6 -35,22 -34,23 -1,23',
  F8: '19,32 13,29 9,25 7,20 7,10 10,5 15,2 7,-4 4,-12 4,-18 8,-27 14,-32 20,-34 34,-34 44,-29 49,-20 50,-15 49,-8 47,-4 39,2 46,9 47,19 44,26 37,31/21,-4 30,-3 38,-9 39,-17 38,-20 34,-24 30,-26 23,-26 17,-22 15,-18 15,-10/24,24 32,23 36,19 37,16 36,10 30,5 24,5 20,7 17,11 17,18 20,22;-1,32 -46,32 -46,-33 -35,-33 -35,-5 -34,-4 -5,-4 -5,5 -34,5 -35,6 -35,22 -34,23 -1,23',
  F9: '20,32 13,29 8,24 5,18 4,9 6,0 10,-6 19,-11 29,-11 34,-9 37,-6 38,-7 37,-16 35,-20 30,-25 26,-26 20,-24 16,-17 6,-17 6,-21 8,-26 14,-32 19,-34 32,-34 42,-27 47,-18 49,-10 49,10 46,21 41,28 33,32/25,24 31,23 36,18 38,12 36,3 31,-2 24,-3 20,-1 17,2 15,7 15,14 17,19;-1,32 -46,32 -46,-33 -35,-33 -35,-5 -34,-4 -5,-4 -5,5 -34,5 -35,6 -35,22 -34,23 -1,23',
  F10: '-1,31 -1,29 -7,23 -12,21 -19,21 -19,12 -5,12 -4,11 -4,-32 -3,-33 8,-33 8,31;46,32 37,26 32,17 30,6 31,-15 35,-25 40,-31 46,-34 59,-34 63,-32 69,-26 73,-18 75,-3 74,11 71,21 63,30 59,32/52,24 56,23 61,18 64,8 63,-15 61,-20 56,-25 53,-26 49,-25 45,-22 41,-12 42,14 45,20;-27,32 -72,32 -72,-33 -61,-33 -61,-5 -60,-4 -31,-4 -31,5 -59,5 -61,7 -61,21 -59,23 -27,23',
  F11: '50,31 50,29 44,23 39,21 32,21 32,12 46,12 47,11 47,-32 48,-33 59,-33 59,31;-1,31 -1,29 -7,23 -12,21 -19,21 -19,12 -5,12 -4,11 -4,-32 -3,-33 8,-33 8,31;-27,32 -72,32 -72,-33 -61,-33 -61,-5 -60,-4 -31,-4 -31,5 -59,5 -61,7 -61,21 -59,23 -27,23',
  F12: '-1,31 -1,29 -7,23 -12,21 -19,21 -19,12 -5,12 -4,11 -4,-32 -3,-33 8,-33 8,31;44,31 35,23 32,15 32,8 42,8 45,20 52,24 58,23 63,18 64,10 57,0 37,-15 31,-25 30,-33 74,-33 74,-24 44,-24 43,-23 51,-15 66,-5 72,2 74,7 74,19 71,25 67,29 60,32;-27,32 -72,32 -72,-33 -61,-33 -61,-5 -60,-4 -31,-4 -31,5 -59,5 -61,7 -61,21 -59,23 -27,23',
  Esc: '46,15 38,11 33,5 30,-4 31,-19 35,-27 41,-32 46,-34 60,-34 70,-28 73,-23 75,-15 65,-15 60,-24 56,-26 50,-26 44,-22 41,-16 42,0 46,5 50,7 57,7 61,5 65,-2 74,-2 75,-1 74,4 72,8 64,14 56,16;-9,14 -16,8 -17,5 -17,-2 -15,-6 -7,-11 10,-15 14,-21 12,-24 8,-26 -1,-26 -7,-21 -7,-18 -18,-18 -17,-25 -12,-31 -5,-34 11,-34 18,-31 23,-26 24,-23 24,-15 22,-11 14,-6 -3,-2 -6,1 -6,4 -2,7 6,7 12,1 23,1 20,9 11,15 1,16;-72,32 -72,-33 -24,-33 -24,-23 -60,-23 -61,-22 -61,-5 -60,-4 -27,-4 -27,5 -59,5 -61,7 -61,21 -59,23 -25,23 -25,32',
  Backspace:
    '205,15 197,11 190,1 188,-9 190,-21 192,-25 198,-31 202,-33 219,-34 225,-31 231,-25 233,-18 223,-18 222,-21 218,-25 208,-26 202,-22 199,-13 200,-12 234,-12 234,-3 230,6 223,13 213,16/199,-3 202,3 208,7 217,6 223,-2 222,-5 200,-5;153,15 147,12 140,4 137,-10 139,-21 141,-25 147,-31 151,-33 168,-34 174,-31 179,-26 182,-19 182,-15 172,-15 170,-21 166,-25 157,-26 149,-18 148,-14 149,-1 157,7 167,6 171,2 172,-2 182,-2 182,3 180,7 172,14 163,16;95,13 90,8 88,4 88,0 98,0 99,3 104,7 113,7 118,3 118,-1 112,-5 100,-6 91,-9 86,-16 86,-24 89,-30 96,-34 109,-34 115,-32 118,-29 122,-34 133,-34 133,-26 130,-26 128,-23 128,6 126,10 120,14 111,16 100,15/118,-11 118,-19 114,-24 110,-26 102,-26 97,-22 97,-17 100,-14 116,-10;71,12 64,15 56,16 48,14 43,10 42,14 33,14 33,-51 43,-51 43,-29 44,-28 48,-32 53,-34 65,-34 71,-31 77,-24 80,-12 79,-1 76,6/52,7 62,6 66,2 69,-5 68,-18 62,-25 59,-26 53,-26 49,-24 45,-20 43,-15 44,-1 47,4;-9,14 -16,8 -17,5 -17,-2 -15,-6 -7,-11 10,-15 14,-21 12,-24 8,-26 -1,-26 -7,-21 -7,-18 -18,-18 -17,-25 -12,-31 -5,-34 11,-34 18,-31 23,-26 24,-23 24,-15 22,-11 14,-6 -3,-2 -6,1 -6,4 -2,7 6,7 12,1 23,1 20,9 11,15 1,16;-102,15 -109,12 -113,8 -117,1 -118,-3 -117,-20 -114,-26 -109,-31 -105,-33 -88,-34 -83,-32 -77,-26 -73,-16 -74,-15 -84,-15 -85,-20 -92,-26 -101,-25 -107,-17 -108,-12 -107,-2 -105,2 -99,7 -89,6 -83,-2 -74,-2 -73,-1 -77,9 -84,14 -93,16;-162,12 -166,8 -168,0 -157,0 -157,2 -151,7 -142,7 -138,4 -137,0 -141,-4 -156,-6 -166,-10 -169,-14 -170,-23 -168,-28 -160,-34 -147,-34 -143,-33 -139,-30 -137,-30 -133,-34 -123,-34 -122,-33 -122,-26 -127,-25 -127,3 -129,9 -138,15 -145,16 -155,15/-138,-11 -138,-19 -142,-24 -146,-26 -153,-26 -159,-22 -159,-17 -156,-14 -151,-12 -139,-10;-64,32 -64,-33 -54,-33 -54,-17 -48,-11 -33,-33 -21,-33 -40,-4 -22,14 -36,14 -53,-4 -54,-3 -54,32;-231,32 -231,-32 -230,-33 -193,-33 -184,-30 -178,-24 -176,-18 -176,-12 -179,-4 -187,2 -181,8 -179,13 -179,20 -181,25 -186,30 -191,32/-219,-4 -218,-3 -194,-4 -188,-10 -188,-17 -192,-22 -197,-24 -218,-24 -219,-23/-219,22 -218,23 -197,23 -191,18 -191,11 -194,7 -198,5 -218,5 -219,6',
  Tab: '-21,12 -24,9 -27,0 -16,0 -16,2 -10,7 -1,7 4,3 4,-1 1,-4 -15,-6 -23,-9 -28,-15 -29,-21 -27,-28 -19,-34 -5,-34 4,-29 5,-32 8,-34 18,-34 19,-33 19,-26 14,-25 14,5 12,9 6,14 -4,16 -14,15/3,-11 3,-20 -2,-25 -12,-26 -17,-23 -18,-18 -15,-14 -10,-12 -4,-12 2,-10;26,32 26,-33 35,-33 36,-29 45,-34 61,-33 68,-27 72,-18 73,-8 72,-1 69,6 64,12 52,16 42,14 37,10 36,11 36,32/45,7 55,6 59,2 62,-5 61,-18 55,-25 52,-26 46,-26 42,-24 38,-20 36,-15 37,-1 40,4;-76,32 -76,23 -56,23 -55,22 -55,-33 -44,-33 -44,21 -42,23 -23,23 -23,32',
  'Caps Lock':
    '146,15 139,12 135,8 131,1 130,-3 131,-20 134,-26 139,-31 143,-33 160,-34 165,-32 171,-26 175,-16 174,-15 164,-15 163,-20 156,-26 147,-25 141,-17 140,-12 141,-2 143,2 149,7 159,6 165,-2 174,-2 175,-1 171,9 164,14 155,16;92,15 85,12 79,6 77,2 75,-7 76,-18 80,-26 85,-31 92,-34 106,-34 116,-29 122,-20 123,-16 122,1 118,8 110,14 101,16/96,7 103,7 107,5 112,-3 113,-11 111,-19 103,-26 96,-26 92,-24 89,-21 86,-14 87,-2 89,2;-42,14 -50,6 -49,-5 -40,-11 -29,-13 -22,-16 -20,-18 -20,-22 -26,-26 -34,-26 -40,-21 -41,-18 -51,-18 -51,-23 -49,-27 -45,-31 -38,-34 -22,-34 -15,-31 -9,-23 -10,-13 -17,-7 -31,-4 -38,-1 -40,3 -36,7 -27,7 -22,3 -22,1 -11,1 -12,7 -16,12 -22,15 -32,16;-68,13 -81,16 -89,14 -94,9 -95,14 -105,14 -105,-50 -104,-51 -94,-51 -94,-30 -93,-29 -84,-34 -72,-34 -66,-31 -62,-27 -58,-17 -58,-2 -61,6/-85,7 -78,7 -74,5 -70,0 -68,-6 -69,-17 -71,-21 -78,-26 -87,-25 -92,-20 -94,-16 -95,-9 -93,0 -89,5;-151,12 -154,9 -157,0 -146,0 -146,2 -140,7 -131,7 -126,3 -126,-1 -129,-4 -145,-6 -153,-9 -158,-15 -159,-21 -157,-28 -149,-34 -135,-34 -126,-29 -125,-32 -122,-34 -112,-34 -111,-33 -111,-26 -116,-25 -116,5 -118,9 -124,14 -134,16 -144,15/-127,-11 -127,-20 -132,-25 -142,-26 -147,-23 -148,-18 -145,-14 -140,-12 -134,-12 -128,-10;183,32 183,-33 194,-33 194,-16 199,-11 202,-13 214,-33 227,-33 208,-4 225,14 212,14 195,-3 194,-2 194,32;26,32 26,-33 71,-33 71,-23 38,-23 37,-22 37,32;-198,34 -211,29 -220,19 -224,8 -224,-9 -220,-20 -212,-29 -202,-34 -190,-35 -176,-30 -170,-24 -167,-18 -165,-9 -166,-8 -176,-8 -180,-19 -188,-25 -201,-24 -208,-18 -212,-10 -213,5 -209,16 -203,22 -199,24 -192,25 -187,24 -182,21 -178,16 -177,12 -165,12 -168,22 -176,30 -187,34',
  Enter:
    '112,16 104,15 99,12 96,8 95,14 85,14 85,-33 96,-33 96,-5 98,0 102,4 107,6 113,5 113,15;48,15 38,9 34,3 32,-3 33,-20 36,-26 41,-31 45,-33 62,-34 72,-28 76,-21 76,-18 67,-18 61,-25 51,-26 44,-20 42,-13 43,-12 77,-12 77,-2 72,8 66,13 56,16/42,-4 44,1 51,7 60,6 66,-1 65,-5 43,-5;-12,12 -17,15 -26,16 -33,14 -39,9 -40,14 -49,14 -49,-33 -39,-33 -39,-2 -37,2 -31,7 -24,7 -19,2 -18,-2 -18,-33 -8,-33 -8,5;7,29 6,28 6,15 5,14 -2,14 -2,7 5,7 6,6 7,-28 12,-33 17,-34 26,-33 26,-25 19,-25 17,-22 17,6 18,7 26,7 26,14 18,14 17,15 17,28 16,29;-106,32 -106,-33 -58,-33 -58,-23 -94,-23 -95,-22 -95,-5 -94,-4 -61,-4 -61,5 -93,5 -95,7 -95,21 -93,23 -59,23 -59,32',
  Shift:
    '21,14 21,-33 31,-33 31,14;75,29 75,15 74,14 67,14 67,7 73,7 75,5 75,-27 77,-31 80,-33 85,-34 95,-33 95,-26 88,-25 85,-22 85,6 86,7 95,7 95,14 86,14 85,15 85,28 84,29;66,32 53,32 49,30 46,24 46,15 45,14 38,14 38,7 44,7 46,5 46,-33 56,-33 56,6 57,7 65,7 65,14 57,14 56,21 59,24 66,24;21,32 21,23 31,23 31,32;-32,32 -32,-33 -22,-33 -22,-2 -20,2 -14,7 -7,7 -2,2 -1,-2 -1,-33 9,-33 9,5 8,8 2,14 -5,16 -16,14 -21,10 -22,11 -22,32;-78,33 -84,30 -90,24 -92,19 -91,8 -85,1 -79,-2 -61,-6 -55,-9 -53,-12 -53,-19 -58,-24 -61,-25 -72,-25 -77,-23 -81,-19 -83,-11 -94,-11 -93,-21 -86,-30 -77,-34 -63,-35 -54,-33 -46,-28 -41,-19 -42,-7 -51,2 -76,9 -80,13 -80,19 -76,23 -68,25 -60,23 -56,19 -54,13 -43,13 -44,21 -46,25 -55,32 -62,34',
  Ctrl: '53,16 45,15 37,8 36,14 26,14 26,-33 37,-33 37,-6 40,1 45,5 48,6 54,5 54,15;-1,29 -1,15 -2,14 -9,14 -9,7 -3,7 -1,5 -1,-27 1,-31 4,-33 9,-34 19,-33 19,-26 12,-25 9,-22 9,6 10,7 19,7 19,14 10,14 9,15 9,28 8,29;59,32 59,-33 69,-33 70,-32 70,32;-47,34 -56,31 -64,25 -71,13 -73,-3 -71,-14 -68,-20 -59,-30 -50,-34 -38,-35 -26,-31 -19,-25 -15,-18 -13,-9 -14,-8 -24,-8 -27,-17 -34,-24 -37,-25 -49,-24 -57,-17 -61,-7 -61,6 -59,13 -50,23 -40,25 -32,22 -27,17 -25,12 -13,12 -17,23 -26,31 -35,34',
  Alt: '35,29 35,15 34,14 27,14 27,7 33,7 35,5 35,-27 37,-31 40,-33 45,-34 55,-33 55,-26 48,-25 45,-22 45,6 46,7 55,7 55,14 46,14 45,15 45,28 44,29;10,32 10,-33 20,-33 20,32;-33,32 -58,-33 -46,-33 -41,-18 -39,-16 -15,-16 -13,-18 -8,-33 4,-33 2,-25 -20,32/-27,20 -17,-6 -18,-7 -35,-7 -36,-6',
  Print:
    '-1,14 -1,-33 10,-33 10,14;56,14 48,16 40,15 35,12 32,8 31,14 21,14 21,-33 32,-33 32,-1 40,7 47,7 52,1 53,-33 63,-33 63,4 61,9;-6,16 -14,15 -22,9 -23,14 -33,14 -33,-33 -23,-33 -23,-8 -22,-4 -16,4 -11,6 -7,5 -5,6 -5,15;78,29 77,28 77,15 76,14 69,14 69,7 76,7 77,6 78,-29 81,-32 87,-34 97,-33 97,-25 90,-25 88,-23 88,6 89,7 97,7 97,14 89,14 88,15 88,28 87,29;-1,32 -1,23 10,23 10,32;-53,31 -56,32 -93,32 -93,-33 -82,-33 -82,-9 -81,-8 -58,-8 -50,-5 -45,0 -42,7 -43,21 -46,26/-82,22 -81,23 -61,23 -57,21 -54,17 -53,12 -55,6 -57,4 -65,1 -81,1 -82,2',
  Screen:
    '138,12 133,15 124,16 117,14 111,9 110,14 101,14 101,-33 111,-33 111,-2 113,2 119,7 126,7 131,2 132,-2 132,-33 142,-33 142,5;63,15 57,12 51,6 47,-4 48,-19 52,-27 58,-32 63,-34 77,-34 84,-31 89,-26 92,-19 91,-18 82,-18 78,-24 74,-26 67,-26 64,-25 60,-21 58,-17 58,-13 59,-12 92,-12 93,-11 92,-1 88,7 83,12 77,15 71,16/58,-1 64,6 73,7 79,3 82,-4 81,-5 59,-5;12,15 6,12 0,6 -4,-4 -3,-19 1,-27 7,-32 12,-34 26,-34 33,-31 38,-26 41,-19 40,-18 31,-18 27,-24 23,-26 16,-26 13,-25 9,-21 7,-17 7,-13 8,-12 41,-12 42,-11 41,-1 37,7 32,12 26,15 20,16/7,-1 13,6 22,7 28,3 31,-4 30,-5 8,-5;-6,16 -13,15 -17,13 -22,8 -23,14 -32,14 -32,-33 -22,-33 -22,-7 -21,-3 -14,5 -10,6 -5,5 -5,15;-70,15 -78,11 -83,5 -86,-4 -85,-19 -81,-27 -75,-32 -70,-34 -56,-34 -46,-28 -43,-23 -41,-15 -51,-15 -56,-24 -60,-26 -66,-26 -72,-22 -75,-16 -74,0 -70,5 -66,7 -59,7 -55,5 -51,-2 -42,-2 -41,-1 -42,4 -44,8 -52,14 -60,16;-125,34 -134,31 -141,24 -143,20 -142,7 -138,2 -133,-1 -108,-8 -104,-12 -104,-18 -108,-23 -112,-25 -123,-25 -128,-23 -133,-18 -134,-11 -145,-11 -146,-13 -145,-19 -142,-25 -137,-30 -128,-34 -114,-35 -101,-31 -95,-25 -92,-17 -93,-8 -95,-4 -102,2 -123,7 -129,10 -132,17 -127,23 -120,25 -110,22 -107,19 -105,13 -94,13 -94,18 -96,23 -101,29 -113,34',
  Scroll:
    '41,15 30,9 25,0 24,-4 25,-19 28,-25 34,-31 41,-34 55,-34 62,-31 69,-24 72,-15 71,0 66,9 59,14 50,16/44,7 54,6 59,1 61,-3 62,-9 61,-16 59,-20 54,-25 51,-26 42,-25 37,-20 35,-15 36,-1;22,16 15,15 11,13 6,8 5,14 -4,14 -4,-33 6,-33 6,-7 7,-3 14,5 18,6 23,5 23,15;-42,15 -48,12 -54,6 -56,2 -58,-6 -57,-19 -52,-28 -45,-33 -28,-34 -21,-31 -15,-24 -13,-15 -23,-15 -24,-19 -28,-24 -31,-26 -38,-26 -45,-20 -47,-15 -46,-1 -38,7 -28,6 -25,3 -23,-2 -14,-2 -13,2 -16,8 -20,12 -26,15 -32,16;103,32 103,-33 114,-33 114,32;81,32 81,-33 91,-33 92,-32 92,32;-97,34 -106,31 -113,24 -115,20 -114,7 -110,2 -105,-1 -80,-8 -76,-12 -76,-18 -80,-23 -84,-25 -95,-25 -100,-23 -105,-18 -106,-11 -117,-11 -118,-13 -117,-19 -114,-25 -109,-30 -100,-34 -86,-35 -73,-31 -67,-25 -64,-17 -65,-8 -67,-4 -74,2 -95,7 -101,10 -104,17 -99,23 -92,25 -82,22 -79,19 -77,13 -66,13 -66,18 -68,23 -73,29 -85,34',
  Lock: '22,15 16,12 10,6 8,2 6,-6 7,-19 12,-28 19,-33 36,-34 43,-31 49,-24 51,-15 41,-15 40,-19 36,-24 33,-26 26,-26 19,-20 17,-15 18,-1 26,7 36,6 39,3 41,-2 50,-2 51,2 48,8 44,12 38,15 32,16;-35,14 -39,12 -44,7 -48,-2 -47,-20 -43,-27 -35,-33 -31,-34 -14,-33 -9,-30 -3,-23 0,-10 -2,2 -5,7 -10,12 -14,14 -23,16/-28,7 -21,7 -17,5 -14,2 -11,-6 -12,-17 -15,-22 -21,-26 -30,-25 -37,-17 -38,-12 -37,-2 -35,2;60,32 60,-33 70,-33 70,-17 76,-11 78,-12 91,-33 104,-33 84,-3 102,14 89,14 71,-4 70,-3 70,32;-98,32 -98,-32 -97,-33 -53,-33 -53,-23 -85,-23 -86,-22 -86,32',
  Pause:
    '-14,14 -14,-24 -12,-28 -4,-34 8,-34 16,-28 17,-33 27,-33 27,14 17,14 17,-15 15,-21 9,-26 2,-26 -2,-23 -4,-19 -4,14;100,15 90,9 86,3 84,-3 85,-20 88,-26 93,-31 97,-33 114,-34 124,-28 128,-21 128,-18 119,-18 113,-25 103,-26 96,-20 94,-13 95,-12 129,-12 129,-2 124,8 118,13 108,16/94,-4 96,1 103,7 112,6 118,-1 117,-5 95,-5;45,14 37,6 38,-5 47,-11 58,-13 65,-16 67,-18 67,-22 61,-26 53,-26 47,-21 46,-18 36,-18 36,-23 38,-27 42,-31 49,-34 65,-34 72,-31 78,-23 77,-13 70,-7 56,-4 49,-1 47,3 51,7 60,7 65,3 65,1 76,1 75,7 71,12 65,15 55,16;-62,11 -66,5 -66,0 -56,0 -55,3 -50,7 -41,7 -36,3 -36,-1 -42,-5 -54,-6 -63,-9 -67,-13 -68,-16 -68,-25 -66,-29 -58,-34 -45,-34 -36,-29 -32,-34 -22,-34 -21,-33 -21,-26 -24,-26 -26,-24 -26,6 -27,8 -34,14 -44,16 -54,15/-36,-11 -37,-20 -42,-25 -52,-26 -58,-21 -57,-17 -53,-13 -38,-10;-85,31 -89,32 -126,32 -126,-32 -125,-33 -114,-33 -114,-9 -113,-8 -91,-8 -84,-6 -77,0 -74,9 -75,20 -77,24/-114,22 -113,23 -93,23 -89,21 -86,16 -87,7 -91,3 -97,1 -113,1 -114,2',
  Break:
    '33,12 30,9 27,0 38,0 38,2 44,7 53,7 58,3 58,-1 55,-4 39,-6 31,-9 26,-15 25,-21 27,-28 35,-34 49,-34 58,-29 59,-32 62,-34 72,-34 73,-33 73,-26 68,-25 68,5 66,9 60,14 50,16 40,15/57,-11 57,-20 52,-25 42,-26 37,-23 36,-18 39,-14 44,-12 50,-12 56,-10;-9,15 -19,9 -23,3 -25,-3 -24,-20 -21,-26 -16,-31 -12,-33 5,-34 15,-28 19,-21 19,-18 10,-18 4,-25 -6,-26 -13,-20 -15,-13 -14,-12 20,-12 20,-2 15,8 9,13 -1,16/-15,-4 -13,1 -6,7 3,6 9,-1 8,-5 -14,-5;-27,16 -35,15 -43,8 -44,14 -54,14 -54,-33 -43,-33 -43,-6 -40,1 -35,5 -32,6 -26,5 -26,15;80,32 80,-33 90,-33 90,-17 96,-11 111,-33 123,-33 104,-4 122,14 108,14 91,-4 90,-3 90,32;-117,32 -117,-33 -79,-33 -69,-29 -65,-25 -63,-20 -63,-9 -65,-4 -69,0 -74,2 -68,7 -66,11 -66,22 -68,26 -77,32/-106,-5 -104,-3 -80,-4 -75,-9 -74,-12 -75,-18 -80,-23 -84,-24 -105,-24 -106,-23/-106,22 -105,23 -83,23 -78,19 -77,16 -78,10 -84,5 -105,5 -106,6',
  Insert:
    '25,15 15,9 11,3 9,-3 10,-20 13,-26 18,-31 22,-33 39,-34 49,-28 53,-21 53,-18 44,-18 38,-25 28,-26 21,-20 19,-13 20,-12 54,-12 54,-2 49,8 43,13 33,16/19,-4 21,1 28,7 37,6 43,-1 42,-5 20,-5;-30,14 -38,6 -37,-5 -28,-11 -17,-13 -10,-16 -8,-18 -8,-22 -14,-26 -22,-26 -28,-21 -29,-18 -39,-18 -39,-23 -37,-27 -33,-31 -26,-34 -10,-34 -3,-31 3,-23 2,-13 -5,-7 -19,-4 -26,-1 -28,3 -24,7 -15,7 -10,3 -10,1 1,1 0,7 -4,12 -10,15 -20,16;-52,12 -57,15 -66,16 -73,14 -79,9 -80,14 -89,14 -89,-33 -79,-33 -79,-2 -77,2 -71,7 -64,7 -59,2 -58,-2 -58,-33 -48,-33 -48,5;107,29 98,29 98,15 97,14 91,14 89,16 81,15 73,8 72,14 62,14 62,-33 73,-33 73,-6 76,1 81,5 84,6 90,5 91,7 96,7 98,5 98,-27 100,-31 108,-34 118,-33 118,-26 111,-25 108,-22 108,6 109,7 118,7 118,14 109,14 108,15 108,28;-114,32 -114,-33 -102,-33 -102,32',
  Home: '94,15 84,9 80,3 78,-3 79,-20 82,-26 87,-31 91,-33 108,-34 118,-28 122,-21 122,-18 113,-18 107,-25 97,-26 90,-20 88,-13 89,-12 123,-12 123,-2 118,8 112,13 102,16/88,-4 90,1 97,7 106,6 112,-1 111,-5 89,-5;0,14 0,-33 11,-33 11,0 18,7 24,7 29,2 29,-33 40,-33 40,0 42,4 46,7 54,7 58,2 59,-33 69,-33 69,5 67,10 64,13 60,15 52,16 47,15 38,9 33,14 24,16 16,14 11,9 10,14;-40,15 -51,9 -56,0 -57,-4 -56,-19 -53,-25 -47,-31 -40,-34 -26,-34 -19,-31 -12,-24 -9,-15 -10,0 -15,9 -22,14 -31,16/-37,7 -27,6 -22,1 -20,-3 -19,-9 -20,-16 -22,-20 -27,-25 -30,-26 -39,-25 -44,-20 -46,-15 -45,-1;-120,32 -120,-33 -108,-33 -108,-5 -107,-4 -79,-4 -78,-5 -78,-33 -67,-33 -67,32 -78,32 -78,8 -80,6 -107,6 -108,7 -108,32',
  Page: '77,15 67,9 63,3 61,-3 62,-20 65,-26 70,-31 74,-33 91,-34 101,-28 105,-21 105,-18 96,-18 90,-25 80,-26 73,-20 71,-13 72,-12 106,-12 106,-2 101,8 95,13 85,16/71,-4 73,1 80,7 89,6 95,-1 94,-5 72,-5;26,16 15,12 9,5 6,-5 7,-18 11,-26 15,-30 22,-33 32,-33 38,-30 41,-26 42,-27 42,-35 40,-40 34,-44 25,-44 18,-37 8,-37 8,-40 12,-47 19,-51 35,-52 40,-51 47,-47 52,-38 53,14 42,14 41,10 34,15/26,7 35,6 40,1 42,-5 41,-16 39,-20 32,-25 24,-24 19,-19 17,-14 18,-1 20,3;-39,11 -43,5 -43,0 -33,0 -32,3 -27,7 -18,7 -13,3 -13,-1 -19,-5 -31,-6 -40,-9 -44,-13 -45,-16 -45,-25 -43,-29 -35,-34 -22,-34 -13,-29 -9,-34 1,-34 2,-33 2,-26 -1,-26 -3,-24 -3,6 -4,8 -11,14 -21,16 -31,15/-13,-11 -14,-20 -19,-25 -29,-26 -35,-21 -34,-17 -30,-13 -15,-10;-62,31 -66,32 -103,32 -103,-32 -102,-33 -91,-33 -91,-9 -90,-8 -68,-8 -61,-6 -54,0 -51,9 -52,20 -54,24/-91,22 -90,23 -70,23 -66,21 -63,16 -64,7 -68,3 -74,1 -90,1 -91,2',
  Up: '47,13 34,16 26,14 21,9 20,14 10,14 10,-50 11,-51 21,-51 21,-30 22,-29 31,-34 43,-34 49,-31 53,-27 57,-17 57,-2 54,6/30,7 37,7 41,5 45,0 47,-6 46,-17 44,-21 37,-26 28,-25 23,-20 21,-16 20,-9 22,0 26,5;-56,32 -56,-9 -55,-10 -55,-17 -51,-26 -41,-33 -32,-35 -19,-34 -9,-29 -5,-24 -2,-17 -2,32 -13,32 -13,-12 -15,-18 -20,-23 -26,-25 -35,-24 -41,-20 -44,-13 -44,32',
  Delete:
    '104,15 98,12 92,6 88,-4 89,-19 93,-27 99,-32 104,-34 118,-34 125,-31 130,-26 133,-19 132,-18 123,-18 119,-24 115,-26 108,-26 105,-25 101,-21 99,-17 99,-13 100,-12 133,-12 134,-11 133,-1 129,7 124,12 118,15 112,16/99,-1 105,6 114,7 120,3 123,-4 122,-5 100,-5;22,15 16,12 9,4 6,-6 7,-18 12,-28 19,-33 36,-34 43,-31 48,-26 51,-19 50,-18 41,-18 37,-24 33,-26 26,-26 19,-21 17,-17 17,-13 18,-12 52,-12 51,-1 48,6 39,14 30,16/17,-2 19,2 25,7 33,7 38,3 41,-4 40,-5 18,-5;-51,15 -61,9 -65,3 -67,-3 -66,-20 -63,-26 -58,-31 -54,-33 -37,-34 -27,-28 -23,-21 -23,-18 -32,-18 -38,-25 -48,-26 -55,-20 -57,-13 -56,-12 -22,-12 -22,-2 -27,8 -33,13 -43,16/-57,-4 -55,1 -48,7 -39,6 -33,-1 -34,-5 -56,-5;63,29 63,15 62,14 55,14 55,7 61,7 63,5 63,-27 65,-31 68,-33 73,-34 83,-33 83,-26 76,-25 73,-22 73,6 74,7 83,7 83,14 74,14 73,15 73,28 72,29;-13,32 -13,-33 -3,-33 -3,32;-130,32 -130,-33 -96,-33 -86,-29 -77,-19 -74,-9 -74,9 -76,16 -80,23 -87,29 -95,32/-117,23 -97,22 -92,19 -87,13 -85,5 -86,-11 -88,-15 -96,-22 -104,-24 -117,-24 -118,-23 -118,22',
  End: '17,12 12,15 3,16 -4,14 -10,9 -11,14 -20,14 -20,-33 -10,-33 -10,-2 -8,2 -2,7 5,7 10,2 11,-2 11,-33 21,-33 21,5;77,32 67,32 67,10 66,9 60,14 49,16 40,13 33,6 30,-3 30,-15 33,-24 39,-31 46,-34 58,-34 66,-29 67,-33 77,-33/50,7 60,6 64,2 67,-5 66,-17 63,-22 57,-26 48,-25 43,-20 41,-16 41,-3 43,1;-77,32 -77,-33 -29,-33 -29,-23 -65,-23 -66,-22 -66,-5 -65,-4 -32,-4 -32,5 -64,5 -66,7 -66,21 -64,23 -30,23 -30,32',
  Down: '-1,14 14,-33 25,-33 32,-3 34,-1 42,-33 53,-33 54,-32 68,14 57,14 48,-19 46,-16 39,14 28,14 20,-18 18,-17 11,13 10,14;111,13 107,15 99,16 90,13 86,9 85,14 75,14 75,-33 85,-33 85,-3 88,3 93,7 102,6 106,0 106,-33 117,-33 117,0 116,6;-40,14 -44,12 -49,7 -53,-2 -52,-20 -48,-27 -40,-33 -36,-34 -19,-33 -14,-30 -8,-23 -5,-10 -7,2 -10,7 -15,12 -19,14 -28,16/-33,7 -26,7 -22,5 -19,2 -16,-6 -17,-17 -20,-22 -26,-26 -35,-25 -42,-17 -43,-12 -42,-2 -40,2;-116,32 -116,-33 -82,-33 -71,-28 -64,-20 -60,-7 -61,11 -66,22 -72,28 -81,32/-104,23 -84,22 -80,20 -75,15 -73,11 -72,-9 -75,-16 -82,-22 -90,-24 -104,-24 -105,-23 -105,22',
  MetaIcon: '0,38 38,0 0,-38 -38,0/0,26 -26,0 0,-26 26,0',
  MenuIcon:
    '-19,-15 -19,-20 18,-20 18,-15;-19,3 -19,-2 18,-2 18,3;-19,21 -19,16 18,16 18,21;-34,38 -34,-37 33,-37 33,38/-28,33 27,33 28,32 28,-31 27,-32 -28,-32 -29,-31 -29,32',
}
