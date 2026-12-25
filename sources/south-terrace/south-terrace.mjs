// South Terrace · Y up, metres. A 198 m² apartment: living, study, dining, kitchen and terrace.
// Plan positions are written in the drawing's millimetres (x east, y north); see X() and Z().
export const output = {
  size: [1536, 1024],
  spp: 256,
  denoise: 'oidn',
  render: { bounces: 10 },
  display: {
    toneMapping: 'agx', toneMappingExposure: 4.95, agxContrast: 1.1,
    contrast: 0.98, saturation: 0.93, temperature: 0.083, tint: 0.015, vignette: 0.12,
  },
}
// 36 × 24 mm equivalent at the default 3:2 aspect ratio.
const verticalFov = (mm) => 2 * Math.atan(12 / mm) * 180 / Math.PI
// [eye x, height, eye y, target x, height, target y, vertical FOV, focus distance, f-stop]
const views = {
  Living: [10095, 1.03, 8530, 12060, 0.637, 5690, verticalFov(42), 2.33, 4.5],
  Room: [10250, 1.31, 9680, 12440, 1.02, 5480, verticalFov(24), 4.1, 6.3],
  Study: [9620, 1.22, 6700, 14600, 1.22, 7250, 54],
  Dining: [12380, 1.24, 9150, 10350, 1.24, 12300, 54],
  Kitchen: [13560, 1.26, 9250, 14020, 1.26, 13000, 56],
  Travertine: [12150, 1.18, 9500, 9750, 1.18, 6000, 54],
  Library: [13330, 1.24, 9050, 14900, 1.24, 5300, 52],
  Entry: [9260, 1.22, 9900, 13500, 1.22, 7150, 58],
  Detail: [10120, 1.08, 7980, 11300, 0.555, 6990, 31, 1.65, 4],
  Sofa: [10090, 1.29, 9460, 12610, 0.81, 5690, verticalFov(28), 3.72, 6.3],
  Desk: [13735, 1.25, 8750, 11580, 0.87, 5640, verticalFov(36), 3.16, 4.5],
}
export const ui = { layout: 'bar', theme: 'dark', accent: '#e0b17c' }
export const controls = {
  view: { type: 'choice', label: 'View', camera: true, options: Object.keys(views), default: 'Living' },
  dusk: { type: 'toggle', label: 'Dusk', icon: 'moon', default: false, transition: { duration: 0.6 } },
  lights: { type: 'toggle', label: 'Lights', icon: 'lightbulb', default: false, transition: { duration: 0.35 } },
  curtain: { type: 'number', label: 'Curtain', min: 0, max: 1, step: 0.05, default: 0.05 },
}
const X = (x) => (x - 9000) / 1000
const Z = (y) => (4600 - y) / 1000
const CEILING = 2.58
const COFFER = 2.8
const rigs = new WeakMap()

export function frame({ scene, camera, state }) {
  const [ex, eh, ey, tx, th, ty, fov, focus, stop] = Object.values(views)[state.view]
  camera.position.set(X(ex), eh, Z(ey))
  camera.lookAt(X(tx), th, Z(ty))
  camera.fov = fov
  camera.userData.mutracerLens = { fStop: stop ?? 0, focusDistance: focus ?? 5 }
  camera.updateProjectionMatrix()
  const { sun, glows, lamps, sheers } = rigs.get(scene)
  sun.intensity = 14 * (1 - state.dusk)
  const daylight = 1 - 0.975 * state.dusk
  scene.environmentIntensity = daylight
  scene.backgroundIntensity = daylight
  for (const [material, power, dusk] of glows) material.emissiveIntensity = state.lights * power * (1 + (dusk - 1) * state.dusk)
  for (const [light, power] of lamps) light.intensity = state.lights * power * (0.09 + 0.57 * state.dusk)
  for (const [mesh, side] of sheers) mesh.scale.x = side * (0.42 + state.curtain * 0.9)
}

export async function setup({ THREE: T, load, rng, progress }) {
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(48, 1.5, 0.03, 400)
  const kit = studio(T, scene, await materials(T, load, progress), rng)
  await progress?.(0.41, 'Building the apartment')
  shell(kit)
  await progress?.(0.43, 'Planting the terrace')
  terrace(kit)
  await progress?.(0.46, 'Furnishing the living room')
  await living(kit, progress)
  await progress?.(0.83, 'Filling the library')
  await library(kit, progress)
  await progress?.(0.9, 'Setting the dining table')
  dining(kit)
  await progress?.(0.91, 'Fitting the kitchen')
  kitchen(kit)
  halls(kit)
  await progress?.(0.96, 'Building the skyline')
  outside(kit)
  rigs.set(scene, kit)
  await progress?.(1, 'Apartment ready')
  return { scene, camera }
}

// Periodic value noise. Integer lattice frequencies make opposite tile edges meet.
function hash(x, y, seed) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}
function noise(u, v, nx, ny, seed) {
  const x = u * nx, y = v * ny, i = Math.floor(x), j = Math.floor(y)
  const a = (i + nx) % nx, b = (j + ny) % ny, c = (a + 1) % nx, d = (b + 1) % ny
  const s = (x - i) ** 2 * (3 - 2 * (x - i)), t = (y - j) ** 2 * (3 - 2 * (y - j))
  const p = hash(a, b, seed) * (1 - s) + hash(c, b, seed) * s
  const q = hash(a, d, seed) * (1 - s) + hash(c, d, seed) * s
  return (p + (q - p) * t - 0.5) * 4
}

// Sample colour and relief together so the highlights follow the grain.
// The last component is height. Derivatives wrap around the same tile.
async function patterns(T, progress) {
  const maps = {}
  function tile(name, w, h, sample, relief = 0) {
    const pixels = new Uint8ClampedArray(w * h * 4)
    const heights = relief ? new Float32Array(w * h) : null
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const [r, g, b, z] = sample(x / w, y / h, x, y)
      pixels[4 * i] = r
      pixels[4 * i + 1] = g
      pixels[4 * i + 2] = b
      pixels[4 * i + 3] = 255
      if (relief) heights[i] = z
    }
    maps[name] = new T.DataTexture(new Uint8Array(pixels.buffer), w, h)
    if (!relief) return
    const normal = new Uint8Array(pixels.length)
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const dx = (heights[i + (x ? -1 : w - 1)] - heights[i + (x < w - 1 ? 1 : 1 - w)]) * relief
      const dy = (heights[(i + w) % heights.length] - heights[(i + heights.length - w) % heights.length]) * relief
      const k = 127 / Math.sqrt(1 + dx * dx + dy * dy)
      normal.set([128 + dx * k, 128 + dy * k, 128 + k, 255], 4 * i)
    }
    maps[name + '-n'] = new T.DataTexture(normal, w, h)
  }
  function wood(name, seed, r, g, b) {
    tile(name, 512, 256, (u, v, x, y) => {
      const depth = 0.34 + 0.095 * noise(u, v, 3, 2, seed)
      const radius = Math.hypot((v * 2 % 1 - 0.5) * 1.65, depth)
      const ring = Math.sin(222 * radius + 1.7 * noise(u, v, 8, 22, seed + 1))
      const fibre = noise(u, v, 14, 179, seed + 2)
      const pore = Math.max(0, hash(x, y, seed) + 0.13 * fibre - 0.98)
      const shade = 6 * ring + 8 * fibre + 8 * noise(u, v, 4, 13, seed + 3) - 89 * pore
      return [r + shade, g + shade, b + shade * 0.8, fibre * 0.1 - 2 * pore + ring * 0.04]
    }, 1.2)
  }
  await progress?.(0, 'Generating oak grain')
  wood('oak', 11, 192, 165, 132)
  await progress?.(0.02, 'Generating walnut grain')
  wood('walnut', 57, 109, 80, 57)
  await progress?.(0.05, 'Cutting travertine')
  tile('travertine', 512, 512, (u, v, x, y) => {
    const t = v + 0.009 * noise(u, v, 3, 4, 9)
    const band = noise(u, t, 2, 30, 7) + 0.48 * noise(u, t, 6, 151, 10)
    const pit = Math.max(0, noise(u, t, 175, 357, 17) + 0.31 * band - 1.68)
    const f = 8 * band + 49 * pit + 7 * (hash(x, y, 5) - 0.5)
    return [211 - f, 194 - f, 171 - f, -pit]
  }, 1.25)
  await progress?.(0.09, 'Veining marble')
  for (const name of ['tile', 'marble']) tile(name, 384, 384, (u, v) => {
    const cloud = noise(u, v, 4, 4, 19)
    const seam = noise(u + cloud * 0.05, v, 3, 5, 4) + 0.14 * noise(u, v, 23, 23, 2)
    const vein = 1 / (1 + 240 * seam * seam)
    const c = 5 * cloud + 2 * noise(u, v, 64, 64, 21)
    const k = c - 57 * vein
    return name === 'tile' ? [183 + c, 173 + c, 157 + c] : [222 + k, 216 + k, 207 + k]
  })
  await progress?.(0.13, 'Texturing leather')
  tile('leather', 384, 384, (u, v, x, y) => {
    const grain = hash(x, y, 32)
    const crease = Math.max(0, 1 - 9 * Math.abs(noise(u, v, 10, 9, 24) + 0.1 * noise(u, v, 55, 43, 6)))
    const c = 223 + 13 * noise(u, v, 6, 6, 4) + 11 * grain - 37 * crease
    return [c, c - 5, c - 10, grain - crease * 0.36]
  }, 0.83)
  await progress?.(0.16, 'Weaving linen')
  tile('linen', 384, 384, (u, v) => {
    const a = 96 * u + 0.1 * noise(u, v, 16, 4, 1), b = 96 * v + 0.1 * noise(u, v, 4, 16, 2)
    const over = (Math.floor(a) + Math.floor(b)) & 1
    const z = Math.abs(Math.sin(Math.PI * (over ? a : b)))
    const c = 178 + 62 * z + 6 * noise(u, v, 4, 147, 3)
    return [c, c, c, z]
  }, 1.25)
  // Short arcs of yarn with shifted centres and alternating pile heights.
  await progress?.(0.19, 'Weaving bouclé')
  tile('boucle', 512, 512, (u, v) => {
    let z = 0
    const a = 60 * u, b = 60 * v
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const x = Math.floor(a) + i, y = Math.floor(b) + j, s = (x + 60) % 60, t = (y + 60) % 60
      const dx = a - x - hash(s, t, 3), dy = b - y - hash(s, t, 9)
      const d = Math.sqrt(dx * dx + 1.4 * dy * dy) - 0.46
      z = Math.max(z, (1 - 13 * d * d) * (0.48 + hash(s, t, 12) * 0.45 + dx * 0.28))
    }
    const c = 193 + z * 46
    return [c, c - 8, c - 19, z]
  }, 1.6)
  tile('stripe', 128, 128, (u, v) => {
    const t = v * 2 % 1
    return t < 0.07 || (t > 0.18 && t < 0.23) ? [56, 66, 82] : [220, 217, 207]
  })
  await progress?.(0.23, 'Weaving rugs')
  tile('rug', 384, 512, (u, v, x, y) => {
    const a = Math.hypot(u * 2.885 - 3.1, v * 3.975 - 0.3) - 2.055
    const b = Math.hypot(u * 2.885 + 0.2, (v * 3.975 - 4.3) * 0.9) - 1.755
    const c = 204 + 34 * (hash(x, y, 8) - 0.5) + 5 * noise(u, v, 8, 12, 2)
      - (a < 0 ? 24 : 0) - (b < 0 ? 45 : 0) - (Math.min(Math.abs(a), Math.abs(b)) < 0.009 ? 29 : 0)
    return [c, c - 10, c - 26]
  })
  // Iron inclusions and a runnier glaze where the clay has throwing rings.
  await progress?.(0.26, 'Texturing ash')
  tile('ash', 512, 256, (u, v, x, y) => {
    const t = v + 0.003 * noise(u, v, 3, 4, 8)
    const ring = noise(u, t, 2, 67, 41), pool = noise(u, v, 7, 4, 16) + 0.45 * noise(u, v, 30, 8, 3)
    const iron = Math.max(0, hash(x, y, 2) - 0.982) * 5700
    const grain = hash(x, y, 65) - 0.5
    const c = 171 + 9 * ring + 12 * pool + 27 * grain - iron
    return [c + 12, c - 9, c - 41 - pool * 4, 0.14 * ring + grain * 0.15 - iron * 0.002]
  }, 0.45)
  await progress?.(0.28, 'Spinning wool')
  tile('wool', 256, 512, (u, v, x, y) => {
    const yarn = 14 * noise(u, v, 72, 3, 32) + 32 * (hash(x, y, 23) - 0.5)
    const edge = Math.abs(v - 0.5) * 2
    const border = edge > 0.925 || (edge > 0.85 && edge < 0.89) || (edge > 0.826 && edge < 0.833)
    const c = (border ? 207 : 139) + yarn + noise(u, v, 3, 62, 19) * 5
    return [c + 18, c - 1, c - (border ? 23 : 28)]
  })
  await progress?.(0.3, 'Texturing fruit')
  tile('peel', 256, 128, (u, v, x, y) => {
    const pore = Math.max(0, noise(u, v, 85, 43, 38) - 0.28)
    const c = 232 + 9 * noise(u, v, 6, 4, 37) - 13 * pore
    return [c + 15, c, c - 17, 0.04 * hash(x, y, 54) - 0.15 * pore]
  }, 1.1)
  await printedPatterns(tile, progress)
  return maps
}

async function printedPatterns(tile, progress) {
  await progress?.(0.31, 'Painting artwork')
  tile('art', 256, 320, (u, v) => {
    const y = v + 0.009 * noise(u, v, 9, 8, 7)
    if (u > 0.13 && u < 0.42 && y > 0.22 && y < 0.7) return [205, 178, 140]
    if (u > 0.08 && u < 0.91 && y > 0.55 + 0.05 * Math.sin(u * 4) && y < 0.93)
      return Math.abs(y - 0.8 - 0.03 * Math.cos(u * 5)) < 0.006 ? [218, 204, 178] : [63, 65, 60]
    return Math.hypot((u - 0.6) * 0.79, y - 0.36) < 0.31 ? [179, 105, 66] : [223, 214, 197]
  })
  await progress?.(0.32, 'Printing artwork')
  tile('print', 384, 512, (u, v, x, y) => {
    const paper = [238, 233, 226]
    if (u < 0.085 || u > 0.915 || v < 0.07) return paper
    if (v < 0.545) {
      for (let i = 2; i >= 0; i--)
        if (v > 0.33 + i * 0.066 + noise(u, 0, 6, 1, i) * 0.016) return [132 - i * 35, 138 - i * 36, 132 - i * 37]
      return [151 + v * 153, 163 + v * 103, 170 + v * 37]
    }
    if (v > 0.58 && v < 0.624 && u < (v < 0.6 ? 0.46 : 0.34) && Math.abs(v - 0.606) > 0.005) return [54, 53, 51]
    const line = Math.floor(y / 6)
    return y > 334 && y < 480 && y % 6 < 2 && Math.abs(u - 0.5) > 0.024 &&
      hash(Math.floor(x / 4), line, 10) > 0.19 ? [101, 97, 92] : paper
  })
  // The two books on the table are close enough for continuous strokes.
  // Stroke coordinates in a 4 × 8 grid, with spaces separating strokes.
  const oval = '103041473818070110'
  const strokes = {
    A: '082048 1636', D: '000828374645444342312000', E: '40000848 0434',
    G: '41100206082837464424', H: '0008 0444 4048', I: '2028', L: '000848',
    M: '0800244048', N: '08004840', O: oval, Q: oval + '2649', R: '08003041433404 2448',
    S: '412010010314344547382808', T: '0040 2028', U: '00071828384740',
  }
  const letters = Object.fromEntries(Object.entries(strokes).map(([letter, path]) => [
    letter, path.split(' ').flatMap(p => {
      const segments = []
      for (let i = 0; i + 3 < p.length; i += 2)
        segments.push([+p[i], +p[i + 1], p[i + 2] - p[i], p[i + 3] - p[i + 1]])
      return segments
    }),
  ]))
  await progress?.(0.35, 'Printing book covers')
  tile('jackets', 192, 768, (u, v) => {
    const light = u >= 0.5, title = light ? 'QUIET HOUSES' : 'LIGHT AND ROOM'
    const x = (v - 0.082) * 123, y = 4 + (0.5 - (u * 2 % 1)) * 21
    const index = Math.floor(x / 7), lx = x - 7 * index - 1
    let d = Math.abs(x - 103) + Math.abs(y - 4) - 2.3
    for (const [a, b, dx, dy] of letters[title[index]] ?? []) {
      const t = Math.min(1, Math.max(0, ((lx - a) * dx + (y - b) * dy) / (dx * dx + dy * dy)))
      d = Math.min(d, Math.hypot(lx - a - dx * t, y - b - dy * t))
    }
    const ink = Math.min(1, Math.max(0, (0.64 - d) * 4))
    const c = light ? 234 - ink * 183 : 55 + ink * 169
    return [c, c - 4, c - 12]
  })
  // Three by five letterforms keep book titles independent of system fonts.
  const glyphs = [0x2bed,0x6bae,0x3923,0x6b6e,0x79a7,0x79a4,0x396b,0x5bed,0x7497,0x124a,0x5bad,0x4927,0x5fed,
    0x5f7d,0x2b6a,0x6ba4,0x2b7b,0x6bad,0x388e,0x7492,0x5b6f,0x5b6a,0x5bfd,0x5aad,0x5a92,0x72a7]
  const titles = ['LIGHT AND ROOM', 'QUIET HOUSES', 'STONE', 'GARDENS', 'FORM', 'TIMBER', 'CLAY', 'INTERIORS',
    'WEAVE', 'COAST', 'SLOW OBJECTS', 'SHADOW', 'COURTS', 'MATERIAL', 'TEA', 'AIR']
  const palette = [[57,58,56], [234,229,216], [164,102,71], [124,124,107], [194,172,144], [43,51,60], [220,211,191], [211,213,209]]
  await progress?.(0.37, 'Printing book spines')
  tile('spines', 1024, 256, (u, v, x, y) => {
    const col = x >> 5, bg = palette[(col + 3 * (col >> 3)) % palette.length]
    const i = Math.floor((y - 29) / 3), j = Math.floor((23 - x % 32) / 3)
    const code = titles[col % titles.length].charCodeAt(i >> 2) - 65
    const ink = (i & 3) < 3 && j >= 0 && j < 5 && ((glyphs[code] >> (14 - j * 3 - (i & 3))) & 1)
    if (ink || (y > 225 && y < 235 && Math.abs(x % 32 - 16) < 5))
      return bg[0] < 140 ? [231, 224, 209] : [53, 51, 47]
    return bg
  })
}

// MaterialX evaluates the finish in continuous UV space, including the fine
// relief of unglazed surfaces. Materials with woven or carved normals keep them.
async function finish(load, material, scale, relief) {
  const normal = relief ? `
  <noise2d name="pores" type="vector3">
    <input name="texcoord" type="vector2" nodename="fine"/>
    <input name="amplitude" type="float" value="0.45"/>
  </noise2d>
  <add name="encoded" type="vector3">
    <input name="in1" type="vector3" nodename="pores"/>
    <input name="in2" type="vector3" value="0.5,0.5,1"/>
  </add>
  <normalmap name="relief" type="vector3">
    <input name="in" type="vector3" nodename="encoded"/>
    <input name="scale" type="float" value="${relief}"/>
  </normalmap>` : ''
  const source = `<materialx version="1.39" colorspace="lin_rec709">
  <texcoord name="uv" type="vector2"/>
  <multiply name="fine" type="vector2">
    <input name="in1" type="vector2" nodename="uv"/>
    <input name="in2" type="vector2" value="${scale}"/>
  </multiply>
  <noise2d name="finish" type="float">
    <input name="texcoord" type="vector2" nodename="fine"/>
    <input name="amplitude" type="float" value="0.13"/>
    <input name="pivot" type="float" value="${material.roughness}"/>
  </noise2d>${normal}
  <open_pbr_surface name="surface" type="surfaceshader">
    <input name="specular_roughness" type="float" nodename="finish"/>
    ${relief ? '<input name="geometry_normal" type="vector3" nodename="relief"/>' : ''}
  </open_pbr_surface>
  <surfacematerial name="${material.name}" type="material">
    <input name="surfaceshader" type="surfaceshader" nodename="surface"/>
  </surfacematerial>
</materialx>`
  material.userData.mutracerMaterialX = await load.materialX({source})
}

async function materials(T, load, progress) {
  const tex = await patterns(T, progress)
  // UVs are metres; each image covers a real size.
  function image(name, w, h) {
    const map = tex[name].clone()
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.repeat.set(1 / w, 1 / h)
    map.flipY = true
    map.colorSpace = name.endsWith('-n') ? T.NoColorSpace : T.SRGBColorSpace
    map.needsUpdate = true
    return map
  }
  const all = {}
  function make(name, color, roughness, { normal, strength = 1, ...extra } = {}, open) {
    const m = new T.MeshPhysicalMaterial({ color, roughness, metalness: 0, ...extra })
    if (normal) {
      m.normalMap = normal
      m.normalScale = new T.Vector2(strength, strength)
    }
    m.name = name
    if (open) m.userData.mutracerOpenPBR = open
    return (all[name] = m)
  }
  const oak = image('oak', 2.4, 1.2), oakN = image('oak-n', 2.4, 1.2)
  const walnut = image('walnut', 2.1, 1.05), walnutN = image('walnut-n', 2.1, 1.05)
  const weave = image('linen', 0.17, 0.17), weaveN = image('linen-n', 0.17, 0.17)
  const loop = image('boucle', 0.36, 0.36), loopN = image('boucle-n', 0.36, 0.36)
  const cloth = (c) => ({ fuzzWeight: 0.22, fuzzColor: c, fuzzRoughness: 0.6, baseDiffuseRoughness: 0.5 })
  make('plaster', 0xe6e7e8, 0.85)
  make('ceiling', 0xeff2f5, 0.9)
  make('oak', 0xe4ebf4, 0.44, { map: oak, normal: oakN, strength: 0.18 })
  make('walnut', 0xeaf0f8, 0.38, { map: walnut, normal: walnutN, strength: 0.16 })
  make('travertine', 0xeef0ee, 0.5, { map: image('travertine', 1.9, 1.9), normal: image('travertine-n', 1.9, 1.9), strength: 0.45 })
  make('tile', 0xd3dae4, 0.35, { map: image('tile', 1.2, 2.4) })
  make('marble', 0xffffff, 0.18, { map: image('marble', 2.3, 2.3) })
  for (const [name, color] of [['boucle', 0xe4e7ea], ['diningBoucle', 0xf3eadd]])
    make(name, color, 0.95, { map: loop, normal: loopN, strength: 1 }, cloth([0.93, 0.88, 0.8]))
  make('bark', 0x8d7a66, 0.95, { map: loop, normal: loopN }, cloth([0.6, 0.5, 0.4]))
  for (const [name, color] of Object.entries({ ivory: 0xefe6d6, sand: 0xc9b495, rust: 0x935d47, olive: 0x77755a, slate: 0x6d6f70 }))
    make(name, color, 0.92, { map: weave, normal: weaveN, strength: 0.8, side: T.DoubleSide }, cloth([0.8, 0.75, 0.68]))
  make('throw', 0xfff8f2, 0.95, { map: image('wool', 0.5, 1), normal: weaveN, side: T.DoubleSide }, cloth([0.85, 0.7, 0.55]))
  make('leather', 0x7d4a2e, 0.43, { map: image('leather', 0.62, 0.62), normal: image('leather-n', 0.16, 0.16), strength: 0.35 })
  make('rug', 0xb9c0c8, 1, { map: image('rug', 2.885, 3.975), normal: loopN, strength: 1.1 }, cloth([0.85, 0.82, 0.78]))
  make('art', 0xffffff, 0.8, { side: T.DoubleSide, map: image('art', 1, 1), normal: weaveN, strength: 0.35 })
  make('jackets', 0xffffff, 0.68, { map: image('jackets', 1, 1) })
  make('spines', 0xffffff, 0.55, { map: image('spines', 1, 1) })
  for (const [name, color] of [['mandarin', 0xf89521], ['tangerine', 0xe5700e]])
    make(name, color, 0.42, { map: image('peel', 1, 1), normal: image('peel-n', 1, 1) })
  const glaze = { map: image('ash', 0.6, 0.4), normal: image('ash-n', 0.6, 0.4), clearcoat: 0.25, clearcoatRoughness: 0.23 }
  make('ashGlaze', 0xfff4ed, 0.37, glaze)
  make('ironGlaze', 0xb4aa91, 0.42, glaze)
  make('celadon', 0x9ead9d, 0.27, { clearcoat: 0.45 })
  make('satin', 0xeac69a, 0.24, { metalness: 1, side: T.DoubleSide })
  make('oliveLeaf', 0x596636, 0.87, { specularIntensity: 0.07, side: T.DoubleSide })
  make('silverLeaf', 0x80895b, 0.9, { specularIntensity: 0.06, side: T.DoubleSide })
  make('coffee', 0x2a150a, 0.08)
  make('tissue', 0xf4f4f2, 0.9, { side: T.DoubleSide })
  make('felt', 0x565b60, 0.95, { map: weave, normal: loopN })
  make('denim', 0x5a6b80, 0.92, { map: weave, normal: weaveN, side: T.DoubleSide }, cloth([0.6, 0.65, 0.72]))
  make('stripe', 0xcfd3d4, 0.92, { map: image('stripe', 0.12, 0.12), normal: weaveN, side: T.DoubleSide }, cloth([0.8, 0.8, 0.8]))
  make('paper', 0xe9e5da, 0.75, { side: T.DoubleSide })
  make('print', 0xffffff, 0.45, { map: image('print', 1, 1), side: T.DoubleSide })
  make('black', 0x1c1b1a, 0.38)
  make('bronze', 0x3a2e25, 0.32, { metalness: 0.85 })
  make('brass', 0xb8935f, 0.27, { metalness: 1 })
  make('steel', 0xc3c1bc, 0.27, { metalness: 1 })
  make('enamel', 0x0a0a0b, 0.05)
  make('screen', 0x050506, 0.12)
  make('porcelain', 0xf0ebe1, 0.22)
  make('stoneware', 0xb7a78f, 0.7)
  make('clay', 0x6f5a4a, 0.75)
  make('charcoal', 0x35322f, 0.62)
  make('lacquer', 0xddd6c9, 0.42)
  make('grout', 0x8b8378, 0.9)
  make('soil', 0x33271d, 1)
  make('leaf', 0x4d6b2c, 0.42, { side: T.DoubleSide })
  make('foliage', 0xffffff, 1, { specularIntensity: 0, side: T.DoubleSide })
  make('bough', 0x6b5644, 0.9)
  make('lemon', 0xe2b01c, 0.4, { normal: image('leather-n', 0.1, 0.1), strength: 0.3 })
  make('glass', 0xffffff, 0, { transmission: 1, ior: 1.5, side: T.DoubleSide }, { thinWalled: true })
  make('smoke', 0x9a8f85, 0, { transmission: 1, ior: 1.5, side: T.DoubleSide }, { thinWalled: true })
  make('water', 0xfafefc, 0.018, { transmission: 1, ior: 1.333 })
  make('crystal', 0xffffff, 0, { transmission: 1, ior: 1.5 })
  make('bottle', 0x24301c, 0.06, { transmission: 0.25, ior: 1.5 })
  make('sheer', 0xfffaf0, 0.7, { transmission: 0.62, transparent: true, opacity: 0.62, side: T.DoubleSide }, { thinWalled: true })
  make('lawn', 0x565e44, 1, { specularIntensity: 0 })
  const glow = (name, color) => make(name, 0x000000, 1, { emissive: new T.Color(color), emissiveIntensity: 0 })
  make('shade', 0xe9dfcc, 0.95, { map: weave, normal: weaveN, side: T.DoubleSide, emissive: 0xffd2a0, emissiveIntensity: 0 })
  glow('cove', 0xffe4c6)
  glow('shelfLight', 0xffdcb6)
  glow('lens', 0xffe6c8)
  glow('opal', 0xffdcb4)
  await progress?.(0.4, 'Preparing finishes')
  await Promise.all([
    ...[all.ashGlaze, all.ironGlaze].map(m => finish(load, m, [94, 270])),
    finish(load, all.oak, [8, 230]), finish(load, all.walnut, [10, 260]),
    finish(load, all.travertine, [60, 174]), finish(load, all.leather, [154, 154]),
    finish(load, all.tile, [84, 84], 0.035), finish(load, all.marble, [54, 54]),
    finish(load, all.plaster, [185, 185], 0.14), finish(load, all.celadon, [200, 200], 0.08),
    ...[all.stoneware, all.charcoal, all.clay].map(m => finish(load, m, [440, 440], 0.34)),
    ...[all.satin, all.black, all.bronze, all.brass].map(m => finish(load, m, [44, 340])),
  ])
  return all
}

function studio(T, scene, m, rng) {
  const kit = { T, scene, m, rng, lamps: [], sheers: [], glows: [[m.cove, 0.9, 3.7], [m.shelfLight, 1.7, 1.7], [m.lens, 9, 1.3], [m.opal, 3.2, 0.9], [m.shade, 0.22, 1.7]] }
  let parent = scene
  kit.room = (name) => {
    parent = new T.Group()
    parent.name = name
    scene.add(parent)
    return parent
  }
  // Run build() with a movable group as the current parent.
  kit.group = (name, x, y, z, ry, build) => {
    const g = new T.Group(), outer = parent
    g.name = name
    g.position.set(x, y, z)
    g.rotation.y = ry
    outer.add(g)
    parent = g
    build(g)
    parent = outer
    return g
  }
  const add = (name, geometry, material, x = 0, y = 0, z = 0) => {
    const o = new T.Mesh(geometry, typeof material === 'string' ? m[material] : material)
    o.name = name
    o.position.set(x, y, z)
    parent.add(o)
    return o
  }
  // Rounded box with metre UVs. grain: 'x', 'y' or 'z' is the direction of the image's U axis.
  function rounded(w, h, d, r, n, grain, seed) {
    r = Math.min(r, w * 0.49, h * 0.49, d * 0.49)
    const s = 2 * n + 1, g = new T.BoxGeometry(w, h, d, s, s, s)
    const { position: p, normal: q, uv } = g.attributes
    const size = [w, h, d], a = [0, 0, 0], c = [0, 0, 0]
    const ou = seed * 7.31, ov = seed * 3.77
    for (let i = 0; i < p.count; i++) {
      const v = [p.getX(i), p.getY(i), p.getZ(i)]
      for (let k = 0; k < 3; k++) {
        const j = Math.round((v[k] / size[k] + 0.5) * s)
        const t = j <= n ? j / n - 1 : (j - n - 1) / n
        a[k] = Math.tan((t * Math.PI) / 4)
        c[k] = (j <= n ? -1 : 1) * (size[k] / 2 - r)
      }
      const l = Math.hypot(...a) || 1
      p.setXYZ(i, c[0] + (r * a[0]) / l, c[1] + (r * a[1]) / l, c[2] + (r * a[2]) / l)
      q.setXYZ(i, a[0] / l, a[1] / l, a[2] / l)
      const face = Math.floor(i / ((s + 1) * (s + 1)) / 2)
      const [x, y, z] = v
      const [e, f] = face === 0 ? [z, y] : face === 1 ? [x, z] : [x, y]
      const turn = face === 0 ? grain === 'y' : face === 1 ? grain === 'z' : grain === 'y'
      uv.setXY(i, (turn ? f : e) + ou, (turn ? e : f) + ov)
    }
    return g
  }
  let count = 0
  const box = (name, mat, x, y, z, w, h, d, { r = 0.0015, n = 1, grain = 'y', seed } = {}) =>
    add(name, rounded(w, h, d, r, n, grain, seed ?? ((count++ * 0.6180339) % 1)), mat, x, y, z)
  // Plan rectangle in drawing millimetres, heights in metres.
  const plan = (name, mat, x0, y0, x1, y1, h0, h1, opt) =>
    box(name, mat, X((x0 + x1) / 2), (h0 + h1) / 2, Z((y0 + y1) / 2), Math.abs(x1 - x0) / 1000, h1 - h0, Math.abs(y1 - y0) / 1000, opt)
  // Extrudes a closed [x, z] outline between two heights with rounded rims. dish: [rim width, floor height].
  const slab = (name, mat, outline, h0, h1, { bottom = 0.002, top = 0.002, dish } = {}) => {
    const n = outline.length, pos = [], nor = [], uv = [], idx = []
    const turn = Math.sign(T.ShapeUtils.area(outline.map(([x, z]) => new T.Vector2(x, z))))
    const out = outline.map((_, i) => {
      const a = outline[(i + n - 1) % n], b = outline[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) * turn
      return [(b[1] - a[1]) / l, (a[0] - b[0]) / l]
    })
    const rows = []
    for (let k = 0; k <= 6; k++) rows.push([bottom, (k / 6 - 1) * 90, h0 + bottom])
    for (let k = 0; k <= 6; k++) rows.push([top, (k / 6) * 90, h1 - top])
    const profile = rows.map(([r, deg, y]) => {
      const c = Math.cos((deg * Math.PI) / 180), q = Math.sin((deg * Math.PI) / 180)
      return [r * (1 - c), y + r * q, c, q]
    })
    const [rim, floor] = dish ?? [top, h1]
    if (dish) profile.push([rim, h1, 0, 1], [rim, h1, -1, 0], [rim, floor, -1, 0])
    const at = (i, inset) => [outline[i][0] - out[i][0] * inset, outline[i][1] - out[i][1] * inset]
    let long = 0
    for (let i = 0; i <= n; i++) {
      const j = i % n
      if (i) long += Math.hypot(outline[j][0] - outline[i - 1][0], outline[j][1] - outline[i - 1][1])
      for (const [inset, y, c, q] of profile) {
        const [x, z] = at(j, inset)
        pos.push(x, y, z)
        nor.push(out[j][0] * c, q, out[j][1] * c)
        uv.push(long, y)
      }
    }
    const m = profile.length
    const face = (a, b, c) => (turn > 0 ? idx.push(a, b, c) : idx.push(a, c, b))
    for (let i = 0; i < n; i++)
      for (let k = 0; k < m - 1; k++) {
        const a = i * m + k
        face(a, a + 1, a + m + 1)
        face(a, a + m + 1, a + m)
      }
    for (const [inset, y, up] of [[bottom, h0, -1], [rim, floor, 1]]) {
      const ring = outline.map((_, i) => at(i, inset)), o = pos.length / 3
      for (const [x, z] of ring) {
        pos.push(x, y, z)
        nor.push(0, up, 0)
        uv.push(x, z)
      }
      for (const [a, b, c] of T.ShapeUtils.triangulateShape(ring.map(([x, z]) => new T.Vector2(x, z)), [])) {
        const [A, B, C] = [ring[a], ring[b], ring[c]], down = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) > 0
        if (down === up < 0) idx.push(o + a, o + b, o + c)
        else idx.push(o + a, o + c, o + b)
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    return add(name, g, mat)
  }
  // Outlines in metres: an arc in degrees and a rounded rectangle.
  const arc = (r, a, b, cx = 0, cz = 0, n = 12) => Array.from({ length: n + 1 }, (_, i) => {
    const t = ((a + ((b - a) * i) / n) * Math.PI) / 180
    return [cx + r * Math.cos(t), cz + r * Math.sin(t)]
  })
  const oblong = (w, d, r) => [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]].flatMap(([x, z, a]) => arc(r, a, a + 90, x * (w / 2 - r), z * (d / 2 - r)))
  const shapes = {
    coffee0: (mat) => slab('Coffee table', mat, oblong(0.54, 0.68, 0.12), 0, 0.36, { bottom: 0.006, top: 0.009 }),
    coffee1: (mat) => slab('Coffee table', mat, oblong(0.57, 0.62, 0.12), 0, 0.285, { bottom: 0.006, top: 0.009 }),
    pouf: (mat) => slab('Ottoman', mat, oblong(0.94, 0.6, 0.14), -0.165, 0.165, { bottom: 0.03, top: 0.055 }),
    bolster: (mat) => { slab('Bolster', mat, arc(0.08, 0, 354.4, 0, 0, 63), -0.28, 0.28, { bottom: 0.026, top: 0.026 }).rotation.x = Math.PI / 2 },
    tray: (mat) => slab('Tray', mat, oblong(0.42, 0.3, 0.06), 0, 0.022, { bottom: 0.003, top: 0.0015, dish: [0.01, 0.008] }),
    chairFrame: (mat) => {
      slab('Seat frame', mat, oblong(0.42, 0.41, 0.13), 0.38, 0.406)
      for (const x of [-1, 1]) for (const z of [-1, 1]) rod('Chair leg', mat, [x * 0.187, 0, z * 0.182], [x * 0.153, 0.39, z * 0.148], 0.0105, 0.016)
    },
    chairSeat: (mat) => slab('Chair seat', mat, oblong(0.462, 0.452, 0.15), 0.405, 0.478, { bottom: 0.012, top: 0.03 }),
    // Barrel back: two arcs joined by round ends, open to the front.
    chairBack: (mat) => {
      const end = (a, s) => [0.229 * Math.cos((a * Math.PI) / 180), 0.229 * Math.sin((a * Math.PI) / 180), s]
      const [ax, az] = end(192, 1), [bx, bz] = end(-12, 1)
      slab('Chair back', mat, [...arc(0.252, -12, 192, 0, 0, 48), ...arc(0.023, 192, 372, ax, az, 10).slice(1, -1), ...arc(0.206, 192, -12, 0, 0, 44), ...arc(0.023, 168, 348, bx, bz, 10).slice(1, -1)].map(([x, z]) => [x, z]), 0.455, 0.745, { bottom: 0.021, top: 0.021 })
    },
    loungeSeat: (mat) => box('Sling seat', mat, 0, 0, 0, 0.56, 0.115, 0.6, { r: 0.038, n: 6 }),
    loungeBack: (mat) => box('Sling back', mat, 0, 0, 0, 0.56, 0.47, 0.13, { r: 0.044, n: 6 }),
    // Bent-timber loop: a rounded section swept around a rounded rectangle.
    loungeSide: (mat) => {
      const path = oblong(0.72, 0.52, 0.12), section = oblong(0.046, 0.034, 0.011), k = path.length, q = section.length
      let long = 0
      sheet('Bent frame', mat, k, q, (u, v) => {
        const i = Math.round(u * k), j = Math.round(v * q) % q, p = path[i % k], a = path[(i + k - 1) % k], b = path[(i + 1) % k], l = Math.hypot(b[0] - a[0], b[1] - a[1])
        const [r, z] = section[j]
        if (!i) long = 0
        else long += Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1])
        return [p[0] + ((b[1] - a[1]) / l) * r, p[1] - ((b[0] - a[0]) / l) * r, z, long, v * 0.14]
      }, true)
    },
    washer: (mat) => box('Washer', mat, 0, 0, 0, 0.598, 0.845, 0.56, { r: 0.01, n: 3 }),
    washerRing: (mat) => add('Washer door ring', new T.TorusGeometry(0.19, 0.024, 24, 96), mat),
    faucet: (mat) => {
      lathe('Faucet base', mat, 0, 0, 0, [[0.026, 0], [0.026, 0.006], [0.024, 0.008], [0, 0.008]], false, 48)
      rod('Faucet column', mat, [0, 0, 0], [0, 0.255, 0], 0.015)
      tube('Faucet neck', mat, [[0, 0.25, 0], [0, 0.3, 0], [0, 0.336, 0.008], [0, 0.366, 0.03], [0, 0.384, 0.066], [0, 0.384, 0.104], [0, 0.366, 0.14], [0, 0.336, 0.16], [0, 0.3, 0.166], [0, 0.27, 0.166]], 0.011, 64)
      rod('Faucet head', mat, [0, 0.215, 0.166], [0, 0.277, 0.166], 0.014)
      rod('Faucet lever', mat, [0.011, 0.15, 0], [0.089, 0.15, 0], 0.0055)
    },
    sink: (mat) => slab('Sink', mat, oblong(0.752, 0.45, 0.032), -0.219, 0, { dish: [0.014, -0.213] }),
    strainer: (mat) => {
      add('Strainer', new T.CylinderGeometry(0.044, 0.044, 0.003, 48), mat, 0, 0.001, 0)
      for (let i = 0; i < 9; i++) add('Strainer hole', new T.CircleGeometry(0.004, 16).rotateX(-Math.PI / 2), 'black', i && 0.026 * Math.cos((i * Math.PI) / 4), 0.0028, i && 0.026 * Math.sin((i * Math.PI) / 4))
    },
    grate: (mat) => {
      add('Pan support', new T.TorusGeometry(0.096, 0.006, 16, 64).rotateX(Math.PI / 2), mat)
      for (let i = 0; i < 4; i++) {
        const a = ((45 + 90 * i) * Math.PI) / 180
        box('Pan support arm', mat, 0.092 * Math.cos(a), 0.003, -0.092 * Math.sin(a), 0.074, 0.011, 0.009, { r: 0.0025, n: 2 }).rotation.y = a
      }
    },
    burner: (mat) => lathe('Burner', mat, 0, 0, 0, [[0.052, 0], [0.054, 0.004], [0.05, 0.012], [0.038, 0.014], [0.038, 0.02], [0.04, 0.022], [0.038, 0.027], [0, 0.028]], false),
    lever: (mat) => {
      rod('Lever rose', mat, [0, 0, 0], [0, 0, -0.008], 0.025)
      tube('Lever', mat, [[0, 0, -0.006], [0, 0, -0.04], [0.004, 0, -0.05], [0.014, 0, -0.054], [0.118, 0, -0.054]], 0.009, 48)
    },
  }
  const part = (name, mat, x = 0, y = 0, z = 0, ry = 0) => kit.group(name, x, y, z, ry, () => shapes[name](mat))
  const lathe = (name, mat, x, y, z, profile, smooth = true, seg = 72) => {
    const pts = profile.map(([r, h]) => new T.Vector2(r, h))
    const g = new T.LatheGeometry(smooth ? new T.SplineCurve(pts).getPoints(profile.length * 5) : pts, seg)
    const { uv } = g.attributes
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.6, uv.getY(i) * 0.4)
    if (mat === 'walnut' && profile[0][1] > 0.5) {
      const { position } = g.attributes
      for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i), position.getZ(i))
    }
    return add(name, g, mat, x, y, z)
  }
  const rod = (name, mat, a, b, r, r1 = r) => {
    const p = new T.Vector3(...a), v = new T.Vector3(...b).sub(p)
    const o = add(name, new T.CylinderGeometry(r1, r, v.length(), 20), mat)
    o.position.copy(p).addScaledVector(v, 0.5)
    o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize())
    return o
  }
  const tube = (name, mat, pts, r, seg = 40) =>
    add(name, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), seg, r, 12), mat)
  // Indexed grid; sample(u, v) returns x, y, z and metre UVs.
  const sheet = (name, mat, nu, nv, sample, wrap = false) => {
    const pos = [], uv = [], idx = []
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const [x, y, z, s, t] = sample(i / nu, j / nv)
        pos.push(x, y, z)
        uv.push(s, t)
        if (i < nu && j < nv) {
          const a = j * (nu + 1) + i, b = a + nu + 1
          idx.push(a, a + 1, b + 1, a, b + 1, b)
        }
      }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    g.computeVertexNormals()
    if (wrap) {
      const { normal } = g.attributes, a = new T.Vector3(), b = new T.Vector3()
      for (let i = 0; i <= nu; i++) {
        a.fromBufferAttribute(normal, i).add(b.fromBufferAttribute(normal, nv * (nu + 1) + i)).normalize()
        normal.setXYZ(i, a.x, a.y, a.z)
        normal.setXYZ(nv * (nu + 1) + i, a.x, a.y, a.z)
      }
    }
    return add(name, g, mat)
  }
  const spot = (x, y, z, tx, ty, tz, power, angle = 0.42, color = 0xffe4c8) => {
    const l = new T.SpotLight(color, 0, 0, angle, 0.7)
    l.name = 'Spot'
    l.position.set(x, y, z)
    l.target.position.set(tx, ty, tz)
    l.userData.mutracerRadius = 0.018
    parent.add(l, l.target)
    kit.lamps.push([l, power])
  }
  const downlight = (x, y, power = 9, h = CEILING) => {
    lathe('Downlight trim', 'ceiling', X(x), h - 0.004, Z(y), [[0.032, 0.02], [0.034, 0.002], [0.046, 0], [0.047, 0.004]], false, 40)
    add('Downlight lens', new T.CircleGeometry(0.031, 32).rotateX(Math.PI / 2), 'lens', X(x), h - 0.0035, Z(y))
    spot(X(x), h - 0.01, Z(y), X(x), 0, Z(y), power, 0.62)
  }
  // Blinded floor to ceiling pleats. The group scales from its hung edge.
  const drape = (name, mat, x, z, width, side, folds, top, amp = 0.045) => {
    const o = sheet(name, mat, folds * 14, 28, (u, v) => {
      const phase = u * folds * Math.PI * 2 + 0.5 * Math.sin(u * 23) + 0.25 * Math.sin(v * 3 + u * 40)
      const spread = 1 + 0.1 * Math.sin(u * 17 + 1) * (1 - v)
      return [
        width * (u + (0.011 * Math.sin(phase * 2 + v)) / width), 0.012 + v * (top - 0.012),
        amp * spread * (0.75 + 0.25 * v) * (Math.sin(phase) + 0.18 * Math.sin(3 * phase + v * 2)),
        u * width * 2, v * top,
      ]
    })
    o.position.set(x, 0, z)
    o.scale.x = side
    return o
  }
  Object.assign(kit, { slab, add, box, plan, part, lathe, rod, tube, sheet, spot, downlight, drape, rounded })
  kit.vase = (mat, x, y, z, s, profile) => {
    const v = lathe('Vessel', mat, x, y, z, profile ?? [[0, 0], [0.06, 0], [0.072, 0.01], [0.12, 0.1], [0.125, 0.16], [0.09, 0.235], [0.045, 0.27], [0.04, 0.3], [0.046, 0.318], [0.038, 0.316], [0.034, 0.29], [0.08, 0.2], [0.09, 0.1], [0, 0.03]])
    shapePot(v, x + z)
    v.scale.setScalar(s)
    return v
  }
  kit.bowl = (mat, x, y, z, r, h) =>
    lathe('Bowl', mat, x, y, z, [[0, 0], [r * 0.4, 0], [r * 0.42, h * 0.08], [r * 0.75, h * 0.42], [r, h * 0.97], [r * 0.985, h], [r * 0.95, h * 0.95], [r * 0.7, h * 0.5], [r * 0.36, h * 0.17], [0, h * 0.14]])
  // A row of books with printed spines facing +Z. Returns the used width.
  kit.books = (x, y, z, width, { max = 0.29, lean = true } = {}) => {
    const pos = [], nor = [], uv = [], pages = []
    let at = 0
    while (at < width - 0.045) {
      const w = 0.014 + 0.032 * rng(), h = max * (0.72 + 0.28 * rng()), d = 0.16 + 0.06 * rng(), col = Math.floor(rng() * 32)
      if (at + w > width) break
      const g = new T.BoxGeometry(w - 0.0008, h, d, 1, 1, 1).toNonIndexed(), a = g.attributes, back = -0.03 * rng() ** 2
      const tip = lean && at && rng() < 0.16 && at + w + h * 0.24 < width ? 0.1 + 0.12 * rng() : 0, st = Math.sin(tip), ct = Math.cos(tip)
      for (let i = 0; i < a.position.count; i++) {
        const X0 = a.position.getX(i), Y0 = a.position.getY(i), front = a.normal.getZ(i) > 0.5
        const u = X0 + w / 2, v = Y0 + h / 2, nx = a.normal.getX(i), ny = a.normal.getY(i)
        pos.push(at + h * st + u * ct - v * st, u * st + v * ct, a.position.getZ(i) - d / 2 + back)
        nor.push(nx * ct - ny * st, nx * st + ny * ct, a.normal.getZ(i))
        uv.push((col + (front ? 0.04 + 0.92 * (X0 / w + 0.5) : 0.06)) / 32, front ? 0.01 + 0.98 * (Y0 / h + 0.5) : 0.985)
      }
      pages.push([at + w / 2, h, d, w, back])
      at += w * ct + h * st
      if (lean && rng() < 0.05) at += 0.02 + 0.05 * rng()
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    add('Books', g, 'spines', x, y, z)
    return at
  }
  kit.stack = (x, y, z, ry, sizes) =>
    kit.group('Book stack', x, y, z, ry, (g) => {
      let h = 0
      sizes.forEach(([w, d, t, mat], i) => {
        const s = kit.group('Book', 0, h, 0, (rng() - 0.5) * 0.24, () => {
          box('Pages', 'paper', 0.002, t / 2, 0, w - 0.008, t - 0.004, d - 0.008, { r: 0.0005 })
          for (const k of [0.0015, t - 0.0015]) box('Cover', mat, 0, k, 0, w, 0.003, d, { r: 0.001 })
          box('Spine', mat, -w / 2, t / 2, 0, 0.004, t, d, { r: 0.0015 })
        })
        h += t + 0.0005
      })
    })
  // Recursive branches with folded leaves, merged into one bough and one leaf mesh.
  kit.plant = (name, x, y, z, stems, { spread = 0.5, leaf = 0.09, ratio = 0.42, density = 7, depth = 2, mat = 'leaf', droop = 0.1 } = {}) => {
    const wood = { p: [], i: [], t: [] }, leaves = { p: [], i: [], t: [] }
    const V = (a, b, c) => new T.Vector3(a, b, c), rand = () => rng() * 2 - 1
    function limb(points, r0, r1) {
      const curve = new T.CatmullRomCurve3(points), g = new T.TubeGeometry(curve, points.length * 4, 1, 7)
      const n = points.length * 4, o = wood.p.length / 3, c = V(), v = V()
      for (let j = 0; j <= n; j++) {
        curve.getPointAt(j / n, c)
        const r = r0 + ((r1 - r0) * j) / n
        for (let k = 0; k <= 7; k++) {
          v.fromBufferAttribute(g.attributes.position, j * 8 + k).sub(c).multiplyScalar(r).add(c)
          wood.p.push(v.x, v.y, v.z)
          wood.t.push(k / 7, j / n)
        }
      }
      for (const i of g.index.array) wood.i.push(i + o)
      return curve
    }
    function blade(at, dir) {
      const l = leaf * (0.65 + 0.6 * rng()), side = dir.clone().cross(V(rand() * 0.6, 1, rand() * 0.6)).normalize(), up = side.clone().cross(dir).normalize()
      const o = leaves.p.length / 3, rows = [[0, 0.02], [0.18, 0.62], [0.42, 1], [0.7, 0.78], [1, 0.02]], bend = 0.12 + 0.35 * rng()
      for (const [t, w] of rows) for (const s of [-1, 0, 1]) {
        const p = at.clone().addScaledVector(dir, l * t).addScaledVector(side, (s * w * l * ratio) / 2).addScaledVector(up, Math.abs(s) * w * l * 0.07 - bend * l * t * t)
        leaves.p.push(p.x, p.y, p.z)
        leaves.t.push(s * 0.5 + 0.5, t)
      }
      for (let r = 0; r < 4; r++) for (let s = 0; s < 2; s++) {
        const a = o + r * 3 + s
        leaves.i.push(a, a + 1, a + 4, a, a + 4, a + 3)
      }
    }
    function grow(from, dir, len, r, level) {
      const pts = [from]
      for (let k = 1; k <= 4; k++) pts.push(pts[k - 1].clone().addScaledVector(dir.clone().add(V(rand() * 0.22, 0.05 - droop * (k / 4), rand() * 0.22)).normalize(), len / 4))
      const c = limb(pts, r, r * 0.45)
      if (level < depth) for (let k = 0; k < 5; k++) {
        const t = 0.38 + 0.15 * k, a = k * 2.4 + rng()
        grow(c.getPoint(Math.min(1, t)), dir.clone().add(V(Math.cos(a), 0.25 + 0.2 * rand(), Math.sin(a)).multiplyScalar(0.9)).normalize(), len * spread * (0.8 + 0.4 * rng()), r * 0.5, level + 1)
      }
      if (level >= depth - 1) for (let k = 0; k < density; k++) {
        const t = 0.2 + (0.8 * k) / Math.max(1, density - 1), a = k * 2.4 + rng()
        blade(c.getPoint(t), c.getTangent(t).add(V(Math.cos(a), 0.3 + 0.4 * rand(), Math.sin(a))).normalize())
      }
    }
    for (const [dx, dy, dz, len, r] of stems) grow(V(0, 0, 0), V(dx, dy, dz).normalize(), len, r, 0)
    for (const [d, material, label] of [[wood, 'bough', 'Branches'], [leaves, mat, 'Leaves']]) {
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(d.p, 3))
      g.setAttribute('uv', new T.Float32BufferAttribute(d.t, 2))
      g.setIndex(d.i)
      g.computeVertexNormals()
      add(`${name} ${label}`, g, material, x, y, z)
    }
  }
  return kit
}

function shell({ T, room, plan, add, box, downlight, m, rng, spot, group }) {
  room('Shell')
  // 600 × 1200 mm porcelain, laid from the south sill as drawn. One bevelled tile per position.
  const pos = [], nor = [], uv = [], idx = []
  const zones = [[5846, 8571, 9021, 10121], [9021, 4211, 15721, 10121], [9021, 10121, 12721, 14021], [12721, 10121, 15121, 14021], [15721, 8821, 19020, 10160]]
  for (let ix = 0; ix < 23; ix++)
    for (let iy = 0; iy < 9; iy++) {
      const x0 = 5971 + ix * 600, y0 = 4211 + iy * 1200, x1 = x0 + 600, y1 = y0 + 1200
      if (!zones.some(([a, b, c, d]) => x1 > a && x0 < c && y1 > b && y0 < d)) continue
      const o = pos.length / 3, u = rng() * 1.2, v = rng() * 2.4, flip = rng() < 0.5 ? -1 : 1, lift = 0.0004 * rng()
      for (const [inset, h, ny] of [[0.0009, -0.0011, 0.35], [0.0019, 0, 1]])
        for (const [sx, sy] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
          const x = X(sx ? x1 : x0) + (sx ? -inset : inset), z = Z(sy ? y1 : y0) + (sy ? inset : -inset)
          pos.push(x, h + lift, z)
          const n = new T.Vector3((sx ? 1 : -1) * (1 - ny), ny, (sy ? -1 : 1) * (1 - ny)).normalize()
          nor.push(n.x, n.y, n.z)
          uv.push(u + flip * sx * 0.6, v + flip * sy * 1.2)
        }
      idx.push(o + 4, o + 5, o + 6, o + 4, o + 6, o + 7)
      for (let k = 0; k < 4; k++) idx.push(o + k, o + ((k + 1) % 4), o + 4 + ((k + 1) % 4), o + k, o + 4 + ((k + 1) % 4), o + 4 + k)
    }
  const tiles = new T.BufferGeometry()
  tiles.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  tiles.setAttribute('normal', new T.Float32BufferAttribute(nor, 3))
  tiles.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  tiles.setIndex(idx)
  add('Porcelain tiles', tiles, 'tile')
  plan('Grout', 'grout', 5600, 4211, 19200, 14300, -0.12, -0.0012)

  const wall = (name, ...a) => plan(name, 'plaster', ...a, 0, 2.95)
  wall('West wall', 8821, 4211, 9041, 8921)
  wall('Dining west wall', 8821, 10121, 9021, 14221)
  wall('North wall west', 8821, 14021, 9571, 14300)
  wall('North wall pier', 11971, 14021, 13221, 14300)
  wall('North wall east', 14421, 14021, 15721, 14300)
  wall('Dining stub', 12521, 13421, 12721, 14100)
  wall('Kitchen east wall', 15121, 10141, 15321, 14100)
  wall('East wall', 15721, 4211, 15921, 8921)
  plan('Under dining window', 'plaster', 9571, 14021, 11971, 14300, 0, 0.6)
  plan('Under kitchen window', 'plaster', 13221, 14021, 14421, 14300, 0, 0.98)
  for (const [a, b] of [[9571, 11971], [13221, 14421]]) plan('Window head', 'plaster', a, 14021, b, 14300, 2.4, 2.95)

  // Dropped ceiling with the three coffers and their recessed LED lines from the reflected plan.
  const holes = [[9771, 4931, 15201, 9851], [9771, 10451, 12501, 13251], [9751, 2821, 15071, 4011]]
  function lid(name, grow, h0, h1) {
    const shape = new T.Shape()
    const rect = (path, [a, b, c, d], e) => {
      path.moveTo(X(a - e), -Z(b - e))
      path.lineTo(X(c + e), -Z(b - e))
      path.lineTo(X(c + e), -Z(d + e))
      path.lineTo(X(a - e), -Z(d + e))
      path.closePath()
      return path
    }
    rect(shape, [5600, 2300, 19200, 14300], 0)
    for (const h of holes) shape.holes.push(rect(new T.Path(), h, grow))
    add(name, new T.ExtrudeGeometry(shape, { depth: h1 - h0, bevelEnabled: false }).rotateX(-Math.PI / 2), 'ceiling', 0, h0)
  }
  lid('Ceiling', 0, CEILING, CEILING + 0.035)
  lid('Coffer sides', 170, CEILING + 0.035, COFFER + 0.01)
  plan('Slab', 'ceiling', 5600, 2300, 19200, 14300, COFFER, 2.98)
  for (const [a, b, c, d] of holes) {
    const e = 80, w = 14, h = [CEILING + 0.036, CEILING + 0.044]
    plan('Cove LED', 'cove', a - e, b - e, a - e + w, d + e, ...h)
    plan('Cove LED', 'cove', c + e - w, b - e, c + e, d + e, ...h)
    plan('Cove LED', 'cove', a - e, b - e, c + e, b - e + w, ...h)
    plan('Cove LED', 'cove', a - e, d + e - w, c + e, d + e, ...h)
  }
  // Magnetic tracks with three wall-washing heads each.
  for (const [x, aim] of [[10296, 9150], [14676, 15560]]) {
    plan('Magnetic track', 'black', x - 25, 5331, x + 25, 9451, COFFER - 0.012, COFFER + 0.002, { r: 0.002 })
    for (const y of [9122, 7391, 5791]) {
      plan('Track head', 'black', x - 20, y - 115, x + 20, y + 115, COFFER - 0.052, COFFER - 0.012, { r: 0.003 })
      for (let i = -2; i <= 2; i++) box('Track lens', 'lens', X(x), COFFER - 0.0525, Z(y + i * 45), 0.02, 0.002, 0.02, { r: 0.0005 })
      spot(X(x), COFFER - 0.06, Z(y), X(aim), 1.1, Z(y), 16, 0.6)
    }
  }
  for (const [x, y] of [[9406, 4990], [9406, 6917], [9406, 8817], [13261, 11216], [14021, 13581], [15761, 9530], [16900, 9530], [18100, 9530], [6800, 9350], [7900, 9350]]) downlight(x, y)
  for (const [x, y] of [[13471, 7391], [11671, 7391]]) downlight(x, y, 8, COFFER)
  // Linear supply air slots.
  for (const [a, b, c, d] of [[9560, 5000, 9600, 9200], [9560, 10700, 9600, 12800]]) {
    plan('Air slot', 'black', a, b, c, d, CEILING - 0.0008, CEILING + 0.01, { r: 0.0002 })
    for (const s of [a - 5, a + 20, c + 5]) plan('Slot blade', 'ceiling', s - 2, b, s + 2, d, CEILING - 0.002, CEILING + 0.006, { r: 0.0005 })
  }
  // Shadow-gap skirting.
  plan('Skirting', 'bronze', 15715, 4420, 15722, 4640, 0, 0.05)

  // North windows: slim frames, one fixed light and one casement.
  for (const [a, b, sill, split] of [[9571, 11971, 0.6, 11171], [13221, 14421, 0.98, 13821]]) {
    const y0 = 14100, y1 = 14160
    for (const x of [a, b]) plan('Window jamb', 'bronze', x - 25, y0, x + 25, y1, sill, 2.4, { r: 0.003 })
    plan('Window mullion', 'bronze', split - 30, y0 - 8, split + 30, y1, sill, 2.4, { r: 0.003 })
    for (const h of [sill, 2.36]) plan('Window rail', 'bronze', a, y0, b, y1, h, h + 0.045, { r: 0.003 })
    add('Window glass', new T.PlaneGeometry((b - a) / 1000, 2.4 - sill), 'glass', X((a + b) / 2), (sill + 2.4) / 2, Z(14130))
    plan('Window board', 'marble', a - 20, 13990, b + 20, y0, sill - 0.02, sill + 0.002, { r: 0.004 })
  }
}

function terrace({ T, room, plan, add, box, drape, sheers, part, vase, plant, lathe, m }) {
  room('Terrace')
  plan('Terrace floor', 'tile', 9021, 2300, 15721, 4205, -0.14, -0.018)
  plan('Threshold', 'bronze', 9721, 4205, 14921, 4415, -0.05, 0.004, { r: 0.002 })
  // Sintered stone returns with the rounded corners shown on the plan.
  plan('Stone return', 'travertine', 9022, 4165, 9775, 4432, 0, CEILING + 0.01, { r: 0.045, n: 5, grain: 'x' })
  plan('Stone return', 'travertine', 14875, 4165, 15722, 4432, 0, CEILING + 0.01, { r: 0.045, n: 5, grain: 'x' })
  plan('Door head', 'plaster', 9021, 4200, 15721, 4421, 2.4, 2.95)
  plan('West return', 'plaster', 8821, 2221, 9021, 4211, 0, 2.95)
  plan('East return', 'plaster', 15721, 2221, 15921, 4211, 0, 2.95)
  // TLM5424: four sashes on two tracks; the middle pair stands open.
  const pane = 1325
  for (const [x, y] of [[9721, 4335], [9921, 4275], [13396, 4275], [13596, 4335]]) {
    for (const e of [x + 22, x + pane - 22]) plan('Sash stile', 'bronze', e - 22, y - 22, e + 22, y + 22, 0.01, 2.39, { r: 0.003 })
    for (const [h, t] of [[0.01, 0.07], [2.335, 0.055]]) plan('Sash rail', 'bronze', x, y - 22, x + pane, y + 22, h, h + t, { r: 0.003 })
    add('Door glass', new T.PlaneGeometry(pane / 1000, 2.3), 'glass', X(x + pane / 2), 1.2, Z(y))
  }
  for (const x of [11224, 13418]) {
    for (const h of [0.91, 1.14])
      plan('Pull bracket', 'bronze', x - 10, 4296, x + 10, 4355, h, h + 0.018, { r: 0.003 })
    plan('Door pull', 'bronze', x - 9, 4347, x + 9, 4367, 0.89, 1.178, { r: 0.006, n: 3 })
  }
  for (const h of [0, 2.385]) plan('Door track', 'bronze', 9721, 4240, 14921, 4370, h - 0.004, h + 0.012, { r: 0.002 })
  // Balustrade.
  add('Balustrade glass', new T.PlaneGeometry(6.7, 1), 'glass', X(12371), 0.53, Z(2460))
  plan('Handrail', 'bronze', 9021, 2425, 15721, 2495, 1.05, 1.09, { r: 0.012, n: 3 })
  plan('Upstand', 'travertine', 9021, 2300, 15721, 2500, -0.1, 0.06, { r: 0.004, grain: 'x' })
  plan('Edge beam', 'plaster', 8821, 2300, 15921, 2480, 2.42, 2.95)
  // Laundry cabinet and tall store from the plan.
  plan('Laundry counter', 'marble', 9071, 2500, 9735, 4155, 0.88, 0.91, { r: 0.004 })
  plan('Laundry cabinet', 'oak', 9071, 3370, 9710, 4155, 0.08, 0.875)
  part('washer', 'lacquer', X(9372), 0.4405, Z(2930), Math.PI / 2)
  part('washerRing', 'steel', X(9665), 0.47, Z(2930), Math.PI / 2)
  add('Washer glass', new T.SphereGeometry(0.185, 40, 20).scale(0.3, 1, 1), 'enamel', X(9630), 0.47, Z(2930))
  plan('Laundry uppers', 'oak', 9071, 2500, 9421, 4155, 1.6, 2.42)
  plan('Tall store', 'oak', 15140, 2560, 15715, 4155, 0.06, 2.42)
  plan('Store gap', 'black', 15136, 3278, 15142, 3282, 0.06, 2.42)
  // Teak-look bench and planting.
  for (let i = 0; i < 6; i++) plan('Bench slat', 'walnut', 12500, 2640 + i * 72, 14150, 2702 + i * 72, 0.4, 0.425, { grain: 'x', r: 0.004, n: 2 })
  for (const x of [12620, 14030]) plan('Bench leg', 'bronze', x - 20, 2670, x + 20, 3040, 0, 0.4, { r: 0.004 })
  const pot = [[0, 0], [0.17, 0], [0.18, 0.012], [0.235, 0.3], [0.245, 0.44], [0.24, 0.452], [0.225, 0.44], [0.215, 0.38], [0, 0.375]]
  lathe('Planter', 'charcoal', X(14690), 0, Z(2930), pot, false)
  plant('Olive', X(14690), 0.36, Z(2930), [[0.05, 1, 0.05, 1.15, 0.022], [-0.35, 1, 0.1, 0.95, 0.016], [0.25, 1, -0.2, 0.9, 0.015]], { spread: 0.5, leaf: 0.055, ratio: 0.26, density: 16 })
  lathe('Planter', 'stoneware', X(10180), 0, Z(2830), pot, false).scale.setScalar(0.85)
  plant('Ficus', X(10180), 0.31, Z(2830), [[0, 1, 0, 0.85, 0.017], [0.4, 1, 0.2, 0.7, 0.013], [-0.3, 1, -0.25, 0.75, 0.013]], { spread: 0.48, leaf: 0.12, ratio: 0.5, density: 8 })
  // Curtains in the 200 mm pocket behind the stone returns.
  sheers.push([drape('Sheer', 'sheer', X(9760), Z(4520), 2.55, 1, 17, 2.57), 1])
  sheers.push([drape('Sheer', 'sheer', X(14900), Z(4520), 2.55, -1, 17, 2.57), -1])
  drape('Curtain', 'ivory', X(9110), Z(4590), 0.62, 1, 6, 2.57, 0.055)
  drape('Curtain', 'ivory', X(15640), Z(4590), 0.62, -1, 6, 2.57, 0.055)
}

async function living(kit, progress) {
  const { T, slab, room, plan, box, add, part, sheet, group, lathe, rod, tube, vase, stack } = kit
  room('Living')
  // Travertine feature wall in 1200 mm sheets with 3 mm joints.
  for (let y = 4640, i = 0; y < 8951; y += 1080, i++)
    plan('Travertine sheet', 'travertine', 9041, y + 1.5, 9091, y + 1078.5, 0, CEILING, { grain: 'z', r: 0.002, seed: 0.13 + i * 0.031 })
  plan('Wall end trim', 'bronze', 9036, 8955, 9095, 8963, 0, CEILING)
  // Floating media unit, 350 mm deep.
  plan('Media top', 'walnut', 9091, 4640, 9445, 8950, 0.475, 0.5, { grain: 'z', r: 0.003, n: 2 })
  for (let i = 0; i < 4; i++) {
    const y = 4640 + i * 1077.5
    plan('Media drawer', 'walnut', 9425, y + 2, 9443, y + 1075.5, 0.215, 0.462, { grain: 'z', seed: 0.4 + i * 0.002 })
  }
  plan('Media carcass', 'black', 9091, 4645, 9424, 8945, 0.21, 0.474)
  plan('Media glow', 'cove', 9130, 4700, 9142, 8890, 0.2, 0.209)
  // 75 inch screen.
  box('Television', 'screen', X(9118), 1.27, Z(6795), 0.028, 0.955, 1.672, { r: 0.004 })
  box('Bezel', 'black', X(9112), 1.27, Z(6795), 0.028, 0.963, 1.68, { r: 0.005 })
  box('Soundbar', 'charcoal', X(9210), 0.532, Z(6795), 0.1, 0.062, 1.05, { r: 0.02, n: 4 })
  vase('ironGlaze', X(9270), 0.5, Z(8560), 1.15)
  vase('stoneware', X(9250), 0.5, Z(8310), 0.72, [[0, 0], [0.09, 0], [0.13, 0.05], [0.14, 0.11], [0.1, 0.17], [0.03, 0.19], [0.028, 0.205], [0.02, 0.2], [0.02, 0.18], [0, 0.17]])
  stack(X(9265), 0.5, Z(5180), 1.62, [[0.31, 0.24, 0.032, 'sand'], [0.29, 0.22, 0.026, 'charcoal'], [0.25, 0.19, 0.022, 'paper']])

  // Rug: a displaced sheet over the plan rectangle with a rounded, bound edge.
  const [rx0, ry0, rx1, ry1] = [9735, 4700, 12620, 8675]
  sheet('Rug', 'rug', 160, 220, (u, v) => {
    const w = (rx1 - rx0) / 1000, l = (ry1 - ry0) / 1000, e = Math.min(u * w, (1 - u) * w, v * l, (1 - v) * l)
    const h = 0.014 * Math.sqrt(1 - (1 - Math.min(1, e / 0.012)) ** 2)
    return [X(rx0) + u * w, 0.0008 + h + 0.0009 * Math.sin(u * 311 + v * 97) * Math.sin(v * 283), Z(ry0) - v * l, u * w, v * l]
  })

  // Channel-tufted sofa. Each module sweeps an upholstered section along its length;
  // a seam every 155 mm pinches the section towards its core.
  const full = [[0.4, 0.105], [0.06, 0.105], [0.012, 0.15], [0, 0.27], [0.02, 0.385], [0.09, 0.425], [0.3, 0.418], [0.52, 0.408], [0.565, 0.43], [0.575, 0.56], [0.592, 0.69], [0.645, 0.752], [0.725, 0.755], [0.79, 0.7], [0.812, 0.55], [0.814, 0.3], [0.8, 0.125], [0.74, 0.105]]
  const back = [[0.7, 0.2], [0.62, 0.2], [0.575, 0.26], [0.572, 0.5], [0.592, 0.69], [0.645, 0.752], [0.725, 0.755], [0.79, 0.7], [0.812, 0.55], [0.814, 0.3], [0.79, 0.21]]
  function tufted(name, section, x, y, L, ry, mat = 'boucle') {
    const curve = new T.CatmullRomCurve3(section.map(([d, h]) => new T.Vector3(0, h, d)), true)
    const channels = Math.round(L / 0.155), pitch = L / channels, nv = 220, nu = channels * 20
    const pts = curve.getSpacedPoints(nv), perimeter = curve.getLength()
    const area = pts.reduce((s, p, i) => s + p.z * pts[(i + 1) % pts.length].y - pts[(i + 1) % pts.length].z * p.y, 0)
    const normals = pts.map((_, i) => {
      const a = pts[(i - 1 + nv) % nv], b = pts[(i + 1) % nv], n = new T.Vector2(b.y - a.y, -(b.z - a.z)).normalize()
      return area > 0 ? n : n.negate()
    })
    const cx = section.reduce((s, p) => s + p[0], 0) / section.length, cy = section.reduce((s, p) => s + p[1], 0) / section.length
    group(name, X(x), 0, Z(y), ry, () => {
      // Two extra columns per end close the module with a flat-mapped cap.
      sheet('Tufted upholstery', mat, nu + 4, nv, (u, v) => {
        const i = Math.round(u * (nu + 4)) - 2, j = Math.round(v * nv) % nv, side = i < 0 || i > nu, cap = i < -1 || i > nu + 1
        const s = (Math.max(0, Math.min(nu, i)) / nu) * L, k = (s / pitch) % 1, ch = Math.floor(s / pitch)
        const seam = Math.pow(Math.abs(2 * k - 1), 7), end = Math.max(0, 1 - Math.min(s, L - s) / 0.05)
        const p = pts[j], n = normals[j], soft = 0.0035 * Math.sin(ch * 2.7 + v * 19) + 0.0025 * Math.sin(s * 41 + v * 33 + ch)
        // Fabric gathers beside each seam, and the filling is never quite even.
        const gather = 0.0022 * Math.sin(v * 330 + ch * 9 + 5 * Math.sin(v * 47 + ch)) * Math.pow(Math.abs(2 * k - 1), 3) * (1 - seam)
        const lump = 0.004 * Math.sin(ch * 5.1 + v * 9.7) * Math.sin(v * 31 + ch * 2.3) * (1 - Math.abs(2 * k - 1)) + 0.0007 * Math.sin(s * 830 + 3 * Math.sin(v * 610)) * Math.sin(v * 1270 + 3 * Math.sin(s * 517))
        const off = gather + lump - 0.021 * seam - 0.05 * (1 - Math.sqrt(1 - end * end)) + soft
        let d = p.z + n.x * off, h = p.y + n.y * off
        if (cap) { d = cx + (d - cx) * 0.02; h = cy + (h - cy) * 0.02 }
        return side ? [s - L / 2, h, 0.4075 - d, d, h] : [s - L / 2, h, 0.4075 - d, s + (s < L / 2 ? -1 : 1) * 0.05 * (Math.asin(end) - end), v * perimeter]
      }, true)
      if (section === full) box('Plinth', 'black', 0, 0.055, 0, L - 0.08, 0.1, 0.68, { r: 0.004 })
    })
  }
  const west = -Math.PI / 2
  await progress?.(0.48, 'Upholstering the sofa')
  tufted('Sofa north module', full, 12637, 7382, 1.085, west)
  tufted('Sofa south module', full, 12637, 5870, 1.25, west)
  await progress?.(0.55, 'Shaping the corner seat')
  tufted('Sofa return', full, 11615, 5465, 1.235, Math.PI)
  tufted('Sofa corner back', back, 12620, 5465, 0.8, Math.PI)
  // Corner seat fills the junction between the modules.
  box('Corner seat', 'boucle', X(12500), 0.265, Z(5250), 0.6, 0.32, 0.4, { r: 0.05, n: 4 })
  // Walnut console between the seats with a tray.
  plan('Sofa console', 'walnut', 12258, 6512, 13040, 6830, 0.06, 0.45, { grain: 'x', r: 0.006, n: 2 })
  plan('Drawer recess', 'bronze', 12254, 6515, 12258, 6827, 0.063, 0.445, { seed: 0.15 })
  for (const [a, b] of [[0.061, 0.303], [0.306, 0.447]])
    plan('Console front', 'walnut', 12240, 6514, 12254, 6828, a, b, { grain: 'y', r: 0.002, n: 2, seed: 0.86 + a / 7.31 })
  plan('Console plinth', 'black', 12264, 6530, 13016, 6812, 0, 0.06, { seed: 0.3 })
  plan('Inset pull', 'bronze', 12237, 6544, 12241, 6798, 0.387, 0.4, { seed: 0.2 })
  plan('Finger rail', 'satin', 12233, 6544, 12240, 6798, 0.396, 0.4, { seed: 0.4 })
  part('tray', 'charcoal', X(12500), 0.45, Z(6671), 0).scale.set(0.8, 1, 0.78)
  morningCoffee(kit)
  // Cushions settle on the module's section; later ones lean on those behind them.
  await progress?.(0.6, 'Stuffing cushions')
  const rest = settle(full)
  const seat = (x, y, ry, list) =>
    group('Cushions', X(x), 0, Z(y), ry, () => {
      const front = new Map()
      for (const [mat, at, yaw, w, h, opt] of list) cushion(kit, mat, rest({ at, yaw, w, h, front, ...opt }))
    })
  seat(12637, 7382, west, [['ivory', -0.27, 0.1, 0.5, 0.49, { roll: 0.05 }], ['stripe', 0.17, -0.12, 0.46, 0.45, { roll: -0.07, seed: 3 }]])
  await progress?.(0.64, 'Positioning cushions')
  seat(12637, 5870, west, [['denim', -0.3, 0.08, 0.5, 0.48, { roll: -0.04, seed: 5 }], ['ivory', 0.18, -0.12, 0.48, 0.47, { roll: 0.06, seed: 8 }]])
  await progress?.(0.68, 'Fitting the corner cushions')
  seat(11615, 5465, Math.PI, [['sand', 0.02, -0.1, 0.5, 0.48, { roll: 0.05, seed: 11 }], ['olive', 0.25, 0.12, 0.6, 0.34, { roll: -0.03, lift: 0.028, seed: 14 }]])
  await progress?.(0.72, 'Draping the throw')
  // Woven throw laid over the back, down the seat and off the front edge.
  group('Throw', X(11615), 0, Z(5465), Math.PI, () => {
    const curve = new T.CatmullRomCurve3(full.map(([d, h]) => new T.Vector3(d, h, 0)), true).getSpacedPoints(400)
    const path = curve.slice(curve.findIndex((p) => p.x < 0.03 && p.y > 0.2), curve.findIndex((p) => p.x > 0.8 && p.y < 0.56))
    path.unshift(new T.Vector3(-0.006, 0.13, 0))
    // Round off the crease between seat and back, where cloth bridges the gap.
    for (let n = 0; n < 160; n++) for (let i = 1; i < path.length - 1; i++) {
      const y = (path[i - 1].y + path[i + 1].y) / 2, x = (path[i - 1].x + path[i + 1].x) / 2
      if (path[i].x > 0.4 && path[i].x < 0.64 && y > path[i].y) path[i].set(x, y, 0)
    }
    const line = new T.CatmullRomCurve3(path), wide = 0.5, p = new T.Vector3(), t = new T.Vector3()
    const drape = (u, v) => {
      line.getPointAt(v, p)
      line.getTangentAt(v, t)
      const hang = Math.max(0, 1 - v / 0.24), a = u * wide, skew = 0.1 * v + 0.018 * Math.sin(v * 8)
      const fold = Math.sin(a * 46 + 1.4 * Math.sin(v * 5)) * 0.6 + Math.sin(a * 91 + v * 7) * 0.4
      const off = 0.008 + (0.009 + 0.022 * hang + 0.012 * Math.max(0, Math.sin(v * 21 + a * 6)) ** 3 * Math.sin(Math.PI * u)) * (1 + fold) + 0.002 * Math.sin(v * 60 + a * 25) * Math.sin(a * 33)
      const hem = hang ** 2 * (0.058 * (u - 0.5) + 0.014 * Math.sin(a * 16))
      return [-0.06 + a * (1 - 0.06 * hang) + skew, p.y + t.x * off + hem, 0.4075 - (p.x - t.y * off), a, v]
    }
    sheet('Woven throw', 'throw', 110, 190, drape)
    for (let i = 0; i < 56; i++) {
      const [x, y, z] = drape((i + 0.5) / 56, 0)
      const dx = 0.009 * Math.sin(0.6 * i), drop = 0.046 + 0.018 * hash(i, 0, 18)
      tube('Knotted fringe', 'sand', [[x, y + 0.002, z], [x + dx, y - 0.019, z + 0.004],
        [x + dx * 1.4, y - drop, z + 0.005 * Math.sin(i)]], 0.0024, 7)
    }
  })

  await progress?.(0.76, 'Setting coffee tables')
  // Paired tables with clearance between the two rounded ends.
  part('coffee0', 'travertine', X(11300), 0.014, Z(7190), 0.03)
  part('coffee1', 'walnut', X(11262), 0.014, Z(6518), -0.05)
  fruitDish(kit)
  reading(kit)
  cutting(kit, X(11394), 0.374, Z(7039))
  group('Votive', X(9260), 0.5, Z(5430), 0, () => {
    lathe('Candle holder', 'porcelain', 0, 0, 0, [[0, 0], [0.036, 0], [0.038, 0.003], [0.038, 0.074], [0.035, 0.074], [0.034, 0.008], [0, 0.008]], false)
    lathe('Wax', 'paper', 0, 0, 0, [[0.035, 0.055], [0.032, 0.053], [0.018, 0.052], [0, 0.048]], false)
    tube('Wick', 'charcoal', [[0, 0.047, 0], [0, 0.055, 0], [-0.002, 0.059, 0]], 0.0013, 8)
    lathe('Plated foot', 'satin', 0, 0, 0, [[0.037, 0], [0.0385, 0.002], [0.0385, 0.009], [0.037, 0.01]], false)
  })
  lathe('Tumbler', 'crystal', X(11390), 0.302, Z(6370), [[0, 0.001], [0.029, 0.001], [0.03, 0], [0.032, 0.002], [0.036, 0.09], [0.0345, 0.09], [0.03, 0.012], [0.029, 0.01], [0, 0.009]], false)
  lathe('Water', 'water', X(11390), 0.302, Z(6370), [
    [0, 0.0092], [0.0289, 0.0102], [0.0299, 0.012], [0.0315, 0.04],
    [0.0314, 0.0402], [0.03, 0.039], [0.026, 0.0388], [0, 0.0388],
  ], false)
  part('pouf', 'bark', X(11265), 0.18, Z(8245))
  part('bolster', 'leather', X(10880), 0.42, Z(8245))
  // Welted seams, and a magazine left open on the ottoman.
  const welt = []
  for (const [cx, cz, a] of [[0.33, 0.16, 0], [-0.33, 0.16, 1], [-0.33, -0.16, 2], [0.33, -0.16, 3]])
    for (let i = 0; i <= 5; i++) welt.push([X(11265) + cx + 0.139 * Math.cos(((a + i / 5) * Math.PI) / 2), 0, Z(8245) + cz + 0.139 * Math.sin(((a + i / 5) * Math.PI) / 2)])
  for (const h of [0.287, 0.07]) tube('Ottoman welt', 'bark', [...welt, welt[0]].map(([x, , z]) => [x, h, z]), 0.0045, 160)
  for (const s of [-1, 1]) add('Bolster welt', new T.TorusGeometry(0.0795, 0.0035, 10, 72), 'leather', X(10880), 0.42, Z(8245) + s * 0.252)
  group('Open magazine', X(11390), 0.345, Z(8270), 0.5, () => {
    for (const s of [-1, 1])
      for (let k = 0; k < 4; k++)
        sheet('Page', k === 3 ? (s > 0 ? 'art' : 'print') : 'paper', 14, 1, (u, v) => {
          const a = s > 0 ? u : 1 - u, w = 0.212 - k * 0.0012
          return [s * a * w, 0.00065 * k + 0.025 * Math.sin(Math.PI * Math.min(1, a * 1.25)) * Math.exp(-2.6 * a) * (1 + 0.12 * k), (0.5 - v) * 0.285, u, v]
        })
  })
  lathe('Coaster', 'leather', X(11390), 0.299, Z(6370), [[0, 0], [0.05, 0], [0.051, 0.003], [0, 0.003]], false)
  tissueCase(kit)
  group('Remote control', X(11372), 0.299, Z(6630), -0.58, () => {
    box('Remote', 'black', 0, 0.0085, 0, 0.042, 0.017, 0.165, { r: 0.006, n: 3 })
    add('Navigation ring', new T.TorusGeometry(0.013, 0.002, 8, 36).rotateX(-Math.PI / 2), 'steel', 0, 0.0174, -0.035)
    add('Select', new T.CylinderGeometry(0.009, 0.009, 0.002, 32), 'bronze', 0, 0.018, -0.035)
    add('Power', new T.CylinderGeometry(0.004, 0.004, 0.002, 16), 'rust', -0.01, 0.018, -0.066)
    for (let i = 0; i < 9; i++) add('Key', new T.CylinderGeometry(0.0032, 0.0032, 0.0015, 12), 'felt', ((i % 3) - 1) * 0.011, 0.0177, -0.005 + Math.floor(i / 3) * 0.014)
  })
  await progress?.(0.8, 'Adding accessories')
  // Slippers kicked off beside the sofa.
  for (const [x, y, ry] of [[12010, 7420, 1.35], [11930, 7270, 1.9]])
    group('Slipper', X(x), 0.014, Z(y), ry, () => {
      const sole = Array.from({ length: 48 }, (_, i) => {
        const t = (i / 48) * Math.PI * 2
        return [Math.cos(t) * (0.042 + 0.006 * Math.sin(t)) + 0.004 * Math.sin(t), 0.132 * Math.sin(t)]
      })
      slab('Sole', 'felt', sole, 0, 0.02, { bottom: 0.004, top: 0.007 })
      sheet('Upper', 'felt', 20, 14, (u, v) => {
        const z = 0.012 + 0.112 * v, w = 0.05 * Math.sqrt(Math.max(0.02, 1 - (z / 0.134) ** 2)) + 0.003, a = Math.PI * u
        return [-w * Math.cos(a), 0.012 + Math.sin(a) ** 0.7 * (0.052 - 0.03 * v), z, u * 0.14, z]
      })
    })
  tube('Lamp flex', 'black', [[X(12700), 0.49, Z(8235)], [X(12760), 0.489, Z(8330)], [X(12800), 0.487, Z(8436)], [X(12815), 0.44, Z(8462)], [X(12840), 0.2, Z(8475)], [X(12800), 0.004, Z(8500)], [X(12950), 0.003, Z(8640)], [X(13350), 0.003, Z(8560)], [X(14000), 0.003, Z(8700)]], 0.0026, 120)
  // Side table and lamp at the north end.
  plan('Side table top', 'marble', 12290, 7990, 12990, 8440, 0.46, 0.485, { r: 0.006, n: 3 })
  plan('Side table base', 'bronze', 12420, 8080, 12860, 8350, 0, 0.46, { r: 0.004 })
  lamp(12700, 8220, 0.485, 0.9)
  stack(X(12430), 0.485, Z(8170), 1.4, [[0.24, 0.17, 0.022, 'rust'], [0.22, 0.16, 0.018, 'paper']])
  function lamp(x, y, h, s) {
    group('Table lamp', X(x), h, Z(y), 0, (g) => {
      g.scale.setScalar(s)
      lathe('Lamp base', 'travertine', 0, 0, 0, [[0, 0], [0.075, 0], [0.08, 0.006], [0.08, 0.05], [0.07, 0.06], [0.05, 0.14], [0.05, 0.2], [0.02, 0.24], [0.006, 0.25], [0.006, 0.31]])
      lathe('Brass socket', 'satin', 0, 0.227, 0, [[0.025, 0], [0.025, 0.011], [0.01, 0.014], [0.01, 0.09], [0.018, 0.093], [0.018, 0.118]], false)
      for (const [r, y] of [[0.189, 0.272], [0.135, 0.503]])
        add('Bound edge', new T.TorusGeometry(r, 0.0028, 8, 72).rotateX(Math.PI / 2), 'sand', 0, y, 0)
      lathe('Linen shade', 'shade', 0, 0.27, 0, [[0.19, 0], [0.135, 0.235], [0.133, 0.235], [0.188, 0]], false)
      add('Opal bulb', new T.SphereGeometry(0.045, 32, 16), 'opal', 0, 0.37, 0)
    })
  }
  // The sling opens towards local +Z. Aim it between the two coffee tables.
  group('Lounge chair', X(9870), 0.016, Z(5760), Math.atan2(11281 - 9870, 5760 - 6854), () => {
    for (const s of [-1, 1]) part('loungeSide', 'walnut', s * 0.335, 0.283, 0.02, Math.PI / 2)
    for (const [y, z] of [[0.3, 0.38], [0.206, -0.34], [0.49, -0.302]])
      rod('Cross rail', 'walnut', [-0.335, y, z], [0.335, y, z], 0.018)
    for (const x of [-0.245, 0.245])
      rod('Seat support', 'walnut', [x, 0.218, -0.34], [x, 0.312, 0.38], 0.018)
    part('loungeSeat', 'leather', 0, 0.34, 0.05).rotation.x = -0.13
    part('loungeBack', 'leather', 0, 0.63, -0.265).rotation.x = -0.3
  })
}

// A wheel-thrown wall varies slightly in radius. Keep the foot on the table.
function shapePot(mesh, phase) {
  const g = mesh.geometry, p = g.attributes.position, uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z)
    const k = 1 + 0.013 * Math.sin(2 * a + phase + 7 * y) + 0.006 * Math.cos(3 * a - 22 * y)
      + 0.005 * Math.sin(490 * y + 0.8 * Math.sin(76 * y) + 0.3 * Math.cos(a))
    p.setXYZ(i, x * k + 0.013 * y, y * (1 + 0.004 * Math.sin(a + phase)), z * k)
    uv.setY(i, y)
  }
  g.computeVertexNormals()
  // Smooth across the lathe's duplicated UV seam.
  const n = g.attributes.normal, stride = g.parameters.points.length
  for (let i = 0; i < stride; i++) {
    const j = n.count - stride + i
    const x = n.getX(i) + n.getX(j), y = n.getY(i) + n.getY(j), z = n.getZ(i) + n.getZ(j)
    const l = Math.hypot(x, y, z) || 1
    n.setXYZ(i, x / l, y / l, z / l)
    n.copyAt(j, n, i)
  }
}

function cutting({ T, group, sheet, tube, lathe, rod }, x, h, z) {
  group('Olive cutting', x, h, z, 0.63, () => {
    const body = lathe('Pitcher', 'ashGlaze', 0, 0, 0, [
      [0, 0.004], [0.044, 0.004], [0.048, 0.001], [0.052, 0.001], [0.055, 0.006],
      [0.07, 0.04], [0.081, 0.085], [0.079, 0.115], [0.068, 0.137], [0.042, 0.157],
      [0.031, 0.176], [0.029, 0.208], [0.031, 0.218], [0.035, 0.222], [0.035, 0.226],
      [0.032, 0.228], [0.028, 0.226], [0.025, 0.218], [0.024, 0.205], [0.026, 0.174],
      [0.037, 0.152], [0.069, 0.122], [0.074, 0.086], [0.062, 0.032], [0.045, 0.014], [0, 0.014],
    ], true, 96)
    const p = body.geometry.attributes.position
    for (let i = 0; i < p.count; i++) {
      const tip = Math.max(0, (p.getY(i) - 0.195) / 0.033) ** 2 * Math.max(0, -Math.cos(Math.atan2(p.getZ(i), p.getX(i)))) ** 8
      p.setXYZ(i, p.getX(i) - 0.012 * tip, p.getY(i) + 0.005 * tip, p.getZ(i))
    }
    shapePot(body, 1.7)
    lathe('Unglazed foot', 'clay', 0, 0, 0, [[0.046, 0.004], [0.047, 0], [0.054, 0], [0.055, 0.006]], false)
    const loop = new T.CatmullRomCurve3([[0.026, 0.202], [0.061, 0.208], [0.096, 0.188],
      [0.103, 0.151], [0.073, 0.119]].map(([x, y]) => new T.Vector3(x, y, 0)))
    sheet('Pulled handle', 'ashGlaze', 42, 18, (u, v) => {
      const a = 2 * Math.PI * v, pt = loop.getPointAt(u), t = loop.getTangentAt(u)
      const r = (0.007 + 0.005 * (2 * u - 1) ** 6) * Math.cos(a)
      return [pt.x - t.y * r, pt.y + t.x * r, -0.012 * Math.sin(a), u * 0.19, v * 0.06]
    }, true)
    function sprig(nodes, phase, count) {
      const path = new T.CatmullRomCurve3(nodes.map(v => new T.Vector3(...v)))
      tube('Twig', 'bough', nodes, 0.00085 + count * 0.00006, 18)
      for (let i = 0; i < count; i++) {
        const k = (i + 0.35 * hash(i, count, 8)) / count
        const at = path.getPointAt(0.25 + k * 0.75), a = phase + i * 2.61
        const l = (0.043 + 0.036 * hash(i, count, 42)) * (1 - k * 0.32)
        const tilt = 0.24 + Math.cos(a * 3) * 0.57
        const base = [at.x + 0.008 * Math.cos(a), at.y + 0.004, at.z + 0.008 * Math.sin(a)]
        rod('Petiole', 'bough', at.toArray(), base, 0.00055, 0.00032)
        const leaf = sheet('Olive leaf', i % 4 ? 'oliveLeaf' : 'silverLeaf', 10, 4, (u, v) => {
          const w = (v - 0.5) * l * 0.26 * Math.sin(u * Math.PI) ** 0.8
          return [l * u, l * u * (tilt + 0.54 - u * 0.63) + Math.abs(w) * 0.38 + w * (u - 0.4), w + l * 0.09 * Math.sin(u * 4 + a) * u, u, v]
        })
        leaf.position.set(...base)
        leaf.rotation.set(Math.sin(a) * 1.3, -a, 0, 'YXZ')
      }
    }
    sprig([[0, 0.18, 0], [-0.014, 0.27, 0.02], [-0.055, 0.327, 0.04], [-0.083, 0.395, 0.02], [-0.162, 0.51, 0.03]], 0, 13)
    sprig([[-0.055, 0.327, 0.04], [-0.117, 0.358, 0.05], [-0.201, 0.37, 0.078], [-0.245, 0.423, 0.086]], 2, 9)
    sprig([[-0.083, 0.395, 0.02], [-0.078, 0.456, -0.018], [-0.1, 0.542, -0.053]], 4, 6)
    sprig([[0, 0.19, 0], [0.013, 0.249, -0.013], [0.053, 0.29, -0.094], [0.15, 0.312, -0.156]], 1.5, 10)
  })
}

function fruitDish({ T, group, lathe, add, rod }) {
  group('Mandarins', X(11179), 0.299, Z(6470), 0, () => {
    lathe('Footed dish', 'stoneware', 0, 0, 0, [[0, 0.004], [0.046, 0.004], [0.047, 0], [0.052, 0], [0.054, 0.006], [0.092, 0.017], [0.124, 0.038], [0.128, 0.046], [0.124, 0.046], [0.092, 0.024], [0.05, 0.011], [0, 0.01]])
    lathe('Oxide rim', 'clay', 0, 0, 0, [[0.128, 0.045], [0.128, 0.047], [0.124, 0.047], [0.123, 0.045]], false)
    // Flattened poles and a small dimple at the stem.
    const fruit = new T.SphereGeometry(1, 40, 26), p = fruit.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x)
      const r = 1 + 0.014 * Math.cos(a * 9) * y ** 4 + 0.02 * Math.sin(3 * a)
      p.setXYZ(i, x * r, y * (0.86 - 0.12 * y ** 24), z * r)
    }
    fruit.computeVertexNormals()
    const positions = [[-44, 46, -16, 39], [29, 44, -37, 35], [16, 45, 37, 38]]
    positions.forEach(([x, y, z, r], i) => {
      group('Satsuma', x / 1000, y / 1000, z / 1000, 0, g => {
        g.scale.setScalar(r / 1000)
        g.rotation.set(0.48 * Math.sin(i * 4), i === 2 ? 4.75 : i * 1.74, i === 2 ? 0.35 : -0.7, 'YXZ')
        add('Rind', fruit, i % 2 ? 'mandarin' : 'tangerine')
        lathe('Calyx', 'oliveLeaf', 0, 0, 0, [[0.027, 0.77], [0.146, 0.744], [0.109, 0.776], [0.04, 0.792], [0, 0.793]], false, 10)
        rod('Stem', 'bough', [0, 0.77, 0], [0.024, 0.84, 0], 0.037, 0.026)
      })
    })
  })
}

function tissueCase({ T, box, group, add, tube, sheet }) {
  group('Tissue case', X(9310), 0.5, Z(7960), 1.47, () => {
    box('Linen case', 'felt', 0, 0.041, 0, 0.202, 0.082, 0.11, { r: 0.009, n: 4 })
    box('Leather lid', 'leather', 0, 0.083, 0, 0.204, 0.009, 0.112, { r: 0.004, n: 3, seed: 0.4 })
    add('Opening', new T.CircleGeometry(1, 64).rotateX(-Math.PI / 2), 'black', 0, 0.0876, 0).scale.set(0.076, 1, 0.018)
    const trim = Array.from({length: 49}, (_, i) => [0.076 * Math.cos(i * Math.PI / 24), 0.088, 0.018 * Math.sin(i * Math.PI / 24)])
    tube('Brass eyelet', 'satin', trim, 0.0013, 64)
    for (let k = 0; k < 2; k++) sheet('Folded tissue', 'tissue', 42, 16, (u, v) => {
      const fold = Math.sin(u * 23 + v * 2) + 0.33 * Math.sin(u * 54 - v * 3)
      const peak = 0.052 + 0.013 * Math.sin(u * 6 + k) + 0.004 * fold
      return [(u - 0.5) * (0.096 + v * 0.042) - 0.017 * v, 0.087 + peak * v - v ** 4 * (0.017 + k * 0.022), (k - 0.5) * (0.01 + 0.056 * v ** 2) + fold * (0.003 + v * 0.007), u, v]
    })
  })
}

function reading({ T, add, tube, rod, sheet, group, stack }) {
  const volumes = [[0.297, 0.224, 0.031, 'slate'], [0.262, 0.196, 0.025, 'paper']]
  const books = stack(X(11289), 0.374, Z(7336), -0.105, volumes)
  books.children.forEach((book, i) => {
    const [w, d, t] = volumes[i], col = i
    const label = sheet('Jacket spine', 'jackets', 1, 1, (u, v) =>
      [-w / 2 - 0.0022, 0.001 + v * (t - 0.002), (u - 0.5) * (d - 0.003), (col + 0.05 + v * 0.9) / 2, 0.99 - u * 0.98])
    book.add(label)
    if (i) {
      book.position.set(-0.015, book.position.y, 0.019)
      book.rotation.y -= 0.1
      const art = add('Cover print', new T.PlaneGeometry(0.172, 0.105).rotateX(-Math.PI / 2), 'art', 0.015, t + 0.0001, -0.014)
      const title = sheet('Book title', 'jackets', 1, 1, (u, v) =>
        [(u - 0.5) * 0.172 + 0.015, t + 0.0001, 0.07 - 0.022 * v, (col + 0.95 - v * 0.9) / 2, 0.01 + u * 0.98])
      book.add(art, title)
    }
  })
  const glasses = group('Reading glasses', 0.009, volumes[1][2], -0.012, -0.39, () => {
    for (const s of [-1, 1]) {
      const lens = new T.CircleGeometry(1, 48).rotateX(-Math.PI / 2)
      add('Lens', lens, 'glass', s * 0.032, 0.007, 0).scale.set(0.026, 1, 0.021)
      const ring = Array.from({ length: 49 }, (_, i) => {
        const a = i * Math.PI / 24
        return [s * 0.032 + 0.026 * Math.cos(a), 0.007, 0.021 * Math.sin(a)]
      })
      tube('Wire rim', 'bronze', ring, 0.0014, 48)
      const y = s > 0 ? 0.0042 : 0.0015
      rod('Hinge', 'satin', [s * 0.057, 0.007, -0.006], [s * 0.065, y, -0.006], 0.0017)
      rod('Temple', 'satin', [s * 0.065, y, -0.006], [-s * 0.022, y, -0.004], 0.001)
      tube('Ear tip', 'bronze', [[-s * 0.022, y, -0.004], [-s * 0.041, y, -0.002], [-s * 0.061, y, 0.009]], 0.0015, 12)
    }
    tube('Bridge', 'satin', [[-0.008, 0.007, -0.008], [0, 0.009, -0.01], [0.008, 0.007, -0.008]], 0.0013, 12)
  })
  books.children[1].add(glasses)
}

function morningCoffee({ T, lathe, tube, add, group }) {
  group('Morning coffee', X(12425), 0.458, Z(6650), 0.36, () => {
    lathe('Glazed cup', 'celadon', 0, 0, 0, [[0, 0.003], [0.025, 0.003], [0.026, 0], [0.03, 0], [0.032, 0.006], [0.041, 0.025], [0.045, 0.071], [0.044, 0.076], [0.041, 0.076], [0.04, 0.07], [0.036, 0.029], [0, 0.009]])
    tube('Loop handle', 'celadon', [[0.042, 0.061, 0], [0.063, 0.065, 0], [0.074, 0.05, 0], [0.065, 0.03, 0], [0.038, 0.018, 0]], 0.0056, 32)
    lathe('Coffee', 'coffee', 0, 0, 0, [[0.041, 0.061], [0.039, 0.059], [0, 0.059]], false)
    lathe('Lip', 'clay', 0, 0, 0, [[0.0448, 0.075], [0.044, 0.0768], [0.041, 0.0768], [0.0404, 0.075]], false)
    tube('Teaspoon', 'satin', [[-0.034, 0.002, -0.075], [0.056, 0.002, -0.07], [0.09, 0.006, -0.069]], 0.0024, 16)
    add('Spoon bowl', new T.SphereGeometry(1, 24, 12, 0, 2 * Math.PI, Math.PI / 2, Math.PI / 2), 'satin', 0.105, 0.006, -0.069).scale.set(0.02, 0.006, 0.013)
  })
}

// Returns rest(options): a small position-based solve that lets one cushion come to rest on a sofa
// section [[depth, height], ...]. About 1,200 points; the result is repeatable.
function settle(section) {
  const N = 24, step = 0.01, gw = 120, gh = 130, field = new Float32Array(gw * gh)
  for (let j = 0; j < gh; j++)
    for (let i = 0; i < gw; i++) {
      const x = i * step - 0.2, y = j * step
      let best = 9, inside = false
      section.forEach(([ax, ay], k) => {
        const [bx, by] = section[(k + 1) % section.length], ex = bx - ax, ey = by - ay
        const t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)))
        best = Math.min(best, Math.hypot(x - ax - ex * t, y - ay - ey * t))
        if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside
      })
      field[j * gw + i] = inside ? -best : best
    }
  const sample = (d, h) => {
    const x = Math.max(0, Math.min(gw - 1.001, (d + 0.2) / step)), y = Math.max(0, Math.min(gh - 1.001, h / step))
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, o = j * gw + i
    return (field[o] * (1 - u) + field[o + 1] * u) * (1 - v) + (field[o + gw] * (1 - u) + field[o + gw + 1] * u) * v
  }
  const key = (x, y) => Math.round(x / 0.015) * 1000 + Math.round(y / 0.015)
  return ({ at, yaw, w, h, front, roll = 0, tilt = 0.27, lift = 0.008, seed = 1, floor = 0.44, back = 0.5 }) => {
    const id = [[], []], start = [], uv = [], rim = []
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cr = Math.cos(roll), sr = Math.sin(roll), ct = Math.cos(tilt), st = Math.sin(tilt)
    let lead = 0.4075 - back
    for (const [k, z] of front) if (Math.abs(Math.round(k / 1000) * 0.015 - at) < w / 2 - 0.06) lead = Math.max(lead, z - 0.07)
    for (let f = 0; f < 2; f++)
      for (let j = 0; j <= N; j++)
        for (let i = 0; i <= N; i++) {
          const o = j * (N + 1) + i, edge = !i || !j || i === N || j === N
          if (f && edge) { id[1][o] = id[0][o]; continue }
          const u = i / N, v = j / N, swell = Math.sqrt(Math.sin(Math.PI * u) * Math.sin(Math.PI * v))
          const x = (u - 0.5) * w, y = (v - 0.5) * h, z = (f ? -1 : 1) * 0.075 * swell + 0.002 * Math.sin(seed * 7 + i * 1.7 + j * 2.9)
          const a = x * cr - y * sr, b = x * sr + y * cr, c = b * ct + z * st, e = -b * st + z * ct
          id[f][o] = start.length / 3
          start.push(at + a * cy + e * sy, floor + h * 0.5 * ct + c, lead + 0.07 + h * 0.5 * st - a * sy + e * cy)
          uv.push(x, y)
        }
    for (let i = 0; i < N; i++) rim.push(i)
    for (let i = 0; i < N; i++) rim.push(i * (N + 1) + N)
    for (let i = N; i > 0; i--) rim.push(N * (N + 1) + i)
    for (let i = N; i > 0; i--) rim.push(i * (N + 1))
    const tri = [], links = []
    const link = (a, b, l, k) => links.push(3 * a, 3 * b, l, k)
    for (let f = 0; f < 2; f++)
      for (let j = 0; j <= N; j++)
        for (let i = 0; i <= N; i++) {
          const o = (a, b) => id[f][b * (N + 1) + a], dx = w / N, dy = h / N, q = Math.hypot(dx, dy)
          if (i < N && (!f || (j && j < N))) link(o(i, j), o(i + 1, j), dx, 1)
          if (j < N && (!f || (i && i < N))) link(o(i, j), o(i, j + 1), dy, 1)
          if (i < N && j < N) {
            link(o(i, j), o(i + 1, j + 1), q, 0.35)
            link(o(i + 1, j), o(i, j + 1), q, 0.35)
            const [a, b, c, d] = [o(i, j), o(i + 1, j), o(i + 1, j + 1), o(i, j + 1)]
            if (f) tri.push(a, c, b, a, d, c)
            else tri.push(a, b, c, a, c, d)
          }
          if (i < N - 1) link(o(i, j), o(i + 2, j), dx * 2, 0.06)
          if (j < N - 1) link(o(i, j), o(i, j + 2), dy * 2, 0.06)
          // The insert keeps the cushion upright: sparse long struts, a little short for the swell.
          if (i % 2 === 0 && j % 2 === 0) {
            if (i <= N - 12) link(o(i, j), o(i + 12, j), dx * 11.75, 0.25)
            if (j <= N - 12) link(o(i, j), o(i, j + 12), dy * 11.75, 0.25)
          }
        }
    const p = Float64Array.from(start), bonds = Float64Array.from(links), count = p.length / 3, old = p.slice(), n = new Float64Array(p.length), target = w * h * 0.088
    for (let s = 0; s < 80; s++) {
      for (let i = 0; i < p.length; i++) {
        const v = (p[i] - old[i]) * 0.9
        old[i] = p[i]
        p[i] += v + (i % 3 === 1 ? -0.0011 : i % 3 === 2 ? -0.0002 : 0)
      }
      for (let r = 0; r < 4; r++) {
        for (let e = 0; e < bonds.length; e += 4) {
          const a = bonds[e], b = bonds[e + 1], x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2]
          const d = Math.sqrt(x * x + y * y + z * z) || 1, m = (0.5 * bonds[e + 3] * (d - bonds[e + 2])) / d
          p[a] += x * m; p[a + 1] += y * m; p[a + 2] += z * m
          p[b] -= x * m; p[b + 1] -= y * m; p[b + 2] -= z * m
        }
        // The filling keeps its volume: move every point along its area normal.
        n.fill(0)
        let volume = 0, area = 0
        for (let t = 0; t < tri.length; t += 3) {
          const a = 3 * tri[t], b = 3 * tri[t + 1], c = 3 * tri[t + 2]
          const ax = p[b] - p[a], ay = p[b + 1] - p[a + 1], az = p[b + 2] - p[a + 2], bx = p[c] - p[a], by = p[c + 1] - p[a + 1], bz = p[c + 2] - p[a + 2]
          const x = (ay * bz - az * by) / 6, y = (az * bx - ax * bz) / 6, z = (ax * by - ay * bx) / 6
          volume += p[a] * x + p[a + 1] * y + p[a + 2] * z
          n[a] += x; n[a + 1] += y; n[a + 2] += z
          n[b] += x; n[b + 1] += y; n[b + 2] += z
          n[c] += x; n[c + 1] += y; n[c + 2] += z
        }
        for (let i = 0; i < n.length; i++) area += n[i] * n[i]
        const push = (0.5 * (target - volume)) / area
        for (let i = 0; i < n.length; i++) p[i] += n[i] * push
        for (let i = 0; i < count; i++) {
          const o = 3 * i, d = 0.4075 - p[o + 2], y = p[o + 1], g = sample(d, y) - lift + 0.003
          if (g < 0) {
            const gx = sample(d + 0.006, y) - sample(d - 0.006, y), gy = sample(d, y + 0.006) - sample(d, y - 0.006), l = Math.hypot(gx, gy) || 1
            p[o + 2] += (g * gx) / l
            p[o + 1] -= (g * gy) / l
            for (let k = 0; k < 3; k++) p[o + k] += (old[o + k] - p[o + k]) * 0.85
          }
          const wall = front.get(key(p[o], p[o + 1]))
          if (wall !== undefined && p[o + 2] < wall + 0.002) {
            p[o + 2] = wall + 0.002
            for (let k = 0; k < 2; k++) p[o + k] += (old[o + k] - p[o + k]) * 0.6
          }
        }
      }
    }
    // Record this cushion's front for the next one.
    for (let t = 0; t < tri.length; t += 3)
      for (let a = 0; a <= 4; a++)
        for (let b = 0; a + b <= 4; b++) {
          const q = [0, 1, 2].map((k) => (p[3 * tri[t] + k] * a + p[3 * tri[t + 1] + k] * b + p[3 * tri[t + 2] + k] * (4 - a - b)) / 4), c = key(q[0], q[1])
          front.set(c, Math.max(front.get(c) ?? -9, q[2]))
        }
    return { p, uv, tri, rim: rim.map((o) => [...p.slice(3 * id[0][o], 3 * id[0][o] + 3)]) }
  }
}

function cushion({ T, add, tube }, mat, { p, uv, tri, rim }) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(tri)
  g.computeVertexNormals()
  add('Cushion', g, mat)
  tube('Cushion piping', mat, [...rim, rim[0]], 0.0036, 220)
}

async function library({ T, room, plant, plan, box, part, books, stack, vase, bowl, group, lathe, rod, tube, add, rng, m }, progress) {
  room('Study')
  // Six bays from the plan, 430 deep. Oak carcass, lacquered doors below, lit shelves above.
  const bays = [4655, 5265, 5940, 6615, 7455, 8225, 8940], top = 2.56
  plan('Bookcase back', 'oak', 15672, 4655, 15690, 8940, 0.06, top)
  plan('Bookcase plinth', 'black', 15300, 4655, 15690, 8940, 0, 0.06)
  plan('Bookcase top', 'oak', 15255, 4655, 15690, 8940, top - 0.03, top + 0.018, { grain: 'z' })
  plan('Bookcase counter', 'oak', 15250, 4655, 15690, 8940, 0.7, 0.726, { grain: 'z', r: 0.002 })
  for (const y of bays) plan('Bookcase upright', 'oak', 15255, y - 11, 15690, y + 11, 0.06, top - 0.03)
  // A picture frame propped against the back panel, and a trailing plant.
  const frame = (z, h, w, t, rim, image, turn) => group('Picture frame', X(15500), h, z, -Math.PI / 2 + turn, (g) => {
    g.rotation.order = 'YXZ'
    g.rotation.x = -0.16
    box('Frame', rim, 0, t / 2, 0, w, t, 0.016, { r: 0.0015 })
    add('Mount', new T.PlaneGeometry(w - 0.022, t - 0.022), 'tissue', 0, t / 2, 0.0085)
    add('Photograph', new T.PlaneGeometry(w * 0.62, t * 0.66), image, 0, t / 2, 0.0088)
  })
  const pothos = (z, h) => {
    lathe('Pot', 'porcelain', X(15400), h, z, [[0, 0], [0.045, 0], [0.05, 0.005], [0.06, 0.1], [0.055, 0.1], [0.05, 0.085], [0, 0.085]], false)
    plant('Pothos', X(15400), h + 0.08, z, [[-0.8, 0.5, 0.3, 0.2, 0.003], [-0.7, 0.4, -0.5, 0.22, 0.003], [0.1, 1, 0.4, 0.14, 0.003], [-0.2, 1, -0.2, 0.15, 0.003], [-1, 0.2, 0, 0.26, 0.003]], { spread: 0.5, leaf: 0.055, ratio: 0.72, density: 5, depth: 1, droop: 0.7 })
  }
  const rows = [0.726, 1.13, 1.5, 1.87, 2.2]
  for (let b = 0; b < 6; b++) {
    await progress?.(0.84 + b * 0.01, 'Shelving books')
    const y0 = bays[b] + 11, y1 = bays[b + 1] - 11, mid = (y0 + y1) / 2
    for (const [a, c] of [[y0 - 9, mid - 1.5], [mid + 1.5, y1 + 9]]) plan('Bookcase door', 'oak', 15236, a, 15254, c, 0.065, 0.688, { seed: 0.07 + b * 0.09 })
    const skip = (b * 2) % 3 === 1 ? 2 : 9
    rows.forEach((h, i) => {
      const next = rows[i + 1] ?? top - 0.03
      if (i && i !== skip) plan('Shelf', 'oak', 15275, y0, 15672, y1, h - 0.022, h, { grain: 'z' })
      if (i === skip) return
      const roof = i + 1 === skip ? rows[i + 2] : next
      plan('Shelf light', 'shelfLight', 15310, y0 + 10, 15318, y1 - 10, roof - 0.0265, roof - 0.0225)
      const W = (y1 - y0) / 1000, z0 = Z(y0), pick = (b * 5 + i * 3 + 1) % 7
      // Books read from the room side: a shelf's local +X runs north to south.
      const row = (from, width, max) =>
        group('Shelf row', X(15345), h, Z(y1 - from * 1000), -Math.PI / 2, () => books(0, 0, 0, width, { max }))
      const limit = Math.min(0.31, roof - h - 0.06)
      if (pick === 0) row(0.02, W * 0.9, limit)
      else if (pick === 1) {
        row(0.02, W * 0.5, limit)
        frame(z0 - W * 0.26, h, 0.17, Math.min(0.23, limit), 'black', 'print', 0.25)
        if (b % 2) lathe('Jar', 'porcelain', X(15390), h, z0 - W * 0.1, [[0, 0], [0.035, 0], [0.038, 0.004], [0.038, 0.08], [0.033, 0.088], [0.033, 0.094], [0, 0.098]], false)
      } else if (pick === 2) {
        stack(X(15440), h, z0 - W * 0.32, 1.57, [[0.28, 0.22, 0.03, 'sand'], [0.26, 0.2, 0.026, 'slate'], [0.24, 0.18, 0.02, 'ivory'], [0.2, 0.15, 0.03, 'denim']])
        box('Storage box', b % 2 ? 'felt' : 'clay', X(15470), h + 0.075, z0 - W * 0.76, 0.24, 0.15, 0.19, { r: 0.004, n: 2 })
      } else if (pick === 3) {
        row(W * 0.4, W * 0.55, limit)
        pothos(z0 - W * 0.2, h)
      } else if (pick === 4) {
        row(0.02, W * 0.62, limit)
        stack(X(15430), h, z0 - W * 0.18, 1.5, [[0.22, 0.16, 0.03, 'olive'], [0.2, 0.15, 0.022, 'paper'], [0.19, 0.13, 0.026, 'rust']])
      } else if (pick === 5) {
        vase('clay', X(15480), h, z0 - W * 0.2, Math.min(0.8, (roof - h - 0.06) / 0.33), [[0, 0], [0.05, 0], [0.055, 0.02], [0.06, 0.14], [0.045, 0.2], [0.028, 0.24], [0.03, 0.27], [0.024, 0.268], [0.022, 0.24], [0, 0.2]])
        frame(z0 - W * 0.52, h, 0.21, 0.16, 'oak', 'art', 0.18)
        stack(X(15440), h, z0 - W * 0.82, 1.6, [[0.2, 0.15, 0.024, 'rust'], [0.19, 0.14, 0.03, 'felt']])
      } else {
        row(W * 0.02, W * 0.34, limit)
        row(W * 0.62, W * 0.34, limit)
      }
    })
  }
  // 2.8 m desk behind the sofa.
  plan('Desk top', 'walnut', 13080, 5270, 13830, 8070, 0.715, 0.75, { grain: 'z', r: 0.006, n: 3 })
  for (const y of [5560, 7780]) {
    plan('Desk leg', 'travertine', 13180, y - 60, 13730, y + 60, 0, 0.715, { r: 0.02, n: 4, grain: 'x' })
  }
  plan('Desk stretcher', 'bronze', 13440, 5600, 13470, 7740, 0.655, 0.7, { r: 0.003 })
  group('Laptop', X(13560), 0.75, Z(6660), -Math.PI / 2 + Math.PI, () => {
    box('Laptop base', 'steel', 0, 0.008, 0, 0.31, 0.013, 0.216, { r: 0.005, n: 3 })
    box('Keys', 'black', 0, 0.0148, -0.03, 0.27, 0.001, 0.105)
    group('Lid', 0, 0.014, -0.106, 0, (g) => {
      g.rotation.x = -0.3
      box('Laptop lid', 'steel', 0, 0.106, -0.002, 0.31, 0.212, 0.006, { r: 0.003, n: 2 })
      box('Laptop screen', 'enamel', 0, 0.106, 0.0014, 0.302, 0.203, 0.001)
    })
  })
  const pile = stack(X(13380), 0.75, Z(7560), 1.75, [[0.33, 0.25, 0.036, 'ivory'], [0.3, 0.23, 0.028, 'olive'], [0.21, 0.147, 0.019, 'denim']])
  const journal = pile.children[2]
  journal.rotation.y += 0.12
  journal.position.x -= 0.024
  const elastic = box('Elastic', 'felt', 0.082, 0.0196, 0, 0.007, 0.0012, 0.147)
  journal.add(elastic)
  for (const z of [-0.0735, 0.0735])
    journal.add(box('Elastic', 'felt', 0.082, 0.01, z, 0.007, 0.02, 0.0012))
  lathe('Pen cup', 'brass', X(13300), 0.75, Z(7200), [[0, 0], [0.036, 0], [0.038, 0.002], [0.038, 0.1], [0.036, 0.1], [0.035, 0.006], [0, 0.006]], false)
  for (let i = 0; i < 4; i++) rod('Pencil', i % 2 ? 'black' : 'oak', [X(13300), 0.757, Z(7200)], [X(13300) + 0.03 * Math.cos(i * 1.7), 0.93 - i * 0.008, Z(7200) + 0.03 * Math.sin(i * 1.7)], 0.0035)
  // Mushroom desk lamp at the drawing's fixture position.
  group('Desk lamp', X(13405), 0.75, Z(5670), 0, () => {
    lathe('Lamp stem', 'brass', 0, 0, 0, [[0, 0], [0.085, 0], [0.088, 0.004], [0.086, 0.014], [0.014, 0.02], [0.011, 0.03], [0.011, 0.36]], false)
    lathe('Lamp dome', 'lacquer', 0, 0.3, 0, [[0.2, 0], [0.196, 0.045], [0.16, 0.1], [0.09, 0.135], [0, 0.146]])
    lathe('Lamp opal', 'opal', 0, 0.295, 0, [[0, 0.05], [0.07, 0.045], [0.09, 0.02], [0.07, -0.004], [0, -0.012]])
  })
  chair(part, group, 14080, 6670, Math.PI / 2, 'leather', 'walnut')
}

// The barrel back opens towards local -Z after conversion; ry turns the sitter.
function chair(part, group, x, y, ry, fabric, wood) {
  group('Armchair', X(x), 0, Z(y), ry, () => {
    part('chairFrame', wood)
    part('chairSeat', fabric)
    part('chairBack', fabric)
  })
}

function dining(kit) {
  const { T, room, plan, box, part, group, lathe, add, vase, bowl, plant, rod, tube, spot, m, rng, drape } = kit
  room('Dining')
  // West wall storage: oak panels, a lit niche, a wine cabinet and the refrigerator, bay for bay.
  const f = 9490, back = 9030, top = CEILING
  const panel = (y0, y1, h0, h1, seed, x = f) => plan('Oak front', 'oak', x - 19, y0 + 1.5, x, y1 - 1.5, h0 + 0.0015, h1 - 0.0015, { seed })
  plan('Cabinet plinth', 'black', back, 10090, 9450, 14000, 0, 0.07)
  for (const [a, b] of [[10090, 10910], [10910, 11720]]) {
    plan('Cabinet carcass', 'oak', back, a, f - 20, b, 0.07, 0.86)
    plan('Cabinet carcass', 'oak', back, a, f - 20, b, 1.52, top)
    const mid = (a + b) / 2
    panel(a, mid, 0.075, 0.84, 0.21)
    panel(mid, b, 0.075, 0.84, 0.21)
    panel(a, mid, 1.52, top, 0.21)
    panel(mid, b, 1.52, top, 0.21)
  }
  plan('Niche counter', 'marble', back, 10110, f + 4, 11700, 0.85, 0.872, { r: 0.003 })
  plan('Niche back', 'travertine', back - 5, 10110, back + 12, 11700, 0.87, 1.525, { grain: 'z' })
  for (const y of [10100, 11710]) plan('Niche side', 'oak', back, y - 10, f, y + 10, 0.85, 1.525)
  plan('Niche light', 'shelfLight', 9075, 10130, 9087, 11690, 1.512, 1.52)
  vase('porcelain', X(9230), 0.872, Z(11480), 1.05)
  vase('ironGlaze', X(9300), 0.872, Z(11270), 0.62)
  part('tray', 'walnut', X(9280), 0.872, Z(10480), Math.PI / 2)
  for (let i = 0; i < 6; i++) wine(X(9200 + 140 * (i % 2)), 0.88, Z(10350 + 125 * Math.floor(i / 2)))
  // Wine cabinet.
  plan('Wine cabinet shell', 'black', back, 11735, 9060, 12760, 0.07, 2.1)
  for (const y of [11728, 12768]) plan('Wine cabinet side', 'black', back, y - 9, f - 6, y + 9, 0.07, 2.1)
  for (const h of [0.07, 2.09]) plan('Wine cabinet deck', 'black', back, 11735, f - 6, 12760, h, h + 0.02)
  add('Wine door', new T.PlaneGeometry(1.03, 2).rotateY(Math.PI / 2), 'smoke', X(f - 4), 1.09, Z(12248))
  plan('Wine door stile', 'bronze', f - 12, 12240, f + 4, 12256, 0.08, 2.1, { r: 0.002 })
  for (const y of [11732, 12764]) plan('Wine light', 'shelfLight', f - 40, y - 2, f - 32, y + 2, 0.12, 2.05)
  for (let i = 0; i < 9; i++) {
    const h = 0.2 + i * 0.205
    plan('Wine rack', 'walnut', 9070, 11740, 9440, 12756, h - 0.075, h - 0.06, { grain: 'z' })
    for (let k = 0; k < 9; k++) if (rng() < 0.88) {
      const b = lathe('Bottle', 'bottle', X(9110), h - 0.02, Z(11800 + k * 112), [[0, 0], [0.036, 0], [0.038, 0.004], [0.038, 0.19], [0.03, 0.225], [0.0145, 0.25], [0.0145, 0.295], [0, 0.295]], false, 24)
      b.rotation.z = -Math.PI / 2
      const c = lathe('Foil', k % 3 ? 'rust' : 'charcoal', X(9110) + 0.262, h - 0.02, Z(11800 + k * 112), [[0.0152, 0], [0.0155, 0.036], [0, 0.037]], false, 20)
      c.rotation.z = -Math.PI / 2
    }
  }
  plan('Over wine', 'oak', back, 11722, f - 20, 12772, 2.11, top)
  panel(11722, 12246, 2.11, top, 0.21)
  panel(12246, 12772, 2.11, top, 0.21)
  // Refrigerator stands 640 deep in its bay.
  plan('Refrigerator', 'steel', back, 12806, 9655, 13394, 0.05, 1.93, { r: 0.006, n: 3 })
  plan('Refrigerator gap', 'black', 9654, 12806, 9656.5, 13394, 0.72, 0.726)
  for (const [a, b] of [[0.42, 0.66], [0.9, 1.5]]) plan('Refrigerator pull', 'bronze', 9675, 12850, 9690, 12866, a, b, { r: 0.005, n: 2 })
  plan('Over refrigerator', 'oak', back, 12775, f - 20, 13425, 1.95, top)
  panel(12775, 13425, 1.95, top, 0.21)
  plan('End store', 'oak', back, 13425, f - 20, 13995, 0.07, top)
  panel(13425, 13995, 0.075, top, 0.21)

  // Window seat: drawers under a stone sill with a loose cushion.
  plan('Seat carcass', 'oak', 9490, 13445, 12515, 14010, 0, 0.42)
  for (let i = 0; i < 4; i++) {
    const w = 3010 / 4, a = 9497 + i * w
    plan('Seat drawer', 'oak', a + 1.5, 13424, a + w - 1.5, 13443, 0.05, 0.4, { grain: 'x', seed: 0.33 })
  }
  plan('Seat stone', 'marble', 9490, 13412, 12518, 14015, 0.42, 0.45, { r: 0.005, n: 3 })
  plan('Seat cushion', 'sand', 9640, 13470, 12100, 13930, 0.45, 0.515, { r: 0.028, n: 5 })
  const rest = settle([[0, 0.45], [0, 0.505], [0.01, 0.515], [0.45, 0.515], [0.46, 0.53], [0.46, 1.25], [0.6, 1.25], [0.6, 0.45]])
  group('Cushions', 0, 0, Z(13470) - 0.4075, 0, () => {
    for (const [mat, x, yaw, seed] of [['ivory', 9870, 0.12, 21], ['olive', 10420, -0.08, 24]])
      cushion(kit, mat, rest({ at: X(x), yaw, w: 0.48, h: 0.46, front: new Map(), floor: 0.54, back: 0.4, seed }))
  })
  for (const [x, s] of [[9510, 1], [12490, -1]]) drape('Dining curtain', 'ivory', X(x), Z(13990), 0.36, s, 4, 2.57, 0.032).position.y = 0.45

  // Pedestal table with a turntable, eight chairs and one pendant.
  const cx = X(11150), cz = Z(11150)
  lathe('Table top', 'walnut', cx, 0, cz, [[0, 0.715], [0.62, 0.715], [0.692, 0.73], [0.7, 0.742], [0.694, 0.752], [0, 0.752]], false, 160)
  lathe('Table pedestal', 'travertine', cx, 0, cz, [[0, 0], [0.3, 0], [0.305, 0.006], [0.3, 0.03], [0.2, 0.09], [0.13, 0.25], [0.12, 0.45], [0.17, 0.64], [0.26, 0.715]])
  lathe('Turntable', 'marble', cx, 0.754, cz, [[0, 0], [0.392, 0], [0.4, 0.005], [0.4, 0.013], [0.394, 0.018], [0, 0.018]], false, 128)
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4, r = i % 2 ? 0.93 : 0.9
    chair(part, group, 11150 + r * 1000 * Math.sin(a), 11150 - r * 1000 * Math.cos(a), a, 'diningBoucle', 'walnut')
    if (i % 2) continue
    const s = Math.sin(a), c = Math.cos(a), px = cx + 0.53 * s, pz = cz + 0.53 * c
    lathe('Dinner plate', 'porcelain', px, 0.752, pz, [[0, 0.004], [0.07, 0], [0.09, 0.006], [0.13, 0.02], [0.131, 0.023], [0.09, 0.011], [0, 0.008]])
    lathe('Side plate', 'stoneware', px, 0.762, pz, [[0, 0.002], [0.06, 0], [0.095, 0.014], [0.095, 0.017], [0.06, 0.006], [0, 0.006]])
    wine(px - 0.02 * s + 0.17 * c, 0.752, pz - 0.17 * s - 0.02 * c)
  }
  function wine(x, y, z) {
    lathe('Wine glass', 'crystal', x, y, z, [[0, 0], [0.034, 0], [0.034, 0.0015], [0.006, 0.005], [0.0036, 0.02], [0.0036, 0.085], [0.012, 0.095], [0.034, 0.118], [0.04, 0.145], [0.033, 0.2], [0.0322, 0.2], [0.039, 0.145], [0.033, 0.119], [0.011, 0.0975], [0, 0.096]], false, 48)
  }
  vase('ashGlaze', cx + 0.03, 0.772, cz, 0.95)
  plant('Table branch', cx + 0.03, 1.04, cz, [[0.25, 1, 0.1, 0.48, 0.006], [-0.5, 1, 0.25, 0.42, 0.005], [0.1, 1, -0.5, 0.4, 0.005]], { spread: 0.52, leaf: 0.055, ratio: 0.5, density: 7, depth: 2 })
  bowl('charcoal', cx - 0.2, 0.772, cz + 0.16, 0.1, 0.055)
  for (let i = 0; i < 4; i++) add('Lemon', new T.SphereGeometry(0.031, 28, 18).scale(1.22, 1, 1), 'lemon', cx - 0.2 + 0.04 * Math.cos(i * 1.6), 0.812 + (i === 3 ? 0.034 : 0), cz + 0.16 + 0.04 * Math.sin(i * 1.6)).rotation.y = i * 1.3
  // Stacked paper pendant below the coffer.
  rod('Pendant cord', 'black', [cx, 1.9, cz], [cx, COFFER, cz], 0.0025)
  lathe('Ceiling rose', 'brass', cx, COFFER - 0.024, cz, [[0, 0], [0.055, 0], [0.06, 0.004], [0.06, 0.024]], false)
  const ribs = []
  for (let i = 0; i <= 60; i++) {
    const t = i / 60, r = 0.33 * Math.pow(Math.sin(Math.PI * (0.09 + 0.82 * t)), 0.62)
    ribs.push([r + (i % 2 ? 0.0035 : -0.0035), 1.6 + 0.3 * t])
  }
  lathe('Paper pendant', m.lantern ?? lantern(T, m), cx, 0, cz, ribs, false, 120)
  spot(cx, 1.58, cz, cx, 0, cz, 14, 0.95)
}
function lantern(T, m) {
  const p = new T.MeshPhysicalMaterial({ color: 0xf4e8d2, roughness: 0.9, emissive: 0xffc98f, emissiveIntensity: 0, side: T.DoubleSide })
  p.name = 'lantern'
  return (m.lantern = p)
}

function kitchen({ T, room, plan, box, part, group, lathe, add, vase, bowl, rod, spot, stack, m, rng, plant }) {
  room('Kitchen')
  const H = 0.9
  // North run with the sink, east run with the gas hob, tall appliance bank at the south end.
  plan('Splashback', 'marble', 12741, 14005, 15121, 14022, H, 0.985)
  plan('Splashback', 'marble', 15100, 11575, 15122, 14020, H, 1.52)
  plan('Base plinth', 'black', 12800, 13430, 15100, 14000, 0, 0.1)
  plan('Base plinth', 'black', 14490, 11580, 15100, 13500, 0, 0.1)
  // Worktop pieces leave the bowl open.
  const top = (a, b, c, d) => plan('Worktop', 'marble', a, b, c, d, H - 0.02, H, { r: 0.002, seed: 0.5 })
  top(12745, 13360, 13635, 14010)
  top(14387, 13360, 15105, 14010)
  top(13635, 13360, 14387, 13470)
  top(13635, 13920, 14387, 14010)
  top(14420, 11578, 15105, 13360)
  part('sink', 'steel', X(14011), H - 0.004, Z(13695))
  part('strainer', 'steel', X(14011), H - 0.216, Z(13755))
  part('faucet', 'steel', X(14011), H, Z(13950))
  for (let i = 0; i < 3; i++) {
    const w = 1680 / 3, a = 12745 + i * w
    plan('Base door', 'lacquer', a + 1.5, 13380, a + w - 1.5, 13400, 0.105, H - 0.045)
  }
  plan('Base carcass', 'lacquer', 12745, 13401, 13630, 14000, 0.1, H - 0.021)
  plan('Base carcass', 'lacquer', 14395, 13401, 15100, 14000, 0.1, H - 0.021)
  plan('Handle channel', 'bronze', 12745, 13400, 14440, 13404, H - 0.045, H - 0.021)
  for (let i = 0; i < 3; i++) {
    const w = 1780 / 3, a = 11580 + i * w
    for (const [h0, h1] of i === 1 ? [[0.105, 0.36], [0.363, 0.61], [0.613, 0.855]] : [[0.105, 0.48], [0.483, 0.855]])
      plan('Base drawer', 'lacquer', 14440, a + 1.5, 14460, a + w - 1.5, h0, h1)
  }
  plan('Base carcass', 'lacquer', 14461, 11580, 15100, 13400, 0.1, H - 0.021)
  plan('Handle channel', 'bronze', 14460, 11580, 14464, 13360, H - 0.045, H - 0.021)
  // Gas hob, three rings as drawn.
  plan('Hob glass', 'enamel', 14525, 11990, 14985, 12680, H, H + 0.007, { r: 0.003, n: 2 })
  for (const [x, y, s] of [[14705, 12550, 1], [14705, 12120, 1], [14840, 12337, 0.72]]) {
    part('burner', 'black', X(x), H + 0.007, Z(y)).scale.setScalar(s)
    part('grate', 'charcoal', X(x), H + 0.042, Z(y)).scale.setScalar(s)
  }
  for (const y of [12337, 12410, 12264]) lathe('Hob knob', 'steel', X(14575), H + 0.007, Z(y), [[0, 0.02], [0.015, 0.02], [0.0165, 0.018], [0.0175, 0]], false, 40)
  lathe('Casserole', 'charcoal', X(14705), H + 0.052, Z(12550), [[0, 0], [0.1, 0], [0.112, 0.012], [0.115, 0.1], [0.12, 0.104], [0.118, 0.11], [0.06, 0.128], [0.012, 0.131], [0.011, 0.142], [0.02, 0.15], [0.02, 0.158], [0, 0.16]], false)
  // Uppers and concealed hood.
  plan('Upper cabinets', 'oak', 14770, 11580, 15120, 14010, 1.52, CEILING)
  for (let i = 0; i < 4; i++) {
    const w = 2430 / 4, a = 11580 + i * w
    plan('Upper door', 'oak', 14750, a + 1.5, 14769, a + w - 1.5, 1.505, CEILING - 0.002, { seed: 0.62 })
  }
  plan('Hood', 'steel', 14790, 11990, 15080, 12680, 1.5, 1.521, { r: 0.002 })
  plan('Upper light', 'shelfLight', 15060, 11600, 15070, 13990, 1.511, 1.519)
  // Tall bank: refrigerator column and steam oven over oven.
  plan('Tall carcass', 'oak', 14452, 10311, 15120, 11578, 0.08, CEILING)
  plan('Tall door', 'oak', 14430, 10313, 14450, 10943, 0.09, CEILING - 0.002, { seed: 0.62 })
  plan('Tall door', 'oak', 14430, 10947, 14450, 11576, 0.09, 0.66, { seed: 0.62 })
  plan('Tall door', 'oak', 14430, 10947, 14450, 11576, 1.72, CEILING - 0.002, { seed: 0.62 })
  for (const [a, b] of [[0.665, 1.255], [1.26, 1.715]]) {
    plan('Oven', 'enamel', 14428, 10950, 14450, 11573, a, b, { r: 0.003 })
    plan('Oven handle', 'steel', 14390, 11010, 14402, 11513, b - 0.115, b - 0.1, { r: 0.005, n: 3 })
    for (const y of [11030, 11493]) plan('Oven bracket', 'steel', 14398, y - 5, 14430, y + 5, b - 0.112, b - 0.103)
  }
  plan('Tall pull', 'bronze', 14412, 10900, 14428, 10912, 0.9, 1.7, { r: 0.004, n: 2 })
  // Island with waterfall ends and an induction zone.
  plan('Island top', 'marble', 12951, 10361, 13531, 12051, H - 0.03, H, { r: 0.003, n: 2, seed: 0.2 })
  for (const y of [10376, 12036]) plan('Island end', 'marble', 12951, y - 15, 13531, y + 15, 0, H - 0.0305, { r: 0.002, seed: 0.2 })
  plan('Island body', 'oak', 12985, 10392, 13490, 12020, 0.08, H - 0.031, { grain: 'y' })
  plan('Induction', 'enamel', 13040, 11580, 13460, 11900, H, H + 0.004, { r: 0.002 })
  part('tray', 'oak', X(13240), H, Z(10800), Math.PI / 2 + 0.2)
  lathe('Teapot', 'clay', X(13200), H + 0.009, Z(10850), [[0, 0], [0.045, 0], [0.075, 0.035], [0.07, 0.08], [0.036, 0.1], [0.034, 0.104], [0.01, 0.108], [0.012, 0.122], [0, 0.126]])
  for (const [x, y] of [[13290, 10700], [13220, 10670]]) lathe('Tea cup', 'porcelain', X(x), H + 0.009, Z(y), [[0, 0], [0.018, 0], [0.03, 0.028], [0.033, 0.042], [0.031, 0.042], [0.026, 0.02], [0, 0.006]])
  bowl('stoneware', X(13230), H, Z(11300), 0.16, 0.08)
  for (let i = 0; i < 6; i++) add('Lemon', new T.SphereGeometry(0.034, 28, 18).scale(1.2, 1, 1), 'lemon', X(13230) + 0.062 * Math.cos(i * 1.25), H + 0.052 + (i === 5 ? 0.045 : 0), Z(11300) + 0.062 * Math.sin(i * 1.25) * (i === 5 ? 0 : 1)).rotation.y = i
  // Counter still life.
  for (const [x, h, r] of [[12860, 0.36, 0.13], [12905, 0.28, 0.11]]) {
    const b = lathe('Cutting board', 'walnut', X(x + 60), H + r + 0.002, Z(13985 - (0.36 - h) * 400), [[0, 0], [r, 0], [r + 0.003, 0.004], [r + 0.003, 0.016], [r, 0.02], [0, 0.02]], false)
    b.rotation.x = Math.PI / 2 - 0.16
  }
  vase('stoneware', X(13320), H, Z(13890), 0.5)
  plant('Herbs', X(14560), H + 0.1, Z(13880), [[0.1, 1, 0.1, 0.16, 0.003], [-0.4, 1, 0.2, 0.14, 0.003], [0.3, 1, -0.3, 0.15, 0.003]], { spread: 0.6, leaf: 0.03, ratio: 0.6, density: 8 })
  lathe('Herb pot', 'clay', X(14560), H, Z(13880), [[0, 0], [0.04, 0], [0.052, 0.09], [0.056, 0.092], [0.056, 0.11], [0.05, 0.11], [0.046, 0.09], [0, 0.088]], false)
  // The LED frame in the kitchen ceiling.
  for (const r of [[13081, 10461, 13096, 13241], [14256, 10461, 14271, 13241], [13081, 10461, 14271, 10476], [13081, 13226, 14271, 13241]]) plan('Kitchen LED', 'cove', ...r, CEILING - 0.002, CEILING + 0.002, { r: 0.0005 })

  // Glazed sliding partitions: four sashes to the dining room, three stacked open to the south.
  const sash = (x0, y0, x1, y1) => {
    const along = Math.abs(x1 - x0) > Math.abs(y1 - y0), len = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))
    const at = (s, w, h0, h1, t = 16) => along ? plan('Partition frame', 'bronze', x0 + s, y0 - t, x0 + s + w, y0 + t, h0, h1, { r: 0.002 }) : plan('Partition frame', 'bronze', x0 - t, y0 + s, x0 + t, y0 + s + w, h0, h1, { r: 0.002 })
    at(0, 18, 0.008, 2.4)
    at(len - 18, 18, 0.008, 2.4)
    for (const h of [0.008, 0.9, 2.36]) at(18, len - 36, h, h + (h === 0.9 ? 0.012 : 0.04), h === 0.9 ? 9 : 16)
    const g = new T.PlaneGeometry(len / 1000 - 0.03, 2.34)
    if (!along) g.rotateY(Math.PI / 2)
    add('Partition glass', g, 'glass', X((x0 + x1) / 2), 1.2, Z((y0 + y1) / 2))
  }
  sash(12774, 10126, 12774, 11081)
  sash(12822, 11101, 12822, 12011)
  sash(12870, 12021, 12870, 12960)
  sash(12919, 12970, 12919, 13890)
  sash(14300, 10086, 15050, 10086)
  sash(14310, 10134, 15060, 10134)
  sash(14319, 10182, 15064, 10182)
  plan('Partition head', 'ceiling', 12740, 10040, 15121, 10215, 2.4, CEILING + 0.01)
  plan('Partition head', 'ceiling', 12740, 10040, 12945, 13905, 2.4, CEILING + 0.01)
  plan('Kitchen pier', 'plaster', 12741, 13898, 12960, 14021, 0, CEILING + 0.01)
}

function halls({ T, room, plan, box, add, part, vase, group, m, lathe, spot, plant }) {
  room('Halls')
  // West: entrance hall with a lit niche on its end wall.
  plan('Hall south wall', 'plaster', 5700, 8371, 8830, 8581, 0, 2.95)
  plan('Hall north wall', 'plaster', 5700, 10111, 9021, 10321, 0, 2.95)
  plan('Hall end', 'plaster', 5700, 8371, 5900, 10321, 0, 2.95)
  for (let i = 0; i < 5; i++) plan('Hall oak panel', 'oak', 7800 + i * 246, 10096, 8043 + i * 246, 10112, 0.01, CEILING, { seed: 0.71 + i * 0.05 })
  plan('Console', 'walnut', 5905, 8800, 6260, 9900, 0.5, 0.78, { grain: 'z', r: 0.004 })
  vase('stoneware', X(6080), 0.78, Z(9100), 1.1)
  plant('Hall branch', X(6080), 1.1, Z(9100), [[0.2, 1, 0.1, 0.5, 0.006], [0.1, 1, -0.5, 0.45, 0.005]], { spread: 0.5, leaf: 0.06, density: 6 })
  picture(5902, 9350, 1.62, 0.62, 0.79, Math.PI / 2)
  // Oak lining around the west opening and the kitchen's south-east pier.
  plan('Pier lining', 'oak', 15066, 10112, 15925, 10142, 0, CEILING, { seed: 0.71 })
  // East: bedroom corridor, veneered with flush doors and a picture at the end.
  plan('Corridor south wall', 'plaster', 15715, 8740, 19100, 8925, 0, 2.95)
  plan('Corridor north wall', 'plaster', 15325, 10142, 19100, 10330, 0, 2.95)
  plan('Corridor end', 'plaster', 18960, 8700, 19150, 10330, 0, 2.95)
  for (let i = 0; i < 5; i++) {
    const a = 15925 + i * 606
    plan('Corridor panel', 'oak', a + 1.5, 10124, a + 604.5, 10143, 0.01, CEILING, { seed: 0.71 + i * 0.04 })
    plan('Corridor panel', 'oak', a + 1.5 - 200, 8924, a + 604.5 - 200, 8943, 0.01, CEILING, { seed: 0.31 + i * 0.04 })
  }
  part('lever', 'bronze', X(17060), 1.02, Z(8944), 0).rotation.y = Math.PI
  plan('Bookcase end panel', 'oak', 15236, 8941, 15725, 8960, 0, CEILING, { seed: 0.71 })
  picture(18956, 9540, 1.5, 0.72, 0.92, -Math.PI / 2)
  function picture(x, y, h, w, t, ry) {
    group('Picture', X(x), h, Z(y), ry, () => {
      for (const s of [-1, 1]) {
        box('Frame', 'walnut', (s * (w + 0.018)) / 2, 0, 0.018, 0.018, t + 0.036, 0.036, { r: 0.002 })
        box('Frame', 'walnut', 0, (s * (t + 0.018)) / 2, 0.018, w + 0.036, 0.018, 0.036, { r: 0.002, grain: 'x' })
      }
      add('Canvas', new T.PlaneGeometry(w, t), 'art', 0, 0, 0.026)
    })
  }
}

// Fourth-floor surroundings: tree canopy, distant ridges and a clear sky.
function outside(kit) {
  const { T, scene, room, m, rng, box } = kit
  room('Neighbourhood')
  box('Lawn', 'lawn', 0, -10.6, 0, 1100, 0.4, 1100)
  const cluster = [], normal = [], idx = [], v = new T.Vector3(), q = new T.Quaternion(), e = new T.Euler()
  for (let i = 0; i < 90; i++) {
    const c = new T.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize().multiplyScalar(0.55 * Math.cbrt(rng()))
    q.setFromEuler(e.set(rng() * 6.3, rng() * 6.3, rng() * 6.3))
    const o = cluster.length / 3
    for (const [a, b, d] of [[-0.075, 0, 0], [0, -0.032, 0.012], [0.075, 0, 0], [0, 0.032, 0.012]]) {
      v.set(a, b, d).applyQuaternion(q).add(c)
      cluster.push(v.x, v.y, v.z)
      v.set(0, 0, 1).applyQuaternion(q)
      normal.push(v.x, v.y, v.z)
    }
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3)
  }
  const leaves = new T.BufferGeometry()
  leaves.setAttribute('position', new T.Float32BufferAttribute(cluster, 3))
  leaves.setAttribute('normal', new T.Float32BufferAttribute(normal, 3))
  leaves.setIndex(idx)
  const trees = []
  for (let i = 0; i < 17; i++) trees.push([-30 + i * 3.6 + rng() * 2, 15 + 17 * rng(), 2.8 + 1.7 * rng(), -1.4 + 5 * rng()])
  for (let i = 0; i < 9; i++) trees.push([-14 + i * 4.2 + rng() * 2, -20 - 10 * rng(), 2.6 + 1.4 * rng(), -0.8 + 4.5 * rng()])
  trees.push([8.8, 19, 3.4, 1.7], [13, 26, 4.1, 0.7], [6.2, 22, 3.1, 2.1], [13, 16, 3.3, 1.3], [-2.1, 16.2, 3.5, 1.5])
  const per = 640, mesh = new T.InstancedMesh(leaves, m.foliage, trees.length * per), M = new T.Matrix4(), c = new T.Color(), s = new T.Vector3()
  mesh.name = 'Tree canopy'
  trees.forEach(([x, z, r, top], t) => {
    const hue = 0.2 + 0.06 * rng(), light = 0.12 + 0.05 * rng()
    const lobes = Array.from({ length: 11 }, () => [(rng() - 0.5) * 1.7, (rng() - 0.6) * 1.3, (rng() - 0.5) * 1.7, 0.34 + 0.3 * rng()])
    const fork = [x, top - r * 1.45, z]
    kit.rod('Trunk', 'walnut', [x - 0.22, -10.45, z + 0.11], fork, 0.22, 0.12)
    for (const [a, b, d] of lobes) {
      const elbow = [x + 0.65 * a * r, fork[1] + r * (0.18 + b * 0.4), z + 0.65 * d * r]
      kit.rod('Bough', 'walnut', fork, elbow, 0.069, 0.034)
      kit.rod('Branch', 'walnut', elbow, [x + a * r, top + (b - 0.8) * r, z + d * r], 0.034, 0.008)
    }
    for (let i = 0; i < per; i++) {
      v.set(rng() - 0.5, rng() - 0.45, rng() - 0.5).normalize()
      const [a, b, d, size] = lobes[i % lobes.length], k = r * size * (0.75 + 0.25 * rng())
      q.setFromEuler(e.set(rng() * 6.3, rng() * 6.3, 0))
      M.compose(new T.Vector3(x + a * r + v.x * k, top - r * 0.9 + b * r + v.y * k * 0.8, z + d * r + v.z * k), q, s.setScalar(0.62 + 0.45 * rng()))
      mesh.setMatrixAt(t * per + i, M)
      mesh.setColorAt(t * per + i, c.setHSL(hue + 0.02 * rng(), 0.4, light * (0.42 + 0.3 * rng())))
    }
  })
  mesh.instanceMatrix.needsUpdate = true
  scene.add(mesh)
  // Hazy ridgelines close the horizon on both sides.
  for (const [r, height, color, phase] of [[420, 40, 0x7f8a80, 0.4], [760, 78, 0xa9b3b4, 2.1], [1300, 140, 0xced6da, 4.4]]) {
    const ridge = new T.MeshPhysicalMaterial({ color, roughness: 1, specularIntensity: 0, side: T.DoubleSide })
    ridge.name = 'ridge'
    kit.sheet('Ridge', ridge, 2400, 6, (u, v) => {
      const a = u * Math.PI * 2, n = Math.sin(a * 5 + phase) + 0.6 * Math.sin(a * 11 + phase * 3) + 0.34 * Math.sin(a * 23 + phase * 5) + 0.12 * Math.sin(a * 61 + phase) + 0.06 * Math.sin(a * 143) + 0.035 * Math.sin(a * 311 + phase) + 0.02 * Math.sin(a * 733)
      const top = -10 + height * (0.42 + 0.23 * n), k = r * (1 + 0.16 * v)
      return [Math.cos(a) * k, -14 + (top + 14) * Math.sin((v * Math.PI) / 2), Math.sin(a) * k, 0, 0]
    })
  }

  // Low direct sunlight casts the balcony and sash shadows across the room.
  const w = 1024, h = 512, data = new Float32Array(w * h * 4)
  const el = (17 * Math.PI) / 180, az = (18 * Math.PI) / 180
  const dir = new T.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az))
  kit.sun = new T.DirectionalLight(0xffe1bc, 0)
  kit.sun.name = 'Afternoon sun'
  kit.sun.position.copy(dir)
  scene.add(kit.sun)
  const sunlight = new T.Color(0xfff6ee).toArray()
  const spread = 24
  // The irradiance of a cosine-power lobe along its axis is peak * 2π / (spread + 2).
  const peak = 1.6 * (spread + 2) / 2
  const zenith = [0.42, 0.61, 1.0], horizon = [1.14, 1.24, 1.41], ground = [0.24, 0.23, 0.2]
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const lat = ((j + 0.5) / h - 0.5) * Math.PI, lon = ((i + 0.5) / w - 0.5) * 2 * Math.PI
      const y = Math.sin(lat), x = Math.cos(lat) * Math.cos(lon), z = Math.cos(lat) * Math.sin(lon)
      const k = y >= 0 ? Math.pow(1 - y, 3.4) : Math.max(0, 1 + y * 9), d = Math.max(0, x * dir.x + y * dir.y + z * dir.z)
      const halo = 1.1 * Math.pow(d, 9) + 3.2 * Math.pow(d, 90)
      const sun = peak * Math.pow(d, spread)
      const base = y >= 0 ? zenith : ground
      for (let a = 0; a < 3; a++) {
        const sky = base[a] + (horizon[a] - base[a]) * k + halo * [0.91, 0.91, 0.95][a]
        data[4 * (j * w + i) + a] = 2.7 * sky + sun * sunlight[a]
      }
      data[4 * (j * w + i) + 3] = 1
    }
  const sky = new T.DataTexture(data, w, h, T.RGBAFormat, T.FloatType)
  sky.mapping = T.EquirectangularReflectionMapping
  sky.colorSpace = T.LinearSRGBColorSpace
  sky.needsUpdate = true
  scene.environment = sky
  scene.background = sky
  kit.glows.push([m.lantern, 1.5, 0.9])
}
