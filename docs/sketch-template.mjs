// Sketch template · Y up, metres. Copy to sources/<id>/<id>.mjs and rename.
// A small room with a lamp, three camera views and a click-to-drop ball.

export const output = {
  duration: 8, fps: 24, size: [1280, 720], spp: 32,
  render: { bounces: 6 },
  denoise: 'oidn',
  display: { toneMapping: 'agx', toneMappingExposure: 1 },
}

const VIEWS = [
  // [eye, target, fov]
  [[3.2, 1.6, 3.6], [0, 0.6, 0], 40],
  [[0, 3.4, 0.01], [0, 0, 0], 55],
  [[1.1, 0.5, 1.4], [0, 0.45, 0], 32],
]

export const controls = {
  view: { type: 'choice', label: 'View', camera: true, options: ['Wide', 'Top', 'Close'], default: 'Wide' },
  lamp: { type: 'toggle', label: 'Lamp', icon: 'lamp', default: true, transition: { duration: 0.4, ease: 'inOutSine' } },
  spin: { type: 'number', label: 'Spin', min: 0, max: 2, step: 0.1, default: 1 },
}

const rigs = new WeakMap() // scene -> objects frame() and behavior() need

export function setup({ THREE: T }) {
  const scene = new T.Scene()
  scene.background = new T.Color(0x0b0c10)
  const camera = new T.PerspectiveCamera(40, 16 / 9, 0.05, 50)

  const mat = (color, roughness = 0.6, metalness = 0) => new T.MeshStandardMaterial({ color, roughness, metalness })
  const floor = new T.Mesh(new T.BoxGeometry(4, 0.1, 4), mat(0x8a8178))
  floor.name = 'Floor'
  floor.position.y = -0.05
  const statue = new T.Mesh(new T.TorusKnotGeometry(0.3, 0.1, 160, 24), mat(0xc9a46a, 0.25, 1))
  statue.name = 'Statue'
  statue.position.y = 0.6
  const shade = new T.Mesh(new T.SphereGeometry(0.12, 32, 16), new T.MeshStandardMaterial({ color: 0x000000, emissive: 0xffd9a0 }))
  shade.name = 'Lamp'
  shade.position.set(-0.9, 1.4, -0.6)
  const bulb = new T.PointLight(0xffd9a0, 0, 0, 2)
  bulb.position.copy(shade.position)
  const fill = new T.DirectionalLight(0x9fb4ff, 0.4)
  fill.position.set(2, 3, 1)
  scene.add(floor, statue, shade, bulb, fill)

  rigs.set(scene, { T, statue, shade, bulb, balls: [] })
  return { scene, camera }
}

export function frame({ scene, camera, t, state }) {
  const { statue, shade, bulb } = rigs.get(scene)
  const [eye, target, fov] = VIEWS[state.view]
  camera.position.set(...eye)
  camera.lookAt(...target)
  camera.fov = fov
  camera.updateProjectionMatrix()
  camera.userData.mutracerLens = { fStop: 4, focusDistance: 'Statue' }

  statue.rotation.y = t * state.spin * Math.PI / 2   // absolute: depends only on t and state
  bulb.intensity = 12 * state.lamp
  shade.material.emissiveIntensity = 3 * state.lamp
}

// Viewer only. Owns the balls; frame() never touches them.
export function behavior({ scene, rng }) {
  const rig = rigs.get(scene)
  const { T } = rig
  const radius = 0.08
  return {
    click({ object, point }) {
      if (object.name !== 'Floor') return
      const ball = new T.Mesh(new T.SphereGeometry(radius, 32, 16),
        new T.MeshStandardMaterial({ color: new T.Color().setHSL(rng(), 0.6, 0.5), roughness: 0.3 }))
      ball.position.set(point.x, 1.5, point.z)
      ball.userData.velocity = 0
      scene.add(ball)
      rig.balls.push(ball)
    },
    advance(dt) {
      let moving = false
      for (const ball of rig.balls) {
        const v = ball.userData.velocity - 9.81 * dt
        ball.position.y += v * dt
        if (ball.position.y < radius) {
          ball.position.y = radius
          ball.userData.velocity = Math.abs(v) > 0.3 ? -v * 0.55 : 0
        } else ball.userData.velocity = v
        moving ||= ball.userData.velocity !== 0 || ball.position.y > radius
      }
      return moving // false lets the render converge until the next click
    },
  }
}
