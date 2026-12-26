// Midnight Express · Y up, metres
export const output = {
  duration: 24,
  fps: 24,
  size: [1440, 900],
  spp: 256,
  denoise: 'oidn',
  render: { bounces: 9 },
  display: { toneMapping: 'agx', toneMappingExposure: 1, agxContrast: 1.22 },
}
const fade = { duration: 0.6, ease: 'inOutSine' }
export const controls = {
  view: { type: 'choice', label: 'View', camera: true, options: ['Whale', 'Railway'], default: 'Whale' },
  night: { type: 'toggle', label: 'Night', default: true, icon: 'moon', transition: fade },
  wax: { type: 'toggle', label: 'SSS', default: true, icon: 'droplet', transition: fade },
  colors: { type: 'toggle', label: 'Colors', default: true, icon: 'sparkles', transition: fade },
  offset: { type: 'number', label: 'Trip', min: 0, max: 1, step: 0.001, default: 0 },
}
export const ui = { theme: 'dark', accent: '#ffae52' }
const rigs = new WeakMap()
const tau = 2 * Math.PI
const ivoryColor = 0xffe3bc
const ivoryScatter = [0.99, 0.883, 0.704]
const waxScale = [1, 0.89, 0.7]

function railway(T, scene, mesh, mat) {
  const points = [
    [-4.11, 0],
    [-4.75, -0.104],
    [-5.72, -0.434],
    [-6.47, -1.255],
    [-6.74, -2.46],
    [-6.4, -4.02],
    [-5.26, -5.22],
    [-2.59, -6.46],
    [1.27, -6.3],
    [4.35, -5.42],
    [6.1, -4.1],
    [6.87, -2.61],
    [6.51, -1.26],
    [5.1, -0.1],
    [4, 0.27],
    [3, 0.6],
    [2, 0.78],
    [1, 1.051],
    [0, 1.401],
    [-1, 1.51],
    [-1.84, 1.313],
    [-2.61, 0.94],
    [-3.33, 0.28],
  ]
  const path = new T.CatmullRomCurve3(
    points.map(([x, z]) => new T.Vector3(x, 0, z)),
    true
  )
  path.arcLengthDivisions = 2400
  const length = path.getLength()
  function pose(d) {
    const u = (((d / length) % 1) + 1) % 1
    const dir = path.getTangentAt(u)
    return { p: path.getPointAt(u), angle: Math.atan2(dir.z, -dir.x) }
  }
  const brass = mat(0xf5b252, 0.29, 0.76)
  for (const side of [-1, 1]) {
    const rail = []
    for (let i = 0; i < 500; i++) {
      const { p, angle } = pose((length * i) / 500)
      rail.push(p.add(new T.Vector3(0.34 * side * Math.sin(angle), 0.082, 0.34 * side * Math.cos(angle))))
    }
    mesh(scene, 'Copper rail', new T.TubeGeometry(new T.CatmullRomCurve3(rail, true), 640, 0.04, 10, true), brass)
  }
  const ties = new T.InstancedMesh(
    new T.BoxGeometry(0.105, 0.062, 0.81),
    mat(0xb98243, 0.36, 0.68),
    Math.round(length / 0.33)
  )
  ties.name = 'Cross ties'
  for (let i = 0; i < ties.count; i++) {
    const { p, angle } = pose((i * length) / ties.count)
    ties.setMatrixAt(i, new T.Matrix4().makeRotationY(angle).setPosition(p.x, 0.031, p.z))
  }
  scene.add(ties)
  return { length, pose }
}

function sleeper(T, scene, geometry, mesh, mat) {
  const whale = new T.Group()
  whale.name = 'Sleeping whale'
  scene.add(whale)
  // The bore and exterior form a single closed shell around the luminous coaches.
  const ivory = mat(ivoryColor, 0.295)
  ivory.userData.mutracerOpenPBR = {
    subsurfaceWeight: 1,
    subsurfaceColor: ivoryScatter,
    subsurfaceRadius: 0.29,
    subsurfaceRadiusScale: waxScale,
  }

  const skin = mesh(whale, 'Wax tunnel', geometry, ivory)
  const lid = mat(0xdf974d, 0.49)
  const fin = new T.SphereGeometry(1, 72, 48)
  for (const side of [-1, 1]) {
    const flipper = mesh(whale, 'Flipper', fin, ivory, side > 0 ? -3.095 : -2.91, 0, side * 2.44)
    flipper.scale.set(0.712, 0.545, 1.077)
    flipper.rotation.order = 'YXZ'
    flipper.rotation.y = side > 0 ? 0.36 : 0.24
    flipper.rotation.x = side * 0.42
    // Place the tilted ellipsoid on its low point.
    const pitch = flipper.rotation.x
    flipper.position.y = Math.hypot(flipper.scale.y * Math.cos(pitch), flipper.scale.z * Math.sin(pitch)) - 0.018
    const eye = []
    for (let i = 0; i <= 30; i++) {
      const u = i / 30,
        x = (side < 0 ? -3.42 : -3.813) + 0.53 * (u * 0.63 + u * u * 0.37),
        y = 2.73 - 0.156 * Math.sin(Math.PI * u)
      const ray = new T.Raycaster(new T.Vector3(x, y, side * 3), new T.Vector3(0, 0, -side))
      const hit = ray.intersectObject(skin)[0]
      if (hit) eye.push(hit.point)
    }
    const arc = new T.CatmullRomCurve3(eye)
    const lash = new T.TubeGeometry(arc, 40, 0.041, 10)
    const a = lash.attributes.position
    for (let i = 0; i < a.count; i++) {
      const u = Math.floor(i / 11) / 40
      const p = new T.Vector3()
        .fromBufferAttribute(a, i)
        .lerp(arc.getPointAt(u), 1 - Math.sin(Math.PI * u) ** 0.64)
      a.setXYZ(i, p.x, p.y, p.z)
    }
    mesh(whale, 'Closed eyelid', lash, lid)
  }
  return { whale, ivory }
}

// One coach per tint. Two half-lap-spaced trains leave a short break between
// the last coach and the next engine, smaller than the length of the tunnel.
const tints = [
  0xffb408, 0xff9339, 0xff694a, 0xff5361, 0xff7192,
  0xf995ba, 0xcc98e8, 0xb3bafa, 0xffd99b, 0xffc754,
]

// Rounded caps and window panes share the same softly curved profile.
function cushion(T, x, y, z, exponent) {
  const g = new T.SphereGeometry(1, 40, 24)
  const { position, normal } = g.attributes
  const p = new T.Vector3()
  const power = (a, k) => Math.sign(a) * Math.pow(Math.abs(a) < 1e-8 ? 0 : Math.abs(a), k)
  for (let i = 0; i < position.count; i++) {
    const a = position.getX(i), b = position.getY(i), c = position.getZ(i)
    position.setXYZ(i, x * power(a, exponent), y * power(b, exponent), z * power(c, exponent))
    p.set(power(a, 2 - exponent) / x, power(b, 2 - exponent) / y, power(c, 2 - exponent) / z).normalize()
    normal.setXYZ(i, p.x, p.y, p.z)
  }
  return g
}

function express(T, scene, parts, mesh, mat, start) {
  const waxes = []
  function wax(color, scatter, radius) {
    const material = mat(color, 0.39)
    material.userData.mutracerOpenPBR = {
      subsurfaceWeight: 0,
      subsurfaceColor: scatter,
      subsurfaceRadius: radius,
      subsurfaceRadiusScale: waxScale,
    }
    waxes.push(material.userData.mutracerOpenPBR)
    return material
  }
  const red = wax(0xe33725, [0.98, 0.095, 0.056], 0.047)
  const cherry = wax(0xb52622, [0.68, 0.054, 0.043], 0.032)
  const cream = wax(ivoryColor, ivoryScatter, 0.06)
  const honey = wax(0xf5a557, [0.97, 0.465, 0.14], 0.032)
  const lamp = mat(0xffda89, 0.4)
  lamp.emissive.set(0xffb533)
  const globe = new T.SphereGeometry(1, 36, 24)
  const wheelFace = new T.LatheGeometry([
    [0, -0.062], [0.143, -0.057], [0.172, -0.049], [0.186, -0.032], [0.191, -0.014],
    [0.191, 0.014], [0.186, 0.032], [0.172, 0.049], [0.143, 0.057], [0, 0.062],
  ].map(([r, z]) => new T.Vector2(r, z)), 48).rotateX(Math.PI / 2)
  const button = new T.SphereGeometry(0.067, 24, 16).scale(1, 1, 0.48)
  const roof = cushion(T, 0.552, 0.125, 0.489, 0.61)
  const windowFrame = cushion(T, 0.187, 0.217, 0.111, 0.56)
  const pane = cushion(T, 0.149, 0.174, 0.045, 0.58)
  const cars = [],
    steam = []
  for (let i = 0; i <= tints.length; i++) {
    const group = new T.Group()
    group.name = (i ? 'Coach ' + i : 'Locomotive') + (start ? ' B' : '')
    scene.add(group)
    const wheels = [],
      rods = []
    const glass = mat(0xffe0ad, 0.4)
    glass.emissive.set(tints[0])
    cars.push({ group, wheels, rods, glass, gap: start + (i ? 1.7 + (i - 1) * 1.43 : 0) })
    const part = (key, m, ...p) => mesh(group, key, parts.getObjectByName(key).geometry, m, ...p)
    part('roof', cherry, 0, 0.441, 0).scale.set(i ? 1.63 : 2.2, 0.65, 0.7)
    for (const x of i ? [-0.31, 0.31] : [-0.45, 0, 0.45])
      for (const s of [-1, 1]) {
        const wheel = mesh(group, 'Driving wheel', wheelFace, honey, x, 0.313, 0.34 * s)
        mesh(wheel, 'Hub', button, cream, i ? 0 : 0.065, 0, 0.063 * s)
        wheels.push(wheel)
      }
    if (i) {
      part('car', red, 0, 0.788, 0).scale.set(0.96, 0.92, 0.975)
      mesh(group, 'Coach roof', roof, cream, 0, 1.178, 0)
      for (const s of [-1, 1]) {
        for (const x of [-0.25, 0.25]) {
          mesh(group, 'Window frame', windowFrame, cherry, x, 0.88, 0.489 * s)
          mesh(group, 'pane', pane, glass, x, 0.88, 0.592 * s)
        }
      }
      continue
    }
    for (const s of [-1, 1]) {
      const rod = part('roof', cream, 0, 0.313, 0.42 * s)
      rod.name = 'Coupling rod'
      rod.scale.set(1.46, 0.31, 0.028)
      rods.push(rod)
    }
    part('cab', red, 0.407, 0.749, 0).scale.y = 0.92
    mesh(group, 'Cab roof', roof, cream, 0.41, 1.112, 0).scale.set(0.69, 0.94, 1.01)
    for (const side of [-1, 1]) {
      mesh(group, 'Window frame', windowFrame, cherry, 0.407, 0.812, 0.352 * side).scale.z = 0.6
      mesh(group, 'pane', pane, glass, 0.407, 0.812, 0.432 * side).scale.set(1, 0.94, 0.65)
    }
    part('boiler', red, -0.267, 0.722, 0)
    const band = new T.TorusGeometry(0.305, 0.013, 12, 56)
    for (const x of [-0.566, -0.095])
      mesh(group, 'Boiler band', band, cherry, x, 0.722, 0).rotation.y = Math.PI / 2
    mesh(group, 'Buffer', roof, red, -0.683, 0.29, 0).scale.set(0.385, 0.97, 0.72)
    const funnel = new T.LatheGeometry([
      [0.153, 0.977], [0.143, 1.014], [0.106, 1.05], [0.1, 1.11],
      [0.123, 1.212], [0.15, 1.235], [0.15, 1.271], [0.095, 1.271], [0.087, 1.162], [0, 1.158],
    ].map(([r, y]) => new T.Vector2(r, y)), 40)
    mesh(group, 'Funnel', funnel, red, -0.426, 0, 0)
    const lip = new T.TorusGeometry(0.124, 0.037, 12, 40).rotateX(Math.PI / 2)
    mesh(group, 'Chimney lip', lip, cherry, -0.426, 1.266, 0)
    mesh(group, 'Steam dome', globe, red, -0.137, 1.023, 0).scale.set(0.109, 0.108, 0.109)
    mesh(group, 'Smokebox door', globe, red, -0.692, 0.731, 0).scale.set(0.099, 0.28, 0.28)
    const bezel = new T.TorusGeometry(0.15, 0.046, 12, 48).rotateY(Math.PI / 2)
    mesh(group, 'Headlight rim', bezel, cherry, -0.776, 0.737, 0)
    mesh(group, 'Headlight', globe, lamp, -0.8, 0.737, 0).scale.set(0.09, 0.127, 0.127)
    const beam = new T.PointLight(0xffa417, 1)
    beam.name = 'Lantern'
    beam.position.set(-0.935, 0.737, 0)
    group.add(beam)
    for (let j = 0; j < 4; j++) steam.push(mesh(group, 'Steam', globe, cream))
    cars[0].beam = beam
  }
  return { cars, steam, lamp, waxes, tintOffset: start ? 0.5 : 0 }
}

export async function setup({ THREE: T, load }) {
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(17, 1.6, 0.05, 300)
  const [body, train] = await Promise.all([load.gltf('./whale.glb'), load.gltf('./train.glb')])
  const mat = (color, roughness = 0.5, metalness = 0) =>
    new T.MeshStandardMaterial({ color, roughness, metalness })
  function mesh(parent, name, g, m, x = 0, y = 0, z = 0) {
    const o = new T.Mesh(g, m)
    o.name = name
    o.position.set(x, y, z)
    parent.add(o)
    return o
  }
  scene.background = new T.Color(0x103f48)
  const floor = mat(0x34525a, 0.32, 0.28)
  mesh(scene, 'Lacquer', new T.PlaneGeometry(360, 360), floor).rotation.x = -Math.PI / 2
  const key = new T.RectAreaLight(0xffeccf, 1, 3.6, 2.5)
  key.name = 'Softbox'
  key.position.set(-5, 6, -3)
  key.lookAt(-1, 1, 0)
  const fill = new T.RectAreaLight(0xfff2ea, 1, 5, 4)
  fill.name = 'Skylight'
  fill.position.set(-3, 7, 5)
  fill.lookAt(0, 1, 0)
  const mouth = new T.PointLight(0xffa242, 1)
  mouth.position.set(-3.31, 1.75, 0.55)
  mouth.name = 'Station lantern'
  const bounce = new T.RectAreaLight(0xffd6a1, 0.75, 3, 2)
  bounce.name = 'Footlights'
  bounce.position.set(-6, 2, 3)
  bounce.lookAt(-3, 0.9, 0)
  const tail = new T.PointLight(0xffb651, 0.56)
  tail.name = 'Tail light'
  tail.position.set(4.64, 3.34, 1.16)
  const rim = new T.RectAreaLight(0xbfdfff, 2.4, 7, 4)
  rim.name = 'Moonlight'
  rim.position.set(3, 5, -5)
  rim.lookAt(3, 0, 2)
  const strip = new T.RectAreaLight(0xfff2dc, 2.25, 3.3, 0.86)
  strip.name = 'Carriage softbox'
  strip.position.set(-5.8, 2.88, 2.15)
  strip.lookAt(-4.38, 0.8, 0)
  scene.add(key, fill, mouth, bounce, tail, rim, strip)
  const backdrop = mat(0x00141a)
  backdrop.emissive.set(0x032c32)
  mesh(scene, 'Horizon', new T.CylinderGeometry(65, 65, 20, 96, 1, true).scale(-1, 1, 1), backdrop, 0, 9.99, 0)
  const { length, pose } = railway(T, scene, mesh, mat)
  rigs.set(scene, {
    key,
    fill,
    floor,
    backdrop,
    mouth,
    tail,
    length,
    pose,
    palette: tints.map(rgb => new T.Color(rgb)),
    ...sleeper(T, scene, body.scene.getObjectByName('Whale').geometry, mesh, mat),
    trains: [0, length / 2].map(start => express(T, scene, train.scene, mesh, mat, start)),
  })
  return { scene, camera }
}

function windowLight(glass, palette, time, index, colorWeight) {
  // Neighboring coaches start three hues apart. Delay each fade a little
  // so the whole train never changes color at once.
  const step = time + 3 * index - 0.05 * index
  const from = Math.floor(step)
  const mix = Math.max(0, (step - from - 0.45) / 0.55)
  glass.emissive.lerpColors(
    palette[from % palette.length],
    palette[(from + 1) % palette.length],
    mix * mix * (3 - 2 * mix)
  )
  glass.emissive.lerp(palette[0], 1 - colorWeight)
}

export function frame({ scene, camera, t, state }) {
  const { key, fill, floor, backdrop, mouth, tail, trains, palette, ivory, whale, length, pose } =
    rigs.get(scene)
  if (state.view === 1) {
    camera.position.set(-6, 19, 15)
    camera.lookAt(0, 0.65, -1.36)
    camera.fov = 28
  } else {
    camera.position.set(-15.08, 3.5, 12.1)
    camera.lookAt(-0.14, 1.93, 0.17)
    camera.fov = 21.15
  }
  camera.updateProjectionMatrix()
  const night = state.night
  key.intensity = 48 - 32 * night
  fill.intensity = 16 - 14.6 * night
  scene.background.setRGB(0.59 - 0.58 * night, 0.79 - 0.73 * night, 0.92 - 0.85 * night)
  backdrop.emissive.setRGB(0.35 - 0.349 * night, 0.56 - 0.535 * night, 0.72 - 0.69 * night)
  floor.emissive.copy(backdrop.emissive).multiplyScalar(0.09 + 0.43 * night)
  mouth.intensity = 0.46 + 31 * night
  tail.intensity = 0.2 + 18 * night
  ivory.userData.mutracerOpenPBR.subsurfaceWeight = state.wax
  const phase = (t / output.duration + state.offset) % 1
  // Spend more of each lap at the tunnel entrance.
  const trip = phase - (0.39 * Math.sin(2 * tau * phase)) / (2 * tau)
  whale.scale.y = 1 + 0.011 * Math.sin(tau * phase * 6)
  const turn = trip * tau * Math.round(length / (tau * 0.191))
  for (const { cars, lamp, steam, waxes, tintOffset } of trains) {
    const lightTime = phase * palette.length + tintOffset
    lamp.emissiveIntensity = 5 + 6 * night
    cars[0].beam.intensity = 0.055 + 1.02 * night
    for (const [i, { group, wheels, rods, glass, gap }] of cars.entries()) {
      if (i) windowLight(glass, palette, lightTime, i - 1, state.colors)
      const distance = trip * length - gap + 0.345
      const { p, angle } = pose(distance)
      // Let the windows dim as they emerge from the dark tunnel.
      const inside = Math.max(0, Math.min(1, p.x + 3.65, 4.65 - p.x, p.z + 1.5))
      glass.emissiveIntensity = 1 + night + (1 + 24 * night) * inside * inside * (3 - 2 * inside)
      group.position.copy(p)
      group.rotation.y = angle
      for (const wheel of wheels) wheel.rotation.z = turn
      for (const rod of rods)
        rod.position.set(0.065 * Math.cos(turn), 0.313 + 0.065 * Math.sin(turn), rod.position.z)
    }
    for (const wax of waxes) wax.subsurfaceWeight = 0.5 * state.wax
    steam.forEach((p, i) => {
      const u = (i + 0.25 + phase * 24) % 4
      p.position.set(-0.446 + 0.176 * u, 1.375 + 0.089 * Math.min(u, 1.6), 0.034 * Math.sin(u * 2.5))
      const { x, z } = cars[0].group.position
      const space = Math.max(0, Math.min(1, Math.max((-x - 3.09) * 2.4, x - 5.2, -z - 1.1)))
      p.scale.setScalar(0.001 + space * (0.127 + 0.014 * u) * Math.min(1, u * 4, 4 - u))
    })
  }
}

export function behavior({ scene, state, set }) {
  // Drive only the control, so a paused timeline can complete one lap.
  const { whale } = rigs.get(scene)
  let remaining = 0,
    origin = 0
  return {
    click({ object }) {
      if (object.parent === whale && !remaining) {
        origin = state.offset
        remaining = output.duration
      }
    },
    advance(dt) {
      if (remaining <= 0) return false
      remaining = Math.max(0, remaining - dt)
      if (remaining < 1e-9) remaining = 0
      set('offset', remaining ? (origin + 1 - remaining / output.duration) % 1 : origin)
      return remaining > 0
    },
  }
}
