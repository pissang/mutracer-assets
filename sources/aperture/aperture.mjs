// Aperture · dimensions in millimetres. Optical axis +Z.
export const output = {
  size: [1280, 720],
  spp: 256,
  denoise: 'oidn',
  render: { bounces: 15 },
  display: { toneMapping: 'agx', toneMappingExposure: 1 },
}
export const ui = { layout: 'card', theme: 'dark', accent: '#ff762e' }
const views = {
  Studio: [[-156, 184, 446], [-5, 32, 14], 12.45],
  Iris: [[-19, 62, 235], [6, 34, 44], 13],
  Crown: [[-118, 180, 103], [-39, 70, 0], 15],
  Assembly: [[-379, 218, 322], [5, 34, 126], 24.8],
  Weave: [[-163, 67, 115], [-70, 30, 14], 29],
}
const choice = (label, options) => ({ type: 'choice', label, options, default: options[0] })
export const controls = {
  view: { ...choice('View', Object.keys(views)), camera: true },
  stop: { type: 'number', label: 'Aperture  ƒ/', min: 1.4, max: 16, step: 0.1, default: 9 },
  focus: { type: 'number', label: 'Focus', min: 0, max: 100, step: 1, default: 26 },
  palette: choice('Finish', ['Pine', 'Cognac', 'Graphite']),
  light: choice('Light', ['Amber', 'Frost', 'Dusk']),
  leaves: { type: 'toggle', label: 'Leaf shadows', default: true },
  explode: {
    type: 'number',
    label: 'Explode',
    min: 0,
    max: 100,
    step: 1,
    default: 0,
    transition: { duration: 0.55, ease: 'inOutSine' },
  },
}
const lightDistance = 8000
// Project the cutters towards the light, outside the orbit camera's working space.
// Keep the penumbra about 5 mm wide on the table.
const maskFraction = 0.75
const angularSize = (5 * (1 - maskFraction)) / (lightDistance * maskFraction)
const irisTravel = 96
const stack = [
  ['Helicoid', 16],
  ['Rear crown', 50],
  ['Rear flint', 70],
  ['Diaphragm', irisTravel],
  ['Inner meniscus', 125],
  ['Front crown', 144],
  ['Optics', 168],
  ['Front element', 194],
  ['Filter', 219],
]
const tau = 2 * Math.PI
export function frame({ scene, camera, state: s }) {
  const get = (name) => scene.getObjectByName(name)
  const spread = s.explode / 100
  setCamera(camera, Object.values(views)[s.view], spread)
  const travel = s.focus * 0.082
  get('Helicoid').rotation.z = s.focus * 0.025
  for (const [name, offset] of stack) get(name).position.z = offset * spread + (name === 'Helicoid' ? 0 : travel)
  for (let i = 0; i < 10; i++) get('Blade ' + i).rotation.z = Math.asin(1.1 / s.stop)
  get('Hide').material.color.setHex([0x20351d, 0x99441f, 0x23252a][s.palette])
  get('Cap').material.color.setHex([0xe7d3c0, 0x555252, 0x8f999e][s.palette])
  const shade = !!s.leaves
  get('Canopy').visible = shade
  get('Reflected foliage').visible = shade
  const sun = get('Window')
  sun.color.setHex([0xffe1c5, 0xdaedff, 0xff9752][s.light])
  sun.position.set([5.4, -3, 5][s.light], [4, 6, 2][s.light], 0.75)
  sun.intensity = [8, 3, 6][s.light]
  get('Canopy')
    .position.copy(sun.position)
    .multiplyScalar(360 / sun.position.y)
  sun.position.normalize().multiplyScalar(lightDistance)
  sun.lookAt(0, 0, 0)
  get('Window mask').position.copy(sun.position).multiplyScalar(maskFraction)
  sun.intensity /= angularSize ** 2
  scene.environmentIntensity = [0.69, 1.1, 0.35][s.light]
}

function setCamera(camera, view, spread) {
  const [position, aim, angle] = view
  // Pull back from the hero shot as the barrel opens. Orbit controls remain independent.
  const mix = view === views.Studio ? spread * spread * (3 - 2 * spread) : 0
  const [side, center, wide] = views.Assembly
  const eye = position.map((v, i) => v + (side[i] - v) * mix)
  const target = aim.map((v, i) => v + (center[i] - v) * mix)
  let fov = angle + (wide - angle) * mix
  if (view === views.Iris) {
    // Follow the iris and look past the separated front elements.
    const shift = spread * irisTravel
    eye[0] -= spread * 117
    eye[2] += spread * 17
    target[2] += shift - 7 * spread
    target[0] += spread * 2
  }
  if (view === views.Assembly) {
    const pull = 1 - spread
    target[2] -= 116 * pull
    eye[2] -= 116 * pull
    fov -= 9 * pull
  }
  camera.position.set(...eye)
  camera.lookAt(...target)
  camera.userData.mutracerOrbitTarget = target
  // Keep the growing stack in frame when the side panels narrow the viewport.
  const widthScale = Math.max(1, 16 / 9 / camera.aspect)
  const fit = view === views.Assembly ? 1 : view === views.Studio ? Math.min(1, 2 * spread) : 0
  camera.fov = (Math.atan(Math.tan((fov * Math.PI) / 360) * (1 + (widthScale - 1) * fit)) * 360) / Math.PI
  camera.updateProjectionMatrix()
}

export async function setup({ THREE: T, rng, progress }) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(12, 16 / 9, 0.1, 5000)
  const v = (...a) => new T.Vector3(...a)
  function put(parent, node, x = 0, y = 0, z = 0, name = '') {
    node.position.set(x, y, z)
    node.name = name
    parent.add(node)
    return node
  }
  const group = (parent, ...args) => put(parent, new T.Group(), ...args)
  const mesh = (parent, g, m, ...args) => put(parent, new T.Mesh(g, m), ...args)
  const mat = (color, metalness = 0, roughness = 0.4, opts = {}) =>
    new T.MeshPhysicalMaterial({ color, metalness, roughness, ...opts })
  const black = mat(0x373536, 0.77, 0.36),
    rim = mat(0x444142, 0.95, 0.19),
    ink = mat(0x080709, 0.15, 0.65)
  const silver = mat(0xe4d5c5, 1, 0.24),
    orange = mat(0xff6207, 0.68, 0.25)
  // Periodic pebbled hide. The distance between the two closest seeds forms the crease.
  function grain(leather) {
    const n = 512,
      k = 36,
      data = new Uint8Array(n * n * 4),
      height = new Float32Array(n * n)
    const seeds = Array.from({ length: k * k }, () => [rng(), rng()])
    for (let j = 0; j < n; j++) {
      const line = rng() - 0.5
      for (let i = 0; i < n; i++) {
        let a = 10,
          b = 10
        if (leather) {
          const u = (i * k) / n + 0.09 * Math.sin((j * tau * 17) / n),
            w = (j * k) / n + 0.08 * Math.cos((i * tau * 23) / n)
          for (let y = Math.floor(w) - 1; y <= Math.floor(w) + 1; y++)
            for (let x = Math.floor(u) - 1; x <= Math.floor(u) + 1; x++) {
              const [dx, dy] = seeds[((x + k) % k) + ((y + k) % k) * k]
              const d = (x + dx - u) ** 2 + (y + dy - w) ** 2
              if (d < a) {
                b = a
                a = d
              } else b = Math.min(b, d)
            }
        }
        height[j * n + i] = leather
          ? 3.1 * Math.sqrt(Math.min(0.65, b - a)) + 0.17 * rng()
          : 0.17 * line + 0.27 * rng()
      }
    }
    height.forEach((h, i) => {
      const normal = v(
        h - height[i % n === n - 1 ? i - n + 1 : i + 1],
        h - height[(i + n) % height.length],
        1
      ).normalize()
      data.set([128 + 126 * normal.x, 128 + 126 * normal.y, 128 + 126 * normal.z, 255], i * 4)
    })
    const tex = new T.DataTexture(data, n, n)
    tex.wrapS = tex.wrapT = T.RepeatWrapping
    tex.magFilter = tex.minFilter = T.LinearFilter
    tex.needsUpdate = true
    return tex
  }
  await progress?.(0, 'Brushing metal')
  const alloy = mat(0xe7d3c0, 1, 0.35, { normalMap: grain(false) })
  await progress?.(0.12, 'Texturing leather')
  const leather = mat(0x20351d, 0, 0.24, { normalMap: grain(true) })
  function rect(w, h, r) {
    const s = new T.Shape(),
      x = w / 2,
      y = h / 2
    s.moveTo(-x + r, -y)
    for (const [a, b, i] of [
      [x - r, r - y, -1],
      [x - r, y - r, 0],
      [r - x, y - r, 1],
      [r - x, r - y, 2],
    ])
      s.absarc(a, b, r, (i * tau) / 4, ((i + 1) * tau) / 4, false)
    s.closePath()
    return s
  }
  function slab(p, m, w, h, d, r, b, x, y, z, name) {
    const geo = new T.ExtrudeGeometry(rect(w - 2 * b, h - 2 * b, r - b), {
      depth: d - 2 * b,
      bevelSize: b,
      bevelThickness: b,
      bevelSegments: 4,
      curveSegments: 10,
    })
    geo.translate(0, 0, b - d / 2)
    const uv = geo.attributes.uv,
      pos = geo.attributes.position
    for (let i = 0; i < uv.count; i++) {
      const u = pos.getX(i),
        v = pos.getY(i)
      const top = Math.abs(geo.attributes.normal.getZ(i)) > 0.75
      uv.setXY(i, (u + Math.max(-1, Math.min(1, u / 50)) * v * 0.55) / 34, (top ? v : pos.getZ(i)) / 34)
    }
    return mesh(p, geo, m, x, y, z, name)
  }
  function turn(p, m, profile, x = 0, y = 0, z = 0, front = true) {
    const g = new T.LatheGeometry(
      profile.map(([r, h]) => new T.Vector2(r, h)),
      128
    )
    const node = mesh(p, g, m, x, y, z)
    if (front) node.rotation.x = tau / 4
    return node
  }
  function tube(p, m, r, a, b, hole = 0, edge = 0.16) {
    return turn(p, m, [
      [hole, a],
      [r - edge, a],
      [r, a + edge],
      [r, b - edge],
      [r - edge, b],
      [hole, b],
      [hole, a],
    ])
  }
  function hoop(p, m, r, t, x, y, z) {
    return mesh(p, new T.TorusGeometry(r, t, 12, 112), m, x, y, z)
  }
  await progress?.(0.45, 'Building camera body')
  for (const [m, y, h, w, d, b, name] of [
    [alloy, 2.5, 5, 138, 37, 0.6, 'Foot'],
    [leather, 30, 50, 137.8, 36.8, 0.35, 'Hide'],
    [alloy, 62, 14, 138, 37, 0.58, 'Cap'],
  ])
    slab(scene, m, w, d, h, 13, b, 0, y, 0, name).rotation.x = -tau / 4
  for (const [x, y] of [
    [-53, 8],
    [52, 8],
    [-24, 59],
    [34, 59],
  ]) {
    const screw = group(scene, x, y, 18.32)
    tube(screw, ink, 1.94, 0, 0.42)
    tube(screw, silver, 1.7, 0.32, 0.85)
    for (let i = 0; i < 2; i++)
      mesh(screw, new T.BoxGeometry(0.29, 3, 0.08), ink, 0, 0, 0.854).rotation.z = (i * tau) / 4 + 0.24
  }
  const release = group(scene, -25, 39, 18)
  tube(release, black, 5, 0, 1.7)
  tube(release, silver, 4.6, 1.6, 3.1)
  tube(release, alloy, 3.8, 3, 4.9, 0, 0.48)
  for (const [x, w, h] of [
    [48, 21, 11.8],
    [25, 9, 7],
  ]) {
    slab(scene, silver, w + 1, h + 1, 1, 1.5, 0.22, x, 62, 18.5)
    slab(scene, ink, w, h, 1, 1.25, 0.25, x, 62, 18.82)
    slab(scene, mat(0x28353e, 0.86, 0.13), w - 2, h - 2, 1, 0.85, 0.28, x, 62, 19.25)
    slab(scene, mat(0x352035, 0.58, 0.095), w * 0.69, h * 0.58, 0.6, 0.6, 0.19, x, 62, 19.74)
    mesh(scene, new T.SphereGeometry(1, 48, 24), mat(0x444059, 0.88, 0.08), x, 62, 19.88).scale.set(
      w * 0.29,
      h * 0.28,
      0.56
    )
    slab(
      scene,
      mat(0x808091, 0.15, 0.035, { transmission: 1, thickness: 0.5 }),
      w - 2.4,
      h - 2.4,
      0.69,
      0.95,
      0.31,
      x,
      62,
      20.8
    )
  }
  for (const x of [-1, 1]) {
    slab(scene, silver, 4, 8, 1, 0.7, 0.18, 69 * x, 55, 0).rotation.y = tau / 4
    hoop(scene, silver, 3.65, 0.96, 72 * x, 55, 0)
  }
  slab(scene, black, 22, 15, 1, 0.7, 0.21, 7, 69.4, 0).rotation.x = tau / 4
  for (const x of [-2, 16]) slab(scene, silver, 4, 16, 2, 0.5, 0.26, x, 70.5, 0).rotation.x = tau / 4
  await progress?.(0.58, 'Cutting focus rings')
  // Diamond knurl cut as staggered rows of planar facets.
  function knurl(p, r, h, count) {
    const points = []
    const point = (i, j, radius) => {
      const a = (i * tau) / count
      return [radius * Math.cos(a), (j * h) / 8, -radius * Math.sin(a)]
    }
    for (let i = 0; i < count; i++)
      for (let j = 1; j < 8; j += 2) {
        const peak = point(i, j, r + 0.29)
        const corners = [point(i - 0.5, j, r), point(i, j - 1, r), point(i + 0.5, j, r), point(i, j + 1, r)]
        for (let k = 0; k < 4; k++) points.push(...peak, ...corners[k], ...corners[(k + 1) % 4])
        points.push(
          ...point(i + 0.5, j, r),
          ...point(i, j - 1, r),
          ...point(i + 1, j - 1, r),
          ...point(i + 0.5, j, r),
          ...point(i + 1, j + 1, r),
          ...point(i, j + 1, r)
        )
      }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    geo.computeVertexNormals()
    mesh(p, geo, silver)
  }
  for (const [x, r, h] of [
    [-56, 8, 5],
    [-20, 11.3, 6],
    [-40, 5.6, 3],
  ]) {
    const p = group(scene, x, 69, 0)
    turn(
      p,
      black,
      [
        [0, 0],
        [r - 0.6, 0],
        [r - 0.6, 1],
        [0, 1],
      ],
      0,
      0,
      0,
      false
    )
    turn(
      p,
      silver,
      [
        [0, 0.48],
        [r - 0.24, 0.48],
        [r, 0.8],
        [r, h + 0.76],
        [r - 0.3, h + 1],
        [0, h + 1],
      ],
      0,
      0,
      0,
      false
    )
    if (x === -40) {
      turn(
        p,
        orange,
        [
          [0, 4],
          [3, 4],
          [3, 5.6],
          [5.7, 5.6],
          [5.7, 7.6],
          [5.42, 7.84],
          [0, 7.84],
        ],
        0,
        0,
        0,
        false
      )
    } else {
      knurl(group(p, 0, 0.84, 0), r, h - 0.13, Math.round(6 * r))
      for (let j = 0; j < 40; j++) {
        const a = (j * tau) / 40
        mesh(
          p,
          new T.BoxGeometry(0.23, 0.055, j % 5 ? 0.9 : 2),
          ink,
          (r - 1.65) * Math.sin(a),
          h + 1,
          (r - 1.65) * Math.cos(a)
        ).rotation.y = a
      }
    }
  }
  const lens = group(scene, 6, 34, 0)
  lens.scale.set(1.035, 1.035, 1)
  tube(lens, mat(0x010102, 0, 1), 21, 18.5, 20)
  tube(lens, rim, 30, 18, 20.4, 20)
  tube(lens, black, 29.8, 20, 27, 21)
  tube(lens, silver, 26.7, 26.95, 27.65, 21)
  tube(lens, ink, 26.3, 27.5, 34, 26.07, 0.08)
  // Rear cell stop and stepped bore keep the rear pair seated inside the mount.
  tube(lens, ink, 20.9, 20.45, 22.1, 15.3)
  tube(lens, black, 20.9, 22.11, 26.94, 16.48)
  hoop(lens, silver, 18.7, 0.13, 0, 0, 26.94)
  const wheel = group(lens, 0, 0, 0, 'Helicoid')
  tube(wheel, black, 30.3, 27.7, 36.7, 26.5, 0.5)
  const rib = new T.BoxGeometry(0.48, 0.58, 7.3)
  for (let i = 0; i < 180; i++) {
    const a = (i * tau) / 180
    mesh(wheel, rib, black, 30.4 * Math.cos(a), 30.4 * Math.sin(a), 32.2).rotation.z = a + 0.44
  }
  mesh(wheel, new T.BoxGeometry(1, 1, 5), orange, 0, 30.6, 32)
  const bladeEdge = mat(0xc6bbbb, 0.6, 0.45)
  const iris = group(lens, 0, 0, 0, 'Diaphragm')
  tube(iris, rim, 26, 27.8, 37, 18.5)
  // Retaining plates hide the outer ends of the leaves through their full sweep.
  tube(iris, ink, 18.54, 28.12, 29.98, 15.52)
  tube(iris, ink, 18.6, 30, 31.3, 14.7)
  tube(iris, black, 28.9, 37, 39.4, 14.7)
  hoop(iris, rim, 15.05, 0.1, 0, 0, 39.37)
  await progress?.(0.69, 'Assembling aperture')
  // Ten overlapping sickles swing around pins on the mounting circle.
  for (let i = 0; i < 10; i++) {
    const mount = group(iris)
    mount.rotation.z = (i * tau) / 10
    const blade = group(mount, 18, 0, 34.7 + i * 0.017, 'Blade ' + i)
    blade.rotation.x = 0.145
    const shape = new T.Shape()
    shape.moveTo(2, -5)
    shape.quadraticCurveTo(-9, 0.5, -20, -0.06)
    shape.quadraticCurveTo(-14, -12.5, -7, -10)
    shape.quadraticCurveTo(-1, -8, 2, -5)
    mesh(
      blade,
      new T.TubeGeometry(new T.QuadraticBezierCurve3(v(2, -5, 0), v(-9, 0.5, 0), v(-20, -0.06, 0)), 36, 0.052, 6),
      bladeEdge,
      0,
      0,
      -0.033
    )
    mesh(blade, new T.ShapeGeometry(shape), mat(0x39393b + i * 0x050505, 0.58, 0.43, { side: T.DoubleSide }))
  }
  const optics = group(lens, 0, 0, 0, 'Optics')
  tube(optics, black, 27.9, 39.45, 45, 19.38)
  for (let i = 0; i < 5; i++) hoop(optics, i === 2 ? rim : black, 19.76 + i * 0.62, 0.33, 0, 0, 45)
  await progress?.(0.75, 'Shaping lenses')
  // Five air-spaced elements. Each surface runs from its on-axis vertex
  // to its edge. The rear pair sits inside the moving focus sleeve.
  function element(name, radius, back, front, ior, film, tint, specularIntensity = 0.065) {
    const holder = group(lens, 0, 0, 0, name)
    const profile = []
    function surface([center, edge], reverse) {
      for (let i = 0; i <= 48; i++) {
        const t = reverse ? 1 - i / 48 : i / 48
        profile.push([radius * t, center + (edge - center) * t * t])
      }
    }
    surface(back, false)
    surface(front, true)
    const glass = mat(0xffffff, 0, 0.005, {
      transmission: 1,
      ior,
      specularIntensity,
      thickness: front[0] - back[0],
      iridescence: 0.06,
      iridescenceIOR: 1.78,
      iridescenceThicknessRange: [film, film],
    })
    glass.attenuationColor.setHex(tint)
    glass.attenuationDistance = 48
    turn(holder, glass, profile)
    tube(holder, black, radius + 0.28, back[1], front[1], radius + 0.01, 0.08)
    hoop(holder, rim, radius + 0.29, 0.07, 0, 0, front[1] - 0.18)
  }
  element('Rear crown', 16, [20.35, 22.4], [24.9, 23.7], 1.51, 370, 0x69dacc)
  element('Rear flint', 15.1, [25.4, 24.4], [29.7, 28.5], 1.62, 285, 0xa594d5)
  element('Inner meniscus', 14.2, [37.72, 37.3], [39.25, 39.99], 1.55, 380, 0x69dacc)
  element('Front crown', 13.9, [39.58, 40.26], [44.35, 41.49], 1.48, 300, 0xa594d5)
  element('Front element', 18.98, [44.85, 40.25], [47, 41], 1.43, 320, 0xc1abda, 0.86)
  // Tinted bevels around the recessed field element.
  turn(optics, mat(0x942e67, 0.91, 0.15), [
    [15.65, 39.48],
    [16.75, 39.83],
    [17.25, 39.86],
    [17.72, 40.22],
    [18.3, 40.31],
    [18.98, 40.12],
  ])
  turn(optics, mat(0x3cb395, 0.94, 0.14), [
    [14.9, 39.48],
    [15.32, 39.88],
    [15.57, 39.92],
    [15.85, 39.51],
  ])
  const filter = group(lens, 0, 0, 0, 'Filter')
  tube(filter, black, 28.45, 45.1, 49, 22.75, 0.48)
  hoop(filter, rim, 27, 0.22, 0, 0, 48.96)
  for (let i = 0; i < 6; i++) hoop(filter, rim, 22.8, 0.21, 0, 0, 45.48 + i * 0.54)
  await progress?.(0.86, 'Weaving straps')
  // Interlaced cords follow a shared parallel-transport frame.
  const path = new T.CatmullRomCurve3(
    [
      [-73, 52, 2],
      [-78, 40, 9],
      [-84, 14, 17],
      [-80, 3, 26],
      [-62, 1.69, 36],
      [-17, 1.69, 45],
      [-13, 1.69, 54],
      [-28, 1.69, 57],
      [-68, 1.69, 42],
      [-84, 3, 30],
      [-87, 12, 20],
      [-81, 40, 9],
      [-74, 52, 2],
    ].map((a) => v(...a))
  )
  path.arcLengthDivisions = 900
  const core = mat(0xc54105, 0.1, 0.58)
  mesh(scene, new T.TubeGeometry(path, 340, 1.19, 10), core)
  const count = 1450,
    frames = path.computeFrenetFrames(count, false)
  const centers = path.getSpacedPoints(count)
  for (const dir of [-1, 1])
    for (let j = 0; j < 6; j++) {
      const thread = centers.map((c, i) => {
        const phase = (tau * 32 * i) / count,
          a = dir * phase + (j * tau) / 6,
          r = 1.28 + 0.16 * dir * Math.cos(6 * phase)
        return c
          .clone()
          .addScaledVector(frames.normals[i], r * Math.cos(a))
          .addScaledVector(frames.binormals[i], r * Math.sin(a))
      })
      const line = new T.CatmullRomCurve3(thread)
      line.arcLengthDivisions = count
      mesh(scene, new T.TubeGeometry(line, count, 0.365, 5), mat(j % 2 ? 0xff6605 : 0xe95002, 0.09, 0.43))
    }
  const clasp = group(scene, -79, 41, 8)
  clasp.quaternion.setFromUnitVectors(v(0, 0, 1), v(5, 12, -7).normalize())
  tube(clasp, silver, 3.4, -5, 5, 2.68, 0.32)
  hoop(scene, silver, 4.3, 0.85, -73, 52, 2).rotation.y = 1
  // A shaded foreground beyond the product acts as negative fill in the glass.
  const falloff = new Uint8Array(1024 * 4)
  for (let i = 0; i < 1024; i++) {
    const z = 4000 * (0.5 - (i + 0.5) / 1024)
    const t = Math.min(1, Math.max(0, (z - 80) / 55))
    const c = 255 - 166 * t * t * (3 - 2 * t)
    falloff.set([c, c, c, 255], 4 * i)
  }
  const sweep = new T.DataTexture(falloff, 1, 1024)
  sweep.magFilter = sweep.minFilter = T.LinearFilter
  sweep.needsUpdate = true
  mesh(scene, new T.PlaneGeometry(4000, 4000), mat(0x71645f, 0, 0.79, { map: sweep })).rotation.x = -tau / 4

  const mask = group(scene, 0, 0, 0, 'Window mask')
  mask.scale.setScalar(1 - maskFraction)
  for (const offset of [-240, 144]) {
    mesh(
      mask,
      new T.BoxGeometry(9500, 1, offset === 144 ? 150 : 236),
      ink,
      283.5,
      210,
      39 + offset
    ).rotation.y = 0.49
  }
  const size = lightDistance * angularSize
  put(scene, new T.RectAreaLight(0xffffff, 1, size, size), 0, 0, 0, 'Window')
  foliage()
  scene.environment = scene.background = studioEnvironment(T)
  await progress?.(1, 'Camera ready')
  return { scene, camera }

  function foliage() {
    // Lay out the branches in projected tabletop coordinates, then lift them
    // along the key direction. The panel's angular width softens the silhouettes.
    const canopy = group(mask, 0, 0, 0, 'Canopy')
    const leafMaterial = mat(0x14200b, 0, 1, { side: T.DoubleSide })
    const points = []
    function branch(x, z, angle, length, depth) {
      const dx = Math.cos(angle),
        dz = Math.sin(angle)
      const endX = x + dx * length,
        endZ = z + dz * length
      const a = v(x, 0, z),
        b = v(endX, 0, endZ)
      const normal = v(-dz, 0, dx).multiplyScalar(0.38 * (depth + 1))
      const edge = (p, side) => p.clone().addScaledVector(normal, side)
      points.push(edge(a, 1), edge(a, -1), edge(b, 0.6), edge(b, 0.6), edge(a, -1), edge(b, -0.6))
      if (depth) {
        for (const side of [-1, 1]) {
          const t = 0.58 + 0.42 * rng()
          branch(
            x + dx * length * t,
            z + dz * length * t,
            angle + side * (0.25 + 0.83 * rng()),
            length * (0.5 + 0.35 * rng()),
            depth - 1
          )
        }
      } else {
        for (let i = 0; i < 7; i++) {
          const t = rng(),
            theta = angle + (i % 2 ? 1 : -1) * (0.3 + 1.2 * rng())
          const root = v(x + dx * t * length, 0, z + dz * t * length)
          const axis = v(Math.cos(theta), 0, Math.sin(theta)).multiplyScalar(10 + 11 * rng())
          const width = v(-axis.z, 0, axis.x).multiplyScalar(0.16 + 0.16 * rng())
          let left = root,
            right = root
          for (let k = 1; k <= 6; k++) {
            const f = k / 6
            const spread = Math.sin(Math.PI * f) * (0.99 - 0.3 * f)
            const mid = root
              .clone()
              .addScaledVector(axis, f)
              .addScaledVector(width, 0.38 * f * f)
            const l = mid.clone().addScaledVector(width, spread)
            const r = mid.clone().addScaledVector(width, -spread)
            if (k !== 1) points.push(left, right, l)
            if (k !== 6) points.push(l, right, r)
            left = l
            right = r
          }
        }
      }
    }
    branch(148, -40, 2.62, 46, 3)
    branch(165, -42, 4.1, 40, 3)
    branch(-130, 49, -0.41, 38, 3)
    branch(-97, -110, 1.01, 34, 3)
    branch(136, 78, 3.43, 38, 3)
    mesh(canopy, new T.BufferGeometry().setFromPoints(points), mat(0x141a0e, 0, 1, { side: T.DoubleSide }))
    // A second stand of leaves cuts into the cyan highlight at grazing angles.
    points.length = 0
    branch(-128, 38, -0.35, 63, 4)
    branch(-69, 125, -1.1, 71, 4)
    branch(75, 129, -1.83, 46, 3)
    const reflection = group(scene, 132, 149, 285, 'Reflected foliage')
    const center = v(6, 34, 45)
    reflection.lookAt(center)
    const distanceScale = lightDistance / reflection.position.distanceTo(center)
    reflection.position.sub(center).multiplyScalar(distanceScale).add(center)
    reflection.scale.setScalar(distanceScale)
    mesh(reflection, new T.BufferGeometry().setFromPoints(points), leafMaterial).rotation.x = -tau / 4
  }
}

function studioEnvironment(T) {
  const data = new Float32Array(512 * 256 * 4)
  for (let j = 0; j < 256; j++)
    for (let i = 0; i < 512; i++) {
      const a = (i / 512 - 0.5) * tau,
        b = (j / 256 - 0.5) * Math.PI
      const x = Math.cos(a) * Math.cos(b),
        y = Math.sin(b),
        z = Math.sin(a) * Math.cos(b)
      // Feather the edges of the reflected studio panels.
      const rgb = [0.036, 0.035, 0.034]
      const panel = (cx, cy, cz, w, h, r, g, b) => {
        const d = x * cx + y * cy + z * cz
        if (d <= 0) return
        const u = (x * cz - z * cx) / Math.hypot(cx, cz)
        const t = (y - d * cy) / Math.hypot(cx, cz)
        const weight = Math.exp(-((u / w) ** 4 + (t / h) ** 4))
        rgb[0] += r * weight
        rgb[1] += g * weight
        rgb[2] += b * weight
      }
      panel(-0.94, 0.25, 0.23, 0.1, 0.56, 13, 12.65, 12.15)
      panel(0.93, 0.29, 0.22, 0.19, 0.56, 7, 6.55, 6.25)
      panel(0.34, 0.84, -0.42, 0.66, 0.45, 5, 4.7, 4.5)
      panel(0.5, 0.27, -0.82, 0.19, 0.22, 2.2, 2.1, 2)
      panel(-0.65, 0.49, 0.58, 0.32, 0.29, 5.1, 4.9, 4.6)
      panel(0.51, 0.5, 0.7, 0.29, 0.22, 0.06, 9, 7.9)
      panel(-0.4, 0.04, 0.915, 0.11, 0.18, 6, 0.09, 4.6)
      data.set([...rgb, 1], 4 * (j * 512 + i))
    }
  const env = new T.DataTexture(data, 512, 256, T.RGBAFormat, T.FloatType)
  env.mapping = T.EquirectangularReflectionMapping
  env.needsUpdate = true
  return env
}
