// Pulse Press · Y up, metres. Three pneumatic stamps playing a two-second beat.
export const requires = ['rapier']
export const output = {
  duration: 6, fps: 30, size: [1280, 720], spp: 4, denoise: 'temporal',
  render: { bounces: 5 },
  display: { toneMapping: 'agx', toneMappingExposure: 1, agxContrast: 1.25 },
}
export const ui = { layout: 'bar', theme: 'dark', accent: '#ffae39' }
export const controls = {
  view: { type: 'choice', label: 'View', camera: true, options: ['Studio', 'Close', 'Side'], default: 'Studio' },
  beat: { type: 'choice', label: 'Beat', options: ['Wave', 'Reverse', 'Unison'], default: 'Wave' },
  paint: { type: 'choice', label: 'Vinyl', options: ['Citrus', 'Candy'], default: 'Citrus' },
}

const period = 2, hz = 120, radius = .25, center = .255, top = .74, stroke = .525, shell = .003
const rigs = new WeakMap()
const ease = x => .5 - .5 * Math.cos(Math.PI * Math.max(0, Math.min(1, x)))
const height = t => top - stroke * ease((t - .2) / .35) * ease((1 - t) / .22)

// The stations are identical and never touch. Sample one physical cycle, then
// give each station its own phase. No solver work on seeks or control changes.
async function cycle(R, progress, signal) {
  const world = new R.World({ x: 0, y: -9.81, z: 0 })
  try {
    world.timestep = 1 / hz
    world.createCollider(R.ColliderDesc.cuboid(.4, .1, .4).setTranslation(0, -.1, 0))
    const ram = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, top, 0))
    world.createCollider(R.ColliderDesc.cuboid(.4, .06, .4).setTranslation(0, .06, 0).setFriction(.05), ram)
    const ball = world.createSoftBody(R.SoftBodyDesc.sphere({ x: 0, y: center, z: 0 }, radius, 2)
      .setParticleRadius(shell).setMass(.4).setSoftness(52, .38).setLinearDamping(2))
    const rest = ball.particlePositions(), faces = ball.boundary(), keys = []
    const settle = hz / 2, steps = period * hz
    for (let i = -settle + 1; i <= steps; i++) {
      if (i % 24 === 0) {
        await progress?.((i + settle) / (steps + settle), 'Pressing vinyl')
        signal?.throwIfAborted()
      }
      ram.setNextKinematicTranslation({ x: 0, y: height(i / hz), z: 0 })
      world.step()
      if (i < 0) continue
      const xyz = ball.particlePositions()
      // Remove residual drift only after the last bounce, at rest.
      if (i > steps - 24) {
        const w = ease((steps - i) / 24)
        for (let j = 0; j < xyz.length; j++) xyz[j] = keys[0][j] + (xyz[j] - keys[0][j]) * w
      }
      keys.push(xyz)
    }
    return { rest, faces, keys }
  } finally {
    world.free()
  }
}

// Loop subdivision on a closed triangular mesh. Build the stencil once so
// printed features and highlights follow the same particles through impact.
function refine(faces, count) {
  const neighbors = Array.from({ length: count }, () => new Set())
  const edges = new Map(), indices = []
  function edge(a, b, opposite) {
    const key = Math.min(a, b) * count + Math.max(a, b)
    let e = edges.get(key)
    if (!e) {
      neighbors[a].add(b)
      neighbors[b].add(a)
      e = { a, b, c: opposite, index: count + edges.size }
      edges.set(key, e)
    } else e.d = opposite
    return e.index
  }
  for (let i = 0; i < faces.length; i += 3) {
    const a = faces[i], b = faces[i+1], c = faces[i+2]
    const u = edge(a,b,c), v = edge(b,c,a), w = edge(c,a,b)
    indices.push(a,u,w, b,v,u, c,w,v, u,v,w)
  }
  const size = count + edges.size
  function apply(src, dst) {
    for (let i = 0; i < count; i++) {
      const list = neighbors[i], w = 3 / (8 * list.size)
      let x = 0, y = 0, z = 0
      for (const j of list) {
        x += src[3*j]
        y += src[3*j+1]
        z += src[3*j+2]
      }
      dst[3*i] = .625 * src[3*i] + w * x
      dst[3*i+1] = .625 * src[3*i+1] + w * y
      dst[3*i+2] = .625 * src[3*i+2] + w * z
    }
    for (const { a, b, c, d, index } of edges.values()) {
      for (let k = 0; k < 3; k++)
        dst[3*index+k] = (3 * (src[3*a+k] + src[3*b+k]) + src[3*c+k] + src[3*d+k]) / 8
    }
  }
  return { indices, size, apply }
}

function skin(T, { rest, faces, keys }) {
  const coarse = refine(faces, rest.length / 3), fine = refine(coarse.indices, coarse.size)
  const particles = new Float32Array(rest.length), mid = new Float32Array(3 * coarse.size)
  const position = new T.BufferAttribute(new Float32Array(3 * fine.size), 3)
  const geometry = new T.BufferGeometry()
  geometry.setIndex(fine.indices)
  geometry.setAttribute('position', position)
  coarse.apply(rest, mid)
  fine.apply(mid, position.array)
  const uv = new T.BufferAttribute(new Float32Array(2 * fine.size), 2)
  for (let i = 0; i < fine.size; i++)
    uv.setXY(i, .5 + position.getX(i) / (2 * radius), .5 + (position.getY(i) - center) / (2 * radius))
  geometry.setAttribute('uv', uv)
  function pose(t) {
    const f = t * hz, i = Math.floor(f), u = f - i
    const a = keys[i], b = keys[i + 1]
    for (let j = 0; j < particles.length; j++) particles[j] = a[j] + (b[j] - a[j]) * u
    coarse.apply(particles, mid)
    fine.apply(mid, position.array)
    position.needsUpdate = true
    geometry.computeVertexNormals()
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
  }
  return { geometry, pose }
}

function print(T, id) {
  const n = 512, data = new Uint8Array(n*n*4)
  for (let i = 0; i < n*n; i++) {
    const x = Math.abs(2 * (i % n + .5) / n - 1), y = 2 * (Math.floor(i/n) + .5) / n - 1
    const dx = x - .265, dy = y - .165
    const eye = id === 1 ? Math.abs(dx) < .144 && Math.abs(Math.abs(dx) - Math.abs(dy)) < .059
      : id === 0 ? (dx/.072)**2 + (dy/.177)**2 < 1 : Math.abs(dx) < .15 && Math.abs(dy + 4*dx*dx - .04) < .045
    const mouth = id === 1 ? (x/.118)**2 + ((y+.215)/.153)**2 < 1
      : x < .322 && Math.abs(Math.hypot(x, y-.117) - .45) < .038 && y < 0
    const ink = eye || mouth
    data[4*i] = data[4*i+1] = data[4*i+2] = ink ? 12 : 255
    data[4*i+3] = 255
  }
  const map = new T.DataTexture(data, n, n)
  map.colorSpace = T.SRGBColorSpace
  map.needsUpdate = true
  return map
}

export async function setup({ THREE: T, RAPIER, progress, signal }) {
  const samples = await cycle(RAPIER, progress, signal)
  // Preserve the horizontal framing when the viewer opens its side panels.
  class StudioCamera extends T.PerspectiveCamera {
    updateProjectionMatrix() {
      this.zoom = Math.min(1, this.aspect / (16 / 9))
      super.updateProjectionMatrix()
    }
  }
  const scene = new T.Scene(), camera = new StudioCamera(30, 16 / 9, .01, 30)
  scene.background = new T.Color(0x101522)
  function put(parent, name, obj, x = 0, y = 0, z = 0) {
    obj.name = name
    obj.position.set(x, y, z)
    parent.add(obj)
    return obj
  }
  const mat = (color, roughness, metalness) => new T.MeshStandardMaterial({ color, roughness, metalness })
  const steel = mat(0xc7d1dc, .23, .96), gunmetal = mat(0x253144, .31, .74)
  const rubber = mat(0x101318, .46, .08), brass = mat(0xfba550, .235, .9)
  function drum(parent, name, r, bottom, h, material, bevel = .004) {
    const profile = [[0,0],[r-bevel,0],[r,.8*bevel],[r,h-bevel],[r-bevel,h],[0,h]]
    const g = new T.LatheGeometry(profile.map(p => new T.Vector2(...p)), 64)
    return put(parent, name, new T.Mesh(g, material), 0, bottom)
  }
  function station(id) {
    const group = put(scene, ['Alto', 'Bass', 'Tenor'][id], new T.Group(), (id - 1) * .82)
    const vinyl = new T.MeshPhysicalMaterial({ map: print(T, id), roughness: .32, clearcoat: .62, clearcoatRoughness: .19 })
    const trim = mat(0xffffff, .26, .32)
    const lamp = new T.MeshStandardMaterial({ color: 0x080808, emissiveIntensity: 2.2 })
    const { geometry, pose } = skin(T, samples)
    put(group, 'Balloon', new T.Mesh(geometry, vinyl))
    const ram = put(group, 'Stamp', new T.Group())
    drum(ram, 'Shoe', .346, -shell, .027 + shell, rubber)
    drum(ram, 'Rim', .36, .026, .052, steel)
    drum(ram, 'Housing', .355, .078, .105, gunmetal)
    drum(ram, 'Enamel', .357, .092, .068, trim)
    drum(ram, 'Shoulder', .27, .183, .036, gunmetal)
    drum(ram, 'Seal', .18, .219, .022, brass)
    drum(ram, 'Piston', .121, .24, .92, steel)
    drum(group, 'Sleeve', .165, 1.02, 4, gunmetal)
    drum(group, 'Collar', .178, 1.02, .055, brass)
    drum(group, 'Base', .375, -.236, .19, gunmetal)
    drum(group, 'Light band', .37, -.067, .028, lamp)
    drum(group, 'Anvil', .36, -.04, .04 + shell, steel)
    drum(group, 'Foot', .39, -.255, .039, rubber)
    const ribs = put(group, 'Knurl', new T.InstancedMesh(new T.BoxGeometry(.015, .106, .012), steel, 64))
    for (let i = 0; i < ribs.count; i++) {
      const theta = i * 2 * Math.PI / ribs.count
      ribs.setMatrixAt(i, new T.Matrix4().makeRotationY(theta)
        .setPosition(.375 * Math.sin(theta), -.14, .375 * Math.cos(theta)))
    }
    return { pose, ram, vinyl, trim, lamp }
  }
  const stations = [0,1,2].map(station)
  put(scene, 'Deck', new T.Mesh(new T.BoxGeometry(10,.1,9), mat(0x142233,.28,.52)), 0,-.305)
  put(scene, 'Backdrop', new T.Mesh(new T.BoxGeometry(15,12,.1), mat(0x1b3047,.63,.12)), 0,1,-1.35)
  function light(name, color, power, w, h, x, y, z) {
    put(scene, name, new T.RectAreaLight(color, power, w, h), x,y,z).lookAt(0,.23,0)
  }
  light('Softbox', 0xffeed7, 9, 2.5, 1.1, -1.5,1.65,1.6)
  light('Strip', 0xb7eaff, 14, .52, 2, 1.9,.85,1.2)
  light('Edge', 0x99dfff, 18, 2.8, .55, 0,.9,-.85)
  light('Fill', 0xffefe1, 3, 2.4, .55, .15,.28,1.7)
  rigs.set(scene, stations)
  return { scene, camera }
}

const palettes = [[0x00d9c2, 0xffb511, 0xff4436], [0xa67aff, 0xff458a, 0x5ccfff]]
const views = [
  [[.52,.58,3.75], [0,.25,0], 23],
  [[.09,.25,1.53], [0,.27,0], 29],
  [[2.48,1.03,2.66], [.18,.26,0], 24],
]
export function frame({ scene, camera, t, state }) {
  const [eye, aim, fov] = views[state.view]
  camera.position.set(...eye)
  camera.lookAt(...aim)
  camera.fov = fov
  camera.updateProjectionMatrix()
  const delay = [.45, -.45, 0][state.beat]
  rigs.get(scene).forEach(({ pose, ram, vinyl, trim, lamp }, i) => {
    const phase = (t + .58 + (1-i) * delay) % period
    pose(phase)
    ram.position.y = height(phase)
    vinyl.color.setHex(palettes[state.paint][i])
    trim.color.copy(vinyl.color)
    lamp.emissive.copy(vinyl.color)
    lamp.emissiveIntensity = .4 + 3 * (top - ram.position.y) / stroke
  })
}
