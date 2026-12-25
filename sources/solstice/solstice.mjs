// Solstice · metres, Y up, courtyard facing -Z
export const output = {
  size: [1280, 720],
  spp: 256,
  seedValue: 446023733,
  denoise: 'oidn',
  render: { bounces: 8 },
  display: { toneMapping: 'agx', toneMappingExposure: 1 },
}
export const ui = { layout: 'bar', theme: 'dark', accent: '#ef9956' }
const views = {
  Court: [[-4.6, 1.6, 15.5], [-0.36, 2.83, 0], 41],
  Arcade: [[-6.8, 1.55, -3.15], [-3.1, 1.52, 0.2], 59],
  Terrace: [[-7.25, 4.85, 6.75], [1.2, 3.15, 0], 51],
  Oculus: [[1.55, 1.22, 8], [3.2, 3.62, 0], 51],
  Valley: [[1.95, 1.66, 3.25], [3.8, 1.85, 0], 46],
}
export const controls = {
  view: { type: 'choice', camera: true, label: 'View', options: Object.keys(views), default: 'Court' },
  hour: { type: 'number', label: 'Hour', icon: 'sun', min: 6.5, max: 17.5, step: 0.1, default: 13.5 },
  shade: { type: 'toggle', label: 'Pergola', default: true },
}
// The finite solar disc widens the penumbra with distance from the slats.
const sunDistance = 1000
export function frame({ scene, camera, state }) {
  const [eye, focus, fov] = Object.values(views)[state.view]
  camera.position.set(...eye)
  camera.lookAt(...focus)
  camera.fov = fov
  camera.updateProjectionMatrix()
  const a = ((state.hour - 12) * Math.PI) / 12
  const sun = scene.getObjectByName('Sun')
  sun.position
    .set(Math.sin(a), 0.79 * Math.cos(a), 0.613 * Math.cos(a))
    .normalize()
    .multiplyScalar(sunDistance)
  const high = Math.cos(a)
  sun.intensity = ((4 + 8 * high) * sunDistance ** 2) / (Math.PI * sun.userData.mutracerRadius ** 2)
  sun.color.setRGB(1, 0.48 + 0.42 * high, 0.2 + 0.57 * high)
  scene.environmentIntensity = 0.22 + 0.66 * high
  scene.backgroundIntensity = 0.38 + 0.85 * high
  scene.getObjectByName('Pergola').visible = !!state.shade
}

export async function setup({ THREE: T, rng, load, progress }) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(40, 16 / 9, 0.03, 450)
  const sun = new T.PointLight()
  sun.userData.mutracerRadius = sunDistance * Math.tan((0.266 * Math.PI) / 180)
  sun.name = 'Sun'
  scene.add(sun)
  const sky = new Float32Array(256 * 128 * 4)
  for (let row = 0; row < 128; row++) {
    const h = Math.sin(Math.PI * ((row + 0.5) / 128 - 0.5))
    const haze = Math.exp(-Math.max(h, 0) * 9)
    const rgb = [0.022 + 0.36 * haze, 0.135 + 0.47 * haze, 0.63 + 0.38 * haze]
    for (let i = 0; i < 256; i++) sky.set([...rgb, 1], 4 * (256 * row + i))
  }
  const env = new T.DataTexture(sky, 256, 128, T.RGBAFormat, T.FloatType)
  env.mapping = T.EquirectangularReflectionMapping
  env.needsUpdate = true
  scene.environment = scene.background = env

  // The mesh carries the individual brick, board or vessel colour. MaterialX
  // adds weathering at two scales in the local UVs of each piece.
  const random = () => rng() - 0.5
  async function surface(name, scale, grain, contrast, relief, roughness) {
    const source = `<materialx version="1.39" colorspace="lin_rec709">
  <nodegraph name="NG_${name}">
    <texcoord name="uv" type="vector2"/>
    <multiply name="body_uv" type="vector2">
      <input name="in1" type="vector2" nodename="uv"/>
      <input name="in2" type="vector2" value="${scale}"/>
    </multiply>
    <noise2d name="body" type="float">
      <input name="texcoord" type="vector2" nodename="body_uv"/>
      <input name="amplitude" type="float" value="${contrast}"/>
      <input name="pivot" type="float" value="0.5"/>
    </noise2d>
    <multiply name="grain_uv" type="vector2">
      <input name="in1" type="vector2" nodename="uv"/>
      <input name="in2" type="vector2" value="${grain}"/>
    </multiply>
    <noise2d name="grain" type="vector3">
      <input name="texcoord" type="vector2" nodename="grain_uv"/>
      <input name="amplitude" type="float" value="0.52"/>
    </noise2d>
    <extract name="flecks" type="float">
      <input name="in" type="vector3" nodename="grain"/>
      <input name="index" type="integer" value="0"/>
    </extract>
    <add name="variation" type="float">
      <input name="in1" type="float" nodename="body"/>
      <input name="in2" type="float" nodename="flecks"/>
    </add>
    <smoothstep name="coverage" type="float">
      <input name="in" type="float" nodename="variation"/>
      <input name="low" type="float" value="-0.45"/>
      <input name="high" type="float" value="1.15"/>
    </smoothstep>
    <mix name="pigment" type="color3">
      <input name="bg" type="color3" value="0.49,0.43,0.38"/>
      <input name="fg" type="color3" value="0.98,0.97,0.96"/>
      <input name="mix" type="float" nodename="coverage"/>
    </mix>
    <mix name="finish" type="float">
      <input name="bg" type="float" value="${roughness}"/>
      <input name="fg" type="float" value="${roughness - 0.19}"/>
      <input name="mix" type="float" nodename="coverage"/>
    </mix>
    <add name="encoded" type="vector3">
      <input name="in1" type="vector3" nodename="grain"/>
      <input name="in2" type="vector3" value="0.5,0.5,1"/>
    </add>
    <normalmap name="relief" type="vector3">
      <input name="in" type="vector3" nodename="encoded"/>
      <input name="scale" type="float" value="${relief}"/>
    </normalmap>
    <output name="color" type="color3" nodename="pigment"/>
    <output name="roughness" type="float" nodename="finish"/>
    <output name="normal" type="vector3" nodename="relief"/>
  </nodegraph>
  <open_pbr_surface name="SR_${name}" type="surfaceshader">
    <input name="base_color" type="color3" nodegraph="NG_${name}" output="color"/>
    <input name="specular_roughness" type="float" nodegraph="NG_${name}" output="roughness"/>
    <input name="geometry_normal" type="vector3" nodegraph="NG_${name}" output="normal"/>
  </open_pbr_surface>
  <surfacematerial name="${name}" type="material">
    <input name="surfaceshader" type="surfaceshader" nodename="SR_${name}"/>
  </surfacematerial>
</materialx>`
    const material = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide })
    material.name = name
    material.userData.mutracerMaterialX = await load.materialX({ source })
    return material
  }
  await progress?.(0, 'Preparing earth and plaster')
  const [earth, plaster, limestone, timber, sandstone, ceramic, slip] = await Promise.all([
    surface('Adobe', [17, 25], [201, 323], 0.53, 0.7, 0.97),
    surface('Plaster', [8, 10], [152, 192], 0.36, 0.36, 0.96),
    surface('Travertine', [3, 16], [68, 180], 0.38, 0.29, 0.87),
    surface('Cedar', [3, 14], [14, 64], 0.96, 0.25, 0.81),
    surface('Sandstone', [7, 11], [95, 117], 0.26, 0.21, 0.98),
    surface('Terracotta', [12, 25], [150, 120], 0.5, 0.29, 0.88),
    surface('Slip', [12, 15], [90, 75], 0.16, 0.1, 0.68),
  ])
  // One mesh per finish. Project UVs on the dominant plane of each face.
  function batch(name, color, material) {
    const grain = material === timber,
      worn = material === earth
    const xyz = [],
      uv = [],
      colors = [],
      index = []
    const tint = new T.Color(color)
    let warmth = 0,
      du = 0,
      dv = 0
    function face(points, k = 1) {
      const base = xyz.length / 3
      const [a, b, c] = points.map((p) => new T.Vector3(...p))
      const normal = b.sub(a).cross(c.sub(a))
      const [x, y, z] = normal.toArray().map(Math.abs)
      for (const p of points) {
        xyz.push(...p)
        uv.push(
          du + (y > Math.max(x, z) ? p[0] : x > z ? p[2] : p[0]) * (grain ? 0.25 : 0.72),
          dv + (y > Math.max(x, z) ? p[2] : p[1]) * (grain ? 4 : 0.72)
        )
        colors.push(tint.r * k, tint.g * k * (1 + warmth), tint.b * k * (1 + 1.6 * warmth))
      }
      for (let i = 2; i < points.length; i++) index.push(base, base + i - 1, base + i)
    }
    function prism(poly, back, front, k = 1) {
      const a = poly.map((p) => [...p, back]),
        b = poly.map((p) => [...p, front])
      if (worn) {
        // An uneven bevel catches the sun along the moulded edges of each mud brick.
        warmth = 0.46 * random()
        du = random()
        dv = random()
        const inset = b.map(([x, y], i) => {
          const p = b[(i + 3) % 4],
            q = b[(i + 1) % 4]
          const u = (0.016 + 0.022 * random()) / Math.hypot(p[0] - x, p[1] - y)
          const v = (0.016 + 0.022 * random()) / Math.hypot(q[0] - x, q[1] - y)
          return [
            x + u * (p[0] - x) + v * (q[0] - x),
            y + u * (p[1] - y) + v * (q[1] - y),
            front + 0.015 + 0.018 * random(),
          ]
        })
        // Split the arrises so individual chips break the otherwise straight silhouette.
        const center = [0, 0, 0]
        for (const p of inset) for (let i = 0; i < 3; i++) center[i] += p[i] / 4
        center[2] += 0.004 + random() * 0.009
        for (let i = 0; i < 4; i++) {
          const j = (i + 1) % 4,
            a = inset[i],
            c = inset[j]
          const length = Math.hypot(c[0] - a[0], c[1] - a[1])
          const segments = Math.max(2, Math.ceil(length / 0.112))
          const chip = Math.floor(rng() * segments)
          let last = a
          for (let m = 1; m <= segments; m++) {
            const t = m / segments,
              depth = m === chip ? 0.3 * rng() : 0.07 * random()
            const next =
              m === segments
                ? c
                : [
                    mix(mix(a[0], c[0], t), center[0], depth),
                    mix(mix(a[1], c[1], t), center[1], depth),
                    mix(a[2], c[2], t) + 0.009 * random() - 0.03 * depth,
                  ]
            face([last, next, center], k)
            face([b[i], next, last], k)
            last = next
          }
          face([b[i], b[j], c], k)
        }
      } else face(b, k)
      for (let i = 0; i < a.length; i++) {
        const j = (i + 1) % a.length
        face([a[i], a[j], b[j], b[i]], k)
      }
      face(a.reverse(), k)
    }
    function box(x, y, z, X, Y, Z, k) {
      prism(
        [
          [x, y],
          [X, y],
          [X, Y],
          [x, Y],
        ],
        z,
        Z,
        k
      )
    }
    function finish() {
      const g = new T.BufferGeometry()
      for (const [key, data, stride] of [
        ['position', xyz, 3],
        ['uv', uv, 2],
        ['color', colors, 3],
      ])
        g.setAttribute(key, new T.Float32BufferAttribute(data, stride))
      g.setIndex(index)
      g.computeVertexNormals()
      const mesh = new T.Mesh(g, material)
      mesh.name = name
      scene.add(mesh)
      return mesh
    }
    return { face, prism, box, finish }
  }
  await progress?.(0.08, 'Shaping the valley')
  // A continuous wadi floor with wind-cut sandstone shelves. Sample more densely
  // near the courtyard. Faceted normals preserve the rock faces at grazing angles.
  const grid = Float32Array.from({ length: 256 * 256 }, random)
  const smooth = (t) => t * t * (3 - 2 * t)
  const mix = (a, b, t) => a + (b - a) * t
  function noise(x, z) {
    const i = Math.floor(x),
      j = Math.floor(z),
      u = smooth(x - i),
      v = smooth(z - j)
    const at = (a, b) => grid[(a & 255) + 256 * (b & 255)]
    return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v)
  }
  const ramp = (a, b, x) => smooth(Math.min(1, Math.max(0, (x - a) / (b - a))))
  const terrain = new T.BufferGeometry()
  const positions = [],
    shades = [],
    faces = [],
    rockUV = []
  const sand = new T.Color(0xaa7444),
    rock = new T.Color(0x784026),
    dust = new T.Color(0x9d8284)
  const columns = 680,
    rows = 222
  for (let j = 0; j <= rows; j++) {
    const d = 3 + 180 * (j / rows) ** 1.83
    for (let i = 0; i <= columns; i++) {
      const theta = -1.55 + (3.6 * i) / columns
      const x = d * Math.sin(theta),
        z = d * Math.cos(theta)
      const u = x + 1.9 * noise(x * 0.16, z * 0.12),
        v = z + 2.25 * noise(x * 0.11, z * 0.15)
      const ripple = noise(u * 0.6, v * 0.48) + 0.48 * noise(x * 1.4, z * 1.4)
      const cut = noise(u * 0.095, v * 0.08) + 0.34 * noise(u * 0.29, v * 0.19) + 0.14 * ripple
      const valley = 1 - ramp(3, 18, Math.abs(x - 0.45 * z - 7 * Math.sin(z * 0.075)))
      const butte = (cx, cz, rx, rz) => Math.max(0, 1 - Math.hypot((u - cx) / rx, (v - cz) / rz))
      const formation = 0.74 * butte(14, 45, 12, 15) + 0.59 * butte(34, 47, 15, 18) + 0.5 * butte(42, 25, 12, 14)
      const mass = 0.72 * noise(u * 0.029, v * 0.022) + 0.21 * cut - 0.21 * valley + formation
      const ridges = ramp(9, 35, d)
      const shelf = ramp(0.005, 0.18, mass)
      const edge = ramp(0.09, 0.295, mass)
      const summit = ramp(0.245, 0.39, mass)
      const h =
        0.22 * noise(x * 0.2, z * 0.15) +
        0.035 * ripple +
        ridges *
          (0.52 +
            2 * mass +
            1.35 * shelf +
            1.55 * edge +
            0.92 * summit +
            1.08 * cut +
            0.39 * ripple * (0.23 + 0.57 * shelf) +
            0.13 * random()) +
        ramp(62, 130, d) * (6.4 + 10 * noise(u * 0.028, v * 0.023) + 2 * cut + 0.75 * ripple)
      const y = -0.64 + Math.max(0.12 * noise(x * 0.18, z * 0.14), h) * ramp(3, 9, d)
      positions.push(x, y, -z)
      rockUV.push(0.12 * x + 0.045 * y, 0.12 * z + 0.15 * y + 0.04 * x)
      const strata = 0.86 + 0.15 * Math.sin(y * 8 + u * 0.18) + 0.16 * cut + 0.14 * ripple + 0.18 * random()
      const tint = sand
        .clone()
        .lerp(rock, ridges * ramp(-0.04, 0.16, mass))
        .multiplyScalar(strata)
        .lerp(dust, 0.64 * ramp(48, 150, d))
      shades.push(tint.r, tint.g, tint.b)
      if (i && j) {
        const a = j * (columns + 1) + i,
          b = a - columns - 1
        faces.push(b - 1, b, a, a, a - 1, b - 1)
      }
    }
  }
  terrain.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  terrain.setAttribute('color', new T.Float32BufferAttribute(shades, 3))
  terrain.setAttribute('uv', new T.Float32BufferAttribute(rockUV, 2))
  terrain.setIndex(faces)
  const facets = terrain.toNonIndexed()
  facets.computeVertexNormals()
  const desert = new T.Mesh(facets, sandstone)
  desert.name = 'Sandstone valley'
  scene.add(desert)
  const plain = batch('Desert floor', 0xc6926a, sandstone)
  plain.box(-200, -6, -200, 200, -3.8, 200)
  plain.finish()
  const rubble = batch('Talus', 0x935334, sandstone)
  const chunk = new T.DodecahedronGeometry(1).attributes.position
  await progress?.(0.24, 'Scattering rocks')
  for (let i = 0; i < 1800; i++) {
    const key = Math.floor(rng() * columns) + Math.floor(46 + rng() * 80) * (columns + 1)
    const [x, y, z] = positions.slice(3 * key, 3 * key + 3)
    const size = 0.045 + 0.37 * rng() ** 4,
      angle = 2 * Math.PI * rng(),
      tone = 0.6 + 0.8 * rng()
    const c = Math.cos(angle),
      s = Math.sin(angle)
    function vertex(j) {
      const a = chunk.getX(j) * size,
        b = chunk.getZ(j) * size * 0.74
      return [x + a * c + b * s, y + chunk.getY(j) * size * 0.62, z - a * s + b * c]
    }
    for (let j = 0; j < chunk.count; j += 3) rubble.face([vertex(j), vertex(j + 1), vertex(j + 2)], tone)
  }
  rubble.finish()

  const clay = batch('Lime plaster', 0xd69662, plaster),
    stone = batch('Travertine', 0xdfb98f, limestone)
  const brick = batch('Sun-dried earth', 0xc5824c, earth),
    wood = batch('Pergola', 0x885331, timber)
  const pi = Math.PI
  await progress?.(0.42, 'Building courtyard arches')
  // A masonry reveal wraps each opening. Slice the spandrels along the same angles.
  function arch(cx, cy, r, full, left, right, top) {
    const count = full ? 88 : 18,
      outer = r + (full ? 0.34 : 0.23)
    const point = (a, d) => [cx + d * Math.cos(a), cy + d * Math.sin(a)]
    for (let i = 0; i < count; i++) {
      const step = ((full ? 2 : 1) * pi) / count,
        a = i * step,
        b = a + step
      const p = point(a, r),
        q = point(b, r),
        limit = !full || i < count / 2 ? top : 0
      clay.prism([p, [p[0], limit], [q[0], limit], q], -0.66, 0, 0.73)
      const gap = 0.009 / r
      brick.prism(
        [point(a + gap, r - 0.005), point(a + gap, outer), point(b - gap, outer), point(b - gap, r - 0.005)],
        -0.68,
        0.084 + 0.021 * random(),
        1.13 + 0.44 * random()
      )
    }
    clay.box(left, 0, -0.66, cx - r, top, 0, 0.73)
    clay.box(cx + r, 0, -0.66, right, top, 0, 0.73)
    if (!full)
      for (const x of [cx - r - 0.23, cx + r])
        for (let j = 0; j < 10; j++)
          brick.box(x, (j * cy) / 10, -0.68, x + 0.23, ((j + 1) * cy) / 10 - 0.018, 0.084, 1.1 + 0.48 * random())
    // Cut the ends of each course to fit under the projecting ring.
    function span(y) {
      const d = full ? Math.abs(y - cy) : Math.max(y - cy, 0)
      return Math.sqrt(Math.max(0, (outer - 0.05) ** 2 - d * d))
    }
    courses(brick, left, right, top, (y, Y) => {
      const lo = span(y),
        hi = span(Y)
      return lo || hi
        ? [
            [left, cx - lo, left, cx - hi],
            [cx + lo, right, cx + hi, right],
          ]
        : [[left, right, left, right]]
    })
  }
  function courses(wall, left, right, top, spans = () => [[left, right, left, right]]) {
    const rows = Math.round(top / 0.215)
    for (let i = 0; i < rows; i++) {
      const y = (i * top) / rows,
        Y = ((i + 1) * top) / rows
      for (const [bottomLeft, bottomRight, topLeft, topRight] of spans(y, Y)) {
        const start = Math.max(bottomLeft, topLeft),
          end = Math.min(bottomRight, topRight)
        let x = start
        while (end - x > 0.068) {
          const width = (x === start && i % 2 ? 0.28 : 0.55) + 0.18 * random()
          const X = end - x < width + 0.14 ? end : x + width
          const gap = 0.008 + 0.007 * random()
          const l = x === start ? bottomLeft : x,
            L = x === start ? topLeft : x
          const r = X === end ? bottomRight : X,
            R = X === end ? topRight : X
          wall.prism(
            [
              [l + gap, y + gap + 0.014 * random()],
              [r - gap, y + gap + 0.014 * random()],
              [R - gap, Y - gap + 0.014 * random()],
              [L + gap, Y - gap + 0.014 * random()],
            ],
            -0.015,
            0.022 + 0.021 * random(),
            1 + 0.54 * random()
          )
          x = X
        }
      }
    }
  }
  arch(3.12, 3.7, 3.04, true, -0.55, 8.5, 7.3)
  for (let i = 0; i < 3; i++) {
    const x = -0.55 - 2.05 * i
    arch(x - 1.025, 2.03, 0.77, false, x - 2.05, x, 3.94)
  }
  clay.box(-8.2, 0, -0.66, -6.7, 3.94, 0)
  await progress?.(0.64, 'Building the cloister')
  // A transverse passage behind the cloister leads up into a second court.
  clay.box(-8.2, 0, -4.7, -4.6, 4, -4.4)
  clay.box(-2.75, 0, -4.7, -0.55, 4, -4.4)
  clay.box(-4.6, 2.65, -4.7, -2.75, 4, -4.4)
  clay.box(-8.2, 0, -10, -0.55, 5.5, -9.65)
  clay.box(-8.2, 0, -10, -7.9, 5, -4.7)
  for (let i = 0; i < 12; i++) stone.box(-4.6, 0, -5.02 - i * 0.32, -2.75, 0.17 * (i + 1), -4.7 - i * 0.32)
  stone.box(-5.2, 0, -9.65, -2.2, 2.04, -8.54)
  clay.box(-8.2, -0.14, -9.65, -0.55, 0, -5)
  clay.box(-8.2, 3.62, -4.5, -0.55, 3.94, -0.66)
  for (const x of [-4.65, -2.6, -0.74]) clay.box(x - 0.18, 0, -4.4, x + 0.18, 3.7, -2.95)
  clay.box(-8.55, 0, -5, -8.2, 7.3, 26)
  clay.box(8.2, 0, 0, 8.55, 8.4, 26)
  const flank = batch('East wall', 0xc5824c, earth)
  courses(flank, 0, 17, 8.4)
  const east = flank.finish()
  east.rotation.y = -pi / 2
  east.position.x = 8.2
  clay.box(-8.2, 3.62, 0, -6.22, 3.94, 1.6)
  for (let i = 0; i < 22; i++) {
    const z = 1.6 + 0.355 * i
    const h = (3.94 * (22 - i)) / 22
    clay.box(-8.2, 0, z, -6.24, h - 0.045, z + 0.355)
    stone.box(-8.2, h - 0.045, z, -6.22, h, z + 0.38, 1 + 0.13 * random())
  }
  for (let i = 0; i < 3; i++) {
    const x = 5.05 + 0.6 * i,
      h = 0.22 * (i + 1)
    clay.box(x, 0.22 * i, 0.05, 8.2, h - 0.05, 17)
    for (let j = 0; j < 17; j++) stone.box(x - 0.03, h - 0.05, j + 0.05, 8.2, h, j + 1.042, 1 + 0.13 * random())
  }
  clay.box(-8.2, -0.22, -5, 8.2, -0.055, 26)
  for (let j = -5; j < 26; j++)
    for (let i = -9; i <= 8; i++) {
      const x = i + (j % 2) * 0.5
      stone.box(x, -0.075, j, x + 0.987, 0.009 * random(), j + 0.987, 1 + 0.32 * random())
    }
  const cedar = batch('Cedar screens', 0x744321, timber)
  // Recessed plank door and stone surround at the head of the far stair.
  for (const x of [-4.53, -3]) stone.box(x, 2.04, -9.68, x + 0.17, 4.56, -9.43)
  stone.box(-4.6, 4.56, -9.68, -2.76, 4.78, -9.39)
  for (let i = 0; i < 10; i++) {
    const x = -4.36 + i * 0.136
    cedar.box(x, 2.04, -9.66, x + 0.128, 4.56, -9.59, 0.76 + 0.36 * random())
  }
  for (const y of [2.31, 3.95]) cedar.box(-4.36, y, -9.59, -3, y + 0.12, -9.54)
  // Recessed upper loggia, projecting rafter tails and timber privacy screens.
  clay.box(-8.2, 3.94, -4.7, -2.3, 6.85, -4.35)
  clay.box(-8.2, 3.94, -4.35, -7.8, 6.85, -0.8)
  for (const x of [-7.85, -5.92, -3.99, -2.06]) {
    clay.box(x - 0.16, 3.94, -1.42, x + 0.16, 6.35, -1.06)
    stone.box(x - 0.22, 6.15, -1.48, x + 0.22, 6.32, -1)
    stone.box(x - 0.2, 3.94, -1.46, x + 0.2, 4.16, -1.02)
  }
  cedar.box(-8.2, 6.32, -1.46, -1.78, 6.53, -1)
  for (let i = 0; i < 18; i++) {
    const x = -8.16 + i * 0.37
    cedar.box(x, 6.53, -4.62, x + 0.16, 6.7, -0.51)
  }
  clay.box(-8.2, 6.7, -4.72, -1.65, 6.99, -0.72)
  stone.box(-8.2, 6.99, -4.75, -1.62, 7.05, -0.68)
  for (let i = 0; i < 15; i++) {
    const x = -5.78 + i * 0.109
    cedar.box(x, 4.12, -1.33, x + 0.054, 6.32, -1.24)
  }
  for (let y = 4.2; y < 6.32; y += 0.22) cedar.box(-5.8, y, -1.24, -4.12, y + 0.042, -1.19)
  // Deep bays along the raised eastern walk.
  for (const z of [0.2, 3.75, 7.3, 10.85, 14.4]) {
    clay.box(7.21, 0.66, z, 8.2, 5.35, z + 0.52)
    stone.box(7.13, 0.66, z - 0.08, 8.2, 1.02, z + 0.6)
    stone.box(7.09, 5.11, z - 0.1, 8.2, 5.35, z + 0.62)
  }
  cedar.box(7.18, 5.35, 0.12, 7.5, 5.58, 15.1)
  for (let i = 0; i < 36; i++) cedar.box(6.84, 5.58, 0.12 + i * 0.42, 8.22, 5.77, 0.29 + i * 0.42)
  clay.box(7.02, 5.77, 0, 8.2, 6.24, 15.25)
  stone.box(6.96, 6.24, 0, 8.2, 6.32, 15.3)
  await progress?.(0.8, 'Shaping pottery')
  // Wheel-thrown storage jars, with hollow necks, rolled rims and slip bands.
  const ware = new T.Group()
  ware.name = 'Earthenware'
  scene.add(ware)
  function jar(x, y, z, h, w, color, handles = false) {
    const profile = [
      [0, 0],
      [0.17, 0],
      [0.19, 0.04],
      [0.195, 0.09],
      [0.26, 0.25],
      [0.32, 0.47],
      [0.325, 0.57],
      [0.31, 0.66],
      [0.27, 0.72],
      [0.2, 0.78],
      [0.145, 0.82],
      [0.122, 0.88],
      [0.125, 0.95],
      [0.153, 0.962],
      [0.158, 0.988],
      [0.146, 1],
      [0.114, 1],
      [0.106, 0.98],
      [0.105, 0.89],
      [0.115, 0.81],
      [0.24, 0.68],
      [0.27, 0.49],
      [0.14, 0.1],
      [0, 0.1],
    ]
    const pot = new T.Group()
    pot.add(
      new T.Mesh(
        new T.LatheGeometry(
          profile.map(([r, t]) => new T.Vector2(r, t)),
          56
        ),
        ceramic
      )
    )

    for (const [r, t] of [
      [0.312, 0.65],
      [0.307, 0.666],
      [0.194, 0.786],
    ]) {
      const band = new T.Mesh(new T.TorusGeometry(r, 0.004, 6, 56), slip)
      band.position.y = t
      band.rotation.x = Math.PI / 2
      pot.add(band)
    }
    if (handles)
      for (const sign of [-1, 1]) {
        const path = new T.CatmullRomCurve3(
          [
            [0.126, 0.9],
            [0.233, 0.908],
            [0.278, 0.84],
            [0.248, 0.739],
          ].map(([r, t]) => new T.Vector3(sign * r, t, 0))
        )
        pot.add(new T.Mesh(new T.TubeGeometry(path, 18, 0.021, 10), ceramic))
      }
    for (const part of pot.children) {
      const tint = new T.Color(part.material === slip ? 0x70402b : color)
      const rgb = new Float32Array(part.geometry.attributes.position.count * 3)
      for (let i = 0; i < rgb.length; i += 3) tint.toArray(rgb, i)
      part.geometry.setAttribute('color', new T.BufferAttribute(rgb, 3))
    }
    pot.position.set(x, y, z)
    pot.scale.set(w, h, w)
    pot.rotation.y = -0.38
    ware.add(pot)
  }
  jar(6.8, 0.66, 2.12, 1.22, 1.25, 0xa9552f, true)
  jar(6.9, 0.66, 3.01, 0.78, 1.13, 0xd9995d)
  jar(5.92, 0.44, 2.65, 0.52, 0.78, 0xb8683d)
  jar(-5.72, 0, 4.15, 1.02, 1.09, 0xb66036, true)
  jar(-5.29, 0, 4.76, 0.56, 0.77, 0xe0ab71)
  jar(-2.56, 3.94, -0.68, 0.82, 0.94, 0xb3693f)
  // Slatted cedar bench beside the entrance.
  for (const x of [0.02, 1.72]) for (const z of [0.28, 0.69]) cedar.box(x, 0, z, x + 0.09, 0.43, z + 0.09)
  for (const z of [0.3, 0.665]) cedar.box(-0.02, 0.28, z, 1.86, 0.41, z + 0.08)
  for (let j = 0; j < 4; j++)
    cedar.box(-0.14, 0.41, 0.23 + 0.15 * j, 1.97, 0.48, 0.362 + 0.15 * j, 1 + 0.15 * random())
  cedar.finish()
  clay.box(-0.75, 3.94, -0.6, -0.53, 6.12, 0.18)
  clay.box(-6.22, 3.94, -0.35, -0.55, 4.23, 0)
  stone.box(-6.22, 4.23, -0.38, -0.55, 4.29, 0.035)
  stone.box(-0.55, 7.3, -0.68, 8.5, 7.36, 0.05)
  clay.box(-8.2, 0, 0, -6.22, 3.62, 1.6)
  clay.box(-8.2, 0, 25, 8.2, 3, 26)
  for (const z of [0, 6, 12, 18, 24]) {
    wood.box(-8.28, 6.12, z, -0.45, 6.36, z + 0.2)
    if (z === 24) wood.box(-0.69, 0, z, -0.46, 6.12, z + 0.19)
  }
  wood.box(-0.7, 5.87, -0.3, -0.45, 6.12, 24.2)
  for (let x = -8.15; x < -0.45; x += 0.49) wood.box(x, 6.36, -0.2, x + 0.195, 6.59, 24.5)
  await progress?.(0.94, 'Assembling masonry')
  for (const finish of [clay, stone, brick, wood]) finish.finish()

  await progress?.(1, 'Courtyard ready')
  return { scene, camera }
}
