// Nomad · 荒原行者. Metres, Y up. The refinery walks along +X.
export const output = {
  size: [1920, 1080],
  spp: 16,
  denoise: 'oidn',
  duration: 15,
  fps: 24,
  render: { bounces: 6 },
  display: { toneMapping: 'aces', toneMappingExposure: 0.82 },
}
export const ui = { layout: 'bar', theme: 'dark', accent: '#f29a44' }
const views = {
  Ground: [[-19.4, 2.45, 30.4], [-1.37, 11.25, -0.5], 54],
  Bridge: [[25, 18, 23], [17.4, 17.86, 10], 44],
  Hydraulics: [[-22.35, 3.65, 20.2], [-17.8, 6.92, 13], 54],
  Aerial: [[-40, 40, 51], [0, 8, 0], 44],
  Salt: [[-15, 0.76, 22], [-13, 0.06, 19], 49],
}
const slider = (label, min, max, value, step, icon) => ({ type: 'number', label, min, max, default: value, step, icon })
export const controls = {
  view: { type: 'choice', label: 'View', camera: true, options: [...Object.keys(views), 'Flight'], default: 'Flight' },
  lift: { ...slider('Hoist', 0, 100, 78, 1), transition: { duration: 1.8, ease: 'inOutSine' } },
  sun: slider('Sun angle', 5, 65, 18, 1, 'sun'),
  dust: slider('Dust', 0, 3, 3, 0.05, 'wind'),
}
const { sin, cos, PI, hypot, floor, min, max, abs, sqrt } = Math,
  tau = 2 * PI
const signs = [-1, 1],
  clamp = (x) => min(1, max(0, x)),
  mix = (a, b, t) => a + (b - a) * t
const smooth = (x) => x * x * (3 - 2 * x)
const around = (n, f) => {
  for (let i = 0; i < n; i++) f(cos((i * tau) / n), sin((i * tau) / n), i)
}

// Periodic value noise so the same height field can drive both relief and normals.
function noise(x, y, n = 4096, m = n) {
  function hash(a, b) {
    let s = Math.imul(a & (n - 1), 374761393) + Math.imul(b & (m - 1), 668265263)
    s = Math.imul(s ^ (s >>> 13), 1274126177)
    return ((s ^ (s >>> 16)) >>> 0) / 4294967296
  }
  const i = floor(x),
    j = floor(y),
    u = smooth(x - i),
    v = smooth(y - j)
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v)
}
// The UV stores the fracture profile. World positions keep the grain scale in metres.
async function halite(load) {
  const scale = (id, frequency) => `
    <multiply name="${id}" type="vector2">
      <input name="in1" type="vector2" nodename="uv"/>
      <input name="in2" type="float" value="${frequency}"/>
    </multiply>`
  const grain = (id, frequency, amplitude, type) => `
    ${scale(id + '_uv', frequency)}
    <noise2d name="${id}" type="${type}">
      <input name="texcoord" type="vector2" nodename="${id}_uv"/>
      <input name="amplitude" type="float" value="${amplitude}"/>
    </noise2d>`
  const mineral = (id, frequency, amplitude) => `
    <multiply name="${id}_position" type="vector3">
      <input name="in1" type="vector3" nodename="point"/>
      <input name="in2" type="float" value="${frequency}"/>
    </multiply>
    <noise3d name="${id}" type="vector3">
      <input name="position" type="vector3" nodename="${id}_position"/>
      <input name="amplitude" type="float" value="${amplitude}"/>
    </noise3d>`
  const source = `<materialx version="1.39" colorspace="lin_rec709">
  <nodegraph name="NG_Salt">
    <texcoord name="section" type="vector2"/>
    <extract name="east" type="float"><input name="in" type="vector3" nodename="point"/><input name="index" type="integer" value="0"/></extract>
    <extract name="north" type="float"><input name="in" type="vector3" nodename="point"/><input name="index" type="integer" value="2"/></extract>
    <combine2 name="uv" type="vector2"><input name="in1" type="float" nodename="east"/><input name="in2" type="float" nodename="north"/></combine2>
    <extract name="gap" type="float">
      <input name="in" type="vector2" nodename="section"/>
      <input name="index" type="integer" value="0"/>
    </extract>
    <position name="point" type="vector3"/>
    ${grain('warp', 1.6, 0.19, 'vector2')}
    ${mineral('nodules', 54, 0.35)}
    ${mineral('crystals', 396, 0.52)}
    ${mineral('dust', 1618, 0.32)}
    <add name="powder" type="vector3">
      <input name="in1" type="vector3" nodename="crystals"/>
      <input name="in2" type="vector3" nodename="dust"/>
    </add>
    <add name="grains" type="vector3">
      <input name="in1" type="vector3" nodename="powder"/>
      <input name="in2" type="vector3" nodename="nodules"/>
    </add>
    <extract name="flecks" type="float">
      <input name="in" type="vector3" nodename="grains"/>
      <input name="index" type="integer" value="2"/>
    </extract>
    <multiply name="chips" type="float">
      <input name="in1" type="float" nodename="flecks"/>
      <input name="in2" type="float" value="0.026"/>
    </multiply>
    <add name="edge" type="float">
      <input name="in1" type="float" nodename="gap"/>
      <input name="in2" type="float" nodename="chips"/>
    </add>
    <smoothstep name="crust" type="float">
      <input name="in" type="float" nodename="edge"/>
      <input name="low" type="float" value="0.029"/>
      <input name="high" type="float" value="0.068"/>
    </smoothstep>
    <smoothstep name="interior" type="float">
      <input name="in" type="float" nodename="gap"/>
      <input name="low" type="float" value="0.056"/>
      <input name="high" type="float" value="0.164"/>
    </smoothstep>
    ${grain('ochre', 3.7, 0.38, 'float')}
    ${scale('shards', 9.6)}
    <add name="jagged" type="vector2">
      <input name="in1" type="vector2" nodename="shards"/>
      <input name="in2" type="vector2" nodename="warp"/>
    </add>
    <worleynoise2d name="splits" type="vector2">
      <input name="texcoord" type="vector2" nodename="jagged"/>
    </worleynoise2d>
    <dotproduct name="hairline" type="float">
      <input name="in1" type="vector2" nodename="splits"/>
      <input name="in2" type="vector2" value="-1,1"/>
    </dotproduct>
    <smoothstep name="etched" type="float">
      <input name="in" type="float" nodename="hairline"/>
      <input name="low" type="float" value="0.003"/>
      <input name="high" type="float" value="0.059"/>
    </smoothstep>
    <mix name="saltDust" type="float">
      <input name="bg" type="float" value="-0.225"/>
      <input name="fg" type="float" value="0.034"/>
      <input name="mix" type="float" nodename="etched"/>
    </mix>
    <add name="stain" type="float">
      <input name="in1" type="float" nodename="saltDust"/>
      <input name="in2" type="float" nodename="ochre"/>
    </add>
    <add name="mottle" type="float">
      <input name="in1" type="float" nodename="flecks"/>
      <input name="in2" type="float" nodename="stain"/>
    </add>
    <smoothstep name="purity" type="float">
      <input name="in" type="float" nodename="mottle"/>
      <input name="low" type="float" value="-0.51"/>
      <input name="high" type="float" value="0.32"/>
    </smoothstep>
    <mix name="pan" type="color3">
      <input name="bg" type="color3" value="0.344,0.215,0.168"/>
      <input name="fg" type="color3" value="0.995,0.86,0.77"/>
      <input name="mix" type="float" nodename="purity"/>
    </mix>
    <mix name="rim" type="color3">
      <input name="bg" type="color3" value="0.934,0.792,0.636"/>
      <input name="fg" type="color3" nodename="pan"/>
      <input name="mix" type="float" nodename="interior"/>
    </mix>
    <mix name="surface" type="color3">
      <input name="bg" type="color3" value="0.11,0.054,0.027"/>
      <input name="fg" type="color3" nodename="rim"/>
      <input name="mix" type="float" nodename="crust"/>
    </mix>
    <mix name="matte" type="float">
      <input name="bg" type="float" value="0.91"/>
      <input name="fg" type="float" value="0.41"/>
      <input name="mix" type="float" nodename="purity"/>
    </mix>
    <mix name="granularity" type="float">
      <input name="bg" type="float" value="1.28"/>
      <input name="fg" type="float" value="0.78"/>
      <input name="mix" type="float" nodename="interior"/>
    </mix>
    <add name="encoded" type="vector3">
      <input name="in1" type="vector3" nodename="grains"/>
      <input name="in2" type="vector3" value="0.5,0.5,1"/>
    </add>
    <normalmap name="relief" type="vector3">
      <input name="in" type="vector3" nodename="encoded"/>
      <input name="scale" type="float" nodename="granularity"/>
    </normalmap>
    <output name="color" type="color3" nodename="surface"/>
    <output name="roughness" type="float" nodename="matte"/>
    <output name="normal" type="vector3" nodename="relief"/>
  </nodegraph>
  <open_pbr_surface name="SR_Salt" type="surfaceshader">
    <input name="base_color" type="color3" nodegraph="NG_Salt" output="color"/>
    <input name="specular_roughness" type="float" nodegraph="NG_Salt" output="roughness"/>
    <input name="geometry_normal" type="vector3" nodegraph="NG_Salt" output="normal"/>
  </open_pbr_surface>
  <surfacematerial name="Salt" type="material">
    <input name="surfaceshader" type="surfaceshader" nodename="SR_Salt"/>
  </surfacematerial>
  </materialx>`
  return load.materialX({ source })
}

async function finishes(T, rng, progress) {
  const mat = (name, color, metalness = 0.5, roughness = 0.46, props = {}) =>
    new T.MeshStandardMaterial({ name, color, metalness, roughness, side: T.DoubleSide, vertexColors: true, ...props })
  function map(bytes, srgb = false) {
    const size = sqrt(bytes.length / 4)
    const t = new T.DataTexture(new Uint8Array(bytes.buffer), size, size)
    if (srgb) t.colorSpace = T.SRGBColorSpace
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.needsUpdate = true
    return t
  }
  // Shaft scoring follows the stroke. A separate fine, helical mould
  // impression runs around the flexible sleeve.
  function tooling(name, color, metal, rough, finish) {
    const n = 512,
      orm = new Uint8ClampedArray(n * n * 4),
      normals = orm.slice()
    for (let i = 0; i < n * n; i++) {
      const u = (i % n) / n,
        v = floor(i / n) / n
      const mottling = noise(16 * u, 16 * v, 16) - 0.5,
        grain = noise(512 * u, 512 * v, 512) - 0.5
      let dx = grain * 0.08,
        dy = 0.07 * (noise(256 * u, 256 * v, 256) - 0.5),
        k = 0.19 * mottling + 0.19 * grain
      if (finish === 'shaft') {
        const score = noise(256 * u, v * 4, 256, 4) - 0.5
        dx = 0.021 * score + 0.006 * grain
        dy *= 0.09
        k = 0.104 * score + 0.039 * grain + 0.041 * mottling + 0.079 * clamp((noise(64 * u, v * 2, 64, 2) - 0.82) * 9)
      } else if (finish === 'sleeve') {
        const braid = sin(tau * (95 * u + v * 6) + mottling)
        k += 0.058 * braid
        dx += 0.103 * braid
      }
      orm.set([255, 255 * (rough + k), 255, 255], i * 4)
      normals.set([128 + 127 * dx, 128 + 127 * dy, 255, 255], i * 4)
    }
    return mat(name, color, metal, 1, { normalMap: map(normals), roughnessMap: map(orm) })
  }
  async function coat(start, end, name, size, kind, enamel = [202, 85, 39]) {
    const foot = kind === 'foot',
      steel = kind === 'iron'
    const color = new Uint8ClampedArray(size * size * 4),
      orm = color.slice(),
      normal = color.slice(),
      height = new Float32Array(size * size)
    for (let y = 0, k = 0; y < size; y++) {
      if (y % 64 === 0) await progress?.(start + (end - start) * y / size, name)
      for (let x = 0; x < size; x++, k++) {
        const u = (x + 0.5) / size,
          v = (y + 0.5) / size,
          p = k * 4
        const cloud = noise(u * 8, v * 8, 8),
          scale = noise(u * 32, v * 32, 32),
          pit = noise(u * 128, v * 128, 128),
          grain = rng()
        const wear = cloud * 0.188 + scale * 0.31 + pit * 0.27 + noise(u * 512, v * 512, 512) * 0.17 + grain * 0.062
        let r, g, b, h, metal, rough
        const edge = min(u, v, 1 - u, 1 - v)
        const seam = clamp(1 - edge * 19),
          scar = clamp(1 - edge * 135)
        const flow =
          noise(u * 128 + cloud * 0.45, v * 3, 128, 4) * 0.53 +
          noise(u * 512, v * 8, 512, 8) * 0.22 +
          noise(u * 32, v * 2, 32, 2) * 0.25
        const oil = clamp((flow - 0.57) * 5.6) * clamp(1.4 * v + seam * 0.9 - 0.25)
        const chip = wear + 0.195 * seam + 0.22 * scar + 0.082 * oil
        const bare = steel ? 1 : clamp((chip - 0.605) * 110),
          rust = clamp((chip - 0.567) * 38)
        const patina = 0.71 + 0.36 * cloud + 0.23 * pit - 0.45 * oil,
          iron = 47 + 33 * pit + grain * 36 + 73 * scar + 18 * cloud - 24 * oil
        r = mix(mix(enamel[0], 113, rust) * patina, iron, bare)
        g = mix(mix(enamel[1], 48, rust) * patina, iron * 0.88, bare)
        b = mix(mix(enamel[2], 18, rust) * patina, iron * 0.8, bare)
        metal = mix(0.07, 0.59, bare)
        rough = 0.48 + 0.16 * scale + 0.24 * rust - 0.23 * oil - 0.14 * bare
        h = wear * 0.69 + grain * 0.071 - 0.29 * bare - 0.08 * rust - 0.13 * oil
        if (foot) {
          const crust = clamp((0.206 - v + 0.68 * (wear - 0.5)) * 21)
          r = mix(r, 235 * patina, crust)
          g = mix(g, 209 * patina, crust)
          b = mix(b, 186 * patina, crust)
          metal *= 1 - crust
          rough += 0.37 * crust
          h += crust * (0.3 + pit * 0.7 + grain * 0.6)
        }
        height[k] = h
        color.set([r, g, b, 255], p)
        orm.set([255, rough * 255, metal * 255, 255], p)
      }
    }
    for (let i = 0; i < height.length; i++) {
      const dx = height[((i + size - 1) % size) + floor(i / size) * size] - height[((i + 1) % size) + floor(i / size) * size]
      const dy = height[(i - size + height.length) % height.length] - height[(i + size) % height.length]
      const f = 127 / hypot(dx, dy, 1)
      normal.set([128 + f * dx, 128 + f * dy, 128 + f, 255], i * 4)
    }
    const packed = map(orm)
    return mat(name, 0xffffff, 1, 1, {
      map: map(color, true),
      roughnessMap: packed,
      metalnessMap: packed,
      normalMap: map(normal),
    })
  }
  function sandstone() {
    const n = 512,
      bytes = new Uint8ClampedArray(n * n * 4)
    for (let i = 0; i < n * n; i++) {
      const u = (i % n) / n,
        v = floor(i / n) / n
      const z = v + noise(4 * u, v * 4, 4) * 0.017 + noise(u * 32, v * 32, 32) * 0.003
      const strata = noise(4 * u, z * 64, 4, 64),
        fins = noise(64 * u, z * 8, 64, 8)
      const vein = noise(8 * u, z * 256, 8, 256)
      const grit = noise(256 * u, z * 256, 256)
      const k = 0.62 + 0.14 * strata + 0.129 * fins + 0.11 * vein + 0.14 * grit
      bytes.set([185 * k, 111 * k + 17 * strata, 97 * k + 13 * strata, 255], i * 4)
    }
    return mat('Bedded sandstone', 0xffffff, 0, 0.94, { map: map(bytes, true) })
  }
  await progress?.(0, 'Eroding sandstone')
  return {
    cliff: sandstone(),
    red: await coat(0.06, 0.17, 'Oxide enamel', 768, 'red'),
    boot: await coat(0.17, 0.22, 'Salt line', 512, 'foot'),
    iron: await coat(0.22, 0.39, 'Mill scale', 1024, 'iron'),
    chalk: await coat(0.39, 0.43, 'Chalk enamel', 512, 'truck', [216, 207, 186]),
    lake: mat('Halite', 0xf2d6bc, 0, 0.76),
    dark: mat('Gunmetal', 0x413937, 0.72),
    black: mat('Rubber', 0x211f20, 0.07, 0.69),
    brass: mat('Safety yellow', 0xffae19, 0.42, 0.32),
    steel: tooling('Galvanized', 0xbfb7a8, 0.84, 0.34, 'zinc'),
    chrome: tooling('Ram', 0xe2e7ed, 0.96, 0.155, 'shaft'),
    hose: tooling('Pressure sleeve', 0x292420, 0.11, 0.5, 'sleeve'),
    white: mat('Bone', 0xe7e0d7, 0.28),
    blue: mat('Scrap', 0x496071, 0.6),
    rock: mat('Sandstone', 0xb77560, 0.02, 0.97),
    glass: new T.MeshPhysicalMaterial({
      name: 'Bridge glass',
      color: 0x659eaf,
      metalness: 0.075,
      roughness: 0.012,
      transmission: 0.98,
      side: T.DoubleSide,
    }),
    lamp: mat('Work light', 0xffdfae, 0, 0.28, { emissive: 0xffd692, emissiveIntensity: 8 }),
  }
}

// Bake static pieces together per finish. Moving joints retain local pivots.
function workshop(T, rng) {
  const batches = new Map(),
    shapes = new Map(),
    up = new T.Vector3(0, 1, 0)
  const vec = (p) => new T.Vector3(...p)
  function group(parent, name, x = 0, y = 0, z = 0) {
    const g = new T.Group()
    g.position.set(x, y, z)
    g.name = name
    parent.add(g)
    batches.set(g, new Map())
    return g
  }
  // Fit a square patch to the physical face. Narrow returns crop the coating
  // instead of squeezing the whole sheet onto the thickness of the metal.
  function patch(u, v, w, h) {
    const span = min(3.6, max(0.54, w, h))
    return [0.5 + ((u - 0.5) * w) / span, 0.5 + ((v - 0.5) * h) / span]
  }
  function metalUV(geometry, scale) {
    const { uv, normal } = geometry.attributes
    const [w, h, d] = scale
    if (geometry === cube)
      return (_, i) => patch(uv.getX(i), uv.getY(i), abs(normal.getX(i)) > 0.5 ? d : w, abs(normal.getY(i)) > 0.5 ? d : h)
    if (geometry.type === 'CylinderGeometry') {
      const taper = geometry.parameters.radiusTop
      const circumference = PI * w * (1 + taper)
      const turns = max(1, Math.round(circumference / min(2.7, max(1.1, h))))
      const span = circumference / turns
      const rows = h / span
      return (_, i) => {
        const u = uv.getX(i),
          v = uv.getY(i)
        if (abs(normal.getY(i)) > 0.9) return patch(u, v, 2 * w, 2 * w)
        return [u * turns, rows > 0.74 && rows < 1.4 ? v : 0.5 + (v - 0.5) * rows]
      }
    }
    if (geometry.type === 'TubeGeometry' || geometry.type === 'TorusGeometry') {
      const params = geometry.parameters
      const length = params.path ? params.path.getLength() : tau * params.radius
      const width = tau * (params.tube ?? params.radius)
      return (_, i) => patch(uv.getX(i), uv.getY(i), length, width)
    }
  }
  function add(parent, m, g, p, q, scale, tint = 0.76 + 0.32 * rng(), uv = null) {
    const batch = batches.get(parent)
    if (!batch.has(m)) batch.set(m, { positions: [], normals: [], uvs: [], colors: [], indices: [] })
    const { positions, normals, uvs, colors, indices } = batch.get(m)
    const base = positions.length / 3,
      { position, normal, uv: tex } = g.attributes
    const matrix = new T.Matrix4().compose(vec(p), q, vec(scale)),
      nm = new T.Matrix3().getNormalMatrix(matrix),
      v = new T.Vector3()
    const flip = rng() > 0.5 && !uv
    if (!uv && (m.map || m.normalMap)) uv = metalUV(g, scale)
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i)
      const [u, w] = uv ? uv(v, i) : [tex.getX(i), tex.getY(i)]
      v.applyMatrix4(matrix)
      positions.push(v.x, v.y, v.z)
      v.fromBufferAttribute(normal, i).applyNormalMatrix(nm)
      normals.push(v.x, v.y, v.z)
      uvs.push(flip ? 1 - u : u, w)
      colors.push(tint, tint, tint)
    }
    for (let i = 0; i < (g.index?.count ?? position.count); i++) indices.push(base + (g.index ? g.index.getX(i) : i))
  }
  function build() {
    for (const [parent, batch] of batches)
      for (const [material, b] of batch) {
        const g = new T.BufferGeometry()
        for (const [name, data, size] of [
          ['position', b.positions, 3],
          ['normal', b.normals, 3],
          ['uv', b.uvs, 2],
          ['color', b.colors, 3],
        ])
          g.setAttribute(name, new T.Float32BufferAttribute(data, size))
        g.setIndex(b.indices)
        const mesh = new T.Mesh(g, material)
        mesh.name = material.name
        parent.add(mesh)
      }
    batches.clear()
  }
  const cube = new T.BoxGeometry()
  const rot = (x = 0, y = 0, z = 0) => new T.Quaternion().setFromEuler(new T.Euler(x, y, z))
  function box(g, m, x, y, z, w, h, d, rx, ry, rz, k) {
    add(g, m, cube, [x, y, z], rot(rx, ry, rz), [w, h, d], k)
  }
  function pane(g, m, x, z, width, flare, yaw) {
    const geometry = new T.BoxGeometry(width, 3, 0.036)
    const p = geometry.attributes.position
    for (let i = 0; i < p.count; i++) {
      const h = p.getY(i)
      p.setX(i, p.getX(i) * (1 + (2 * h * flare) / (3 * width)))
      p.setZ(i, p.getZ(i) + h * 0.153)
    }
    geometry.computeVertexNormals()
    add(g, m, geometry, [x, 17.6, z], rot(0, yaw), [1, 1, 1])
  }
  function link(g, m, a, b, r, n = 10, taper = 1) {
    const line = vec(b).sub(vec(a)),
      length = line.length()
    const key = n + ':' + taper
    if (!shapes.has(key)) shapes.set(key, new T.CylinderGeometry(taper, 1, 1, n))
    add(
      g,
      m,
      shapes.get(key),
      vec(a).lerp(vec(b), 0.5).toArray(),
      new T.Quaternion().setFromUnitVectors(up, line.normalize()),
      [r, length, r]
    )
  }
  function beam(g, m, a, b, w, d = w) {
    const line = vec(b).sub(vec(a)),
      length = line.length()
    add(g, m, cube, vec(a).lerp(vec(b), 0.5).toArray(), new T.Quaternion().setFromUnitVectors(up, line.normalize()), [
      w,
      length,
      d,
    ])
  }
  function drum(g, m, x, y, z, r, h, n = 24, taper = 1) {
    link(g, m, [x, y - h / 2, z], [x, y + h / 2, z], r, n, taper)
  }
  function pin(g, m, x, y, z, r, d, n = 24) {
    link(g, m, [x, y, z - d / 2], [x, y, z + d / 2], r, n)
  }
  function pipe(g, m, points, r, n = 8) {
    const path = new T.CatmullRomCurve3(points.map(vec))
    add(g, m, new T.TubeGeometry(path, points.length * 4, r, n), [0, 0, 0], rot(), [1, 1, 1])
  }
  function ring(g, m, x, y, z, r, t, rx = 0, ry = 0, n = 28) {
    add(g, m, new T.TorusGeometry(r, t, 7, n), [x, y, z], rot(rx, ry), [1, 1, 1])
  }
  function plate(g, m, outline, z, d, bevel = 0.036) {
    const s = new T.Shape(outline.map((p) => new T.Vector2(...p)))
    const geom = new T.ExtrudeGeometry(s, { depth: d, bevelSegments: 1, bevelThickness: bevel, bevelSize: bevel })
    geom.computeBoundingBox()
    const { min: a, max: b } = geom.boundingBox
    const normals = geom.attributes.normal
    const size = b.clone().sub(a)
    add(g, m, geom, [0, 0, z - d / 2], rot(), [1, 1, 1], undefined, (v, i) => {
      // Side walls and bevels need their own plane. The caps retain X/Y.
      const nx = abs(normals.getX(i)),
        ny = abs(normals.getY(i)),
        nz = abs(normals.getZ(i))
      const u = nx > max(ny, nz) ? 'z' : 'x',
        w = ny > nz && ny >= nx ? 'z' : 'y'
      return patch((v[u] - a[u]) / size[u], (v[w] - a[w]) / size[w], size[u], size[w])
    })
  }
  return { group, box, pane, link, beam, drum, pin, ring, pipe, plate, build, add, rot }
}

function runningGear(W, M, scene, s, f, index) {
  const { group, box, beam, link, pin, drum, pipe, ring, plate } = W
  const hipX = (s < 0 && f < 0 ? 7.6 : 12) * s,
    z = 12.6 * f,
    reach = s < 0 && f > 0 ? 4.59 : 3.85
  const label = (s > 0 ? 'Bow' : 'Stern') + (f > 0 ? ' port' : ' starboard')
  const foot = group(scene, label + ' · shoe'),
    rod = group(scene, label + ' · piston'),
    barrel = group(scene, label + ' · cylinder'),
    arm = group(scene, label + ' · rocker')
  function boss(g, x, y, z, r, depth) {
    pin(g, M.dark, x, y, z, r, depth, 32)
    for (const side of signs) {
      const Z = z + (side * depth) / 2
      for (const [k, d, m] of [
        [1, 0.06, M.iron],
        [0.86, 0.13, M.red],
        [0.73, 0.17, M.dark],
        [0.5, 0.21, M.iron],
        [0.36, 0.24, M.iron],
      ])
        pin(g, m, x, y, Z + side * d, r * k, 0.12, 32)
      ring(g, M.steel, x, y, Z + side * 0.245, r * 0.51, 0.023)
      ring(g, M.iron, x, y, Z + side * 0.32, r * 0.325, 0.026)
      for (const k of signs) {
        pin(g, M.dark, x + k * r * 0.19, y, Z + side * 0.322, 0.082, 0.06, 6)
        pin(g, M.steel, x, y + k * r * 0.19, Z + side * 0.322, 0.071, 0.079, 6)
      }
      around(12, (u, v) => pin(g, M.steel, x + u * r * 0.64, y + v * r * 0.64, Z + side * 0.24, r * 0.068, 0.105, 6))
    }
  }
  // Two bolted skirts around a circular thrust bearing.
  drum(foot, M.boot, 0, 0.19, 0, 3.04, 0.38, 16)
  drum(foot, M.boot, 0, 0.65, 0, 3.13, 1.24, 16, 0.867)
  drum(foot, M.iron, 0, 1.29, 0, 2.68, 0.19, 16, 0.86)
  drum(foot, M.red, 0, 1.63, 0, 2.19, 0.59, 16, 0.9)
  around(16, (u, v, i) => {
    const a = PI / 2 - (i * tau) / 16
    box(foot, i % 4 ? M.boot : M.iron, u * 2.9, 0.67, v * 2.9, 0.135, 1.23, 0.17, -0.31, a)
    box(foot, M.boot, u * 2.917, 0.685, v * 2.917, 1.036, 1.219, 0.085, -0.31, a)
    for (const dy of [0.27, 1.14])
      link(
        foot,
        M.iron,
        [u * (3.07 - 0.33 * dy), dy, v * (3.07 - 0.33 * dy)],
        [u * (3.19 - 0.33 * dy), dy, v * (3.19 - 0.33 * dy)],
        0.068,
        6
      )
    box(foot, M.dark, u * 3.03, 0.19, v * 3.03, 0.62, 0.17, 0.115, 0, a)
    for (const r of [1.94, 2.51]) drum(foot, M.steel, r * u, r > 2 ? 1.36 : 1.96, r * v, 0.073, 0.115, 6)
    if (i % 2 === 0) ring(foot, M.iron, u * 2.51, 1.46, v * 2.51, 0.134, 0.054, 0, a, 14)
  })
  for (const side of signs) {
    plate(
      foot,
      M.iron,
      [
        [-1.68, 1.8],
        [-0.64, 2.99],
        [0.66, 2.99],
        [1.55, 1.8],
      ],
      side * 1.01,
      0.42
    )
    for (const c of signs) beam(foot, M.red, [1.61 * c, 1.86, side * 1.04], [0.49 * c, 3.11, side * 1.04], 0.22, 0.54)
  }
  const axle = 2.66
  boss(foot, 0, axle, 0, 0.67, 2.52)
  drum(rod, M.dark, 0, 0.83, 0, 1.01, 1.46)
  drum(rod, M.red, 0, 1.38, 0, 1.2, 1.22, 12, 0.86)
  drum(rod, M.iron, 0, 2.06, 0, 0.86, 0.26)
  drum(rod, M.chrome, 0, 4.59, 0, 0.63, 5.1, 48)
  for (const side of signs) {
    plate(
      rod,
      M.red,
      [
        [-1, 0.18],
        [-1.05, 1.41],
        [-0.84, 2.08],
        [0.84, 2.08],
        [1.05, 1.41],
        [0.95, 0.18],
        [0.47, -0.27],
        [-0.54, -0.27],
      ],
      side * 0.83,
      0.21
    )
    for (const x of [-0.81, 0, 0.81]) pin(rod, M.steel, x, 1.79, side * 0.98, 0.079, 0.125, 6)
  }
  // The rod slides into the gland. The outboard clevis carries the lateral load.
  drum(barrel, M.dark, 0, -2.25, 0, 1.01, 4.51, 32)
  drum(barrel, M.red, 0, -3.52, 0, 1.08, 2.24, 32)
  for (const y of [-4.78, -4.56, -3.08, -2.46, -1.1]) {
    drum(barrel, M.iron, 0, y, 0, 1.117, 0.137, 32)
    ring(barrel, M.steel, 0, y + 0.067, 0, 1.108, 0.028, PI / 2)
  }
  drum(barrel, M.black, 0, -4.89, 0, 0.82, 0.17)
  around(18, (u, v) => {
    drum(barrel, M.steel, u * 0.97, -4.89, v * 0.97, 0.06, 0.13, 6)
    drum(barrel, M.dark, u * 1.09, -3.12, v * 1.09, 0.044, 0.19, 6)
  })
  const shield = [
    [-1.53, -0.96],
    [-0.92, 0.72],
    [-0.47, 1.19],
    [0.73, 1.19],
    [1.64, 0.21],
    [1.66, -3.45],
    [1.3, -4.3],
    [0.89, -4.34],
    [0.79, -1.67],
    [0.47, -1.38],
    [-0.62, -1.38],
    [-0.97, -1.92],
    [-1.03, -3.39],
    [-1.54, -3.39],
  ]
  for (const side of signs) {
    const Z = side * 1.19
    plate(barrel, M.iron, shield, Z, 0.34)
    plate(barrel, M.red, shield, side * 1.43, 0.13)
    // Continuous weld beads follow the exposed armour returns.
    for (let j = 1; j < shield.length; j++) {
      const [x, y] = shield[j - 1],
        [X, Y] = shield[j]
      link(barrel, M.iron, [x, y, 1.51 * side], [X, Y, 1.51 * side], 0.032, 6)
    }
    for (const [x, y] of shield) pin(barrel, M.dark, x * 0.92, y * 0.95, side * 1.56, 0.069, 0.1, 6)
    for (const X of signs) {
      box(barrel, M.red, 1.35 * X, -2.42, side * 0.6, 0.38, 3.5, 1.05)
      box(barrel, M.iron, 1.29 * X, -4.64, side * 0.55, 0.39, 0.87, 0.91)
      for (const y of [-4.98, -4.27, -3.97, -0.86])
        link(barrel, M.steel, [1.42 * X, y, side * 0.77], [1.64 * X, y, side * 0.77], 0.075, 6)
    }
    // Paired supply hoses and compression fittings
    for (let i = 0; i < 2; i++) {
      const X = side * (1.12 + 0.27 * i)
      pipe(
        barrel,
        M.hose,
        [
          [X, -1.1, 1.14],
          [X, -1.65, 1.33],
          [X, -3, 1.29],
          [X, -4.8, 1.12],
          [X, -5.31, 0.77],
          [X * 0.68, -5.08, 0.35],
          [X * 0.68, -4.36, 0.35],
        ],
        0.105
      )
      for (const y of [-3.22, -2.25, -1.47]) drum(barrel, M.iron, X, y, 1.29, 0.141, 0.16, 8)
    }
  }
  boss(barrel, 0, 0, 0, 0.812, 3.18)
  const hose = group(scene, label + ' · pressure lines')
  // The flexible section spans the changing distance between the two collars.
  for (let j = 0; j < 2; j++) {
    const X = s * (1.21 + 0.253 * j),
      Z = f * 1.38
    pipe(
      hose,
      M.hose,
      [
        [s * 0.95, 0.92, Z * 0.52],
        [X, 1.48, Z],
        [X, 2.83, Z * 1.13],
        [X, 5.23, Z * 1.14],
        [X, 6.88, Z * 1.09],
        [X * 0.79, 7.96, Z * 0.87],
      ],
      0.112
    )
    for (const [a, b] of [
      [
        [s * 0.77, 0.88, Z * 0.55],
        [s * 1.02, 1.09, Z * 0.68],
      ],
      [
        [X * 0.81, 7.81, Z * 0.9],
        [X * 0.76, 8.04, Z * 0.79],
      ],
    ]) {
      link(hose, M.iron, a, b, 0.182, 8)
      link(hose, M.steel, a, [a[0] * 0.8 + b[0] * 0.2, a[1] * 0.8 + b[1] * 0.2, a[2] * 0.8 + b[2] * 0.2], 0.192, 12)
    }
    for (const h of [1.56, 1.83, 2.03, 4.4, 4.62, 6.78, 7.18]) {
      drum(
        hose,
        h === 1.83 || h === 4.4 ? M.steel : M.iron,
        X,
        h,
        Z * (h < 2.1 ? 1.048 : h > 6 ? 1.08 : 1.136),
        0.147,
        0.121,
        10
      )
    }
  }
  for (const k of signs) {
    const Z = k * 1.37
    plate(
      barrel,
      M.red,
      [
        [s * 0.24, 0.89],
        [s * 1.45, 0.57],
        [s * 1.93, -0.73],
        [s * 1.95, -3.17],
        [s * 1.46, -3.36],
        [s * 0.85, -1.61],
      ],
      Z,
      0.29
    )
    plate(
      barrel,
      M.red,
      [
        [s * 1.25, -3.58],
        [s * 1.94, -3.44],
        [s * 1.87, -6.4],
        [s * 1.42, -6.73],
        [s * 1.13, -5.36],
      ],
      Z * 0.72,
      0.28
    )
    for (const h of [-3.71, -4.85, -6.25]) pin(barrel, M.iron, s * 1.67, h, Z * 0.72 + k * 0.18, 0.072, 0.096, 6)
    beam(barrel, M.iron, [s * 1.46, -1.57, Z * 0.69], [s * 1.46, -6.52, Z * 0.69], 0.19, 0.31)
    beam(rod, M.iron, [s * 1.22, 0.87, Z * 0.43], [s * 1.22, 4.44, Z * 0.43], 0.23)
    drum(rod, M.chrome, s * 1.22, 3.6, Z * 0.43, 0.181, 3.45)
  }
  const end = reach * s
  for (const side of signs) {
    const profile = [
      [-0.44, 1.09],
      [0.55, 1.32],
      [reach + 0.12, 0.8],
      [reach + 0.16, -0.73],
      [0.18, -1.31],
      [-0.78, -0.83],
    ].map(([x, y]) => [s * x, y])
    plate(arm, M.iron, profile, side * 0.77, 0.44)
    plate(arm, M.red, profile, side * 1.05, 0.067)
    for (let j = 0; j < 5; j++)
      for (const h of signs) pin(arm, M.dark, s * (1.46 + j * 0.39), h * (0.99 - j * 0.055), side * 1.157, 0.076, 0.09, 6)
  }
  box(arm, M.dark, end / 2, 0, 0, reach, 1.53, 1.63)
  for (let i = 0; i < 3; i++)
    pipe(
      arm,
      M.black,
      [
        [0, -0.3, i * 0.38],
        [s * 0.5, -1.55, i * 0.38],
        [s * 2, -1.81 - i * 0.17, i * 0.38],
        [end, -0.32, i * 0.38],
      ],
      0.09
    )
  boss(arm, 0, 0, 0, 1.48, 2.78)
  return (t, advance, heave) => {
    // One foot at a time. The other three stay planted in world space.
    const step = clamp(t * 4 - index)
    const x = s * (f > 0 ? (s < 0 ? 18.55 : 17.3) : s < 0 ? 10.8 : 19) + 4 * smooth(step),
      y = 1.52 * sin(step * PI) ** 2
    const angle = s * (0.064 + 0.21 * y + 0.075 * sin(t * tau))
    arm.position.set(hipX + advance, 11.55 + heave, z)
    arm.rotation.z = angle
    barrel.position.set(arm.position.x + end * cos(angle), arm.position.y + end * sin(angle), z)
    foot.position.set(x, y, z)
    rod.position.set(x, y + axle, z)
    hose.position.copy(rod.position)
    hose.scale.y = rod.position.distanceTo(barrel.position) / 9.24
    hose.rotation.z = rod.rotation.z = barrel.rotation.z = -Math.atan2(barrel.position.x - x, barrel.position.y - y - axle)
  }
}
function sky(T, scene) {
  const pixels = new Float32Array(256 * 128 * 4)
  for (let j = 0; j < 128; j++)
    for (let i = 0; i < 256; i++) {
      const y = sin(PI * (j / 128 - 0.5)),
        t = Math.exp(-max(y, 0) * 4)
      pixels.set([0.028 + 0.67 * t, 0.349 + 0.74 * t, 0.54 + 0.59 * t, 1], (j * 256 + i) * 4)
    }
  const env = new T.DataTexture(pixels, 256, 128, T.RGBAFormat, T.FloatType)
  env.mapping = T.EquirectangularReflectionMapping
  env.needsUpdate = true
  scene.environment = scene.background = env
  scene.environmentIntensity = 0.732
  scene.userData.mutracerVolumes = [
    {
      bounds: { min: [-420, -3, -420], max: [420, 130, 420] },
      color: [0.96, 0.79, 0.65],
      density: 0,
      anisotropy: 0.08,
      baseHeight: 0,
      heightFalloff: 0.033,
    },
    {
      bounds: { min: [-220, -2, -245], max: [240, 15, -25] },
      color: [1, 0.77, 0.56],
      density: 0,
      baseHeight: 0,
      heightFalloff: 0.34,
      noise: { size: [24, 4, 14], coverage: 0.44, softness: 0.32, warp: 0.31, octaves: 3 },
    },
    {
      bounds: { min: [48, -3, -120], max: [247, 14, 70] },
      density: 0,
      color: [1, 0.736, 0.55],
      anisotropy: 0.14,
      baseHeight: 0,
      heightFalloff: 0.48,
      edgeFade: 0.13,
      noise: { size: [34, 5.5, 22], coverage: 0.61, softness: 0.35, warp: 0.36, octaves: 3 },
    },
  ]
  const sun = new T.DirectionalLight(new T.Color(1, 0.742, 0.599), 8.91)
  sun.name = 'Sun'
  scene.add(sun)
}
const rigs = new WeakMap()
export async function setup({ THREE: T, rng, load, progress }) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(52, 16 / 9, 0.05, 1500)
  const W = workshop(T, rng),
    M = await finishes(T, rng, progress)
  await progress?.(0.46, 'Preparing salt flats')
  M.lake.userData.mutracerMaterialX = await halite(load)
  sky(T, scene)
  await progress?.(0.49, 'Shaping terrain')
  await terrain(T, W, M, scene, rng, progress)
  const body = W.group(scene, 'Recovery works')
  await progress?.(0.8, 'Building refinery')
  refinery(W, M, body, rng)
  pickup(W, M, scene)
  await progress?.(0.84, 'Assembling lifts')
  const lifts = [recovery(W, M, scene, body, rng, -6.14, 6, 1), recovery(W, M, scene, body, rng, 9.7, -0.54, 0.79)]
  await progress?.(0.88, 'Fitting running gear')
  const legs = [
    [-1, 1],
    [1, -1],
    [-1, -1],
    [1, 1],
  ].map(([s, f], i) => runningGear(W, M, scene, s, f, i))
  await progress?.(0.92, 'Joining machinery')
  W.build()
  rigs.set(scene, (t, state) => {
    const u = clamp(t / output.duration),
      advance = 4 * smooth(u),
      heave = 0.12 * sin(u * 4 * PI)
    body.position.set(advance, heave, 0)
    for (const lift of lifts) lift(state.lift, advance, heave)
    for (const pose of legs) pose(u, advance, heave)
  })
  await progress?.(1, 'Machinery ready')
  return { scene, camera }
}
// Position, gimbal target, bank in degrees. One continuous cubic B-spline.
const path = [
  [-33, 0.44, 26, -22, 1.45, 10, 0],
  [-26, 0.56, 22, -18, 1.45, 11, 0],
  [-18, 0.92, 18.4, -14, 1.64, 11, -2],
  [-10, 1.6, 18, -6, 2.5, 4, -3],
  [-1, 3.8, 19, 2, 7, 4, -1],
  [9, 8.5, 20, 13, 13.8, 7, 1],
  [18, 14, 23, 18, 17.6, 8, 3],
  [24, 18, 29, 15, 15, 5, 4],
  [26, 17.5, 39, 7, 10.7, 1, 2],
  [27, 15, 42, 5, 11, 0, 0.6],
  [30, 12.5, 40, 5, 12.25, 0, 0],
  [34, 10, 38, 5, 11.95, 0, 0],
  [38, 8, 36, 5, 11.95, 0, 0],
]
function flight(t) {
  const segments = path.length - 3
  const k = segments * clamp(t / output.duration)
  const i = Math.min(segments - 1, Math.floor(k)),
    u = k - i,
    v = 1 - u
  const weights = [v ** 3, 4 - 6 * u * u + 3 * u ** 3, 4 - 6 * v * v + 3 * v ** 3, u ** 3]
  return path[i].map((_, j) => weights.reduce((sum, w, n) => sum + w * path[i + n][j], 0) / 6)
}
export function frame({ scene, camera, t = 0, state }) {
  const fixed = Object.values(views)[state.view]
  if (fixed) {
    const [eye, aim, fov] = fixed
    camera.position.set(...eye)
    camera.lookAt(...aim)
    camera.fov = fov
  } else {
    const [x, y, z, tx, ty, tz, bank] = flight(t)
    camera.position.set(x, y, z)
    camera.lookAt(tx, ty, tz)
    camera.rotateZ((bank * PI) / 180)
    camera.fov = 53.5
  }
  camera.updateProjectionMatrix()
  const sun = scene.getObjectByName('Sun')
  sun.position.set(-0.99, Math.tan((state.sun * PI) / 180), 0.125)
  const [haze, wind, plume] = scene.userData.mutracerVolumes
  haze.density = 0.0045 * state.dust
  plume.density = 0.024 * state.dust
  wind.density = 0.058 * state.dust
  rigs.get(scene)(t, state)
}

function refinery(W, M, g, rng) {
  const { box, link, beam, drum, pin, pipe, ring } = W
  function rail(a, b) {
    const [x, y, z] = a,
      [X, Y, Z] = b,
      n = Math.ceil(hypot(X - x, Z - z) / 1.52)
    for (const h of [0.54, 1.04]) link(g, M.brass, [x, y + h, z], [X, Y + h, Z], 0.035, 7)
    for (let j = 0; j <= n; j++) {
      const u = j / n
      drum(g, M.brass, mix(x, X, u), mix(y, Y, u) + 0.5, mix(z, Z, u), 0.044, 1.11, 7)
    }
  }
  function catwalk(x, y, z, w, d, back = false) {
    box(g, M.dark, x, y - 0.14, z, w, 0.26, d)
    box(g, M.brass, x, y, z + d / 2, w, 0.15, 0.08)
    rail([x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2])
    for (const s of signs) rail([x + (s * w) / 2, y, z - d / 2], [x + (s * w) / 2, y, z + d / 2])
    if (back) rail([x - w / 2, y, z - d / 2], [x + w / 2, y, z - d / 2])
    for (let X = x - w / 2 + 0.1; X < x + w / 2; X += 1.3) {
      box(g, M.iron, X, y - 0.29, z, 0.12, 0.17, d)
      beam(g, M.iron, [X, y - 1.28, z - d / 2], [X, y - 0.3, z + d / 2], 0.094)
    }
  }
  // Box girder grid under the processing deck.
  box(g, M.dark, -0.8, 11.67, 0, 32, 1.55, 20)
  for (const s of signs) {
    for (let i = -5; i < 5; i++) {
      const x = i * 2.35
      box(g, M.red, x + 1.17, 11.49, s * 10.42, 2.31, 1.18, 1.45)
      for (const y of [10.98, 11.94]) box(g, M.dark, x + 1.17, y, s * 11.17, 2.35, 0.098, 0.137)
      beam(g, M.iron, [x, 11.94, s * 11.19], [x + 0.65, 10.98, s * 11.19], 0.131)
      for (let j = 0; j < 3; j++) pin(g, M.iron, x + 0.18, 11.12 + 0.27 * j, s * 11.17, 0.064, 0.11, 6)
    }
    for (const x of [s < 0 ? -7.6 : -12, 12]) box(g, M.dark, x, 11.46, s * 10.55, 3.47, 2.46, 3.86)
  }
  for (let i = -5; i <= 4; i++) {
    const x = i * 3
    for (const h of [10.01, 10.82]) box(g, M.iron, x, h, 0, 0.39, 0.085, 20)
    box(g, M.dark, x, 10.43, 0, 0.123, 0.8, 20)
    for (let j = -5; j < 5; j++) {
      const z = 2 * j
      beam(g, M.iron, [x, 10, z], [x, 10.84, z + 1], 0.096)
      beam(g, M.iron, [x, 10.84, z + 1], [x, 10, z + 2], 0.096)
      if (j % 2 === 0) box(g, M.iron, x, 10.39, z, 0.16, 0.92, 0.3)
    }
  }
  for (let j = -5; j <= 5; j++) {
    const z = j * 2
    box(g, M.iron, -1, 10.23, z, 31.5, 0.45, 0.18)
    box(g, M.dark, -1, 9.98, z, 31.5, 0.08, 0.41)
    if (j % 3 === 0)
      for (const x of [-9, 0, 9]) {
        box(g, M.black, x, 9.87, z, 1.15, 0.22, 0.43)
        box(g, M.lamp, x, 9.74, z, 0.79, 0.06, 0.32)
      }
  }
  for (let i = 0; i < 25; i++) {
    const z = -9 + i * 0.73
    link(g, i % 2 ? M.iron : M.steel, [-15, 10.63, z], [13, 10.63, z], 0.06 + rng() * 0.17)
  }
  for (const x of [-10, -8, 4, 10])
    for (let j = 0; j < 3; j++)
      pipe(
        g,
        M.black,
        [
          [x - 1, 10, 8 + j * 0.26],
          [x - 0.55, 8.85 + j * 0.21, 8 + j * 0.26],
          [x + 0.48, 8.86 + j * 0.21, 8 + j * 0.26],
          [x + 1, 10, 8 + j * 0.26],
        ],
        0.058
      )

  // Panel seams, tie bolts and vertical rain channels.
  box(g, M.dark, 0, 15.5, 0, 29.8, 6.55, 18.83)
  for (const s of signs) {
    for (let i = 0; i < 10; i++) {
      const x = -13.5 + 3 * i
      for (let j = 0; j < 3; j++) {
        const y = 13.36 + 2.2 * j
        box(g, M.red, x, y, s * 9.45, 2.973, 2.165, 0.16, 0, 0, 0, 0.64 + 0.31 * rng())
        for (const k of signs) for (const h of signs) pin(g, M.iron, x + k * 1.334, y + h * 0.893, s * 9.57, 0.055, 0.079, 6)
      }
      box(g, M.iron, x - 1.5, 15.53, s * 9.59, 0.064, 6.62, 0.066)
      if (i % 3 === 0) {
        drum(g, M.iron, x - 1.52, 15.4, s * 9.73, 0.102, 7.17)
        for (let h = 0; h < 6; h++) drum(g, M.steel, x - 1.52, 12.35 + h * 1.24, s * 9.73, 0.145, 0.094)
      }
    }
    box(g, M.red, 0, 18.93, s * 9.5, 30.36, 0.245, 0.32)
    if (s > 0) {
      rail([-15, 19.05, 9.53], [-2.41, 19.05, 9.53])
      rail([-0.94, 19.05, 9.53], [15, 19.05, 9.53])
    } else rail([-15, 19.05, -9.53], [15, 19.05, -9.53])
    rail([15 * s, 19.05, -9.53], [15 * s, 19.05, 9.53])
  }
  box(g, M.iron, 0, 18.9, 0, 30.3, 0.26, 19.2)
  for (const [x, w] of [
    [-9.27, 4.12],
    [7.46, 6.23],
  ]) {
    const y = 15.55
    box(g, M.black, x, y, 9.69, w, 4.46, 0.28)
    for (const s of signs) {
      box(g, M.iron, x + w * 0.5 * s, y, 9.92, 0.18, 4.86, 0.48)
      box(g, M.iron, x, y + 2.28 * s, 9.92, w, 0.17, 0.48)
      for (let j = 0; j < 9; j++) pin(g, M.steel, x + w * 0.5 * s, 13.42 + j * 0.51, 10.18, 0.045, 0.066, 6)
    }
    for (let j = 0; j < 14; j++) box(g, M.iron, x, y - 2 + j * 0.303, 9.91, w, 0.064, 0.48, 0.235)
    for (let j = -1; j <= 1; j++) box(g, M.dark, x + j * w * 0.25, y, 10.13, 0.075, 4.37, 0.12)
  }
  catwalk(-9.1, 13.08, 10.67, 7.3, 1.72)
  catwalk(0.44, 12.02, 10.63, 4.8, 1.74)
  for (let i = 0; i < 2; i++) {
    const x = i === 0 ? -1.18 : -4.34,
      y = 12.02 + i * 3.555,
      d = i === 1 ? 3.16 : -3.16
    for (let j = 0; j < 17; j++)
      box(g, M.iron, x + (d * (j + 0.5)) / 17, y + (3.555 * (j + 1)) / 17, 10.98, 0.248, 0.079, 1.1)
    for (const z of [10.45, 11.53]) {
      beam(g, M.dark, [x, y, z], [x + d, y + 3.555, z], 0.135)
      rail([x, y, z], [x + d, y + 3.555, z])
    }
  }
  // Intermediate return and landing at the grate.
  catwalk(-4.47, 15.575, 10.84, 1.22, 1.36)
  catwalk(-1.68, 19.13, 10.7, 1.47, 1.47)
  for (let i = 0; i < 2; i++) {
    const x = 1.07 + i * 1.23
    box(g, M.steel, x, 12.63, 10.57, 1.16, 1, 0.93)
    for (let j = 0; j < 6; j++) box(g, M.dark, x, 12.45 + j * 0.09, 11.05, 0.72, 0.028, 0.035)
  }
  for (const x of [-8.2, 3.2, 4]) {
    pipe(
      g,
      M.iron,
      [
        [x, 13.33, 9.87],
        [x, 10.5, 9.87],
        [x, 10.13, 9.71],
        [x, 9.88, 9.25],
        [x, 9.88, 2],
      ],
      0.28
    )
    for (let j = 0; j < 4; j++) drum(g, M.steel, x, 10.66 + j * 0.6, 9.87, 0.316, 0.1)
  }
  for (let i = 0; i < 3; i++)
    pipe(
      g,
      i === 0 ? M.steel : M.iron,
      [
        [5, 10.31, 10],
        [5, 11.6 + i * 0.3, 10],
        [5.24, 11.89 + i * 0.3, 10],
        [10, 11.89 + i * 0.3, 10],
        [10.36, 11.54 + i * 0.3, 10],
        [10.36, 10.1, 10],
      ],
      0.127
    )
  // Outboard crushing mill and service decks at the stern.
  for (let i = 0; i < 5; i++) {
    const z = -7.6 + 3.8 * i
    box(g, M.red, -16.32, 14.61, z, 3.15, 6.44, 3.75)
    for (let j = 0; j < 11; j++) box(g, M.dark, -17.95, 14.53 + 0.157 * j, z, 0.141, 0.08, 2.64)
    for (const y of [12.4, 16.74]) box(g, M.iron, -17.97, y, z, 0.13, 0.1, 3.75)
  }
  for (const y of [12.16, 17.87]) {
    catwalk(-18.12, y, -1, 2.6, 16, true)
    for (let i = 0; i < 11; i++) beam(g, M.dark, [-19.27, y - 0.19, -8 + i * 1.4], [-17.65, y - 1.62, -8 + i * 1.4], 0.14)
  }
  // Fractionation columns, capped exhausts and manifold.
  function tank(x, z, y, r, h, m) {
    drum(g, m, x, y + h / 2, z, r, h, 40)
    for (let j = 0; j <= 4; j++) {
      const Y = y + (h * j) / 4
      drum(g, M.dark, x, Y, z, r + 0.054, 0.119, 32)
      ring(g, M.steel, x, Y + 0.08, z, r + 0.052, 0.039, PI / 2)
    }
    if (r > 1) {
      drum(g, M.iron, x, y + h, z, r + 0.31, 0.14, 32)
      for (const dh of [0.53, 1.06]) ring(g, M.brass, x, y + h + dh, z, r + 0.27, 0.043, PI / 2)
      around(16, (u, v) => drum(g, M.brass, x + (r + 0.27) * u, y + h + 0.53, z + (r + 0.27) * v, 0.04, 1.08, 7))
      drum(g, M.steel, x, y + h + 0.38, z, 0.58, 0.74)
    } else {
      drum(g, M.black, x, y + h + 0.085, z, r * 0.91, 0.03)
      drum(g, M.dark, x, y + h - 0.39, z, r + 0.032, 0.76)
    }
  }
  tank(-14.6, 3.47, 17.8, 3.48, 4.24, M.steel)
  tank(-7, -4, 19, 2.6, 2.24, M.red)
  for (const [x, z, h] of [
    [-2, 4.7, 4.25],
    [1, 5, 7.75],
    [4, 4, 7.45],
    [9, -3, 4.2],
  ])
    tank(x, z, 19, 1.16, h, M.steel)
  for (const x of [10.6, 12.48]) tank(x, 4.85, 19, 0.62, 9.15, M.iron)
  for (let i = 0; i < 7; i++) {
    const x = -7 + i * 2.84,
      h = 20.3 + (i % 3) * 0.63,
      z = 7.81 - (i % 2) * 0.69
    pipe(
      g,
      i % 2 ? M.iron : M.steel,
      [
        [x - 2, 18.84, z],
        [x - 2, h - 0.58, z],
        [x - 1.8, h - 0.08, z],
        [x - 1.26, h + 0.14, z],
        [x + 0.79, h + 0.14, z],
        [x + 1.31, h - 0.07, z],
        [x + 1.54, h - 0.55, z],
        [x + 1.54, 18.82, z],
      ],
      0.24,
      12
    )
    for (const X of [x - 1, x + 0.42]) link(g, M.dark, [X, h + 0.14, z], [X + 0.12, h + 0.14, z], 0.31, 12)
  }
  for (const x of [-10.1, 6.84]) {
    for (const s of signs) {
      drum(g, M.iron, x + s * 0.72, 22.25, -1, 0.097, 6.5)
      for (let i = 0; i < 5; i++) beam(g, M.iron, [x + s * 0.72, 19 + i * 1.3, -1], [x - s * 0.72, 20.3 + i * 1.3, -1], 0.071)
    }
    drum(g, M.steel, x, 25.2, -1, 0.042, 4)
  }
  bridge(W, M, g, catwalk)
  // Maintenance conduits and welded stiffeners at the transfer girders.
  for (const [x, w] of [
    [-8.5, 3.5],
    [5.3, 4.5],
  ]) {
    for (let i = 0; i < 3; i++) {
      const X = x + i * 0.42,
        Y = 10.13 + i * 0.31
      pipe(
        g,
        i === 1 ? M.iron : M.steel,
        [
          [X, 13.06, 10.88],
          [X, 11.44, 11.65],
          [X, Y + 0.46, 11.65],
          [X + 0.11, Y + 0.09, 11.65],
          [X + 0.57, Y, 11.65],
          [X + w, Y, 11.65],
          [X + w + 0.39, Y + 0.31, 11.65],
          [X + w + 0.39, 11.35, 11.65],
          [X + w + 0.39, 11.58, 10.79],
        ],
        0.119,
        10
      )
      for (const h of [11.08, 11.68]) drum(g, M.dark, X, h, 11.65, 0.161, 0.133, 8)
    }
  }
  for (let i = 0; i < 5; i++) {
    const z = -8 + i * 3.62
    for (let j = 0; j < 3; j++)
      pipe(
        g,
        j === 1 ? M.iron : M.dark,
        [
          [-12, 10.06, z],
          [-11.78, 9.69, z],
          [-10.65, 9.54, z + j * 0.17],
          [-6.4, 9.54, z + j * 0.17],
          [-5.55, 9.86, z + j * 0.17],
          [-5.36, 10.2, z],
        ],
        0.069
      )
  }
  for (let j = 0; j < 9; j++) {
    const x = -9.8 + j * 2.5
    box(g, M.iron, x, 10.66, 11.35, 0.18, 1.74, 0.18)
    beam(g, M.dark, [x, 10.02, 11.35], [x + 1.64, 10.79, 11.35], 0.105)
    beam(g, M.dark, [x + 1.64, 10.79, 11.35], [x + 2.5, 10.02, 11.35], 0.096)
  }
  box(g, M.dark, 0, 9.91, 11.36, 20, 0.14, 0.2)
  for (const x of [-6.38, 2.36, 12.42]) {
    for (const k of signs) drum(g, M.steel, x + k * 0.38, 10.74, 11.72, 0.036, 3.48, 7)
    for (let j = 0; j < 12; j++)
      link(g, M.iron, [x - 0.38, 9.12 + j * 0.29, 11.72], [x + 0.38, 9.12 + j * 0.29, 11.72], 0.043, 7)
    for (const y of [9.19, 11.87]) link(g, M.iron, [x, y, 11.72], [x, 11.36, 10.99], 0.064)
  }
  for (const x of [-12.35, -7.03, 6.06, 12.05]) {
    drum(g, M.dark, x, 20.45, 8.84, 0.077, 3.1, 8)
    box(g, M.dark, x, 21.76, 8.84, 0.67, 0.41, 0.44, 0.21)
    box(g, M.lamp, x, 21.72, 9.08, 0.51, 0.29, 0.04, 0.21)
  }
  for (const x of [-1.76, 1.3, 4.35, 10.55]) {
    const h = x > 8 ? 7 : 5.8
    drum(g, M.iron, x - 1.01, 19 + (h - 0.32) / 2, 6.14, 0.146, h - 0.32)
    for (let j = 0; j < 7; j++) drum(g, M.steel, x - 1.01, 19 + (j * h) / 7, 6.14, 0.195, 0.097, 12)
    pipe(
      g,
      M.iron,
      [
        [x - 1.01, 18.68 + h, 6.14],
        [x - 0.82, 19.1 + h, 5.97],
        [x - 0.37, 19.16 + h, 5.56],
      ],
      0.153
    )
  }
  for (let i = 0; i < 10; i++) {
    const z = -7.15 + i * 1.27
    box(g, M.dark, -2.15, 19.61, z, 6.1, 0.42, 0.53)
    for (let j = 0; j < 6; j++) box(g, M.iron, -4.85 + j * 1.06, 19.98, z, 0.82, 0.36, 0.5)
  }
  for (const z of [-8, -3, 1.5]) {
    pipe(
      g,
      M.iron,
      [
        [-14, 19.61, z],
        [-6, 19.61, z],
        [-5, 20.12, z],
        [-4.67, 20.66, z],
        [4.2, 20.66, z],
        [4.89, 20.12, z],
        [5.06, 19.34, z],
      ],
      0.368,
      14
    )
    for (let i = 0; i < 6; i++) link(g, M.dark, [-4 + i * 1.5, 20.66, z], [-3.87 + i * 1.5, 20.66, z], 0.442, 12)
  }
}
function bridge(W, M, g, catwalk) {
  const { box, link, beam, drum, pane } = W
  catwalk(13.52, 15.6, 10.95, 2.56, 2.84)
  box(g, M.dark, 13.47, 16.75, 9.64, 1.62, 2.31, 0.22)
  box(g, M.red, 16.3, 16.44, 7.4, 3.16, 4.87, 6.7)
  for (const z of [7.4, 11.98]) {
    beam(g, M.iron, [14, 11.1, z], [21.24, 15.49, z], 0.29)
    beam(g, M.iron, [14, 11.1, z], [16.58, 15.49, z], 0.24)
    beam(g, M.iron, [14, 11.1, z], [14.28, 15.49, z], 0.25)
    beam(g, M.iron, [14, 12.16, z], [18.76, 13.89, z], 0.171)
    box(g, M.dark, 17.88, 15.34, z, 7.65, 0.4, 0.38)
  }
  for (let i = 0; i < 10; i++) box(g, M.iron, 15.2 + i * 0.68, 15.45, 10, 0.13, 0.25, 6)
  box(g, M.red, 18.56, 15.79, 10, 6.9, 0.55, 6.37)
  box(g, M.iron, 18.56, 16.1, 10, 6.98, 0.14, 6.42)
  box(g, M.red, 18.56, 19.34, 10, 7.83, 0.3, 7.41)
  box(g, M.dark, 18.56, 19.09, 10, 7.85, 0.14, 7.41)
  catwalk(18.56, 19.58, 10, 7.76, 7.28, true)
  for (const s of signs) {
    pane(g, M.glass, 18.56, 10 + s * 3.445, 7.33, 0.44, s === 1 ? 0 : PI)
    pane(g, M.glass, 18.56 + s * 3.67, 10, 6.89, 0.47, (s * PI) / 2)
    for (let j = -2; j <= 2; j++) {
      beam(g, M.dark, [18.56 + 1.72 * j, 16.1, 10 + s * 3.21], [18.56 + 1.94 * j, 19.1, 10 + s * 3.68], 0.103)
      beam(g, M.dark, [18.56 + s * 3.45, 16.1, 10 + 1.605 * j], [18.56 + s * 3.89, 19.1, 10 + 1.84 * j], 0.102)
    }
    for (let j = -1; j <= 1; j++) {
      const x = 18.56 + j * 1.82,
        z = 10 + s * 1.58
      box(g, M.iron, x, 16.9, z, 0.85, 1.4, 0.33, 0.16)
      box(g, M.iron, x, 16.59, z + s * 0.8, 1.54, 0.8, 0.76)
      box(g, M.dark, x, 17.15, z + s * 0.8, 1.08, 0.6, 0.15, 0.34)
      for (const X of [-0.33, -0.22, -0.11, 0, 0.11])
        box(g, X === 0 ? M.lamp : M.steel, x + X, 17.19, z + s * 0.89, 0.07, 0.09, 0.059)
      box(g, M.lamp, x, 18.96, z, 0.65, 0.08, 0.31)
    }
    drum(g, M.dark, 18.56 + s * 3.52, 20.25, 13.35, 0.062, 1.63)
    box(g, M.iron, 18.56 + s * 3.52, 21, 13.35, 0.76, 0.45, 0.34)
    box(g, M.lamp, 18.56 + s * 3.52, 21, 13.53, 0.61, 0.32, 0.04)
  }
  for (let i = 0; i < 3; i++) {
    drum(g, M.dark, 17 + i * 0.32, 21, 11, 0.055, 3 + i * 0.36)
    link(g, M.steel, [16.69, 21.5 + i * 0.37, 11], [18, 21.5 + i * 0.37, 11], 0.032)
  }
}

// Clip to the half-plane on the seed's side of each perpendicular bisector.
function saltCell(seed, neighbours, bounds) {
  let polygon = bounds
  const [x, z] = seed
  for (const [u, v] of neighbours) {
    if (x === u && z === v) continue
    const dx = u - x,
      dz = v - z
    const distance = ([a, b]) => (a - (u + x) / 2) * dx + (b - (v + z) / 2) * dz
    const clipped = []
    let p = polygon.at(-1),
      d = distance(p)
    for (const q of polygon) {
      const e = distance(q)
      if (d < 0 !== e < 0) {
        const t = d / (d - e)
        clipped.push([mix(p[0], q[0], t), mix(p[1], q[1], t)])
      }
      if (e < 0) clipped.push(q)
      p = q
      d = e
    }
    polygon = clipped
  }
  return polygon
}

async function saltLake(T, parent, material, progress) {
  const xyz = [],
    profile = [],
    indices = []
  const vertex = (x, y, z, gap) => {
    profile.push(gap, 0)
    xyz.push(x, y, z)
    return xyz.length / 3 - 1
  }
  const pitch = 1.21,
    nx = 83,
    nz = 80
  const left = -29 - 19 * pitch,
    right = left + nx * pitch,
    back = -18 - 19 * pitch,
    front = back + nz * pitch
  const rectangle = (l, r, b, f) => [
    [l, b],
    [l, f],
    [r, f],
    [r, b],
  ]
  const bounds = rectangle(left, right, back, front)
  // Leave the full depth of the grooves open below lake level.
  for (const corners of [
    rectangle(-550, left, -550, 550),
    rectangle(right, 550, -550, 550),
    rectangle(left, right, -550, back),
    rectangle(left, right, front, 550),
  ]) {
    const [a, b, c, d] = corners.map(([x, z]) => vertex(x, 0, z, 1))
    indices.push(a, b, c, a, c, d)
  }
  const seeds = Array.from({ length: nx }, (_, i) =>
    Array.from({ length: nz }, (_, j) => [
      left + (i + 0.12 + 0.76 * noise(i - 55, j - 19)) * pitch,
      back + (j + 0.12 + 0.76 * noise(j + 22, i - 24)) * pitch,
    ])
  )
  const fade = (x, z) => smooth(clamp((44 - hypot(x + 1, z - 4) + 7 * (noise(x * 0.09, z * 0.09) - 0.5)) / 19))
  const pan = (x, z) => 0.003 + 0.012 * (noise(x * 2, z * 2) - 0.5) + 0.008 * (noise(x * 9, z * 9) - 0.5)
  const warp = (x, z) =>
    0.136 * (noise(x * 1.35, z * 1.35) - 0.5) + 0.026 * (noise(x * 7, z * 7) - 0.5) + 0.006 * (noise(x * 26, z * 26) - 0.5)
  const ranges = [],
    lips = []
  const trough = [0, -0.036]
  const nearSection = [
    trough,
    [0.023, -0.028],
    [0.046, 0.012],
    [0.062, 0.031],
    [0.098, 0.022],
    [0.18, 0.008],
    [0.35, 0.002],
    [0.59, 0],
    [0.79, 0],
  ]
  const farSection = [trough, [0.042, 0.008], [0.068, 0.028], [0.15, 0.011], [0.38, 0]]
  const lower = new T.Vector3(),
    upper = lower.clone()
  for (let i = 0; i < nx; i++) {
    if (i % 5 === 0) await progress?.(0.5 + 0.16 * i / nx, 'Fracturing the salt crust')
    for (let j = 0; j < nz; j++) {
      const seed = seeds[i][j],
        [cx, cz] = seed
      const neighbours = seeds.slice(max(i - 2, 0), i + 3).flatMap((row) => row.slice(max(j - 2, 0), j + 3))
      const polygon = saltCell(seed, neighbours, bounds)
      const start = indices.length
      const center = vertex(cx, pan(cx, cz) * fade(cx, cz), cz, 1)
      // Each strip runs from the shared trough up the wall and over the broken
      // lip. Adjacent cells sample their common edge at exactly the same rate.
      const close = hypot(cx + 15, cz - 20) < 10
      const section = close ? nearSection : farSection
      const stride = section.length
      for (let k = 0; k < polygon.length; k++) {
        const [x0, z0] = polygon[k],
          [x1, z1] = polygon[(k + 1) % polygon.length]
        const range = hypot((x0 + x1) / 2 + 15, (z0 + z1) / 2 - 20)
        const step = 0.012 + 0.034 * smooth(clamp((range - 1.8) / 3)) + 0.29 * smooth(clamp((range - 4) / 10))
        const count = Math.ceil(hypot(x1 - x0, z1 - z0) / step)
        for (let h = 0; h < count; h++) {
          const x = mix(x0, x1, h / count),
            z = mix(z0, z1, h / count)
          const weight = fade(x, z)
          const u = x + weight * warp(x, z),
            v = z + weight * warp(z + 31, x - 9)
          const width = 0.51 + 0.98 * noise(x * 3, z * 3) + 0.52 * (noise(u * 15 + cx, v * 15 + cz) - 0.5)
          const heave =
            0.21 +
            1.17 * noise(u * 1.6 + cx, v * 1.6 + cz) +
            0.8 * (noise(u * 15, v * 15) - 0.5) +
            0.32 * (noise(u * 36, v * 36) - 0.5)
          if (range < 6 && noise(u * 4, v * 4) + noise(u * 33, v * 33) > 1.18) {
            lips.push([mix(u, cx, 0.07 * width), mix(v, cz, 0.07 * width)])
          }
          for (const [t, rise] of section) {
            const r = t * mix(width, 1, smooth(clamp(t * 3)))
            const a = mix(u, cx, r),
              b = mix(v, cz, r)
            const level = fade(a, b)
            const y = pan(a, b) + rise * (rise < 0 ? 1 : heave) + 0.008 * (noise(a * 31, b * 31) - 0.5)
            vertex(a, y * level, b, mix(0.18, t, level))
          }
        }
      }
      const end = xyz.length / 3
      for (let a = center + 1; a < end; a += stride) {
        const b = a + stride === end ? center + 1 : a + stride
        for (let n = 0; n < stride - 1; n++) indices.push(a + n, b + n, b + n + 1, a + n, b + n + 1, a + n + 1)
        indices.push(a + stride - 1, b + stride - 1, center)
      }
      lower.set(Infinity, Infinity, Infinity)
      upper.set(-Infinity, -Infinity, -Infinity)
      const point = new T.Vector3()
      for (let k = center + 1; k < end; k += stride) {
        point.fromArray(xyz, 3 * k)
        lower.min(point)
        upper.max(point)
      }
      ranges.push([start, indices.length, lower.x, upper.x, lower.z, upper.z])
    }
  }
  await progress?.(0.66, 'Shaping salt ridges')
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(profile, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const mesh = new T.Mesh(geometry, material)
  mesh.name = 'Fractured salt crust'
  parent.add(mesh)

  // Set each loose crystal on the tessellated surface, including the lips.
  const ray = new T.Ray(new T.Vector3(), new T.Vector3(0, -1, 0))
  const p = new T.Vector3(),
    q = p.clone(),
    r = p.clone(),
    hit = p.clone()
  const crust = (x, z) => {
    ray.origin.set(x, 1, z)
    const i = floor((x - left) / pitch),
      j = floor((z - back) / pitch)
    for (let a = max(0, i - 2); a <= min(nx - 1, i + 2); a++)
      for (let b = max(0, j - 2); b <= min(nz - 1, j + 2); b++) {
        const [start, end, x0, x1, z0, z1] = ranges[a * nz + b]
        if (x < x0 || x > x1 || z < z0 || z > z1) continue
        for (let k = start; k < end; k += 3) {
          p.fromArray(xyz, 3 * indices[k])
          q.fromArray(xyz, 3 * indices[k + 1])
          r.fromArray(xyz, 3 * indices[k + 2])
          if (ray.intersectTriangle(p, q, r, false, hit)) return hit.y
        }
      }
    return 0
  }
  return { crust, lips }
}

async function terrain(T, W, M, scene, rng, progress) {
  const g = W.group(scene, 'Pale basin'),
    { link, box, pipe, beam } = W
  const { crust, lips } = await saltLake(T, g, M.lake, progress)
  const pebble = new T.IcosahedronGeometry(1, 1),
    flake = new T.IcosahedronGeometry(1, 0)
  for (let i = 0; i < 900; i++) {
    if (i % 100 === 0) await progress?.(0.68 + 0.06 * i / 900, 'Scattering salt crystals')
    const u = rng(),
      v = rng()
    const clustered = i % 3 === 0
    const [x, z] = clustered ? lips[floor(u * lips.length)] : [-25 + u * 26, 9 + v * 16]
    const r = 0.006 + (clustered ? 0.015 : 0.033) * rng() ** 4
    W.add(
      g,
      i % 6 ? M.white : M.rock,
      pebble,
      [x, crust(x, z) - 0.002, z],
      W.rot(0.25 * rng(), 6 * rng()),
      [r, r * 0.42, r * (0.42 + 0.54 * rng())],
      0.48 + 0.48 * rng()
    )
    if (!clustered) continue
    for (let j = 0; j < 9; j++) {
      const X = x + 0.078 * (rng() - rng()),
        Z = z + 0.068 * (rng() - rng()),
        w = 0.003 + 0.011 * rng() ** 2
      W.add(
        g,
        M.white,
        flake,
        [X, crust(X, Z), Z],
        W.rot(0.64 * rng(), 6 * rng()),
        [w, 0.42 * w, 0.69 * w],
        0.49 + 0.63 * rng()
      )
    }
  }
  await progress?.(0.74, 'Building sandstone cliffs')
  // Closed indexed rings share their normals across the full escarpment.
  // Sample periodic noise at the seam and use a monotone radial profile so
  // neighbouring strata cannot fold through one another.
  for (let layer = 0; layer < 2; layer++) {
    const columns = layer ? 1536 : 2048,
      rows = layer ? 36 : 52
    const ridge = new T.PlaneGeometry(1, 1, columns, rows)
    const { position, uv } = ridge.attributes
    const baseRadius = 132 + layer * 111
    for (let i = 0; i < columns; i++) {
      const u = i / columns,
        theta = u * tau,
        seed = layer * 17
      const sample = (frequency, v) => noise(u * frequency, v + seed, frequency)
      const mesas = smooth(clamp(1.55 * (sample(16, 0) - 0.19) + 0.69 * (sample(64, 1) - 0.5)))
      const wash = smooth(clamp((sample(128, 4) - 0.26) * 1.88))
      const face = sample(32, 5) * 0.21
      const horizon = clamp(0.09 + abs(sin(theta - 0.54)) * 1.9)
      const height = (0.14 + 0.86 * mesas) * (0.73 + 0.27 * wash) * (layer ? 38 : 25) * horizon
      const toe = baseRadius + sample(32, 2) * 18 + sample(128, 1) * 7
      for (let j = 0; j <= rows; j++) {
        const t = j / rows,
          index = j * (columns + 1) + i
        const cut = abs(sample(256, t * 1.6) - 0.51) + 0.52 * abs(sample(512, t * 3.5) - 0.53) + 0.23 * sample(1024, t * 9)
        const terrace = smooth(clamp((t - 0.26 - face) * 5.7 + 0.3 * cut))
        const cap = smooth(clamp((t - 0.63 - 0.55 * face) * 9.2 + 0.48 * cut))
        const r = toe + 72 * t - 4 * terrace - 1.5 * cap
        const relief = 0.09 * sample(64, t * 2) + 0.24 * cut + 0.036 * sample(128, t * 7) + 0.018 * sample(512, t * 19)
        const y = height * (0.32 * t + 0.34 * terrace + 0.24 * cap + relief * min(1, t * 4)) - 2.35
        position.setXYZ(index, sin(theta) * r, y, -cos(theta) * r)
        const bedding = 4.1 * t + 0.09 * sample(16, 1) + 0.042 * sample(128, t)
        uv.setXY(index, u * (layer ? 86 : 52), bedding)
      }
    }
    const stride = columns + 1
    for (let j = 0; j <= rows; j++) {
      const i = j * stride
      position.setXYZ(i + columns, position.getX(i), position.getY(i), position.getZ(i))
      uv.setXY(i + columns, layer ? 86 : 52, uv.getY(i))
    }
    // PlaneGeometry runs down the rows; here the rows run outwards.
    const indices = ridge.index.array
    for (let i = 0; i < indices.length; i += 3) {
      const k = indices[i + 1]
      indices[i + 1] = indices[i + 2]
      indices[i + 2] = k
    }
    ridge.computeVertexNormals()
    const normal = ridge.attributes.normal,
      seam = new T.Vector3(),
      other = new T.Vector3()
    for (let j = 0; j <= rows; j++) {
      const i = j * stride,
        k = i + columns
      seam.fromBufferAttribute(normal, i).add(other.fromBufferAttribute(normal, k)).normalize()
      for (const a of [i, k]) normal.setXYZ(a, seam.x, seam.y, seam.z)
    }
    W.add(g, M.cliff, ridge, [0, 0, 0], W.rot(), [1, 1, 1], layer ? 0.87 : 1)
  }
  // Transmission corridor, receding diagonally across the basin.
  const station = (i) => [102 - i * 1.5, 0, -15 - i * 39]
  for (let i = 0; i < 7; i++) {
    const [x, , z] = station(i)
    const width = (h) => 2.7 - 0.117 * h
    for (const s of signs)
      for (const f of signs) {
        const point = (k, h) => [x + k * width(h), h, z + f * width(h)]
        link(g, M.iron, point(s, 0), point(s, 19), 0.102, 5)
        for (let j = 0; j < 10; j++) {
          const y = j * 1.9
          beam(g, M.iron, point(s, y), point(-s, y + 1.9), 0.068)
          beam(g, M.iron, point(s, y), [x + s * width(y + 1.9), y + 1.9, z - f * width(y + 1.9)], 0.076)
          if (s > 0) beam(g, M.iron, point(1, y), point(-1, y), 0.087)
        }
      }
    for (const s of signs)
      for (let j = 0; j < 3; j++) {
        const y = 14.25 + j * 2.19,
          d = s * (3.37 - 0.36 * j)
        beam(g, M.iron, [x, y, z], [x + d, y, z], 0.147)
        beam(g, M.iron, [x, y - 1.24, z], [x + d, y, z], 0.101)
        link(g, M.black, [x + d, y, z], [x + d, y - 0.66, z], 0.127)
        if (i < 6)
          pipe(
            g,
            M.dark,
            [
              [x + d, y - 0.66, z],
              [x + d - 0.75, y - 3.06, z - 19.5],
              [x + d - 1.5, y - 0.66, z - 39],
            ],
            0.031,
            5
          )
      }
  }
}

function recovery(W, M, scene, body, rng, x, z, scale) {
  const { group, box, beam, pin, ring, link, pipe } = W
  const basket = group(scene, 'Scrap sling'),
    cable = group(scene, 'Winch falls')
  basket.scale.setScalar(scale)
  const h = 2.48
  // Slatted pallet with twisted panels, axle stubs, drums and binding straps.
  for (let i = -5; i <= 5; i++) box(basket, M.iron, i * 0.62, 0, 0, 0.56, 0.18, 3.68)
  for (let i = 0; i < 165; i++) {
    const a = (rng() - 0.5) * 5.3,
      b = 0.42 + rng() * 1.78,
      c = (rng() - 0.5) * 2.64
    const m = [M.iron, M.dark, M.red, M.steel, M.blue][floor(rng() * 5)]
    if (i % 4 === 0) pin(basket, m, a, b, c, 0.18 + 0.26 * rng(), 0.84, 10)
    else box(basket, m, a, b, c, 0.49 + rng(), 0.14 + 0.3 * rng(), 0.57 + 0.3 * rng(), rng() * 2, rng() * 4, rng() * 4)
  }
  for (const s of signs) {
    for (let j = 0; j < 7; j++) {
      const X = -2.64 + 0.86 * j
      if (j % 2 === 0) ring(basket, M.iron, X, 1.35, s * 1.45, 0.62, 0.115, 0, 0.21)
      else box(basket, j === 3 ? M.blue : M.iron, X, 1.14, s * 1.44, 0.96, 1.72, 0.34, 0.17, 0.18, rng() - 0.5)
      beam(basket, M.iron, [X - 0.44, 0, s * 1.91], [X + 0.46, 1.22, s * 1.91], 0.077)
    }
    for (const i of [0, 1, 2]) {
      box(basket, M.iron, 0, h * 0.5 * i, s * 1.82, 6.87, 0.126, 0.13)
      box(basket, M.dark, s * 3.37, h * 0.5 * i, 0, 0.16, 0.145, 3.66)
    }
    for (let j = -3; j <= 3; j++) {
      const X = j * 1.106
      beam(basket, M.iron, [X, 0, s * 1.81], [X, h, s * 1.81], 0.117)
      if (j % 2)
        pipe(
          basket,
          M.iron,
          [
            [X, -0.09, 0],
            [X, -0.07, s * 1.96],
            [X, h, s * 1.97],
            [X, h + 0.28, s * 1.32],
            [X, h + 0.23, 0],
          ],
          0.082
        )
    }
    for (const k of signs) {
      const X = s * 3.24,
        Z = k * 1.69
      link(basket, M.iron, [X, 0, Z], [X, h, Z], 0.127)
      link(basket, M.dark, [X, h, Z], [0, h + 2.24, 0], 0.055)
      for (let j = 0; j < 25; j++) {
        const t = j / 25
        ring(basket, M.iron, X * (1 - t), h + t * 2.24, Z * (1 - t), 0.116, 0.034, j % 2 ? PI / 2 : 0, j % 2 ? 0 : PI / 2, 9)
      }
    }
  }
  pin(basket, M.brass, 0, h + 2.35, 0, 0.392, 0.54)
  pin(basket, M.dark, 0, h + 2.35, 0, 0.18, 0.61)
  pin(body, M.dark, x, 9.61, z, 0.55, 1.6)
  for (let j = 0; j < 11; j++) ring(body, M.iron, x, 9.61, z - 0.61 + j * 0.122, 0.566, 0.053)
  for (const s of signs) {
    pin(body, M.brass, x, 9.61, z + s * 0.77, 0.67, 0.18)
    pin(body, M.iron, x, 9.61, z + s * 0.9, 0.18, 0.17)
    around(6, (u, v) => pin(body, M.dark, x + 0.42 * u, 9.61 + 0.42 * v, z + 0.884 * s, 0.076, 0.11, 6))
    link(cable, M.dark, [s * 0.21, 0, 0], [s * 0.21, 1, 0], 0.058)
  }
  return (lift, advance, heave) => {
    const y = 0.21 + lift * 0.038
    basket.position.set(x + advance, y, z)
    cable.position.set(x + advance, y + (h + 2.35) * scale, z)
    cable.scale.y = 9.65 + heave - cable.position.y
  }
}
function pickup(W, M, scene) {
  const { group, box, pin, beam, ring } = W
  const g = group(scene, 'Field truck', -4.2, 0, 1.34)
  g.rotation.y = 0.24
  box(g, M.dark, 0, 0.55, 0, 4.67, 0.24, 1.71)
  box(g, M.chalk, 0, 0.87, 0, 5.21, 0.45, 1.9)
  box(g, M.chalk, 1.83, 1.16, 0, 1.46, 0.3, 1.88)
  box(g, M.dark, -1.47, 1.12, 0, 1.97, 0.08, 1.79)
  box(g, M.chalk, -2.57, 1.25, 0, 0.07, 0.36, 1.78)
  box(g, M.dark, -2.62, 1.19, 0, 0.042, 0.086, 0.43)
  box(g, M.iron, -2.699, 0.712, 0, 0.06, 0.21, 0.46)
  for (const k of signs) {
    const z = k * 0.958
    box(g, M.dark, -0.38, 1.11, z, 0.022, 0.47, 0.052)
    box(g, M.dark, 1.08, 1.13, z, 0.029, 0.41, 0.052)
    box(g, M.iron, 0, 0.74, z, 4.98, 0.087, 0.043)
    box(g, M.iron, 0.24, 1.28, z, 1.59, 0.044, 0.036)
    box(g, M.dark, 0.27, 1.58, z, 0.058, 0.68, 0.054)
    box(g, M.dark, 0.061, 1.22, z * 0.58, 0.352, 1.16, 0.58)
    for (const x of [-1.58, 1.69]) {
      box(g, M.dark, x, 0.866, z, 0.84, 0.1, 0.104)
      for (const s of signs) box(g, M.iron, x + s * 0.46, 0.734, z, 0.09, 0.38, 0.115, 0, 0, -s * 0.53)
    }
    box(g, M.iron, -1.49, 1.452, z, 2.19, 0.067, 0.111)
    for (let j = 0; j < 8; j++) box(g, M.dark, -2.28 + j * 0.23, 1.35, z, 0.047, 0.203, 0.029)
  }
  box(g, M.chalk, 0.26, 1.945, 0, 1.61, 0.108, 1.94)
  box(g, M.glass, 0.288, 1.56, 0, 1.58, 0.724, 1.79)
  for (const s of signs) {
    const z = 0.926 * s
    box(g, M.chalk, -1.49, 1.245, z, 2.16, 0.39, 0.084)
    box(g, M.iron, -1.49, 0.975, z * 1.05, 2.11, 0.096, 0.037)
    box(g, M.chalk, 0.35, 1.17, z, 1.58, 0.28, 0.076)
    box(g, M.red, -0.04, 0.797, z, 0.04, 0.186, 0.079)
    box(g, M.dark, -0.3, 1.43, z, 0.092, 1.02, 0.09)
    beam(g, M.chalk, [1.015, 1.933, z], [1.312, 1.25, z], 0.098)
    box(g, M.black, 1.067, 1.438, z * 1.18, 0.18, 0.17, 0.25)
    box(g, M.iron, -0.274, 1.245, z * 1.046, 0.196, 0.057, 0.051)
    box(g, M.iron, 2.6 * s, 0.67, 0, 0.16, 0.183, 2)

    box(g, M.red, -2.616, 1.218, z * 0.89, 0.092, 0.264, 0.21)
    box(g, M.lamp, 2.612, 1.075, z * 0.76, 0.076, 0.195, 0.342)
    for (const x of [-1.58, 1.69]) {
      pin(g, M.black, x, 0.44, z, 0.427, 0.364, 36)
      around(32, (a, b, i) => box(g, M.black, x + a * 0.43, 0.44 + b * 0.43, z, 0.042, 0.064, 0.356, 0, 0, (tau * i) / 32))
      around(6, (a, b) => pin(g, M.steel, x + 0.163 * a, 0.44 + 0.163 * b, z * 1.25, 0.026, 0.05, 6))
      box(g, M.black, x - 0.49, 0.433, z, 0.048, 0.43, 0.34, 0, 0, -0.09)
      pin(g, M.iron, x, 0.44, z * 1.19, 0.266, 0.08)
      pin(g, M.dark, x, 0.44, z * 1.246, 0.136, 0.08)
      ring(g, M.black, x, 0.44, z * 1.114, 0.352, 0.089)
    }
  }
}
