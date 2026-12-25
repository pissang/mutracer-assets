// Keystroke • millimetres, Y up, front edge towards +Z.
export const output = {
  size: [1600, 900],
  spp: 256,
  denoise: 'oidn',
  render: { bounces: 8 },
  display: { toneMapping: 'aces', toneMappingExposure: 1 },
}
export const ui = { layout: 'bar', theme: 'dark', accent: '#ff582e' }
const choice = (label, ...options) => ({ type: 'choice', label, options, default: options[0] })
const finishes = [
  [0xfff3e3, 0x56575e, 0xff4211],
  [0x9297a9, 0x252739, 0x89baff],
  [0xced6bc, 0x38514b, 0xffb147],
]
const stems = [0xff7210, 0x21dc91, 0xff628c]
const swatches = (colors) => colors.map((color) => '#' + color.toString(16).padStart(6, '0'))
export const controls = {
  view: { ...choice('View', 'Macro', 'Full', 'Low angle'), camera: true },
  palette: { ...choice('Finish', 'Chalk', 'Midnight', 'Sage'), swatches: swatches(finishes.map(([cap]) => cap)) },
  stem: { ...choice('Switch', 'Tangerine', 'Jade', 'Rose'), swatches: swatches(stems) },
  light: { type: 'toggle', label: 'Backlight', icon: 'lightbulb', default: false },
  backlightColor: { type: 'color', label: 'Backlight color', default: '#ff672c' },
  explode: {
    type: 'toggle',
    label: 'Explode',
    default: false,
    transition: { duration: 0.55, ease: 'inOutSine' },
  },
}
const rows = [
  ['Esc', 0.5, 'F1', 'F2', 'F3', 'F4', 0.25, 'F5', 'F6', 'F7', 'F8', 0.25, 'F9', 'F10', 'F11', 'F12', 'Del'],
  ['~`', '!1', '@2', '#3', '$4', '%5', '^6', '&7', '*8', '(9', ')0', '_-', '+=', ['←', 2], 'Home'],
  [['Tab', 1.5], ...'QWERTYUIOP', '{[', '}]', ['|\\', 1.5], 'PgUp'],
  [['Caps', 1.75], ...'ASDFGHJKL', ':;', '"\'', ['↵', 2.25], 'PgDn'],
  [['Shift', 2.25], ...'ZXCVBNM', '<,', '>.', '?/', ['Shift', 1.75], '↑', 'End'],
  [['Ctrl', 1.25], ['Win', 1.25], ['Alt', 1.25], ['', 6.25], 'Alt', 'Fn', 'Ctrl', '←', '↓', '→'],
]
const rigs = new WeakMap()
export async function setup({ THREE: T, load, rng, progress }) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(20, 16 / 9, 0.2, 4000)
  const mat = (color, roughness = 0.5, metalness = 0) =>
    new T.MeshStandardMaterial({ color, roughness, metalness })
  function mesh(parent, g, m, x = 0, y = 0, z = 0) {
    const obj = g ? new T.Mesh(g, m) : new T.Group()
    obj.position.set(x, y, z)
    parent.add(obj)
    return obj
  }
  const box = (p, m, x, y, z, w, h, d) => mesh(p, new T.BoxGeometry(w, h, d), m, x, y, z)
  const cylinder = (p, m, x, y, z, r, h) => mesh(p, new T.CylinderGeometry(r, r, h, 96), m, x, y, z)
  const grain = new Uint8Array(256 * 256 * 4)
  for (let i = 0; i < grain.length; i += 4) grain.set([98 + rng() * 60, 98 + rng() * 60, 251, 255], i)
  const texture = new T.DataTexture(grain, 256, 256)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.needsUpdate = true
  function textured(color, roughness, metalness, strength) {
    const m = mat(color, roughness, metalness)
    m.normalMap = texture
    m.normalScale.setScalar(strength)
    return m
  }
  const shell = textured(0x54555c, 0.38, 0.65, 1.18),
    keys = [0xfff3e3, 0x414149, 0xff4014].map((c) => textured(c, 0.52, 0, 0.71))
  const black = mat(0x222226),
    silver = mat(0xfaf8fa, 0.22, 0.94),
    copper = mat(0xc36a40, 0.31, 0.8)
  const stem = mat(0xff620b, 0.34),
    led = mat(0x413f43)
  const glass = new T.MeshPhysicalMaterial({
    color: 0xc7bdba,
    transmission: 1,
    roughness: 0.065,
    ior: 1.49,
    thickness: 1,
  })
  const ink = [mat(0x37373c), mat(0xf5e9db)]
  await progress?.(0, 'Loading key legends')
  const atlas = await load.texture('./legends.png')
  for (const m of ink) {
    m.map = atlas
    m.alphaTest = 0.45
  }
  // Connect rounded rectangular sections from the inner ceiling around the lip to the crown.
  function loft(w, d, profile, n = 6) {
    const pos = [],
      uv = [],
      idx = [],
      stride = 4 * (n + 1)
    for (const [y, inset, r] of profile) {
      for (let k = 0; k < 4; k++)
        for (let j = 0; j <= n; j++) {
          const a = ((k + j / n) * Math.PI) / 2
          const x = (k === 0 || k === 3 ? 1 : -1) * (w / 2 - inset - r) + r * Math.cos(a)
          const z = (k < 2 ? 1 : -1) * (d / 2 - inset - r) + r * Math.sin(a)
          const i = pos.length / 3,
            b = i % stride === stride - 1 ? i - stride + 1 : i + 1
          if (i >= stride) idx.push(i - stride, i, b, b, b - stride, i - stride)
          pos.push(x, y, z)
          uv.push((x + 0.45 * y) / 23, (z + 0.68 * y) / 23)
        }
    }
    const end = pos.length / 3 - stride
    for (let i = 1; i < stride - 1; i++) idx.push(0, i, i + 1, end, end + i + 1, end + i)
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    g.computeVertexNormals()
    return g
  }
  function slab(w, d, h, b, r) {
    return loft(w, d, [
      [0, b * 1.2, r - b],
      [0, b, r - b],
      [b * 0.3, b * 0.3, r - b * 0.3],
      [b, 0, r],
      [h - b, 0, r],
      [h - b * 0.3, b * 0.3, r - b * 0.3],
      [h, b, r - b],
      [h, b * 1.2, r - b],
    ])
  }
  await progress?.(0.15, 'Building keyboard case')
  const table = mesh(scene)
  const base = mesh(table, slab(316, 126, 9, 1.5, 8), shell)
  base.name = 'Lower case'
  const seam = mat(0xff4211, 0.35)
  mesh(table, slab(316, 126, 1, 0.25, 7.5), seam, 0, 9)
  const plate = mesh(scene, slab(313, 123, 2, 0.5, 6), black, 0, 10)
  const rim = new T.Shape()
  function outline(path, w, h, r) {
    path.moveTo(-w + r, -h)
    for (let i = 0; i < 4; i++)
      path.absarc(
        (i < 2 ? 1 : -1) * (w - r),
        (i === 0 || i === 3 ? -1 : 1) * (h - r),
        r,
        ((i - 1) * Math.PI) / 2,
        (i * Math.PI) / 2,
        false
      )
  }
  outline(rim, 157.45, 62.45, 7.45)
  const hole = new T.Path()
  outline(hole, 153.1, 58.1, 2.7)
  rim.holes.push(hole)
  const bezel = mesh(
    scene,
    new T.ExtrudeGeometry(rim, { depth: 5.9, bevelThickness: 0.55, bevelSize: 0.55, bevelSegments: 5 }),
    shell,
    0,
    10.55
  )
  bezel.rotation.x = -Math.PI / 2
  await progress?.(0.25, 'Moulding keycaps')
  const caps = [],
    switches = mesh(scene),
    cover = slab(14, 14, 4.1, 0.48, 1),
    foot = slab(15.3, 15.3, 1.8, 0.3, 1.2)
  const link = new WeakMap()
  const shapes = new Map()
  for (const [row, items] of rows.entries()) {
    let col = 0
    for (const item of items) {
      if (typeof item === 'number') {
        col += item
        continue
      }
      const [label, u] = Array.isArray(item) ? item : [item, 1]
      const x = (col + u / 2 - 8) * 19,
        z = (row - 2.5) * 19,
        w = 19 * u - 1
      col += u
      const sw = mesh(switches, null, null, x, 12, z)
      sw.name = label + ' switch'
      mesh(sw, foot, led)
      mesh(sw, cover, glass, 0, 1.8)
      box(sw, copper, 0, 3.7, 6.65, 4, 1.8, 1.65)
      for (const sign of [-1, 1]) {
        box(sw, glass, sign * 5.15, 4.7, 0, 1.25, 3.8, 13.9)
        box(sw, glass, sign * 6.85, 3.2, 0, 1.2, 3.6, 5)
        box(sw, copper, sign * 3.6, 2.2, 0, 0.8, 1.2, 10)
        box(sw, black, sign * 3.6, 3.6, 0, 0.6, 4, 10)
      }
      box(sw, glass, 0, 5.6, -5.5, 8, 1.7, 2.2)
      box(sw, glass, 0, 5.6, 4, 8, 1.3, 1.15)
      mesh(sw, slab(6.5, 6.5, 1.5, 0.22, 0.55), stem, 0, 5.8)
      box(sw, stem, 0, 8.45, 0, 4.2, 2.4, 1.2)
      box(sw, stem, 0, 8.45, 0, 1.2, 2.4, 4.2)
      const cap = mesh(scene, null, null, x, 16, z)
      const role =
        label === 'Del' || label === 'Esc'
          ? 2
          : row === 5 || ['Home', 'PgUp', 'PgDn', 'End', '↑'].includes(label) || (u > 1 && label !== '|\\')
          ? 1
          : 0
      if (!shapes.has(u))
        shapes.set(
          u,
          loft(w, 18, [
            [8.5, 3, 1],
            [8.5, 2.8, 1],
            [8.25, 2.6, 1],
            [0.18, 1.2, 1],
            [0, 1, 1],
            [0, 0.24, 1.45],
            [0.18, 0.03, 1.6],
            [0.35, 0, 1.6],
            [9.2, 1.65, 1.6],
            [9.62, 1.8, 1.55],
            [9.88, 2.06, 1.35],
            [10, 2.45, 1.1],
            [10, 2.65, 1],
          ])
        )
      mesh(cap, shapes.get(u), keys[role])
      cap.name = label || 'Space'
      if (label) {
        const geo = new T.PlaneGeometry(14, 14),
          uv = geo.attributes.uv,
          index = caps.length
        for (let j = 0; j < 4; j++)
          uv.setXY(j, ((index % 10) + uv.getX(j)) / 10, 1 - (Math.floor(index / 10) + 1 - uv.getY(j)) / 9)
        const print = mesh(cap, geo, ink[role === 1 ? 1 : 0], (18 - w) / 2, 10.025)
        print.rotation.x = -Math.PI / 2
      }
      // Offset the rows and break up the wave so adjacent caps lift by different amounts.
      const lift = 5.5 * Math.sin(x / 22 + row * 1.55) + 2 * Math.sin(x / 8 - row * 2.1)
      const key = { cap, x, z, w, role, lift }
      caps.push(key)
      link.set(sw, key)
      link.set(cap, key)
    }
  }
  await progress?.(0.61, 'Fitting switches')
  // The detached cap reveals the ribs and cross socket.
  const detail = mesh(scene)
  detail.name = 'Socket'
  bezel.name = 'Top frame'
  plate.name = 'Plate'
  switches.name = 'Switches'
  const socket = new T.Shape()
  socket.absarc(0, 0, 2.7, 0, Math.PI * 2, false)
  const slot = new T.Path()
  slot.moveTo(0.68, 0.68)
  for (let i = 0; i < 4; i++)
    for (const [a, b] of [
      [0.68, 0.68],
      [2.2, 0.68],
      [2.2, -0.68],
    ]) {
      const t = (-i * Math.PI) / 2
      slot.lineTo(a * Math.cos(t) - b * Math.sin(t), a * Math.sin(t) + b * Math.cos(t))
    }
  socket.holes.push(slot)
  mesh(
    detail,
    new T.ExtrudeGeometry(socket, { depth: 7, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 3 }),
    keys[0],
    0,
    1.5
  ).rotation.x = -Math.PI / 2
  const ribs = []
  for (const s of [-1, 1]) {
    ribs.push(box(detail, keys[0], s * 4.8, 6, 0, 5, 5, 0.75))
    box(detail, keys[0], 0, 6, s * 4.8, 0.75, 5, 5)
  }
  const seat = mesh(bezel, slab(21, 21, 4.85, 0.45, 1.5), shell, 142.5, 47.5, 1.6)
  seat.rotation.x = Math.PI / 2
  const knob = mesh(scene, null, null, 142.5, 12, -47.5)
  knob.name = 'Encoder'
  cylinder(knob, black, 0, 2.4, 0, 9.35, 5.1)
  cylinder(knob, silver, 0, 8.8, 0, 8.51, 9.2)
  const vertices = []
  function point(i, j, r) {
    const t = (i * Math.PI) / 52
    return [Math.sin(t) * r, 5 + j * 0.51, Math.cos(t) * r]
  }
  for (let i = 0; i < 104; i++)
    for (let j = 0; j < 16; j++) {
      if ((i + j) % 2) continue
      const corners = [point(i - 1, j, 8.52), point(i, j - 1, 8.52), point(i + 1, j, 8.52), point(i, j + 1, 8.52)]
      for (let k = 0; k < 4; k++) vertices.push(...corners[k], ...corners[(k + 1) % 4], ...point(i, j, 8.91))
    }
  const facets = new T.BufferGeometry()
  facets.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  facets.computeVertexNormals()
  mesh(knob, facets, silver)
  const rings = [new T.Vector2(8.51, 13.3), new T.Vector2(8.23, 13.65)]
  for (let i = 0; i <= 120; i++) rings.push(new T.Vector2((120 - i) * 0.068, 13.67 + (i % 2) * 0.012))
  const turned = new T.LatheGeometry(rings, 192).toNonIndexed()
  turned.computeVertexNormals()
  mesh(knob, turned, silver)
  const cord = textured(0x89878a, 0.58, 0, 0.95)
  await progress?.(0.74, 'Braiding cable')
  // Alternating diagonals of a woven sleeve in tube coordinates.
  const weave = grain.slice()
  for (let i = 0; i < weave.length; i += 4) {
    const u = ((i / 4) % 256) / 256,
      v = Math.floor(i / 1024) / 256
    const a = (u + v) * 12,
      b = (u - v) * 12
    const over = (Math.floor(a) + Math.floor(b)) & 1
    const t = over ? a : b
    const slope = 59 * Math.sin(2 * Math.PI * t) + 19 * Math.sin(6 * Math.PI * t)
    weave[i] = 128 + slope
    weave[i + 1] = 128 + (over ? slope : -slope)
  }
  cord.normalMap = new T.DataTexture(weave, 256, 256)
  cord.normalMap.wrapS = cord.normalMap.wrapT = T.RepeatWrapping
  cord.normalMap.needsUpdate = true
  const paths = []
  for (let i = 0; i <= 1600; i++) {
    const a = (i * Math.PI) / 20
    paths.push(new T.Vector3(50 + i * 0.124, 9 + 6.5 * Math.sin(a), -87 + 6.5 * Math.cos(a)))
  }
  const cable = new T.TubeGeometry(new T.CatmullRomCurve3(paths), 1600, 2.33, 20)
  const uv = cable.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 116)
  mesh(table, cable, cord)
  const lead = new T.CatmullRomCurve3([
    new T.Vector3(-24, 7, -64),
    new T.Vector3(-22, 6, -78),
    new T.Vector3(-6, 3, -90),
    new T.Vector3(30, 3, -90),
    new T.Vector3(45, 4, -86),
    paths[0],
  ])
  const tail = new T.TubeGeometry(lead, 96, 2.33, 20)
  const tex = tail.attributes.uv
  for (let i = 0; i < tex.count; i++) tex.setX(i, tex.getX(i) * 6)
  mesh(table, tail, cord)
  mesh(table, slab(12, 13, 6, 0.65, 2), black, -24, 4, -68)
  const floor = mesh(table, new T.PlaneGeometry(2400, 2400), textured(0x3b3a3d, 0.69, 0, 0.85))
  floor.rotation.x = -Math.PI / 2
  const coords = floor.geometry.attributes.uv
  for (let i = 0; i < 4; i++) coords.setXY(i, coords.getX(i) * 80, coords.getY(i) * 80)

  for (const [x, y, z, w, h, power, color] of [
    [360, 55, 45, 45, 100, 4, 0xffeee2],
    [24, 190, -165, 35, 122, 4.2, 0xfff9f6],
    [-255, 164, -95, 235, 104, 11, 0xfff2df],
    [230, 145, -180, 65, 210, 5.6, 0xfff7ef],
    [100, 240, 180, 290, 140, 2.35, 0xe2ecff],
  ]) {
    const l = new T.RectAreaLight(color, power, w, h)
    l.position.set(x, y, z)
    l.lookAt(50, 14, 0)
    scene.add(l)
  }
  rigs.set(scene, {
    caps,
    keys,
    seam,
    stem,
    led,
    plate,
    bezel,
    switches,
    knob,
    link,
    detail,
    ribs,
    table,
    loose: caps.find((k) => k.cap.name === '|\\'),
  })
  await progress?.(1, 'Keyboard ready')
  return { scene, camera }
}
export function frame({ scene, camera, state }) {
  const rig = rigs.get(scene)
  const { caps, keys, seam, stem, led, plate, bezel, switches, knob, detail, ribs, table, loose } = rig
  const spread = state.explode
  const [eye, target, fov] = [
    [[174, 195, 96], [132, 20, -27], 19],
    [[80, 350, 330], [6, 10, -4], 30],
    [[185, 205, 410], [5, 8, 0], 31],
  ][state.view]
  camera.position.set(...eye)
  camera.lookAt(...target)
  camera.fov = fov
  camera.updateProjectionMatrix()
  const colors = finishes[state.palette]
  keys.forEach((m, i) => m.color.setHex(colors[i]))
  seam.color.setHex(colors[2])
  seam.emissive.copy(seam.color).multiplyScalar(0.42)
  stem.color.setHex(stems[state.stem])
  led.emissive.setHex(state.backlightColor).multiplyScalar(state.light * 5)
  // Spread around the switches so the active camera can stay fixed.
  table.position.y = -42 * spread
  plate.position.y = 10 - 21 * spread
  bezel.position.y = 10.55 - 14.55 * spread
  switches.position.y = 10 * spread
  knob.position.y = 13.6 + 27.4 * spread
  for (const k of caps) {
    const { cap, x, z, w, role } = k
    if (k === loose) {
      cap.position.set(160 + w * 0.54, table.position.y + 10, -33)
      cap.rotation.set(Math.PI, -0.72, 0)
      detail.position.copy(cap.position)
      detail.rotation.copy(cap.rotation)
      detail.children.forEach((m) => (m.material = keys[role]))
      const length = w / 2 - 4
      ribs.forEach((m, i) => {
        m.scale.x = length / 5
        m.position.x = (i ? 1 : -1) * (2.5 + length / 2)
      })
    } else {
      cap.position.set(x, 16 + (49 + k.lift) * spread, z)
      cap.rotation.set(0, 0, 0)
    }
  }
  detail.visible = !!loose
}

export function behavior({ scene, state, set }) {
  const rig = rigs.get(scene)
  let previousColor = state.backlightColor
  return {
    click({ object }) {
      while (object && object !== rig.detail && !rig.link.has(object) && object !== rig.knob)
        object = object.parent
      if (object === rig.knob) {
        set('light', 1 - state.light)
        return
      }
      const key = object === rig.detail ? rig.loose : rig.link.get(object)
      if (!key) return
      rig.loose = key === rig.loose ? null : key
    },
    advance() {
      if (state.backlightColor !== previousColor) {
        previousColor = state.backlightColor
        if (!state.light) set('light', 1)
      }
      return false
    },
  }
}
