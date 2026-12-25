// Dustfall · metres, Y up, the city lies to the north (-Z).
export const output = {
  size: [1600, 900],
  spp: 256,
  denoise: 'oidn',
  render: { bounces: 7 },
  display: { toneMapping: 'aces', toneMappingExposure: 0.61 },
}
export const ui = { layout: 'bar', theme: 'dark', accent: '#f5a53e' }
const views = {
  Atrium: [[-14, 1.95, 23], [1.05, 6.7, -7], 42],
  Crossing: [[-8, 1.25, 6], [10, 5, -3], 58],
  Dunes: [[-5, 1.3, -5], [-6, 3.5, -40], 39],
  Reveal: [[11.45, 7.5, -0.92], [15, 7.8, -2.26], 43],
  Threshold: [[-11.6, 0.93, 16.9], [5.7, 4.85, -9.5], 35],
  Bridge: [[10.5, 7.55, 6.6], [2, 5, -9], 62],
}
export const controls = {
  view: { type: 'choice', camera: true, label: 'View', options: Object.keys(views), default: 'Atrium' },
  sun: { type: 'number', icon: 'sun', label: 'Sun angle', min: 32, max: 74, step: 1, default: 54 },
  dust: { type: 'number', icon: 'wind', label: 'Dust', min: 0, max: 2, step: 0.05, default: 1 },
}
export function frame({ scene, camera, state }) {
  const [eye, focus, fov] = Object.values(views)[state.view]
  camera.position.set(...eye)
  camera.lookAt(...focus)
  camera.fov = fov
  camera.updateProjectionMatrix()
  const angle = (state.sun * Math.PI) / 180
  const sun = scene.getObjectByName('Sun')
  sun.position.set(-0.53, Math.tan(angle), -0.848)
  for (const [name, z] of [
    ['Skylight', -6],
    ['South skylight', 3.5],
  ]) {
    const shaft = scene.getObjectByName(name)
    shaft.position.set(-13.5, 16, z).addScaledVector(sun.position, 4 / sun.position.y)
    shaft.target.position.set(-13.5, 16, z).addScaledVector(sun.position, -16 / sun.position.y)
  }
  const [inside, outside, blowing] = scene.userData.mutracerVolumes
  inside.density = 0.0076 * state.dust
  outside.density = 0.0205 * state.dust
  blowing.density = 0.047 * state.dust
}

// UVs are in metres. Distances to the panel joints and tie sockets
// stay sharp at close range without raster maps or surface overlays.
const formwork = (surface) => `
      <multiply name="aggregate_coord" type="vector3">
        <input name="in1" type="vector3" nodename="p"/>
        <input name="in2" type="vector3" value="56,50,52"/>
      </multiply>
      <fractal3d name="aggregate" type="float">
        <input name="position" type="vector3" nodename="aggregate_coord"/>
        <input name="octaves" type="integer" value="3"/>
        <input name="amplitude" type="float" value="0.3"/>
      </fractal3d>
      <add name="cement" type="float">
        <input name="in1" type="float" nodename="weather"/>
        <input name="in2" type="float" nodename="aggregate"/>
      </add>
      <multiply name="panel" type="vector2">
        <input name="in1" type="vector2" nodename="uv"/>
        <input name="in2" type="vector2" value="0.4,0.8"/>
      </multiply>
      <floor name="sheet" type="vector2">
        <input name="in" type="vector2" nodename="panel"/>
      </floor>
      <subtract name="local" type="vector2">
        <input name="in1" type="vector2" nodename="panel"/>
        <input name="in2" type="vector2" nodename="sheet"/>
      </subtract>
      <subtract name="centre" type="vector2">
        <input name="in1" type="vector2" nodename="local"/>
        <input name="in2" type="vector2" value="0.5,0.5"/>
      </subtract>
      <absval name="quadrant" type="vector2">
        <input name="in" type="vector2" nodename="centre"/>
      </absval>
      <multiply name="distance" type="vector2">
        <input name="in1" type="vector2" nodename="quadrant"/>
        <input name="in2" type="vector2" value="2.5,1.25"/>
      </multiply>
      <subtract name="bolt" type="vector2">
        <input name="in1" type="vector2" nodename="distance"/>
        <input name="in2" type="vector2" value="0.93,0.39"/>
      </subtract>
      <dotproduct name="radius2" type="float">
        <input name="in1" type="vector2" nodename="bolt"/>
        <input name="in2" type="vector2" nodename="bolt"/>
      </dotproduct>
      <smoothstep name="socket" type="float">
        <input name="in" type="float" nodename="radius2"/>
        <input name="low" type="float" value="0.00055"/>
        <input name="high" type="float" value="0.0014"/>
      </smoothstep>
      <subtract name="edges" type="vector2">
        <input name="in1" type="vector2" value="1.25,0.625"/>
        <input name="in2" type="vector2" nodename="distance"/>
      </subtract>
      <extract name="horizontal" type="float">
        <input name="in" type="vector2" nodename="edges"/>
        <input name="index" type="integer" value="1"/>
      </extract>
      <extract name="vertical" type="float">
        <input name="in" type="vector2" nodename="edges"/>
        <input name="index" type="integer" value="0"/>
      </extract>
      <min name="joint" type="float">
        <input name="in1" type="float" nodename="horizontal"/>
        <input name="in2" type="float" nodename="vertical"/>
      </min>
      <smoothstep name="seam" type="float">
        <input name="in" type="float" nodename="joint"/>
        <input name="low" type="float" value="0.002"/>
        <input name="high" type="float" value="0.019"/>
      </smoothstep>
      <smoothstep name="lip" type="vector2">
        <input name="in" type="vector2" nodename="edges"/>
        <input name="low" type="vector2" value="0.002,0.002"/>
        <input name="high" type="vector2" value="0.018,0.018"/>
      </smoothstep>
      <subtract name="falloff" type="vector2">
        <input name="in1" type="vector2" value="1,1"/>
        <input name="in2" type="vector2" nodename="lip"/>
      </subtract>
      <sign name="orientation" type="vector2">
        <input name="in" type="vector2" nodename="centre"/>
      </sign>
      <multiply name="bevel" type="vector2">
        <input name="in1" type="vector2" nodename="falloff"/>
        <input name="in2" type="vector2" nodename="orientation"/>
      </multiply>
      <convert name="slope" type="vector3">
        <input name="in" type="vector2" nodename="bevel"/>
      </convert>
      <add name="tooling" type="vector3">
        <input name="in1" type="vector3" nodename="slope"/>
        <input name="in2" type="vector3" nodename="grain"/>
      </add>
      <cellnoise2d name="batch" type="float">
        <input name="texcoord" type="vector2" nodename="sheet"/>
      </cellnoise2d>
      <mix name="dry" type="float">
        <input name="bg" type="float" value="0.81"/>
        <input name="fg" type="float" value="1.09"/>
        <input name="mix" type="float" nodename="batch"/>
      </mix>
      <multiply name="cast_tint" type="color3">
        <input name="in1" type="color3" nodename="${surface}"/>
        <input name="in2" type="float" nodename="dry"/>
      </multiply>
      <mix name="joint_color" type="color3">
        <input name="bg" type="color3" value="0.07,0.052,0.04"/>
        <input name="fg" type="color3" nodename="cast_tint"/>
        <input name="mix" type="float" nodename="seam"/>
      </mix>
      <mix name="concrete" type="color3">
        <input name="bg" type="color3" value="0.021,0.016,0.01"/>
        <input name="fg" type="color3" nodename="joint_color"/>
        <input name="mix" type="float" nodename="socket"/>
      </mix>`

// Long gravity streaks on vertical faces, broken abrasion patches on paving.
// Widths are in world space so the pattern continues across pours and slab joints.
function weathering(cast) {
  return `
      <multiply name="flow_coord" type="vector3">
        <input name="in1" type="vector3" nodename="p"/>
        <input name="in2" type="vector3" value="${cast ? '2.85,0.36,2.9' : '4.3,5.1,6.85'}"/>
      </multiply>
      <fractal3d name="flow" type="float">
        <input name="position" type="vector3" nodename="flow_coord"/>
        <input name="octaves" type="integer" value="5"/>
        <input name="diminish" type="float" value="0.61"/>
      </fractal3d>
      <multiply name="traces" type="vector3">
        <input name="in1" type="vector3" nodename="p"/>
        <input name="in2" type="vector3" value="${cast ? '27,0.84,28' : '38,43,67'}"/>
      </multiply>
      <fractal3d name="channels" type="float">
        <input name="position" type="vector3" nodename="traces"/>
        <input name="octaves" type="integer" value="3"/>
        <input name="amplitude" type="float" value="0.56"/>
      </fractal3d>
      <add name="track" type="float">
        <input name="in1" type="float" nodename="flow"/>
        <input name="in2" type="float" nodename="channels"/>
      </add>
      ${
        cast
          ? `<normal name="face" type="vector3"/>
      <extract name="up" type="float">
        <input name="in" type="vector3" nodename="face"/>
        <input name="index" type="integer" value="1"/>
      </extract>
      <absval name="inclination" type="float">
        <input name="in" type="float" nodename="up"/>
      </absval>
      <mix name="runoff" type="float">
        <input name="bg" type="float" nodename="track"/>
        <input name="fg" type="float" value="0"/>
        <input name="mix" type="float" nodename="inclination"/>
      </mix>`
          : ''
      }
      <add name="broken" type="float">
        <input name="in1" type="float" nodename="${cast ? 'runoff' : 'track'}"/>
        <input name="in2" type="float" nodename="weather"/>
      </add>
      <smoothstep name="erosion" type="float">
        <input name="in" type="float" nodename="broken"/>
        <input name="low" type="float" value="0.66"/>
        <input name="high" type="float" value="1.07"/>
      </smoothstep>
      <smoothstep name="salts" type="float">
        <input name="in" type="float" nodename="broken"/>
        <input name="low" type="float" value="-0.27"/>
        <input name="high" type="float" value="0.03"/>
      </smoothstep>
      <mix name="washed" type="float">
        <input name="bg" type="float" value="1"/>
        <input name="fg" type="float" value="${cast ? 0.34 : 0.46}"/>
        <input name="mix" type="float" nodename="erosion"/>
      </mix>
      <mix name="patina" type="float">
        <input name="bg" type="float" value="${cast ? 1.49 : 1.39}"/>
        <input name="fg" type="float" nodename="washed"/>
        <input name="mix" type="float" nodename="salts"/>
      </mix>
      <multiply name="stone" type="color3">
        <input name="in1" type="color3" nodename="matrix"/>
        <input name="in2" type="float" nodename="patina"/>
      </multiply>
      <mix name="matte" type="float">
        <input name="bg" type="float" nodename="base_matte"/>
        <input name="fg" type="float" value="${cast ? 0.65 : 0.495}"/>
        <input name="mix" type="float" nodename="erosion"/>
      </mix>`
}

async function finish(T, load, name, tone, roughness, frequency, finishType) {
  const paving = finishType === 'paving'
  const pier = finishType === 'pier'
  const cast = pier || finishType === 'concrete'
  const weathered = paving || finishType === 'concrete'
  const surface = weathered ? 'stone' : 'matrix'
  const material = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide })
  material.name = name
  const rgb = new T.Color(tone)
  const shade = (k) =>
    rgb
      .toArray()
      .map((v) => v * k)
      .join(',')
  const source = `<materialx version="1.39" colorspace="lin_rec709">
    <nodegraph name="NG_${name}">
      <texcoord name="uv" type="vector2"/>
      <multiply name="scale" type="vector2">
        <input name="in1" type="vector2" nodename="uv"/>
        <input name="in2" type="vector2" value="${frequency}"/>
      </multiply>
      <position name="p" type="vector3"/>
      <multiply name="coord" type="vector3">
        <input name="in1" type="vector3" nodename="p"/>
        <input name="in2" type="vector3" value="${
          pier ? '15,16,15' : cast ? '11.6,2.4,12.2' : paving ? '31,27,33' : '3,1,3'
        }"/>
      </multiply>
      <fractal3d name="mottle" type="float">
        <input name="position" type="vector3" nodename="coord"/>
        <input name="octaves" type="integer" value="4"/>
        <input name="amplitude" type="float" value="${cast ? 0.26 : paving ? 0.3 : 0.19}"/>
      </fractal3d>
      <noise2d name="cast" type="float">
        <input name="texcoord" type="vector2" nodename="scale"/>
        <input name="amplitude" type="float" value="${cast ? 0.15 : 0.14}"/>
        <input name="pivot" type="float" value="0.5"/>
      </noise2d>
      <add name="stain" type="float">
        <input name="in1" type="float" nodename="mottle"/>
        <input name="in2" type="float" nodename="cast"/>
      </add>
      <multiply name="pores" type="vector2">
        <input name="in1" type="vector2" nodename="uv"/>
        <input name="in2" type="float" value="${cast ? 322 : paving ? 390 : 115}"/>
      </multiply>
      <noise2d name="grain" type="vector3">
        <input name="texcoord" type="vector2" nodename="pores"/>
        <input name="amplitude" type="float" value="${cast ? 0.25 : paving ? 0.22 : 0.12}"/>
      </noise2d>
      <extract name="fleck" type="float">
        <input name="in" type="vector3" nodename="grain"/>
        <input name="index" type="integer" value="0"/>
      </extract>
      <add name="weather" type="float">
        <input name="in1" type="float" nodename="fleck"/>
        <input name="in2" type="float" nodename="stain"/>
      </add>
      <smoothstep name="factor" type="float">
        <input name="in" type="float" nodename="${cast ? 'cement' : 'weather'}"/>
        <input name="low" type="float" value="0"/>
        <input name="high" type="float" value="1"/>
      </smoothstep>
      <mix name="matrix" type="color3">
        <input name="bg" type="color3" value="${shade(cast ? 0.52 : paving ? 0.48 : 0.61)}"/>
        <input name="fg" type="color3" value="${shade(cast ? 1.23 : paving ? 1.27 : 1.17)}"/>
        <input name="mix" type="float" nodename="factor"/>
      </mix>
      <mix name="base_matte" type="float">
        <input name="bg" type="float" value="${roughness + (cast ? 0.06 : paving ? 0.08 : 0.066)}"/>
        <input name="fg" type="float" value="${roughness - (cast ? 0.04 : paving ? 0.043 : 0.05)}"/>
        <input name="mix" type="float" nodename="factor"/>
      </mix>
      <add name="encoded" type="vector3">
        <input name="in1" type="vector3" nodename="${cast ? 'tooling' : 'grain'}"/>
        <input name="in2" type="vector3" value="0.5,0.5,1"/>
      </add>
      <normalmap name="relief" type="vector3">
        <input name="in" type="vector3" nodename="encoded"/>
        <input name="scale" type="float" value="${cast ? 0.14 : paving ? 0.128 : 0.05}"/>
      </normalmap>
      ${weathered ? weathering(cast) : ''}
      ${cast ? formwork(surface) : ''}
      <output name="albedo" type="color3" nodename="${cast ? 'concrete' : surface}"/>
      <output name="rough" type="float" nodename="${weathered ? 'matte' : 'base_matte'}"/>
      <output name="detail" type="vector3" nodename="relief"/>
    </nodegraph>
    <open_pbr_surface name="SR_${name}" type="surfaceshader">
      <input name="base_color" type="color3" nodegraph="NG_${name}" output="albedo"/>
      <input name="specular_roughness" type="float" nodegraph="NG_${name}" output="rough"/>
      <input name="geometry_normal" type="vector3" nodegraph="NG_${name}" output="detail"/>
    </open_pbr_surface>
    <surfacematerial name="${name}" type="material">
      <input name="surfaceshader" type="surfaceshader" nodename="SR_${name}"/>
    </surfacematerial>
  </materialx>`
  material.userData.mutracerMaterialX = await load.materialX({ source })
  return material
}

function assembly(T, scene, name, material) {
  const xyz = [],
    uv = [],
    colors = [],
    indices = []
  function face(points, tint = 1) {
    const start = xyz.length / 3
    const [a, b, c] = points.map((p) => new T.Vector3(...p))
    const [x, y, z] = b.sub(a).cross(c.sub(a)).toArray().map(Math.abs)
    for (const p of points) {
      xyz.push(...p)
      uv.push(x > z && x > y ? p[2] : p[0], y > Math.max(x, z) ? p[2] : p[1])
      colors.push(tint, tint, tint)
    }
    for (let i = 2; i < points.length; i++) indices.push(start, start + i - 1, start + i)
  }
  function box(x, y, z, X, Y, Z, k = 1, lean = 0, bevel = 0) {
    const low = [
      [x, y, z],
      [X, y, z],
      [X, y, Z],
      [x, y, Z],
    ]
    const high = low.map(([a, , b]) => [a + lean, Y - bevel, b])
    face(low, k)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      face([low[i], high[i], high[j], low[j]], k)
    }
    const top = bevel
      ? high.map(([a, , b], i) => [a + (i === 0 || i === 3 ? bevel : -bevel), Y, b + (i < 2 ? bevel : -bevel)])
      : high
    if (bevel) {
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4
        face([high[i], top[i], top[j], high[j]], k)
      }
    }
    face(top.reverse(), k)
  }
  // Share vertices across the sand surface to keep the grazing highlights continuous.
  function patch(nx, nz, point) {
    const base = xyz.length / 3
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i <= nx; i++) {
        const [x, y, z, k = 1] = point(i / nx, j / nz)
        xyz.push(x, y, z)
        uv.push(x, z)
        colors.push(k, k, k)
        if (i && j) {
          const a = base + j * (nx + 1) + i,
            b = a - nx - 1
          indices.push(b - 1, a - 1, b, b, a - 1, a)
        }
      }
  }
  function build() {
    const g = new T.BufferGeometry()
    for (const [key, values, size] of [
      ['position', xyz, 3],
      ['color', colors, 3],
      ['uv', uv, 2],
    ])
      g.setAttribute(key, new T.Float32BufferAttribute(values, size))
    g.setIndex(indices)
    g.computeVertexNormals()
    const mesh = new T.Mesh(g, material)
    mesh.name = name
    scene.add(mesh)
  }
  return { face, patch, box, build }
}

export async function setup({ THREE: T, load, rng, progress }) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(41, 16 / 9, 0.05, 600)
  const sun = new T.DirectionalLight(new T.Color(1, 0.52, 0.14), 13)
  sun.name = 'Sun'
  scene.add(sun)
  const sky = new T.Color(2.6, 1.32, 0.13)
  scene.background = sky
  scene.add(new T.AmbientLight(sky, 0.025))
  scene.userData.mutracerVolumes = [
    {
      bounds: { min: [-33, -1, -23.99], max: [28, 19, 32] },
      density: 0,
      color: [0.96, 0.78, 0.5],
      anisotropy: 0.21,
      noise: { size: [7, 4, 8], octaves: 3, coverage: 0.8, softness: 0.65, warp: 0.24 },
    },
    {
      bounds: { min: [-190, -7, -220], max: [190, 75, -24] },
      density: 0,
      color: [0.85, 0.612, 0.25],
      anisotropy: 0.02,
      baseHeight: 0,
      heightFalloff: 0.058,
      noise: { size: [36, 18, 32], octaves: 3, coverage: 0.83, softness: 0.58, warp: 0.4 },
    },
    {
      bounds: { min: [-160, -3, -175], max: [160, 23, -26] },
      color: [0.92, 0.698, 0.36],
      density: 0,
      anisotropy: 0.11,
      heightFalloff: 0.175,
      baseHeight: 0,
      edgeFade: 0.18,
      noise: { size: [44, 7, 39], octaves: 3, softness: 0.49, coverage: 0.77, warp: 0.24 },
    },
  ]
  await progress?.(0, 'Preparing stone finishes')
  const [concrete, pier, floor, sand] = await Promise.all([
    finish(T, load, 'Shuttering', 0xa3988e, 0.5, [34, 3.4], 'concrete'),
    finish(T, load, 'DryCast', 0xada69d, 0.58, [28, 30], 'pier'),
    finish(T, load, 'Basalt', 0x69605a, 0.215, [14.43, 18.51], 'paving'),
    finish(T, load, 'Ochre', 0xd6a977, 0.79, [2, 14], 'sand'),
  ])
  const basic = (color, roughness = 0.75) =>
    new T.MeshStandardMaterial({ color, roughness, vertexColors: true, side: T.DoubleSide })
  const mass = assembly(T, scene, 'Monolith', concrete),
    supports = assembly(T, scene, 'Piers', pier),
    slabs = assembly(T, scene, 'Pavement', floor)
  const iron = assembly(T, scene, 'Blackened steel', basic(0x30251d, 0.4)),
    city = assembly(T, scene, 'Skyline', basic(0x584a39))
  const dunes = assembly(T, scene, 'Drifts', sand)
  await progress?.(0.12, 'Building the hall')
  hall(T, scene, mass, supports, slabs, iron, rng)
  await progress?.(0.6, 'Shaping dunes and skyline')
  landscape(city, dunes, rng)
  surveyor(T, scene)
  await progress?.(0.88, 'Assembling meshes')
  for (const group of [mass, supports, slabs, iron, city, dunes]) group.build()
  await progress?.(1, 'Landscape ready')
  return { scene, camera }
}

function hall(T, scene, mass, supports, slabs, iron, rng) {
  const box = mass.box
  // Roof pierced by a long shaft, and a deep lintel above the city opening.
  box(-32, 16, -24, -15, 18, 32)
  box(-12, 16, -24, 26, 18, 32)
  box(-15, 16, -24, -12, 18, -13)
  box(-15, 16, 13, -12, 18, 32)
  box(-32, 11, -24, 26, 16, -21)
  box(-32, 0, -24, -18.9, 16, 32)
  box(-23, 0, 30, 26, 16, 32)
  // Cantilever with two shadow gaps in its fascia.
  box(-1, 9.5, -18, 23, 16, 32)
  for (const [lo, hi] of [
    [9.5, 10.42],
    [11, 12.18],
    [12.74, 16],
  ]) {
    box(-1.84, lo, -3, -1, hi, 30)
  }
  box(-1.84, 9.5, -18, -1, 16, -3)
  box(4.4, 2.4, -21, 19, 5.42, -11)
  box(4.4, 6.35, -21, 19, 9.5, -11)
  box(6.3, 5.42, -21, 19, 6.35, -11)
  iron.box(6.26, 5.42, -21, 6.3, 6.35, -11)

  box(5.8, 1, -21, 19, 2.4, -11)
  box(3.56, 0, -21, 19, 1.92, -20)
  box(5.8, 1, 10.35, 19, 9.5, 31)
  for (const z of [-6, 8]) {
    supports.box(3.5, 1.92, z, 7.5, 9.5, z + 2.35, 1, 3.45)
  }
  // A bright slot at the head of the stairs, crossed by a maintenance bridge.
  box(15, 1.9, -11, 18, 10, -5.25)
  box(15, 1.9, -3.8, 18, 10, 11)
  const slot = new T.RectAreaLight(new T.Color(1, 0.45, 0.08), 21, 1.48, 8)
  slot.position.set(14.1, 5.8, -4.525)
  slot.lookAt(0, 1, -4.525)
  scene.add(slot)
  const shaft = new T.SpotLight(new T.Color(1, 0.63, 0.26), 19200, 0, 0.14, 0.82)
  shaft.name = 'Skylight'
  shaft.userData.mutracerRadius = 0.38
  scene.add(shaft, shaft.target)
  const sidelight = new T.RectAreaLight(new T.Color(1, 0.57, 0.25), 3.85, 8, 3)
  sidelight.position.set(-18.1, 5.7, 6.1)
  sidelight.lookAt(-7, 0, 11)
  scene.add(sidelight)
  const fringe = new T.SpotLight(new T.Color(1, 0.62, 0.27), 10800, 0, 0.185, 0.72)
  fringe.name = 'South skylight'
  fringe.userData.mutracerRadius = 0.48
  scene.add(fringe, fringe.target)
  const reflected = new T.SpotLight(new T.Color(1, 0.55, 0.19), 1820, 0, 0.21, 0.85)
  reflected.position.set(-6, 10, 5)
  reflected.target.position.set(-0.4, 0.6, 1)
  reflected.userData.mutracerRadius = 0.65
  scene.add(reflected, reflected.target)
  // Light spilling through the base of the opening.
  const spill = new T.SpotLight(new T.Color(1, 0.46, 0.085), 11400, 0, 0.116, 0.84)
  spill.position.set(14.65, 4.8, -4.52)
  spill.target.position.set(-2.85, 0, 3.1)
  spill.userData.mutracerRadius = 0.16
  scene.add(spill, spill.target)
  const bounce = new T.RectAreaLight(new T.Color(1, 0.47, 0.135), 1.75, 16, 4)
  bounce.position.set(-15, 12, -1)
  bounce.lookAt(3, 4, 0)
  scene.add(bounce)
  const glow = new T.Mesh(
    new T.PlaneGeometry(1.48, 8),
    new T.MeshBasicMaterial({ color: new T.Color(45, 20, 3), side: T.DoubleSide })
  )
  glow.rotation.y = -Math.PI / 2
  glow.position.set(15.24, 5.8, -4.525)
  glow.name = 'Solar slit'
  scene.add(glow)
  // Steel access doors at the ends of the walkway.
  for (const z of [-10.94, 10.29]) {
    for (const x of [10, 10.85]) iron.box(x, 6, z - 0.05, x + 0.828, 8.42, z + 0.05, 0.58)
    iron.box(9.91, 8.42, z - 0.11, 11.8, 8.54, z + 0.11)
    for (const x of [9.91, 11.71]) iron.box(x, 6, z - 0.11, x + 0.09, 8.42, z + 0.11)
  }
  iron.box(10, 5.8, -11, 11.7, 6.05, 11)
  for (const x of [10.04, 11.64]) {
    for (let i = 0; i <= 21; i++) iron.box(x, 6.05, i - 11, x + 0.034, 7.04, i - 10.966)
    for (const y of [6.4, 6.72, 7]) iron.box(x, y, -11, x + 0.04, y + 0.035, 11)
  }
  for (let i = 0; i < 16; i++) {
    const x = -2.6 + i * 0.385
    const h = 0.12 * (i + 1)
    box(x, 0, -20, x + 0.385, h - 0.03, 30, 0.91 + 0.14 * rng())
    slabs.box(x - 0.032, h - 0.03, -20, x + 0.385, h, 30, 1.48, 0, 0.005)
  }
  box(3.56, 0, -20, 23, 1.92, 30)
  box(-30, -0.42, -25, 24, -0.04, 32, 0.54)
  for (let i = -14; i < 2; i++)
    for (let j = -12; j < 15; j++) {
      const x = 2 * i,
        z = 2 * j
      slabs.box(x, -0.08, z, x + 1.991, 0.002 * rng(), z + 1.991, 0.91 + 0.18 * rng(), 0, 0.006)
    }
}

function landscape(city, dunes, rng) {
  // Wind-eroded sandbanks beyond the hall.
  const { sin, cos, exp } = Math
  dunes.patch(240, 145, (u, v) => {
    const x = 340 * u - 170,
      z = -230 + 211 * v
    const y =
      -0.56 +
      Math.min(1, (-19 - z) / 26) *
        (1.02 +
          1.38 * sin(0.15 * x + 0.08 * z) +
          0.72 * cos(0.23 * z + 0.09 * x) +
          0.31 * sin(0.34 * x - 0.29 * z))
    return [x, y, z]
  })
  for (let i = 0; i < 22; i++) {
    const x = i === 0 ? -15 : rng() * 136 - 25,
      z = i === 0 ? -92 : -120 - 95 * rng(),
      h = i === 0 ? 19 : 6 + rng() * 22
    city.box(x, -4, z, x + 3.6, h, z + 8)
    for (let j = 0; j < 12; j++) {
      const t = rng()
      city.box(
        x - 3 * t * t,
        -4,
        z + rng() * 7,
        x + 4 + 7 * t * t,
        h * (1 - t) * 0.93,
        z + 9 + rng() * 6,
        0.55 + 0.42 * rng()
      )
    }
    // Recessed service cores and uneven crowns survive above the dust line.
    city.box(x + 0.48, h * 0.86, z + 0.2, x + 2.93, h * 1.055, z + 7)
    city.box(x - 1.25, -3, z + 1, x + 0.3, h * 0.81, z + 9)
    for (let n = 0; n < 5; n++)
      city.box(x + 4 + n * 1.46, -4, z + 5, x + 6 + n * 1.46, h * (0.4 - n * 0.067), z + 11)
    for (let j = 0; j < 4; j++) city.box(x + j, h, z + 3, x + j + 0.102, h + 1.9 + rng() * 3.2, z + 3.09)
  }
  // The apron is almost flush with the paving. Spread wind ripples over
  // each crest and bury the trailing edges just below the stone.
  function drift(x, z, w, l, h, angle = 0) {
    const near = z > 4 && x < -3
    dunes.patch(near ? 150 : 72, near ? 108 : 52, (u, v) => {
      const a = 2 * u - 1,
        b = 2 * v - 1
      const X = x + a * w * cos(angle) - b * l * sin(angle)
      const Z = z + a * w * sin(angle) + b * l * cos(angle)
      const bend = b + 0.14 * sin(a * 4 + z) + 0.11 * sin(a * 2.8 + x)
      const height =
        h * exp(-4 * a * a - (bend > 0 ? 8 : 3.7) * bend * bend) * Math.min(1, (1 - a * a) * 4, (1 - b * b) * 4)
      const phase = 30 * Z + 8 * X + 3.5 * sin(2 * X + 0.4 * Z) + sin(3 * Z + X)
      const ripple = (sin(phase) + 0.26 * sin(phase * 2)) * 0.0056 * Math.min(1, height * 36)
      const edge = 0.003 * sin(6 * X + 2 * Z) * cos(9 * Z - X) + 0.0028 * (rng() - 0.5)
      const tread = Math.min(1.92, Math.max(0, ((X + 2.6) * 0.12) / 0.385))
      const weight = Math.min(1, height * 22)
      return [
        X,
        tread + height + ripple * weight + edge - (near ? 0.007 : 0.03),
        Z,
        near ? 0.33 + 0.49 * weight : 1,
      ]
    })
  }
  // Flecks of broken aggregate mostly collect at the edges of the drifts.
  function debris(x, z, width, depth, count) {
    for (let i = 0; i < count; i++) {
      const X = x + (rng() + rng() - 1) * width,
        Z = z + (rng() + rng() - 1) * depth
      const r = 0.004 + 0.034 * rng() ** 4,
        k = 0.24 + 0.68 * rng()
      const peak = [X, 0.003 + r * (0.18 + 0.43 * rng()), Z]
      const ring = []
      for (let j = 0; j < 5; j++) {
        const a = 1.257 * j + 0.51 * rng()
        ring.push([X + r * cos(a), -0.001, Z + 0.65 * r * sin(a)])
      }
      for (let j = 0; j < 5; j++) dunes.face([ring[(j + 1) % 5], ring[j], peak], k)
    }
  }
  debris(-11, 12.6, 4.8, 2.7, 1650)
  debris(-9.1, 15.1, 4, 1.9, 1350)
  debris(-5.5, 5.2, 3, 4.1, 900)
  drift(-19, -20, 8, 7, 1.85, 0.24)
  drift(-2.7, -20, 4, 6, 0.43, 0.1)
  drift(-13.8, 13.1, 3, 1.27, 0.052, -0.18)
  drift(-11.76, 14.34, 2.76, 1.45, 0.117, 0.08)
  drift(-13.2, 11.8, 2.8, 1.13, 0.098, 0.2)
  drift(-2.1, 5.2, 2.1, 0.87, 0.135, -0.08)
  drift(-15.5, 7, 3.8, 1.25, 0.13, 0.28)
  drift(0.4, -10, 6, 3, 0.58)
  drift(1, -1.5, 5.7, 1.4, 0.24, 0.42)
  drift(1.2, 10, 5, 2.8, 0.47, -0.22)
}

function surveyor(T, scene) {
  // A solitary surveyor provides a human scale at the threshold.
  const figure = new T.Group()
  figure.name = 'Surveyor'
  const cloth = new T.MeshStandardMaterial({ color: 0x231e19, roughness: 0.92 })
  function part(g, x, y, z) {
    const m = new T.Mesh(g, cloth)
    m.position.set(x, y, z)
    figure.add(m)
    return m
  }
  const coat = [
    [0.26, 0.64],
    [0.21, 1.1],
    [0.245, 1.44],
    [0.2, 1.51],
    [0.12, 1.55],
  ].map((p) => new T.Vector2(...p))
  part(new T.LatheGeometry(coat, 18), 0, 0, 0).scale.z = 0.68
  part(new T.SphereGeometry(0.125, 16, 12), 0, 1.67, 0).scale.y = 1.18
  part(new T.CylinderGeometry(0.14, 0.15, 0.15, 16), 0, 1.52, 0)
  for (const sign of [-1, 1]) {
    part(new T.CylinderGeometry(0.095, 0.062, 0.78, 10), sign * 0.107, 0.44, 0).rotation.z = sign * 0.036
    part(new T.BoxGeometry(0.146, 0.115, 0.29), sign * 0.122, 0.059, -0.046)
    part(new T.CapsuleGeometry(0.078, 0.498, 6, 10), sign * 0.235, 1.19, 0).rotation.z = sign * 0.11
    part(new T.SphereGeometry(0.058, 10, 8), sign * 0.27, 0.86, 0).scale.y = 1.46
  }
  figure.position.set(-4, 0, -18.4)
  figure.scale.set(0.82, 1, 0.88)
  figure.rotation.y = 0.35
  scene.add(figure)
}
