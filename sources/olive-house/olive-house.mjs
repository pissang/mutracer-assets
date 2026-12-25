// Olive House · Y up, metres. The glazed gallery faces +Z.
// Seconds, eye in metres, yaw from -Z towards +X, pitch, vertical FOV (degrees).
// Track through the centre sash, past the island and around the suite corner.
const route = [
  [0, -5.18, 1.21, 9.84, 54.787, 2.83, 42],
  [4, 0.3, 1.37, 8.82, 39, 2.9, 43],
  [7, 4.76, 1.51, 6.23, 12, 2.1, 47],
  [10, 7.09, 1.54, 2.91, -29, 0, 51],
  [12, 7.48, 1.43, 0.55, -53, -1.3, 54],
  [13.6, 7.17, 1.32, -0.49, -65, -3, 54],
  [15.2, 6.28, 1.24, -0.78, -55, -5.2, 51],
  [17.6, 5.58, 1.29, -0.47, -4, -6, 56],
  [20.3, 6.37, 1.51, -0.39, 51, -5, 55],
  [22, 8.08, 1.61, -0.4, 33, -10, 56],
  [24.9, 11.52, 1.62, -0.37, -29, -9, 57],
  [26.4, 12, 1.51, 0.62, -11, -3, 55],
  [28.9, 12.48, 1.45, 1.97, 52, -4, 57],
  [29.8, 13.32, 1.43, 1.99, 46, -7, 59],
  [31, 14.31, 1.4, 2.54, 23, -8, 56],
  [33, 15.77, 1.38, 2.89, -5, -7, 52],
  [35, 16.76, 1.457, 2.99, -21, -6, 51],
]

// Cubic Hermite with zero speed at the ends and at each change of direction.
// Harmonic speed limits keep the camera between surveyed clearances.
function tour(t) {
  const i = Math.max(
    1,
    route.findIndex((row) => row[0] >= t)
  )
  const a = route[i - 1],
    b = route[i],
    dt = b[0] - a[0]
  const u = (t - a[0]) / dt
  function speed(j, k) {
    if (j === 0 || j === route.length - 1) return 0
    const prev = route[j - 1],
      here = route[j],
      next = route[j + 1]
    const p = (here[k] - prev[k]) / (here[0] - prev[0])
    const q = (next[k] - here[k]) / (next[0] - here[0])
    return p * q > 0 ? (2 * p * q) / (p + q) : 0
  }
  function value(k) {
    return (
      a[k] + (b[k] - a[k]) * u * u * (3 - 2 * u) + dt * u * (1 - u) * ((1 - u) * speed(i - 1, k) - u * speed(i, k))
    )
  }
  const x = value(1),
    y = value(2),
    z = value(3)
  const yaw = (value(4) * Math.PI) / 180,
    pitch = (value(5) * Math.PI) / 180
  return [[x, y, z], [x + Math.sin(yaw), y + Math.tan(pitch), z - Math.cos(yaw)], value(6)]
}

export const output = {
  duration: route.at(-1)[0],
  fps: 24,
  size: [1536, 1024],
  spp: 256,
  denoise: 'oidn',
  render: { bounces: 9 },
  display: { toneMapping: 'agx', toneMappingExposure: 1, agxContrast: 1.2 },
}
const views = {
  Courtyard: [[-5.18, 1.21, 9.84], [8.55, 2.04, 0.15], 42],
  Lounge: [[7.35, 1.295, -0.19], [3.04, 1.15, -2.045], 54],
  Kitchen: [[5.996, 1.495, -0.178], [9.16, 1.196, -2.69], 55],
  Suite: [[16.93, 1.457, 3.202], [15.37, 1.022, -0.488], 51],
  Detail: [[4.92, 1.243, -0.18], [2.79, 0.732, -2.35], 43],
  Bay: [[1.042, 1.273, -1.891], [5.802, 1.094, 0.996], 55],
  Weave: [[4.94, 0.929, -1.505], [5.371, 0.796, -2.53], 36, 0.945],
  Island: [[8.16, 1.911, -0.982], [9.342, 1.006, -1.754], 39],
  Pool: [[0.8, 1.55, 19.7], [8.45, 1.85, 0], 39],
}
export const ui = { layout: 'bar', theme: 'dark', accent: '#eabc89' }
export const controls = {
  view: { type: 'choice', label: 'View', camera: true, options: [...Object.keys(views), 'Tour'], default: 'Tour' },
  dusk: { type: 'toggle', label: 'Dusk', icon: 'moon', default: false, transition: { duration: 0.6 } },
  open: {
    type: 'toggle',
    label: 'Open glass',
    icon: 'door',
    default: true,
    transition: { duration: 0.9, ease: 'inOutSine' },
  },
  lights: { type: 'toggle', label: 'Lights', icon: 'lamp', default: true, transition: { duration: 0.35 } },
}
const rigs = new WeakMap()
export function frame({ scene, camera, state, t = 0 }) {
  const moving = state.view === controls.view.options.indexOf('Tour')
  const time = Math.max(0, Math.min(output.duration, t))
  const [eye, target, fov, focus] = moving ? tour(time) : Object.values(views)[state.view]
  camera.position.set(...eye)
  camera.lookAt(...target)
  camera.userData.mutracerLens = { fStop: focus ? 2.8 : 0, focusDistance: focus ?? 10 }
  camera.fov = fov
  camera.updateProjectionMatrix()
  const { sun, glow, lamps, sliders, hazeLayers } = rigs.get(scene)
  // If the facade is closed, open only the sash in the camera's path.
  for (const [slider, closed, width, passage] of sliders) {
    let open = state.open
    if (moving && passage) {
      const [from, to] = passage
      const u = Math.max(0, Math.min(1, time - from, to - time))
      open += (1 - open) * u * u * (3 - 2 * u)
    }
    slider.position.x = closed - (width - 0.082) * open
  }
  const day = 1 - state.dusk
  for (const [material, strength] of hazeLayers) material.emissiveIntensity = strength * (0.09 + day)
  sun.intensity = 9 * day
  scene.environmentIntensity = 0.45 + 0.65 * day
  scene.backgroundIntensity = 0.36 + 1.26 * day
  for (const [light, power, nightOnly] of lamps) {
    light.intensity = power * state.lights * (nightOnly ? state.dusk : 1 + state.dusk)
  }
  glow.emissiveIntensity = 6 * state.lights
}

// A common noise lattice drives the stone, wood and bark at different scales.
async function finishes(T, rng, progress) {
  const lattice = Float32Array.from({ length: 65536 }, () => rng() - 0.5)
  const at = (x, y) => lattice[(x & 255) + ((y & 255) << 8)]
  const smooth = (x) => x * x * (3 - 2 * x)
  const mix = (a, b, t) => a + (b - a) * t
  function noise(x, y) {
    const i = Math.floor(x),
      j = Math.floor(y),
      u = smooth(x - i),
      v = smooth(y - j)
    return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v)
  }
  function tile(sample, size = 512) {
    const data = new Uint8ClampedArray(size * size * 4)
    for (let j = 0; j < size; j++)
      for (let i = 0; i < size; i++) {
        const s = sample((256 * i) / size, (256 * j) / size)
        data.set([s, s, s, 255], 4 * (j * size + i))
      }
    const map = new T.DataTexture(new Uint8Array(data.buffer), size, size)
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.minFilter = map.magFilter = T.LinearFilter
    map.needsUpdate = true
    return map
  }
  await progress?.(0.23, 'Texturing stone')
  const stone = tile((x, y) => {
    const v = y + 0.85 * noise(x / 32, y / 24) + 0.24 * noise(x / 6, y / 4)
    const band = noise(x / 22, v * 1.7)
    return (
      217 +
      48 * noise(x / 48, v / 6) +
      64 * band +
      22 * noise(x / 4, v * 4) +
      19 * (rng() - 0.5) -
      (rng() < 0.062 - 0.25 * band ? 115 * rng() : 0)
    )
  }, 1024)
  await progress?.(0.32, 'Generating wood grain')
  const grain = tile((x, y) => {
    const v = y + 2 * noise(x / 65, y / 14) + 0.15 * noise(x / 5, y / 2)
    return 184 + 65 * noise(x / 62, v / 5) + 65 * noise(x / 26, v * 1.8) + 34 * (rng() - 0.5)
  })
  const bark = tile((x, y) => {
    const u = x + 6 * noise(x / 15, y / 30) + 1.4 * noise(x / 4, y / 9)
    const fissure = noise(u * 1.6, y / 8)
    return 138 + 80 * noise(u / 6, y / 21) + 88 * fissure + 86 * (rng() - 0.5) - (fissure < -0.22 ? 54 : 0)
  })
  await progress?.(0.4, 'Weaving fabrics')
  const weave = tile(
    (x, y) =>
      168 +
      74 * (rng() - 0.5) +
      42 * Math.cos(0.5 * Math.PI * x) * Math.sin(Math.PI * y) +
      56 * noise(x / 3, y / 8)
  )
  const mat = (color, roughness = 0.6, metalness = 0, map = null) =>
    new T.MeshStandardMaterial({ color, roughness, metalness, map })
  const glass = new T.MeshPhysicalMaterial({ transmission: 1, roughness: 0, ior: 1.21, side: T.DoubleSide })
  glass.userData.mutracerOpenPBR = { thinWalled: true }
  const glow = mat(0xffe5b7)
  glow.emissive.setHex(0xffbd73)
  function relief(map, strength) {
    const { width: w, height: h, data } = map.image
    const normal = new Uint8Array(data.length)
    const sample = (x, y) => data[4 * (((y + h) % h) * w + ((x + w) % w))] / 255
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const a = (sample(x - 1, y) - sample(x + 1, y)) * strength,
          b = (sample(x, y - 1) - sample(x, y + 1)) * strength
        const k = 127 / Math.hypot(a, b, 1)
        normal.set([128 + k * a, 128 + k * b, 128 + k, 255], 4 * (y * w + x))
      }
    const texture = new T.DataTexture(normal, w, h)
    texture.wrapS = texture.wrapT = T.RepeatWrapping
    texture.minFilter = texture.magFilter = T.LinearFilter
    texture.needsUpdate = true
    return texture
  }
  const twill = tile((x, y) => {
    const u = x + 0.35 * noise(x / 6, y / 7),
      v = y + 0.27 * noise(y / 5, x / 6)
    const over = Math.cos(Math.PI * u) * Math.cos(Math.PI * v)
    return 175 + 47 * over + 59 * noise(x * 2, y * 2) + 40 * noise(x / 4, y / 4) + 22 * noise(x / 23, y / 23)
  }, 1024)
  const yarn = relief(twill, 1.5)
  function fabric(color) {
    const cloth = mat(color, 0.88, 0, twill)
    cloth.normalMap = yarn
    cloth.side = T.DoubleSide
    cloth.userData.mutracerOpenPBR = { fuzzWeight: 0.16, fuzzColor: [0.87, 0.77, 0.62], fuzzRoughness: 0.68 }
    return cloth
  }
  await progress?.(0.48, 'Veining marble')
  const breccia = tile((x, y) => {
    const l = noise(x / 32, y / 32),
      fine = noise(x / 3, y / 3)
    const a = x + 18 * l + 4 * fine,
      b = y + 0.54 * x + 19 * l + 3.4 * fine
    const vein = Math.abs(noise(a / 51, b / 26) + 0.18 * noise(a / 11, b / 13) + 0.06 * fine)
    return (
      217 +
      38 * l +
      38 * fine +
      32 * noise(a * 2, b * 2) -
      52 * Math.exp(-vein * 68) -
      33 * Math.exp(-vein * 13) +
      23 * noise(x / 3, b / 2)
    )
  }, 1024)
  const marble = mat(0xf1e6d5, 0.26, 0, breccia)
  marble.normalMap = relief(breccia, 0.17)
  const timber = mat(0x946347, 0.39, 0, grain)
  timber.normalMap = relief(grain, 0.29)
  const cord = mat(0xcab598, 0.87)
  const ivory = fabric(0xfff8ed),
    flax = fabric(0xdac3a4),
    umber = fabric(0x8e5d41)
  const basalt = mat(0x51463a, 0.27, 0, breccia)
  basalt.normalMap = marble.normalMap
  const woolRug = mat(0xccb99b, 1, 0, weave)
  woolRug.normalMap = relief(weave, 1.32)
  return {
    mat,
    marble,
    cord,
    umber,
    glass,
    glow,
    bark: mat(0x998471, 0.9, 0, bark),
    limestone: mat(0xdec8aa, 0.48, 0, stone),
    paving: mat(0xd3c1ab, 0.36, 0, stone),
    oak: mat(0xce9763, 0.45, 0, grain),
    walnut: timber,
    cloth: ivory,
    linen: flax,
    rug: woolRug,
    basalt,
    bronze: mat(0x49352a, 0.28, 0.8),
    black: mat(0x191614, 0.32, 0.4),
    plaster: mat(0xe2d5bf),
    brass: mat(0xd5a667, 0.25, 0.86),
  }
}

// Poly Haven's photographed swatch measures 270.08 × 275.70 mm.
async function wool(load, mutracer, T) {
  const fabric = await load.materialX('./herringbone.mtlx')
  function dye(name, base, tint) {
    const mat = new T.MeshStandardMaterial({ color: base, roughness: 0.86 })
    mat.name = name
    const graph = new mutracer.MaterialGraph(fabric.graph)
    if (tint) graph.setInput('Dye', 'in2', { type: 'color3', value: tint })
    mat.userData.mutracerMaterialX = { ...fabric, graph }
    return mat
  }
  return {
    chalk: dye('Herringbone · Chalk', 0xf6eade),
    sand: dye('Herringbone · Sand', 0xceb99d, [2.55, 2, 1.41]),
    clay: dye('Herringbone · Clay', 0xa56143, [1.51, 0.581, 0.31]),
  }
}

// Unroll each textile panel along its two central arcs. Working in metres
// keeps the repeat constant across the arm, long chaise and loose cushions.
function tailoring(T, geometry, soft, physical) {
  const { position, uv } = geometry.attributes
  const faces = soft ? 2 : 6,
    n = Math.sqrt(position.count / faces)
  const a = new T.Vector3(),
    b = new T.Vector3()
  function distance(start, stride) {
    const length = [0]
    for (let i = 1; i < n; i++) {
      a.fromBufferAttribute(position, start + i * stride)
      b.fromBufferAttribute(position, start + (i - 1) * stride)
      length.push(length[i - 1] + a.distanceTo(b))
    }
    return length
  }
  for (let face = 0; face < faces; face++) {
    const offset = face * n * n,
      mid = (n - 1) / 2
    const u = distance(offset + mid, n),
      v = distance(offset + mid * n, 1)
    const turn = !soft && face < 4
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const x = turn ? v[j] : u[i],
          y = turn ? u[i] : v[j]
        uv.setXY(offset + i * n + j, x / (physical ? 0.27008 : 0.72), y / (physical ? 0.2757 : 0.72))
      }
  }
  if (physical) geometry.computeTangents()
}

// The cushion shell has six panels. The two flexible pillow skins share
// a pinched rim. Sample more densely near that rim to keep the small folds.
function upholstery(T) {
  const station = (t) => Math.sin(t * 1.51) / Math.sin(1.51)
  function panelMesh(steps, axes, point) {
    const pos = [],
      indices = []
    for (let axis = 0; axis < axes; axis++)
      for (const sign of [-1, 1]) {
        for (let i = 0; i <= steps; i++)
          for (let j = 0; j <= steps; j++) {
            const a = pos.length / 3,
              b = a + steps + 1
            pos.push(...point(station((2 * i) / steps - 1), station((2 * j) / steps - 1), axis, sign))
            if (i === steps || j === steps) continue
            // Fan towards the centre so a corner triangle never lies entirely on the rim.
            const inward = i < steps / 2 === j < steps / 2
            const tris = inward ? [a, b, b + 1, a, b + 1, a + 1] : [a, b, a + 1, b, b + 1, a + 1]
            indices.push(...(sign > 0 ? tris : tris.reverse()))
          }
      }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2))
    g.setIndex(indices)
    g.computeVertexNormals()
    return g
  }
  function seat(u, v, axis, sign) {
    const point = []
    point[axis] = sign
    point[(axis + 1) % 3] = u
    point[(axis + 2) % 3] = v
    const core = point.map((x) => Math.max(-0.823, Math.min(0.823, x)))
    const offset = point.map((x, i) => x - core[i])
    const length = Math.hypot(...offset)
    const loft = 0.04 * ((1 - u * u) * (1 - v * v)) ** 2
    return core.map((x, i) => (x + (offset[i] * (0.177 + loft)) / length) / 2.08)
  }
  function gathers(u, v, seed) {
    const r = 1 - Math.abs(v)
    let h = 0
    for (let k = 0; k < 13; k++) {
      const s = k * 34.193 + seed + Math.tanh(v * 6) * 1.713
      const x = (k - 6) * 0.147 + 0.062 * Math.cos(s) + 0.21 * Math.sin(s * 7) * r
      const w = 0.043 + 0.05 * r + 0.013 * (1 + Math.sin(s))
      const d = (u - x) / w
      h += (0.044 + 0.019 * Math.cos(3 * s)) * (1.7 * d * d - 1) * Math.exp(-d * d - r * (4 + 2 * Math.sin(s * 5)))
    }
    return h
  }

  function pillow(phase) {
    return panelMesh(88, 1, (u, v, axis, sign) => {
      const r = (1 - u * u) * (1 - v * v)
      const seed = phase + sign * 7
      const folds = gathers(u, v, seed) + gathers(v, u, seed + 43)
      const x = u * (0.47 + 0.028 * v ** 6) + 0.008 * Math.sin(phase + 5 * v)
      const y = v * (0.47 + 0.031 * u ** 6) + 0.009 * Math.sin(phase + 7 * u) - 0.025 * (1 - u * u)
      const seam = 0.024 * Math.sin(phase + 5 * u + 3 * v) + 0.012 * Math.cos(12 * u - 5 * v)
      const z =
        seam +
        sign *
          ((0.49 * r) / (r + 0.0015) ** 0.565 +
            folds * (1 - Math.exp(-r * 18)) +
            0.017 * r * Math.sin(7 * u + seed) * Math.sin(5 * v))

      return [x, y, z]
    })
  }
  return { Seat: panelMesh(26, 3, seat), Pillow: pillow(0.35), Down: pillow(4.55) }
}

function studio(T, scene, m, pads, lamps) {
  function put(parent, name, obj, x = 0, y = 0, z = 0) {
    obj.name = name
    obj.position.set(x, y, z)
    parent.add(obj)
    return obj
  }
  const group = (p, name, ...xyz) => put(p, name, new T.Group(), ...xyz)
  const mesh = (p, name, g, mat, ...xyz) => put(p, name, new T.Mesh(g, mat), ...xyz)
  function box(p, name, mat, x, y, z, w, h, d, vertical = false, r = 0) {
    const g = r ? block(w, h, d, r) : new T.BoxGeometry(w, h, d)
    if (mat.map) {
      const { uv, position } = g.attributes
      const scale = mat === m.rug ? 0.52 : mat === m.marble || mat === m.basalt ? 3.86 : 4.78
      for (let i = 0; i < uv.count; i++) {
        const face = Math.floor((i * 3) / uv.count)
        const u = face === 0 ? position.getZ(i) : position.getX(i)
        const v = face === 1 ? position.getZ(i) : position.getY(i)
        uv.setXY(
          i,
          (vertical ? v : u) / scale + 0.5,
          (vertical ? u : v) / scale + 0.5 + (mat === m.walnut ? 0.22 * Math.sin(x * 43) : 0)
        )
      }
    }
    return mesh(p, name, g, mat, x, y, z)
  }
  // Round the edges in metres before UV projection. A grazing highlight
  // stays the same width on a long stone slab and on a short cabinet front.
  function block(w, h, d, r) {
    r = Math.min(r, w * 0.49, h * 0.49, d * 0.49)
    const geo = new T.BoxGeometry(w, h, d, 7, 7, 7)
    const { position, normal } = geo.attributes
    const core = new T.Vector3(w / 2 - r, h / 2 - r, d / 2 - r)
    const q = new T.Vector3(),
      dir = new T.Vector3()
    for (let i = 0; i < position.count; i++) {
      q.fromBufferAttribute(position, i)
      for (const key of ['x', 'y', 'z']) {
        const a = q[key],
          b = core[key],
          s = Math.sign(a)
        dir[key] = s * Math.round(((Math.abs(a) / (b + r)) * 7 - 1) / 2)
        q[key] = s * b
      }
      dir.normalize()
      q.addScaledVector(dir, r)
      position.setXYZ(i, q.x, q.y, q.z)
      normal.setXYZ(i, dir.x, dir.y, dir.z)
    }
    return geo
  }
  function cord(p, name, mat, points, r, closed = false) {
    const path = new T.CatmullRomCurve3(points, closed)
    return mesh(p, name, new T.TubeGeometry(path, Math.max(32, points.length * 2), r, 7, closed), mat)
  }
  function grid(p, name, mat, nx, ny, sample) {
    const g = new T.PlaneGeometry(1, 1, nx, ny)
    const { position, uv } = g.attributes
    for (let i = 0; i < position.count; i++) {
      const u = uv.getX(i),
        v = uv.getY(i)
      const [x, y, z, a = u, b = v] = sample(u, v)
      position.setXYZ(i, x, y, z)
      uv.setXY(i, a, b)
    }
    g.computeVertexNormals()
    return mesh(p, name, g, mat)
  }
  function turned(p, name, mat, x, y, z, profile) {
    const curve = new T.SplineCurve(profile.map(([r, h]) => new T.Vector2(r, h)))
    const g = new T.LatheGeometry(curve.getPoints(profile.length * 4), 64)
    return mesh(p, name, g, mat, x, y, z)
  }
  function pad(p, name, mat, x, y, z, w, h, d, style = 'Seat') {
    const geo = pads[style].clone()
    const { position } = geo.attributes
    geo.scale(w, h, d)
    const item = group(p, name, x, y, z)
    const soft = style !== 'Seat'
    tailoring(T, geo, soft, !!mat.userData.mutracerMaterialX)
    mesh(item, 'Upholstery', geo, mat)
    if (soft || mat.userData.mutracerMaterialX) {
      const n = Math.sqrt(position.count / (soft ? 2 : 6)),
        rim = []
      for (let i = 0; i < n - 1; i++) rim.push(i * n)
      for (let i = 0; i < n - 1; i++) rim.push((n - 1) * n + i)
      for (let i = n - 1; i > 0; i--) rim.push(i * n + n - 1)
      for (let i = n - 1; i > 0; i--) rim.push(i)
      cord(
        item,
        'Rolled edge',
        m.cord,
        rim.map((i) => new T.Vector3().fromBufferAttribute(position, i + (soft ? 0 : 3 * n * n))),
        soft ? 0.0036 : 0.0045,
        true
      )
    }
    return item
  }
  function rod(p, name, mat, a, b, r) {
    const v = new T.Vector3(...b).sub(new T.Vector3(...a))
    const obj = mesh(p, name, new T.CylinderGeometry(r, r, v.length(), 16), mat, ...a)
    obj.position.addScaledVector(v, 0.5)
    obj.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize())
  }
  function light(p, x, y, z, power, up = false) {
    const down = y > 3
    const bulb = put(
      p,
      'Warm light',
      down || up ? new T.SpotLight(0xffdfb0, 0, 0, 1.24, 0.64) : new T.PointLight(0xffca91, 0),
      x,
      y,
      z
    )
    if (down || up) put(p, 'Aim', bulb.target, x, up ? 3 : 0, z)
    bulb.userData.mutracerRadius = 0
    lamps.push([bulb, power, up])
  }
  return { T, scene, m, group, mesh, box, pad, rod, light, turned, grid, cord }
}

function pavilion({ T, scene, m, group, mesh, box, light, rod }, sliders) {
  const house = group(scene, 'Travertine pavilion')
  const { limestone, oak, bronze, glass, plaster, glow } = m
  function roof(x, z, w, d) {
    box(house, 'Fascia', limestone, x, 3.94, z, w, 0.56, d)
    box(house, 'Oak soffit', oak, x, 3.63, z, w - 0.01, 0.06, d - 0.01)
    box(house, 'Recess', bronze, x, 3.595, z + d / 2 - 0.7, w - 1.4, 0.012, 0.065)
    box(house, 'Linear cove', glow, x, 3.586, z + d / 2 - 0.7, w - 1.48, 0.01, 0.031)
  }
  roof(6.14, -1.55, 13.72, 6.9)
  roof(15.6, -0.45, 5.2, 9.1)
  box(house, 'Portal', limestone, -0.36, 1.83, 0.48, 0.72, 3.66, 2.84)
  box(house, 'End wall', limestone, 18, 1.83, -0.45, 0.4, 3.66, 9.1)
  box(house, 'Rear wall', plaster, 8.9, 1.8, -4.83, 17.8, 3.6, 0.34)
  box(house, 'Gallery wall', plaster, 3.45, 1.8, -3.99, 5.8, 3.6, 0.22)
  box(house, 'Suite wall', plaster, 12.95, 1.8, -1.55, 0.22, 3.6, 3.1)
  function facade(x, z, length, count, side = false, passages = {}) {
    const frame = group(house, 'Bronze glazing', x, 0, z)
    if (side) frame.rotation.y = -Math.PI / 2
    const pane = length / count
    for (let i = 0; i < count; i++) {
      const slider = group(frame, 'Sliding sash', i * pane, 0, i % 2 ? 0.052 : 0)
      box(slider, 'Meeting stile', bronze, 0, 1.8, 0, 0.042, 3.6, 0.052)
      box(slider, 'Edge seal', bronze, pane - 0.01, 1.8, 0, 0.023, 3.6, 0.052)
      mesh(slider, 'Low iron glass', new T.PlaneGeometry(pane, 3.55), glass, pane / 2, 1.8, 0)
      if (i % 2) {
        sliders.push([slider, i * pane, pane, passages[i]])
        rod(slider, 'Pull', bronze, [0.015, 0.882, -0.081], [0.015, 1.219, -0.081], 0.009)
        for (const y of [0.908, 1.193]) rod(slider, 'Return', bronze, [0.015, y, -0.081], [0.015, y, 0], 0.008)
      }
    }
    for (const y of [0.019, 3.581]) box(frame, 'Sill', bronze, length / 2, y, 0.026, length, 0.038, 0.124)
  }

  facade(0, -4.7, 3.76, 2, true)
  facade(0, 0, 13, 6, false, { 3: [9, 16], 5: [23, 28.5] })
  facade(13, 0, 3.35, 2, true, { 1: [27, 32] })
  facade(13, 3.35, 4.8, 2)
  for (const x of [2, 5, 8, 10.5, 15.4]) {
    for (const z of [-1.1, -3.4]) {
      box(house, 'Trim', bronze, x, 3.598, z, 0.105, 0.01, 0.105)
      box(house, 'Downlight', glow, x, 3.59, z, 0.07, 0.01, 0.07)
      light(house, x, 3.54, z, 4.37)
    }
  }
}

async function interiors(kit, progress) {
  const { T, m, mesh, box, rod, light, group, turned, grid, cord } = kit
  const { black, brass, bronze, glow, walnut, linen, basalt } = m
  const paper = m.mat(0xefe6cf, 0.84),
    porcelain = m.mat(0xe9dfcf, 0.28)
  function lamp(p, x, y, z, h) {
    const g = group(p, 'Opal lamp', x, y, z)
    turned(g, 'Brushed base', bronze, 0, 0, 0, [
      [0, 0],
      [0.145, 0],
      [0.149, 0.012],
      [0.144, 0.025],
      [0.02, 0.031],
      [0.016, 0.033],
    ])
    rod(g, 'Stem', brass, [0, 0.023, 0], [0, h * 0.966, 0], 0.017)
    const top = h * 0.94
    turned(g, 'Opal diffuser', glow, 0, top, 0, [
      [0, -0.136],
      [0.086, -0.122],
      [0.132, -0.065],
      [0.125, 0.013],
      [0, 0.034],
    ])
    turned(
      g,
      'Spun shade',
      bronze,
      0,
      top,
      0,
      [
        [0, 0.088],
        [0.077, 0.084],
        [0.17, 0.054],
        [0.233, -0.008],
        [0.236, -0.019],
        [0.228, -0.021],
        [0.176, 0.031],
        [0.105, 0.047],
        [0, 0.05],
      ].reverse()
    )
    light(g, 0, top - 0.17, 0, 0.39)
  }
  function vessel(p, x, y, z, s, mat) {
    const vase = turned(p, 'Stoneware', mat, x, y, z, [
      [0, 0],
      [0.087, 0],
      [0.091, 0.009],
      [0.094, 0.025],
      [0.139, 0.134],
      [0.136, 0.204],
      [0.064, 0.293],
      [0.05, 0.34],
      [0.05, 0.363],
      [0.042, 0.363],
      [0.041, 0.34],
      [0.055, 0.29],
      [0.127, 0.17],
      [0.08, 0.034],
      [0, 0.03],
    ])
    vase.scale.setScalar(s)
  }
  function bowl(p, x, y, z) {
    turned(p, 'Wheel thrown bowl', m.mat(0xaf9674, 0.42), x, y, z, [
      [0, 0],
      [0.082, 0],
      [0.084, 0.01],
      [0.102, 0.02],
      [0.18, 0.043],
      [0.243, 0.091],
      [0.245, 0.099],
      [0.238, 0.1],
      [0.173, 0.054],
      [0.08, 0.03],
      [0, 0.028],
    ])
  }
  function carpet(p, x, z, w, d) {
    const g = group(p, 'Bound wool', x, 0, z)
    box(g, 'Pile', m.rug, 0, 0.013, 0, w, 0.026, d, false, 0.009)
    for (const sign of [-1, 1]) {
      for (const offset of [0.026, 0.038, 0.087]) {
        box(g, 'Selvedge', m.cord, sign * (w / 2 - offset), 0.026, 0, 0.006, 0.002, d - 0.03)
        box(g, 'Selvedge', m.cord, 0, 0.026, sign * (d / 2 - offset), w - 0.03, 0.002, 0.006)
      }
    }
  }
  function drape(p, x, z, width, angle) {
    const g = group(p, 'Linen drape', x, 0, z)
    g.rotation.y = angle
    grid(g, 'Pinch pleats', m.cloth, 160, 42, (u, v) => {
      const t = u * 14 * Math.PI + 0.26 * Math.sin(10 * u + 2 * v)
      const depth = 0.076 * Math.cos(t) + 0.021 * Math.sin(2 * t) + 0.011 * Math.cos(2.8 * t + v)
      return [
        width * (u - 0.5) * (1 - 0.14 * v) + 0.023 * Math.sin(t + v * 2),
        0.024 + v * 3.57 + 0.013 * Math.cos(t) * (1 - v),
        depth * (1 - 0.3 * v) + 0.021 * Math.sin(4 * v + 5 * u),
        u * 2,
        v * 4,
      ]
    })
  }
  const room = { ...kit, paper, porcelain, lamp, vessel, bowl, carpet, drape }
  await progress?.(0.7, 'Furnishing the living room')
  living(room)
  await progress?.(0.75, 'Fitting the kitchen')
  galley(room)
  await progress?.(0.78, 'Furnishing the bedroom')
  bedroom(room)
}

function living({
  T,
  scene,
  m,
  mesh,
  box,
  group,
  pad,
  lamp,
  carpet,
  cord,
  bowl,
  vessel,
  drape,
  paper,
  porcelain,
}) {
  const lounge = group(scene, 'Living room', 3.77, 0, -2.82)
  const { walnut, bronze, black, linen, basalt } = m
  const { chalk: cloth, sand, clay } = m.wool
  carpet(lounge, 0, 1, 5.56, 3.38)
  drape(lounge, -3.53, -0.67, 0.83, Math.PI / 2)
  box(lounge, 'Shadow plinth', black, 0, 0.092, 0, 4.69, 0.13, 1.03, false, 0.024)
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 1.1,
      chaise = i === 3,
      depth = chaise ? 2.24 : 1.22
    const z = chaise ? 0.51 : 0
    if (chaise) box(lounge, 'Chaise base', black, x, 0.092, 1, 0.99, 0.13, 1.1)
    pad(lounge, 'Apron', cloth, x, 0.169, z, 1.105, 0.141, depth - 0.026)
    pad(lounge, 'Seat', cloth, x, 0.368, z, 1.112, 0.286, depth)
    pad(lounge, 'Backrest', cloth, x, 0.57, -0.571, 1.112, 0.88, 0.39).rotation.x = -0.09
    const back = pad(
      lounge,
      'Feather back',
      cloth,
      x,
      0.824 + 0.012 * Math.sin(i * 7),
      -0.197,
      1.139,
      0.723,
      0.412,
      i % 2 ? 'Down' : 'Pillow'
    )
    back.rotation.set(-0.24 - 0.04 * Math.cos(i), 0.012 * i, 0.032 * Math.sin(i * 4))
  }
  for (const s of [-1, 1]) {
    pad(lounge, 'Arm', cloth, s * 2.36, 0.43, -0.028, 0.355, 0.632, 1.29)
    const loose = pad(
      lounge,
      'Throw pillow',
      s === 1 ? sand : clay,
      s * 1.885,
      0.762,
      0.22,
      0.648,
      0.62,
      0.29,
      s === 1 ? 'Down' : 'Pillow'
    )
    loose.rotation.set(-0.23, -s * 0.71, s * 0.135)
  }
  const lumbar = pad(lounge, 'Lumbar cushion', clay, 1.397, 0.669, 0.317, 0.795, 0.389, 0.259, 'Pillow')
  lumbar.rotation.set(-0.16, -0.41, -0.059)
  box(lounge, 'Recessed foot', black, -0.42, 0.08, 1.533, 1.74, 0.108, 0.79, false, 0.014)
  box(lounge, 'Honed stone', basalt, -0.42, 0.238, 1.53, 1.997, 0.286, 0.99, false, 0.012)
  bowl(lounge, 0.024, 0.381, 1.57)
  for (let i = 0; i < 2; i++) {
    const g = group(lounge, 'Art book', -0.921, 0.381 + i * 0.041, 1.68)
    g.rotation.y = i ? 0.17 : -0.025
    const cover = i ? linen : black
    for (const y of [0.002, 0.039]) box(g, 'Clothbound cover', cover, 0, y, 0, 0.38, 0.004, 0.294)
    box(g, 'Spine', cover, 0, 0.02, -0.145, 0.38, 0.038, 0.006)
    box(g, 'Page edges', paper, 0, 0.02, 0, 0.373, 0.034, 0.28)
    box(g, 'Foil', bronze, -0.11, 0.0412, -0.07, 0.084, 0.0003, 0.005)
  }
  vessel(lounge, -1.17, 0.381, 1.261, 0.825, porcelain)
  lamp(lounge, -2.85, 0, -0.16, 1.58)
  box(lounge, 'Walnut frame', walnut, -0.23, 2.049, -1.02, 2.71, 1.558, 0.077, false, 0.006)
  box(lounge, 'Reveal', black, -0.23, 2.049, -0.976, 2.684, 1.532, 0.016)
  box(lounge, 'Gesso', paper, -0.23, 2.049, -0.966, 2.657, 1.506, 0.027)
  // Overlapping coarse plaster reliefs in a shadow-gap frame.
  const form = (mat, z, outline) => {
    const shape = new T.Shape(outline.map(([a, b]) => new T.Vector2(a, b)))
    mesh(
      lounge,
      'Strata',
      new T.ExtrudeGeometry(shape, { depth: 0.008, bevelEnabled: false }),
      mat,
      -0.23,
      2.049,
      z
    )
  }
  form(m.linen, -0.952, [
    [-1.32, -0.74],
    [-1.32, 0.075],
    [-0.98, 0.137],
    [-0.57, 0.144],
    [-0.32, 0.105],
    [-0.03, 0.13],
    [0.47, 0.302],
    [0.89, 0.42],
    [1.32, 0.415],
    [1.32, -0.74],
  ])
  form(m.umber, -0.943, [
    [-1.32, -0.74],
    [-1.32, -0.13],
    [-0.99, -0.092],
    [-0.58, -0.089],
    [-0.09, -0.143],
    [0.15, -0.18],
    [0.72, -0.208],
    [1.32, -0.27],
    [1.32, -0.74],
  ])
  form(basalt, -0.934, [
    [-0.95, -0.74],
    [-0.45, -0.48],
    [-0.21, -0.39],
    [0.42, -0.21],
    [0.84, -0.133],
    [1.32, -0.108],
    [1.32, -0.74],
  ])
  mesh(lounge, 'Brass disc', new T.CircleGeometry(0.179, 96), m.brass, -0.78, 2.32, -0.935)
}
function galley({
  T,
  scene,
  m,
  joinery,
  box,
  group,
  mesh,
  rod,
  cord,
  grid,
  turned,
  bowl,
  vessel,
  light,
  porcelain,
}) {
  const g = group(scene, 'Kitchen', 9.64, 0, -4.25)
  const { walnut, bronze, black, marble, basalt, brass, glow, oak } = m
  const enamel = m.mat(0x191719, 0.115, 0.36)
  const steel = m.mat(0xbab5a9, 0.31, 0.92)
  // The preparation niche is set back from the tall units.
  box(g, 'Tall unit lining', black, 0, 1.8, -0.355, 6.57, 3.6, 0.087)
  for (const s of [-1, 1]) {
    box(g, 'Pantry carcass', black, s * 2.394, 1.8, 0, 1.794, 3.6, 0.752)
    box(g, 'Gable', walnut, s * 1.495, 1.8, 0, 0.025, 3.6, 0.869, true)
  }
  for (let i = -5; i <= 5; i++) {
    const x = i * 0.598
    const door = (y, h, z = 0.403) => box(g, 'Veneered front', walnut, x, y, z, 0.591, h, 0.047, true, 0.003)
    if (Math.abs(i) <= 2) {
      door(0.251, 0.304)
      door(0.571, 0.305)
      door(0.816, 0.145)
      door(2.328, 0.948, 0.04)
    } else if (i === -4 || i === -3) {
      door(0.53, 0.903)
      door(2.208, 1.183)
      box(g, 'Oven fascia', black, x, 1.3, 0.418, 0.592, 0.608, 0.045, false, 0.006)
      box(g, 'Oven glazing', enamel, x, 1.245, 0.446, 0.566, 0.453, 0.016, false, 0.007)
      box(g, 'Control glass', enamel, x, 1.546, 0.445, 0.574, 0.097, 0.017, false, 0.003)
      for (const s of [-1, 1]) {
        const a = x + s * 0.217
        rod(g, 'Knurled dial', steel, [a, 1.548, 0.454], [a, 1.548, 0.475], 0.029)
        rod(g, 'Dial face', black, [a, 1.548, 0.474], [a, 1.548, 0.477], 0.025)
        box(g, 'Index mark', steel, a, 1.564, 0.478, 0.002, 0.012, 0.001)
        rod(g, 'Standoff', bronze, [a, 1.437, 0.45], [a, 1.437, 0.502], 0.012)
      }
      for (let k = 0; k < 5; k++) box(g, 'Vent', black, x, 1.033 + k * 0.006, 0.455, 0.52, 0.003, 0.002)
      rod(g, 'Pull', steel, [x - 0.262, 1.437, 0.5], [x + 0.262, 1.437, 0.5], 0.012)
    } else door(1.446, 2.706)
    door(3.201, 0.78)
  }
  box(g, 'Toe kick', black, 0, 0.046, 0.302, 6.53, 0.092, 0.031)
  box(g, 'Drawer reveals', black, 0, 0.495, 0.322, 2.98, 0.82, 0.1)
  box(g, 'Niche lining', marble, 0, 1.394, -0.29, 2.98, 1, 0.046)
  box(g, 'Worktop', marble, 0, 0.923, 0.097, 2.99, 0.049, 0.74, false, 0.004)
  box(g, 'Overhead storage', walnut, 0, 3.2, -0.014, 2.985, 0.79, 0.78)
  box(g, 'Upper units', walnut, 0, 2.325, -0.148, 2.975, 0.955, 0.33)
  box(g, 'Niche illumination', glow, 0, 1.84, -0.041, 2.964, 0.011, 0.026)
  for (const x of [-1, 0, 1]) light(g, x, 1.81, -0.116, 0.07)
  vessel(g, 1.061, 0.948, -0.002, 1.11, basalt)
  vessel(g, 0.78, 0.948, 0.014, 0.73, porcelain)
  // A shallow storage return hides the service passage beside the suite.
  box(g, 'Recessed reveal', black, 3.148, 1.8, 2.705, 0.073, 3.6, 3.072)
  for (let k = 0; k < 5; k++)
    box(g, 'Flush storage', m.limestone, 3.096, 1.856, 1.48 + 0.611 * k, 0.053, 3.481, 0.604, false, 0.003)
  for (const z of [2.349, 2.444]) {
    rod(g, 'Bronze pull', bronze, [3.004, 0.848, z], [3.004, 1.618, z], 0.011)
    for (const y of [0.894, 1.562]) rod(g, 'Mount', bronze, [3.004, y, z], [3.075, y, z], 0.009)
  }
  light(g, 2.63, 3.479, 2.431, 2.26)
  const island = group(g, 'Island', 0.08, 0, 2.47)
  const part = (name) => joinery.getObjectByName(name).geometry
  mesh(island, 'Honed quartzite', part('Worktop'), marble, 0, 0.94, 0)
  for (const x of [-1.701, 1.701])
    box(island, 'Waterfall edge', marble, x, 0.45, 0, 0.135, 0.9, 1.163, false, 0.004)
  box(island, 'Joinery', walnut, 0, 0.358, -0.132, 3.27, 0.716, 0.857)
  for (let i = -37; i <= 37; i++)
    box(island, 'Reeded panel', walnut, i * 0.0435, 0.45, 0.326, 0.036, 0.899, 0.058, true, 0.009)
  const sink = group(island, 'Undermount sink', -0.68, 0, 0.04)
  mesh(sink, 'Spun steel basin', part('Basin'), steel, 0, 0.8185, 0)
  mesh(sink, 'Drain collar', part('Strainer'), steel, 0, 0.7445, 0)
  rod(sink, 'Drain throat', black, [0, 0.722, 0], [0, 0.735, 0], 0.045)
  rod(sink, 'Plug', steel, [0, 0.735, 0], [0, 0.742, 0], 0.03)
  const mixer = group(sink, 'Mixer', 0, 0.98, -0.341)
  turned(mixer, 'Valve body', brass, 0, 0, 0, [
    [0, 0],
    [0.035, 0],
    [0.035, 0.006],
    [0.028, 0.009],
    [0.027, 0.147],
    [0.022, 0.153],
    [0.015, 0.153],
  ])
  const arc = [new T.Vector3(0, 0.15, 0)]
  for (let i = 0; i <= 18; i++)
    arc.push(
      new T.Vector3(0, 0.294 + 0.135 * Math.sin((i * Math.PI) / 18), 0.135 * (1 - Math.cos((i * Math.PI) / 18)))
    )
  arc.push(new T.Vector3(0, 0.255, 0.27))
  cord(mixer, 'Gooseneck', brass, arc, 0.014)
  rod(mixer, 'Aerator', bronze, [0, 0.25, 0.27], [0, 0.263, 0.27], 0.0145)
  rod(mixer, 'Cartridge', brass, [-0.05, 0.099, 0], [0, 0.099, 0], 0.02)
  rod(mixer, 'Lever', brass, [-0.044, 0.106, 0], [-0.044, 0.208, -0.014], 0.005)
  box(island, 'Ceramic induction hob', enamel, 0.895, 0.984, 0, 0.86, 0.008, 0.53, false, 0.003)
  for (const x of [0.68, 1.105])
    for (const z of [-0.123, 0.123]) {
      const ring = new T.RingGeometry(0.091, 0.092, 64)
      ring.rotateX(-Math.PI / 2)
      mesh(island, 'Zone', ring, steel, x, 0.9882, z)
    }
  bowl(island, 0.085, 0.98, 0.075)
  for (const x of [-0.87, 0, 0.87]) {
    const stool = group(island, 'Counter stool', x, 0, 0.85)
    stool.rotation.y = x * 0.077
    turned(stool, 'Dished seat', walnut, 0, 0.66, 0, [
      [0, -0.039],
      [0.163, -0.037],
      [0.198, -0.024],
      [0.209, 0],
      [0.201, 0.017],
      [0.173, 0.021],
      [0.097, 0.009],
      [0, 0.006],
    ])
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) {
        rod(stool, 'Leg', walnut, [a * 0.176, 0.008, b * 0.176], [a * 0.108, 0.64, b * 0.108], 0.021)
        rod(stool, 'Ferrule', brass, [a * 0.176, 0, b * 0.176], [a * 0.172, 0.042, b * 0.172], 0.0216)
      }
      rod(stool, 'Stretcher', walnut, [a * 0.145, 0.274, -0.15], [a * 0.145, 0.274, 0.15], 0.013)
      rod(stool, 'Back support', walnut, [a * 0.146, 0.641, 0.096], [a * 0.163, 0.855, 0.142], 0.014)
      rod(stool, 'Footrest', a === -1 ? brass : walnut, [-0.15, 0.223, a * 0.15], [0.15, 0.223, a * 0.15], 0.012)
    }
    const bent = []
    for (let i = -12; i <= 12; i++) {
      const t = i * 0.091
      bent.push(new T.Vector3(0.244 * Math.sin(t), 0.852 + 0.031 * Math.cos(t), 0.211 * Math.cos(t)))
    }
    cord(stool, 'Steam bent rail', walnut, bent, 0.026)
    for (const p of [bent[0], bent.at(-1)])
      mesh(stool, 'End grain', new T.SphereGeometry(0.026, 16, 8), walnut, ...p.toArray())
    rod(island, 'Cable', black, [x, 2.181, 0], [x, 3.6, 0], 0.004)
    rod(island, 'Ceiling rose', bronze, [x, 3.575, 0], [x, 3.6, 0], 0.062)
    turned(island, 'Brass pendant', brass, x, 1.962, 0, [
      [0.053, 0],
      [0.053, 0.008],
      [0.034, 0.109],
      [0.029, 0.247],
      [0.012, 0.257],
      [0, 0.257],
    ])
    rod(island, 'Lens', glow, [x, 1.957, 0], [x, 1.965, 0], 0.049)
    light(island, x, 1.934, 0, 0.58)
  }
}
function bedroom({ T, scene, m, mesh, box, rod, group, pad, light, carpet, grid, cord, drape, lamp, paper }) {
  const g = group(scene, 'Suite', 15.48, 0, 0.32)
  const { walnut, cloth, linen, basalt, glow, black, brass, umber } = m
  box(g, 'Dark backing', black, 0, 1.8, -2.01, 4.63, 3.6, 0.138)
  for (let i = -3; i <= 3; i++) {
    box(g, 'Wall veneer', walnut, i * 0.657, 1.8, -1.912, 0.651, 3.592, 0.064, true, 0.003)
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 21; j++)
      box(g, 'Walnut rib', walnut, s * (1.409 + j * 0.042), 1.8, -1.859, 0.035, 3.59, 0.056, true, 0.007)
    box(g, 'Brass inlay', brass, s * 1.376, 1.8, -1.868, 0.012, 3.59, 0.018)
  }
  for (let i = -6; i <= 6; i++) light(g, i * 0.326, 1.409, -1.636, 0.051)
  box(g, 'Head rail', walnut, 0, 0.684, -1.716, 4.57, 1.368, 0.183, false, 0.012)
  box(g, 'Light wash', glow, 0, 1.359, -1.824, 4.49, 0.019, 0.018)
  for (let i = -2; i <= 2; i++)
    pad(g, 'Channelled headboard', linen, 0.519 * i, 0.916, -1.603, 0.531, 0.948, 0.128)
  carpet(g, 0, 0.39, 3.66, 3.46)
  box(g, 'Recessed plinth', black, 0, 0.134, -0.48, 2.016, 0.219, 1.94, false, 0.018)
  box(g, 'Floating bed', walnut, 0, 0.241, -0.48, 2.341, 0.167, 2.212, false, 0.019)
  pad(g, 'Mattress', cloth, 0, 0.449, -0.473, 2.173, 0.292, 2.12)
  drape(g, -2.304, 2.32, 0.916, Math.PI / 2)
  drape(g, 1.854, 2.837, 0.671, 0)
  for (const s of [-1, 1]) {
    const night = group(g, 'Bedside table', s * 1.689, 0, -1.233)
    box(night, 'Floating drawer', walnut, 0, 0.385, 0, 0.637, 0.217, 0.643, false, 0.013)
    box(night, 'Reveal', black, 0, 0.386, 0.325, 0.616, 0.204, 0.017)
    box(night, 'Drawer face', walnut, 0, 0.374, 0.342, 0.604, 0.173, 0.024, false, 0.006)
    box(night, 'Marble top', m.marble, 0, 0.517, 0, 0.668, 0.048, 0.668, false, 0.007)
    lamp(night, 0, 0.541, -0.023, 0.433)
    pad(
      g,
      'Euro pillow',
      cloth,
      s * 0.527,
      0.891,
      -1.262,
      1.091,
      0.762,
      0.331,
      s > 0 ? 'Pillow' : 'Down'
    ).rotation.set(-0.345, -s * 0.029, -s * 0.026)
    pad(
      g,
      'Linen sham',
      linen,
      s * 0.478,
      0.786,
      -0.964,
      1.013,
      0.535,
      0.32,
      s > 0 ? 'Down' : 'Pillow'
    ).rotation.set(-0.46, s * 0.041, s * 0.045)
  }
  const lumbar = pad(g, 'Long bolster', umber, 0, 0.752, -0.673, 1.171, 0.337, 0.241, 'Down')
  lumbar.rotation.x = -0.35
  bedding({ T, g, m, grid, cord, rod })
}

// Arc length along a soft fold, from the flat crown over the mattress
// and down the side. The overhang includes a little flare near the hem.
function bedding({ T, g, m, grid, cord, rod }) {
  const { cloth, umber, linen } = m
  const { sin, cos, abs, exp, PI } = Math
  function turn(s, r) {
    if (s < 0) return [s, 0]
    const a = Math.min(s / r, PI / 2),
      extra = Math.max(0, s - r * a)
    return [r * sin(a) + extra * 0.13, r * (1 - cos(a)) + extra]
  }
  function quilt(u, v) {
    const a = (u - 0.5) * 2.956,
      b = -0.91 + 1.79 * v
    const [run, dx] = turn(abs(a) - 0.963, 0.183)
    const [length, dz] = turn(b - 0.444, 0.196)
    const wave = sin(15 * a + 3 * b) + 0.49 * sin(34 * a - 4 * b) + 0.26 * sin(53 * a + 8 * b)
    const puff = 0.012 * wave + 0.009 * cos(12 * b + a) + 0.004 * sin(32 * b - 5 * a)
    const fall = Math.hypot(dx, dz)
    const seam = 0.021 * exp(-((v - 0.135) ** 2) / 0.00015)
    const y = 0.732 + 0.79 * puff + 0.045 * exp(-((v - 0.125) ** 2) / 0.005) - fall - seam
    const x = Math.sign(a) * (0.963 + run + dx * (0.101 * sin(18 * b) + 0.042 * sin(36 * b)))
    const z = 0.444 + length + wave * (0.004 + dz * 0.106) + dx * 0.09
    return [x, y, z, 4 * u, 2.47 * v]
  }
  grid(g, 'Down duvet', cloth, 158, 112, quilt)
  for (const u of [0, 1])
    cord(
      g,
      'Duvet binding',
      m.cord,
      Array.from({ length: 101 }, (_, i) => new T.Vector3(...quilt(u, i / 100))),
      0.009
    )
  cord(
    g,
    'Duvet binding',
    m.cord,
    Array.from({ length: 151 }, (_, i) => new T.Vector3(...quilt(i / 150, 1))),
    0.009
  )
  function blanket(u, v) {
    const a = (u - 0.5) * 3.34,
      b = 0.48 * v - 0.124 + 0.027 * a
    const [run, drop] = turn(abs(a) - 0.963, 0.223)
    const fold = 0.012 * sin(31 * b + 1.9 * a) + 0.006 * sin(56 * b + 3 * a) + 0.004 * sin(107 * b + a)
    const x = Math.sign(a) * (0.963 + run + drop * fold * 3 + drop * 0.061 * sin(18 * b))
    const height = quilt((Math.min(1.13, abs(a)) * Math.sign(a)) / 2.956 + 0.5, (b + 0.91) / 1.79)[1]
    const y = height + 0.012 + fold * 0.42 - Math.max(0, drop - 0.079)
    return [x, y, b + 0.014 * sin(6 * a + v), u * 5, v * 0.8]
  }
  grid(g, 'Woven runner', umber, 170, 54, blanket)
  for (const v of [0, 0.035, 0.965, 1]) {
    cord(
      g,
      'Woven stripe',
      v === 0 || v === 1 ? umber : linen,
      Array.from({ length: 141 }, (_, i) => new T.Vector3(...blanket(i / 140, v))),
      v === 0 || v === 1 ? 0.009 : 0.0027
    )
  }
  for (const u of [0, 1])
    for (let i = 0; i < 52; i++) {
      const [x, y, z] = blanket(u, i / 51)
      rod(
        g,
        'Fringe',
        umber,
        [x, y, z],
        [x + 0.009 * sin(i * 67), y - 0.063 - 0.012 * cos(i * 45), z + 0.004 * sin(i * 27)],
        0.0033
      )
    }
}
// Sweep fluted sections along the old trunk and scaffold limbs, then batch
// the much smaller twigs and lanceolate leaves by material.
function olive({ T, scene, m, group, mesh, box, light }, rng, leaf) {
  const tree = group(scene, 'Olea europaea', 8.34, 0, 5.66)
  box(tree, 'Gravel bed', m.rug, 0, 0.006, 0, 2, 0.017, 1.65)
  tree.scale.set(1.08, 0.95, 1.08)
  light(tree, -0.69, 0.12, 0.43, 5, true)
  const gravel = batch('River pebbles', m.limestone)
  const stone = new T.IcosahedronGeometry(1, 0).attributes.position
  const point = new T.Vector3()
  const pebble = new T.Object3D()
  for (let i = 0; i < 1450; i++) {
    pebble.position.set((rng() - 0.5) * 1.95, 0.021, (rng() - 0.5) * 1.61)
    pebble.scale.set(0.009 + 0.024 * rng(), 0.008 + 0.016 * rng(), 0.01 + 0.014 * rng())
    pebble.rotation.y = rng() * 6.28
    pebble.updateMatrix()
    for (let j = 0; j < stone.count; j++) {
      const k = gravel.vertex(point.fromBufferAttribute(stone, j).applyMatrix4(pebble.matrix))
      if (j % 3 === 2) gravel.face(k - 2, k - 1, k)
    }
  }
  gravel.finish()
  const V = (x, y, z) => new T.Vector3(x, y, z)
  const tau = Math.PI * 2,
    rand = () => rng() - 0.5
  function batch(name, mat) {
    const pos = [],
      idx = [],
      tex = []
    return {
      vertex(p, u = 0, v = 0) {
        tex.push(u, v)
        pos.push(p.x, p.y, p.z)
        return pos.length / 3 - 1
      },
      face(...indices) {
        idx.push(...indices)
      },
      finish() {
        const g = new T.BufferGeometry()
        g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
        g.setAttribute('uv', new T.Float32BufferAttribute(tex, 2))
        g.setIndex(idx)
        g.computeVertexNormals()
        mesh(tree, name, g, mat)
      },
    }
  }
  const wood = batch('Bole and branches', m.bark)
  // Tint one MaterialX swatch for mature leaves, young shoots, shade and silver highlights.
  const foliage = [
    [0.93, 0.86, 0.57],
    [1.79, 1.57, 1.33],
    [0.57, 0.57, 0.47],
    [3.14, 2.46, 4.23],
  ].map((tint) => {
    const color = new T.Color().fromArray(leaf.values.baseColor).multiply(new T.Color().fromArray(tint))
    const mat = m.mat(color, leaf.values.specularRoughness)
    mat.side = T.DoubleSide
    mat.userData.mutracerMaterialX = { ...leaf, values: { ...leaf.values, baseColor: mat.color.toArray() } }
    return batch('Olive leaves', mat)
  })
  function limb(path, radii, segments, sides) {
    const curve = new T.CatmullRomCurve3(path)
    let u = V(1, 0, 0)
    for (let j = 0; j <= segments; j++) {
      const t = j / segments,
        center = curve.getPoint(t),
        axis = curve.getTangent(t)
      const v = axis.clone().cross(u).normalize()
      u = v.clone().cross(axis)
      const k = t * (radii.length - 1),
        i = Math.min(Math.floor(k), radii.length - 2)
      const radius = radii[i] + (k - i) * (radii[i + 1] - radii[i])
      for (let a = 0; a < sides; a++) {
        const angle = (tau * a) / sides
        const twist = angle + 1.95 * t + 0.31 * Math.sin(t * 8)
        const r =
          radius *
          (1 +
            0.109 * Math.sin(5 * twist) +
            0.08 * Math.cos(9 * twist + 2 * t) +
            0.05 * Math.sin(17 * twist) +
            0.035 * Math.sin(27 * twist + Math.sin(22 * t)) +
            0.07 * rand())
        const id = wood.vertex(
          center
            .clone()
            .addScaledVector(u, r * Math.cos(angle))
            .addScaledVector(v, r * Math.sin(angle)),
          twist / tau,
          t
        )
        const next = id + (a === sides - 1 ? 1 - sides : 1)
        if (j) wood.face(id - sides, next - sides, id, id, next - sides, next)
      }
    }
    return curve
  }
  limb(
    [
      V(0, -0.08, 0),
      V(-0.09, 0.45, 0),
      V(0.17, 1, 0.11),
      V(0.08, 1.45, 0),
      V(-0.29, 1.96, -0.09),
      V(-0.43, 2.48, 0),
    ],
    [0.52, 0.29, 0.232, 0.245, 0.19, 0.12],
    110,
    128
  )
  for (let j = 0; j < 7; j++) {
    const a = (tau * j) / 7,
      d = V(Math.cos(a), 0, Math.sin(a))
    limb(
      [V(-0.03, 0.48, 0), d.clone().multiplyScalar(0.32).setY(0.14), d.multiplyScalar(0.77).setY(-0.04)],
      [0.16, 0.135, 0.028],
      10,
      10
    )
  }
  function blade(f, b, axis, length, width, roll, curl) {
    // Two cupped cross-sections share the midrib. Rotate towards the tip.
    const side = V(0, 1, 0).cross(axis)
    if (side.lengthSq() < 1e-8) side.set(1, 0, 0)
    side.normalize().applyAxisAngle(axis, roll)
    const normal = axis.clone().cross(side)
    const k = f.vertex(b, 0.5, 0)
    for (const t of [0.32, 0.68]) {
      const center = b
        .clone()
        .addScaledVector(axis, length * t)
        .addScaledVector(normal, length * curl * t * t)
      const rib = side.clone().applyAxisAngle(axis, roll * (t - 0.32))
      for (const s of [-1, 0, 1]) {
        const p = center.clone().addScaledVector(rib, s * width * (t < 0.5 ? 1 : 0.83))
        p.addScaledVector(normal, Math.abs(s) * width * 0.24)
        f.vertex(p, 0.5 + s * 0.5, t)
      }
    }
    f.vertex(
      b
        .clone()
        .addScaledVector(axis, length)
        .addScaledVector(normal, length * curl),
      0.5,
      1
    )
    f.face(k, k + 2, k + 1, k, k + 3, k + 2)
    for (let j = k + 1; j <= k + 2; j++) f.face(j, j + 1, j + 3, j + 1, j + 4, j + 3)
    f.face(k + 4, k + 5, k + 7, k + 5, k + 6, k + 7)
  }
  function spray(start, dir) {
    const end = start.clone().add(dir)
    limb([start, end], [0.004, 0.0008], 1, 3)
    const azimuth = Math.atan2(dir.z, dir.x)
    for (let i = 0; i < 22; i++) {
      const node = Math.floor(i / 2)
      const t = 0.12 + 0.084 * node
      const b = start.clone().lerp(end, t)
      const a = azimuth + (node * Math.PI) / 2 + (i % 2) * Math.PI + rand() * 0.64
      const length = (0.082 + 0.059 * rng()) * (1.07 - 0.2 * t)
      const axis = V(Math.cos(a), 0.45 + rand() * 1.54, Math.sin(a))
        .addScaledVector(dir, 2.9)
        .normalize()
      const roll = rand() * 1.88
      const width = length * (0.093 + 0.045 * rng())
      const tint = rng()
      const f = foliage[tint < 0.38 ? 0 : tint < 0.69 ? 1 : tint < 0.88 ? 2 : 3]
      blade(f, b, axis, length, width, roll, 0.16 + 0.17 * Math.sin(4 * a + i))
    }
  }
  function branch(base, tip, r, level, stem = []) {
    const mid = base
      .clone()
      .lerp(tip, 0.53)
      .addScaledVector(V(rand(), rand() - 0.35, rand()), r * 2.1)
    const path = [...stem, base, mid, tip]
    const radii = [...(stem.length ? [0.128, 0.092] : []), r, 0.72 * r, 0.27 * r]
    const curve = limb(path, radii, stem.length ? 24 : level ? 8 : 4, stem.length ? 18 : level ? 10 : 5)
    const span = [0.34, 0.52, 0.91][level]
    for (let j = 0; j < (level ? 5 : 12); j++) {
      const a = j * 2.4 + rand(),
        reach = span * (0.39 + 0.71 * rng())
      const offset = V(Math.cos(a) * reach, span * (rng() - 0.28), Math.sin(a) * reach)
      const joint = curve.getPoint(1 - (1 - rng()) / (path.length - 1))
      if (level) branch(joint, tip.clone().add(offset), r * 0.42, level - 1)
      else spray(joint, offset)
    }
  }
  for (const [x, y, z] of [
    [-2, 2.98, 0.16],
    [-1.3, 3.57, -0.92],
    [0.12, 4, 0.04],
    [1.41, 3.5, 0.49],
    [1.87, 2.95, -0.29],
    [-0.6, 3.26, 1.25],
    [0.52, 3.06, -1.21],
    [-0.97, 3.87, 0.67],
  ]) {
    const fork = x > 0 ? V(0.09, 1.39, 0) : V(-0.31, 2.12, -0.06)
    const elbow = V(x * 0.43 - 0.15, y - 0.87, z * 0.62)
    const bend = fork
      .clone()
      .lerp(elbow, 0.55)
      .add(V(rand() * 0.4, 0.15, rand() * 0.29))
    branch(elbow, V(x, y, z), 0.068, 2, [fork, bend])
  }
  wood.finish()
  foliage.forEach((f) => f.finish())
}

function coast({ T, scene, m, mesh, box, group }, hazeLayers) {
  const terrace = group(scene, 'Pool terrace')
  box(terrace, 'Foundation', m.paving, 5, -2.08, 8, 32, 2.7, 32)
  const pool = group(scene, 'Reflection pool', 6, 0, 8.12)
  pool.rotation.y = -0.685
  const deck = new T.Shape()
  deck.moveTo(-11, 8)
  deck.lineTo(21, 8)
  deck.lineTo(21, -24)
  deck.lineTo(-11, -24)
  deck.closePath()
  const opening = new T.Path()
  for (const [x, z] of [
    [-10.5, 0],
    [12, 0],
    [12, 7],
    [-10.5, 7],
  ]) {
    const p = pool.localToWorld(new T.Vector3(x, 0, z))
    if (x === -10.5 && !z) opening.moveTo(p.x, -p.z)
    else opening.lineTo(p.x, -p.z)
  }
  opening.closePath()
  deck.holes.push(opening)
  const slab = new T.ExtrudeGeometry(deck, { depth: 0.73, bevelEnabled: false })
  slab.rotateX(-Math.PI / 2)
  const uv = slab.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 5, uv.getY(i) / 5)
  mesh(terrace, 'Stone terrace', slab, m.paving, 0, -0.73, 0)
  box(pool, 'Pool floor', m.mat(0x3d5752), 0.75, -0.64, 3.5, 22.5, 0.18, 7)
  box(pool, 'Coping', m.limestone, 0.75, 0, 0, 22.5, 0.025, 0.19)
  const surface = new T.PlaneGeometry(22.5, 7, 448, 160)
  surface.rotateX(-Math.PI / 2)
  const pos = surface.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i)
    pos.setY(
      i,
      0.00073 * Math.sin(21 * z + 3 * Math.sin(2 * x + z)) +
        0.00045 * Math.sin(34 * z - 7 * x + Math.cos(11 * x)) +
        0.00081 * Math.sin(8 * z + 5 * x)
    )
  }
  surface.computeVertexNormals()
  mesh(
    pool,
    'Ripples',
    surface,
    new T.MeshPhysicalMaterial({ transmission: 1, roughness: 0.012, ior: 1.333 }),
    0.75,
    -0.038,
    3.5
  )
  box(terrace, 'Sea', m.mat(0x7295a6, 0.28), 0, -3, 0, 900, 0.1, 900)
  // Stagger the ridgelines and mix in skylight with distance to suggest marine haze.
  for (const direction of [1, -1]) {
    for (let layer = 0; layer < 3; layer++) {
      const ridge = new T.PlaneGeometry(124, 16, 320, 9)
      const points = ridge.attributes.position
      for (let i = 0; i < points.count; i++) {
        const x = points.getX(i),
          t = (points.getY(i) + 8) / 16
        const u = x + 31 * layer + 9 * direction
        const profile =
          3.9 +
          layer * 3.2 +
          2.6 * Math.sin(u * 0.081) +
          1.3 * Math.cos(u * 0.117) +
          0.55 * Math.sin(u * 0.31) +
          0.28 * Math.sin(u * 0.71) +
          0.134 * Math.cos(u * 2.2) +
          0.091 * Math.sin(3.93 * u)
        const edge = Math.min(1, (62 - Math.abs(x)) / 22)
        const erosion =
          0.36 * Math.sin(u * 0.58 + t * 2) + 0.11 * Math.cos(u * 1.32 - 3 * t) + 0.063 * Math.sin(1.7 * i)
        points.setXYZ(i, x, -4 + profile * t * edge, erosion - 6 * t * t)
      }
      ridge.computeVertexNormals()
      const cliff = m.mat([0x35434c, 0x515b63, 0x717984][layer])
      cliff.emissive.setHex(0xa2bad3)
      cliff.side = T.DoubleSide
      const distance = 135 + 42 * layer
      const coast = mesh(
        terrace,
        'Distant cliffs',
        ridge,
        cliff,
        direction * distance,
        0,
        (direction > 0 ? 28 : -32) * (distance / 160) + 15 * (layer - 1)
      )
      coast.rotation.y = (-direction * Math.PI) / 2
      hazeLayers.push([cliff, 0.18 + layer * 0.28])
    }
  }
  const sky = new Float32Array(256 * 128 * 4)
  for (let j = 0; j < 128; j++) {
    const h = Math.max(0, Math.sin(Math.PI * ((j + 0.5) / 128 - 0.5))),
      haze = Math.exp(-h * 6)
    for (let i = 0; i < 256; i++)
      sky.set([0.045 + 0.995 * haze, 0.239 + 0.811 * haze, 0.61 + 0.5 * haze, 1], 4 * (256 * j + i))
  }
  const env = new T.DataTexture(sky, 256, 128, T.RGBAFormat, T.FloatType)
  env.mapping = T.EquirectangularReflectionMapping
  env.needsUpdate = true
  scene.environment = scene.background = env
}

export async function setup({ THREE: T, load, rng, mutracer, progress }) {
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(40, 1.5, 0.025, 1000)
  await progress?.(0, 'Loading joinery and fabrics')
  const [joinery, swatches, leaf] = await Promise.all([
    load.gltf('./joinery.glb'),
    wool(load, mutracer, T),
    load.materialX('./olive-leaf.mtlx'),
  ])
  await progress?.(0.1, 'Sewing upholstery')
  const pads = upholstery(T)
  const lamps = [],
    m = await finishes(T, rng, progress)
  m.wool = swatches
  const kit = studio(T, scene, m, pads, lamps)
  const sun = new T.DirectionalLight(0xffdbb4)
  sun.name = 'Evening sun'
  sun.position.set(4.4, 4.5, 8.9)
  scene.add(sun)
  const hazeLayers = []
  await progress?.(0.59, 'Building the coast')
  coast(kit, hazeLayers)
  const sliders = []
  await progress?.(0.65, 'Building the pavilion')
  pavilion(kit, sliders)
  await interiors({ ...kit, joinery: joinery.scene }, progress)
  await progress?.(0.84, 'Growing the olive tree')
  olive(kit, rng, leaf)
  rigs.set(scene, { sun, lamps, glow: m.glow, sliders, hazeLayers })
  await progress?.(1, 'House ready')
  return { scene, camera }
}
