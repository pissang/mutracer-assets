// Christmas Express · Y up, metres. The long way home by daylight.
export const output = {
  duration: 300, fps: 24, size: [1280, 720], spp: 32, denoise: 'oidn',
  render: { bounces: 10 },
  display: {
    toneMapping: 'agx', toneMappingExposure: 1, agxContrast: 1.062,
    contrast: 1.025, saturation: 0.966, temperature: -0.049, tint: 0.012,
    vignette: 0.189, bloomIntensity: 0.012, bloomRadius: 0.31, bloomThreshold: 2.8,
    autoExposure: { metering: 'centerWeighted', compensation: 0.135, minEV: -0.9, maxEV: 3.15,
      speedUp: 3.3, speedDown: 1.45, highlightProtection: 0.69 },
  },
}
const trackside = {
  'Above the sofa': [[-1.238,2.449,0.525],[-1.244,2.145,-0.36],49],
  'Living room': [[-0.08,1.32,2.838],[0,1.22,-1.06],64],
  Spiral: [[-0.41,1.57,1.59],[1.29,1.51,0.17],48],
  Supper: [[2.26,1.215,2.104],[3.59,1.013,1.148],43],
  Tunnel: [[0.97,0.104,-1.85],[1.281,0.11,-1.406],32],
  Study: [[2.32,1.34,0.325],[4.02,1.22,-0.99],57],
  'Christmas tree': [[0.816,0.92,-2.26],[-0.165,0.938,-0.89],75],
  'Under the tree': [[-0.715,0.137,-1.873],[-0.235,0.127,-1.41],39],
  'Gift wagon': [[0.467,0.669,-2.283],[-0.126,0.507,-1.512],42],
}
const views = ['Journey', 'Driver', 'Carriage', 'Look back', ...Object.keys(trackside)]

// Times are in seconds on the five-minute loop. Return to the driver's
// view between cutaways. Direct seeking must give the same composition.
const cutaways = [
  [0,1.25,'Above the sofa'],
  [1.25,4.5,'Living room'],
  [9,14.5,'Carriage'],
  [22,27,'Look back'],
  [33,38,'Spiral'],
  [46,50,'Inside spiral'],
  [67,73,'Carriage'],
  [82,86,'Look back'],
  [92,96,'Supper'],
  [109,114,'Carriage'],
  [125,130,'Look back'],
  [137.25,139.25,'Gift wagon'],
  [142,145,'Christmas tree'],
  [150,154.5,'Carriage'],
  [163.75,166,'Tunnel'],
  [169,171.5,'Under the tree'],
  [178,182,'Look back'],
  [191,197,'Carriage'],
  [214,220,'Look back'],
  [231,236,'Inside spiral'],
  [247,253,'Study'],
  [262,267,'Carriage'],
  [297,300,'Above the sofa'],
]
function journey(t) {
  const local=t%output.duration
  return cutaways.find(([start,end])=>local>=start && local<end)?.[2] ?? 'Driver'
}
export const ui = { layout: 'bar', theme: 'dark', accent: '#f1ad57' }
export const controls = {
  view: { type: 'choice', label: 'View', options: views, default: 'Journey', camera: true },
  sun: { type: 'toggle', label: 'Direct sun', icon: 'sun', default: true,
    transition: { duration: 0.85, ease: 'inOutSine' } },
}

const { PI, sin, cos, hypot, abs } = Math
const tau = PI * 2
const sides = [-1, 1]
const rigs = new WeakMap()
const gauge = 0.032
const spirals = [
  { x: 1.36, z: 0.28, r: 0.43, turns: 6, top: 2.22, bottom: 1.28 },
  { x: 3.94, z: -0.91, r: 0.54, turns: 8.25, top: 2.02, bottom: 0.31 },
]

// Draft the horizontal alignment with tangent arcs. Heights are railhead
// elevations. Interpolate grades through the landings, then measure in 3D.
function railway(T) {
  const points = [], levels = [], marks = {}
  let x = -1.38, z = 0.2, heading = PI / 2, length = 0
  function add(a, b) {
    length += hypot(a - x, b - z)
    x = a
    z = b
    points.push({ x, z, length })
  }
  function straight(to) {
    const n = Math.round(cos(heading)), m = Math.round(sin(heading))
    const distance = (to - (n ? x : z)) * (n || m)
    if (distance <= 0) throw Error('Reversed railway segment')
    const count = Math.ceil(distance / 0.028)
    for (let j = 0; j < count; j++) add(x + n * distance / count, z + m * distance / count)
  }
  function arc(r, quarters) {
    const sign = Math.sign(quarters), angle = quarters * PI / 2
    const a = x - sign * r * sin(heading), b = z + sign * r * cos(heading)
    const count = Math.ceil(abs(angle) * r / 0.016)
    for (let j = 1; j <= count; j++) {
      const h = heading + angle * j / count
      add(a + sign * r * sin(h), b - sign * r * cos(h))
    }
    heading += angle
  }
  const mark = name => { marks[name] = points.length - 1 }
  const level = y => levels.push({ length, y })
  const [down, up] = spirals
  add(x, z)
  level(2.34)
  straight(1.16)
  arc(0.62, -1)
  straight(0.39)
  arc(0.54, -1)
  straight(down.z)
  level(down.top)
  mark('descent')
  arc(down.r, down.turns * 4)
  level(down.bottom)
  mark('screen')
  straight(-1.35)
  arc(0.51, 1)
  straight(2.05)
  level(1.17)
  mark('desk')
  straight(4.68)
  arc(0.5, 1)
  straight(-0.34)
  arc(0.46, 1)
  straight(3.78)
  arc(0.44, -1)
  straight(0.65)
  level(1.01)
  mark('bridge')
  straight(1.97)
  arc(0.58, 1)
  straight(2.05)
  level(0.9)
  mark('sideboard')
  straight(-1.35)
  arc(0.53, 1)
  straight(0)
  level(0.69)
  mark('sofa')
  straight(-1.44)
  arc(0.53, 1)
  straight(-0.17)
  arc(0.53, 1)
  mark('tea')
  straight(0.91)
  level(0.27)
  arc(0.49, -1)
  straight(1.23)
  arc(0.49, -1)
  straight(-0.99)
  level(0.029)
  mark('tunnel')
  arc(0.47, -1)
  straight(-0.09)
  arc(0.47, -1)
  straight(1.59)
  mark('rug')
  arc(0.54, -1)
  straight(2.05)
  level(0.029)
  mark('dining')
  straight(3.92)
  arc(0.56, -1)
  straight(up.z)
  level(up.bottom)
  mark('ascent')
  arc(up.r, -4 * up.turns)
  level(up.top)
  mark('return')
  straight(2.05)
  level(2.15)
  straight(-0.76)
  arc(0.62, -1)
  straight(0.2)
  level(levels[0].y)

  const grades = levels.slice(1).map((b, i) => (b.y - levels[i].y) / (b.length - levels[i].length))
  const slopes = levels.map((_, i) => {
    const a = grades[i - 1] || 0, b = grades[i] || 0
    if (i === 1 || i === 2) return grades[1]
    if (i === grades.length - 3 || i === grades.length - 2) return grades[grades.length - 3]
    return a * b > 0 ? 2 * a * b / (a + b) : 0
  })
  let span = 0
  const path = points.map(p => {
    while (p.length > levels[span + 1].length) span++
    const a = levels[span], b = levels[span + 1], d = b.length - a.length
    const u = (p.length - a.length) / d
    const y = a.y + (b.y - a.y) * u * u * (3 - 2 * u)
      + d * u * (1 - u) * ((1 - u) * slopes[span] - u * slopes[span + 1])
    return new T.Vector3(p.x, y, p.z)
  })
  const distances = [0]
  for (let i = 1; i < path.length; i++) distances.push(distances[i - 1] + path[i].distanceTo(path[i - 1]))
  const total = distances.at(-1)
  for (const name in marks) marks[name] = distances[marks[name]]
  function at(s) {
    s = (s % total + total) % total
    let a = 0, b = distances.length - 1
    while (b - a > 1) {
      const i = (a + b) >> 1
      if (s < distances[i]) b = i
      else a = i
    }
    return path[a].clone().lerp(path[b], (s - distances[a]) / (distances[b] - distances[a]))
  }
  const direction = (s, d = 0.02) => at(s + d).sub(at(s - d)).normalize()
  function pose(s, lateral = 0, height = 0) {
    const v = direction(s), p = at(s)
    p.x -= lateral * v.z
    p.z += lateral * v.x
    p.y += height
    return p
  }
  return { at, pose, direction, total, marks, distances }
}

// Time is proportional to distance except on the two long spirals.
// Ease into a faster cruise there and slow back down before the exits.
function timetable({ total, marks }) {
  const { descent, screen, ascent, return: back } = marks
  const runs = [0, descent, screen, ascent, back, total]
  const spiralWeight = 0.65
  const weights = runs.slice(1).map((s, i) => (s - runs[i]) * (i % 2 ? spiralWeight : 1))
  const rate = weights.reduce((a, b) => a + b) / output.duration
  return t => {
    let remain = (t % output.duration) * rate
    for (let i = 0; i < weights.length; i++) {
      if (remain <= weights[i]) {
        const u = remain / weights[i]
        const eased = u - (1 - spiralWeight) * sin(u * tau) / tau
        return runs[i] + (i % 2 ? eased * (runs[i + 1] - runs[i]) : remain)
      }
      remain -= weights[i]
    }
    return 0
  }
}

// The sky and the sun are the only light sources. A dark lower
// hemisphere keeps the floor of the courtyard from acting like sky.
function daylight(T, scene) {
  const w = 256, h = 128
  const pixels = new Float32Array(w*h*4)
  for (let j=0; j<h; j++) {
    const y = sin(PI*((j+0.5)/h-0.5))
    const horizon = y<0 ? Math.exp(y*16) : (1-y)**3
    const base = y<0 ? [0.12,0.13,0.15] : [2.6,3.49,5.52]
    const rgb = base.map((value,i) => value + ([6.8,7.58,8.42][i]-value)*horizon)
    for (let i=0; i<w; i++) pixels.set([...rgb,1],4*(j*w+i))
  }
  const sky = new T.DataTexture(pixels,w,h,T.RGBAFormat,T.FloatType)
  sky.mapping = T.EquirectangularReflectionMapping
  sky.colorSpace = T.LinearSRGBColorSpace
  sky.needsUpdate = true
  scene.environment = scene.background = sky
  const sun = new T.DirectionalLight(0xffedd7,0)
  sun.name = 'Morning sun'
  sun.position.set(-0.48,0.68,-1)
  scene.add(sun)
  return sun
}

function workshop(T, rng, parts) {
  const vec = p => p.isVector3 ? p : new T.Vector3(...p)
  const Y = vec([0, 1, 0])
  const put = (parent, o, name, p) => {
    o.name = name
    o.position.copy(vec(p))
    parent.add(o)
    return o
  }
  const group = (a, name, p = [0, 0, 0]) => put(a, new T.Group(), name, p)
  function finish(name, color, roughness = 0.55, metalness = 0, extra = {}) {
    const m = new T.MeshStandardMaterial({ color, roughness, metalness, ...extra })
    m.name = name
    return m
  }
  const colors = new Map()
  function paint(c) {
    if (c.isMaterial) return c
    if (!colors.has(c)) colors.set(c, finish('Paint ' + c.toString(16), c))
    return colors.get(c)
  }
  function mesh(a, geo, c, p = [0, 0, 0]) {
    const m = paint(c)
    return put(a, new T.Mesh(geo, m), m.name, p)
  }
  // Offline Sculta profiles are in metres. The extrusion axis is Y,
  // so turn flat parts upright before placing them along either side.
  const solids = new Map()
  function casting(a,name,c,p=[0,0,0]) {
    if (!solids.has(name)) {
      const g=parts.getObjectByName(name).geometry
      if (c.map) {
        const {position}=g.attributes
        const tex=new Float32Array(2*position.count)
        for (let j=0; j<position.count; j++) {
          tex[2*j]=position.getX(j)*2+position.getY(j)*0.7+0.51
          tex[2*j+1]=(position.getY(j)-position.getZ(j))*3.4+0.25
        }
        g.setAttribute('uv',new T.BufferAttribute(tex,2))
      }
      solids.set(name,g)
    }
    return mesh(a,solids.get(name),c,p)
  }
  function upright(a,name,c,p,turn=0) {
    const o=casting(a,name,c,p)
    o.rotation.set(PI/2,turn,0,'YXZ')
    return o
  }
  const cube = new T.BoxGeometry(), ball = new T.SphereGeometry(1, 16, 12)
  const pin = new T.CylinderGeometry(1, 1, 1, 12)
  function shape(a, geo, c, x, y, z, w, h, d) {
    const o = mesh(a, geo, c, [x, y, z])
    o.scale.set(w, h, d)
    return o
  }
  // Keep a consistent grain scale, even across differently sized boards.
  function panelUV(g,c,w,h,d) {
    const {position,uv} = g.attributes
    const timber = c.map === wood.map, scale = timber ? 1.25 : 0.48
    const u0 = rng(), v0 = rng()
    const faces = [[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]]
    const perFace = position.count/6
    for (let i=0; i<position.count; i++) {
      const [a,b] = faces[Math.floor(i/perFace)]
      const u = a*uv.getX(i), v = b*uv.getY(i)
      const turn = timber && b>a
      uv.setXY(i,u0+(turn?v:u)/scale,v0+(turn?-u:v)/(timber?0.44:scale))
    }
    return g
  }
  function box(a,c,x,y,z,w,h,d) {
    const geo = c.map ? panelUV(cube.clone(),c,w,h,d) : cube
    return shape(a,geo,c,x,y,z,w,h,d)
  }
  const oval = (a, c, x, y, z, w, h = w, d = w) => shape(a, ball, c, x, y, z, w, h, d)
  function cyl(a, c, x, y, z, r, h, top = r, n = 32) {
    return mesh(a, new T.CylinderGeometry(top, r, h, n), c, [x, y, z])
  }
  function ring(a, c, x, y, z, r, tube, axis = 'y') {
    const o = mesh(a, new T.TorusGeometry(r, tube, 7, 32), c, [x, y, z])
    if (axis === 'y') o.rotation.x = PI / 2
    if (axis === 'x') o.rotation.y = PI / 2
    return o
  }
  function rod(a, c, start, end, r, square = false) {
    const p = vec(start), q = vec(end)
    const o = mesh(a, square ? cube : pin, c, p.clone().lerp(q, 0.5))
    o.scale.set(r, p.distanceTo(q), r)
    o.quaternion.setFromUnitVectors(Y, q.clone().sub(p).normalize())
    return o
  }
  function tube(a, c, pts, r) {
    const curve = new T.CatmullRomCurve3(pts.map(vec))
    return mesh(a, new T.TubeGeometry(curve, pts.length * 4, r, 7), c)
  }
  // A soft box with real rounded edges, including the silhouette in close-ups.
  function soft(a, c, x, y, z, w, h, d, radius, segments = 6) {
    const g = new T.BoxGeometry(w, h, d, segments, segments, segments)
    if (c.map) panelUV(g,c,w,h,d)
    const { position, normal } = g.attributes
    const bound = vec([w / 2, h / 2, d / 2])
    const r = Math.min(radius, w * 0.499, h * 0.499, d * 0.499)
    const inner = bound.clone().addScalar(-r), min = inner.clone().negate()
    for (let i = 0; i < position.count; i++) {
      const p = new T.Vector3().fromBufferAttribute(position, i)
      for (const k of ['x','y','z']) {
        const u = p[k] / bound[k]
        p[k] = u === 0 ? 0 : Math.sign(u) * (inner[k] + r * (abs(u) * 1.5 - 0.5))
      }
      const center = p.clone().clamp(min, inner)
      const n = p.sub(center).normalize()
      center.addScaledVector(n, r)
      position.setXYZ(i, ...center.toArray())
      normal.setXYZ(i, ...n.toArray())
    }
    return mesh(a, g, c, [x, y, z])
  }
  // Bake rigid parts together by finish, retaining separate assemblies for animation.
  function batch(a) {
    a.updateWorldMatrix(true, true)
    const inverse = a.matrixWorld.clone().invert(), sets = new Map()
    a.traverse(o => {
      if (!o.isMesh) return
      if (!sets.has(o.material)) sets.set(o.material, [])
      sets.get(o.material).push(o)
    })
    for (const [m, items] of sets) {
      if (items.length === 1) continue
      const g = new T.BufferGeometry(), indices = []
      const size = items.reduce((n, o) => n + o.geometry.attributes.position.count, 0)
      const coords = new Float32Array(size * 3), normals = new Float32Array(size * 3)
      const uv = m.map && new Float32Array(size * 2)
      const v = new T.Vector3()
      let offset = 0
      for (const o of items) {
        const mat = inverse.clone().multiply(o.matrixWorld), nm = new T.Matrix3().getNormalMatrix(mat)
        const geo = o.geometry, { position, normal } = geo.attributes
        for (let i = 0; i < position.count; i++) {
          v.fromBufferAttribute(position, i).applyMatrix4(mat).toArray(coords, 3 * (offset + i))
          v.fromBufferAttribute(normal, i).applyNormalMatrix(nm).toArray(normals, 3 * (offset + i))
        }
        if (uv) uv.set(geo.attributes.uv.array, offset * 2)
        if (geo.index) for (const i of geo.index.array) indices.push(offset + i)
        else for (let i = 0; i < position.count; i++) indices.push(offset + i)
        offset += position.count
        o.removeFromParent()
      }
      g.setAttribute('position', new T.BufferAttribute(coords, 3))
      g.setAttribute('normal', new T.BufferAttribute(normals, 3))
      if (uv) g.setAttribute('uv', new T.BufferAttribute(uv, 2))
      g.setIndex(indices)
      mesh(a, g, m)
    }
  }
  // Tileable pigments, micro-relief and gloss from the same surface samples.
  function surface(name, w, h, rough, strength, sample) {
    const albedo = new Uint8ClampedArray(w*h*4), relief = new Float32Array(w*h)
    const gloss = new Uint8ClampedArray(w*h*4), normals = new Uint8ClampedArray(w*h*4)
    for (let j=0; j<h; j++) for (let i=0; i<w; i++) {
      const k = j*w+i
      const [r,g,b,z,glossiness] = sample(i,j,i/w,j/h)
      albedo.set([r,g,b,255],k*4)
      relief[k]=z
      gloss.set([255,255*(rough-glossiness),255,255],k*4)
    }
    for (let j=0; j<h; j++) for (let i=0; i<w; i++) {
      const k = j*w+i
      const dx = strength*(relief[j*w+(i+w-1)%w]-relief[j*w+(i+1)%w])
      const dy = strength*(relief[((j+h-1)%h)*w+i]-relief[((j+1)%h)*w+i])
      const scale = 127.5/hypot(dx,dy,1)
      normals.set([127.5+dx*scale,127.5+dy*scale,127.5+scale,255],k*4)
    }
    function texture(data,channel) {
      const map = new T.DataTexture(new Uint8Array(data.buffer),w,h)
      map.name = name + ' · ' + channel
      if (data===albedo) map.colorSpace=T.SRGBColorSpace
      map.wrapS=map.wrapT=T.RepeatWrapping
      map.magFilter=map.minFilter=T.LinearFilter
      map.needsUpdate=true
      return map
    }
    return finish(name,0xffffff,1,0,{map:texture(albedo,'pigment'),normalMap:texture(normals,'grain'),
      roughnessMap:texture(gloss,'roughness')})
  }
  // Periodic value noise. Long, uneven fibres and knots share one UV space.
  const noiseTable = Float32Array.from({length:256*256},()=>rng()*2-1)
  function noise(u,v,w,h) {
    const x = u*w, y = v*h, i = Math.floor(x), j = Math.floor(y)
    const fx = x-i, fy = y-j, tx=fx*fx*(3-2*fx), ty=fy*fy*(3-2*fy)
    const a = i & (w-1), b = (i+1) & (w-1)
    const c = (j & (h-1))*256, d = ((j+1) & (h-1))*256
    return (1-ty)*((1-tx)*noiseTable[c+a]+tx*noiseTable[c+b])
         + ty*((1-tx)*noiseTable[d+a]+tx*noiseTable[d+b])
  }
  function variant(base,name,color,roughness=1) {
    const m = base.clone()
    m.name=name
    m.color.setHex(color)
    m.roughness=roughness
    return m
  }
  const wood = surface('Quarter sawn oak',1024,512,0.415,0.155,(i,j,u,v)=>{
    const knot = hypot((u-0.36)*2.2,v-0.54)
    const eye = Math.exp(-knot*23)
    const f = v+0.012*noise(u,v,4,4)+0.004*noise(u,v,8,16)+0.07*eye
    const bands = 0.5+0.5*cos(tau*(f*28+noise(u,f,2,16)))
    const late = bands**7
    const rays = noise(u,f,16,256)
    const pore = Math.max(0,noise(u,f,64,256)-0.45)*rng()*2
    const n = 14*noise(u,f,2,8)+7*noise(u,f,4,64)+8*rays-18*late-52*pore
      -eye*(64+36*sin(knot*415))+6*(rng()-0.5)
    return [202+n,153+n,103+n*0.89,0.18*rays-0.25*late-pore,-0.14*pore+0.042*rays]
  })
  const plank = [0xd6c5ab,0xe5d1b8,0xcbbaa7,0xe0c8a6].map((c,i)=>variant(wood,'Oiled board '+i,c,0.79))
  const ply = variant(wood,'Baltic birch',0xffefdb)
  const tieWood = variant(wood,'Creosote sleepers',0x694d48)
  const plaster = surface('Eggshell plaster',256,256,0.84,0.16,(i,j,u,v)=>{
    const f = noise(u,v,64,64)+0.6*(rng()-0.5)
    const n = f*4+noise(u,v,4,4)*2
    return [245+n,239+n,228+n,f*0.35,0.018*f]
  })
  const cloth = surface('Basket weave',512,512,0.9,0.32,(i,j,u,v)=>{
    const thread = (cos(i*PI/2)*sin(j*PI/4)+cos(j*PI/2)*sin(i*PI/4))*0.35
    const fibre = noise(u,v,8,256)+noise(u,v,256,8)+rng()-0.5
    const k = 213+thread*45+fibre*16+noise(u,v,8,8)*7
    return [k,k-2,k-4,thread+fibre*0.11,thread*0.14]
  })
  const linen = variant(cloth,'Oatmeal linen',0xb5aba3)
  const pillow = variant(cloth,'Undyed cotton',0xfff7e6)
  const velvet = variant(cloth,'Fir velvet',0x28624a)
  const curtain = variant(cloth,'Flax curtains',0xffe8cf)
  curtain.side = T.DoubleSide
  const plaid = surface('Brushed cotton check',512,512,0.89,0.25,(i,j)=>{
    const n = (i%128<67)+(j%128<67)
    const pile = 0.21*(cos(i*PI/2)+cos(j*PI/2))+rng()*0.28
    const stripe=i%128<3 || j%128<3 || abs(i%128-58)<2 || abs(j%128-58)<2
    const [r,g,b] = stripe ? [247,201,128] : [[197,37,42],[149,22,34],[66,26,39]][n]
    return [r+31*pile,g+31*pile,b+31*pile,pile,pile*0.11]
  })
  const peel = surface('Citrus peel',256,128,0.45,0.22,(i,j,u,v)=>{
    const d = noise(u,v,128,64), k=10*d+noise(u,v,8,4)*11
    return [251+k,125+k,14+k,d*0.49,0.085*d]
  })
  // Axial polishing marks on the running face, darker scale down the web.
  const iron=surface('Burnished rail',512,128,0.41,0.042,(i,j,u,v)=>{
    const brush=noise(u,v,8,128)+noise(u,v,32,128)*0.36
    const ox=noise(u,v,32,8)
    const top=Math.max(0,Math.min(1,(v-0.76)*11+brush*0.09))
    const b=103+115*top+12*brush+14*ox
    return [b+10-14*top,b+1,b-6+11*top,brush*0.38,top*0.252+brush*0.047]
  })
  iron.metalness=0.975
  // Cast iron and oil-darkened steel share a stippled surface.
  const castingSkin = surface('Stove enamel',256,256,0.42,0.115,(i,j,u,v)=>{
    const grain=noise(u,v,128,128), patina=noise(u,v,16,16)
    const a=219+13*grain+12*patina
    return [a,a,a,grain*0.42,0.053*patina+0.044*grain]
  })
  castingSkin.metalness=0.52
  const gunmetal=variant(castingSkin,'Blued steel',0x32393b,0.8)
  const aged=variant(castingSkin,'Antique brass',0xf1b362,0.68)
  aged.metalness=0.89
  const brass = finish('Brushed brass', 0xffbf66, 0.162, 0.967)
  const nickel = finish('Nickel', 0xd6dce2, 0.165, 0.98)
  const ink = finish('Satin black', 0x242932, 0.27, 0.62)
  return { T, rng, put, vec, group, mesh, casting, upright, box, soft, oval, cyl, ring, rod, tube, batch,
    finish, wood, cloth:linen, plaid, brass, nickel, ink, plank, plaster, ply, tieWood,
    iron, peel, pillow, velvet, curtain, variant, surface, noise, gunmetal, aged, castingSkin }
}

function permanentWay(k, scene, route, decor) {
  const { T, group, mesh, box, cyl, rod, batch, nickel, brass, ink } = k
  const { at, pose, direction, distances, total, marks } = route
  const track = group(scene, 'Main line')
  // Sweep rectangular profiles continuously so even the inside rail has no gaps.
  function beam(name, c, center, y, width, height) {
    const xyz = [], indices = [], tex = []
    const corners = [[-1,1],[1,1],[1,-1],[-1,-1]]
    for (const s of distances) {
      const i = xyz.length / 3
      for (let side = 0; side < 4; side++) {
        for (const [u,v] of [corners[side], corners[(side + 1) % 4]]) {
          tex.push(s/0.73, (side%2 ? v*height : u*width)/0.43+0.5)
          xyz.push(...pose(s, center + u * width / 2, y + v * height / 2).toArray())
        }
        const a = i + side * 2
        if (i) indices.push(a - 8, a - 7, a, a, a - 7, a + 1)
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(tex, 2))
    g.setIndex(indices)
    g.computeVertexNormals()
    mesh(track, g, c).name = name
  }
  beam('Birch roadbed', k.ply, 0, -0.016, 0.093, 0.014)
  for(const y of [-0.0127,-0.016,-0.0193]) beam('Ply edge',0x9e603d,0,y,0.0932,0.00061)
  // Section through the foot, web and rounded head of the rolled rail.
  const railProfile=[[-1.85,-3.9],[-1.85,-3.42],[-0.48,-3.05],[-0.48,-1.32],
    [-1.25,-1.1],[-1.38,-0.38],[-1.09,-0.07],[0,0],[1.09,-0.07],[1.38,-0.38],
    [1.25,-1.1],[0.48,-1.32],[0.48,-3.05],[1.85,-3.42],[1.85,-3.9]]
  for (const side of sides) {
    const path=[], uv=[], index=[], stride=railProfile.length
    for(const s of distances) {
      const p=at(s), v=direction(s)
      for (const [x,y] of railProfile) {
        const a=path.length/3, offset=side*gauge/2+x*0.001
        path.push(p.x-offset*v.z,p.y+y*0.001,p.z+offset*v.x)
        uv.push(s/0.19,0.915+y*0.207)
        if(a>=stride && a%stride) index.push(a-stride-1,a-stride,a-1,a-1,a-stride,a)
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(path,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(index)
    g.computeVertexNormals()
    mesh(track,g,k.iron)
  }
  const sleepers = group(track, 'Sleepers')
  const count = Math.round(total / 0.024)
  for (let i = 0; i < count; i++) {
    const s = total * i / count, p = at(s), v = direction(s)
    // Steel tie plates visible at rail height.
    for (const side of sides) {
      const p = pose(s,side*gauge/2,-0.0036)
      for(const sign of sides) {
        const b=pose(s,side*gauge/2+sign*0.0031,-0.00283)
        const bolt=box(sleepers,nickel,b.x,b.y,b.z,0.00178,0.00115,0.0022)
        bolt.rotation.set(-Math.asin(v.y),Math.atan2(v.x,v.z),0,'YXZ')
      }
      const plate = box(sleepers,ink,p.x,p.y,p.z,0.009,0.0012,0.0064)
      plate.rotation.set(-Math.asin(v.y),Math.atan2(v.x,v.z),0,'YXZ')
    }
    if(i%6===0) for(const sign of sides) {
      const q=pose(s,sign*0.038,-0.009)
      cyl(sleepers,nickel,q.x,q.y,q.z,0.0021,0.00054,0.0021,10)
      box(sleepers,ink,q.x,q.y+0.00028,q.z,0.0032,0.00010,0.00046).rotation.y=i*2.4
    }
    const tie = box(sleepers, k.tieWood, p.x, p.y - 0.0065, p.z, 0.06, 0.005, 0.009)
    tie.rotation.set(-Math.asin(v.y), Math.atan2(v.x, v.z), 0, 'YXZ')
  }
  batch(sleepers)
  const frame = group(scene, 'Trestles and hangers')
  const samples = distances.map(at)
  function clear(x, z, lo, hi) {
    return !samples.some(p => p.y > lo && p.y < hi && (x-p.x)**2 + (z-p.z)**2 < 0.058**2)
  }
  for (const [index, { x, z, r, top, turns, bottom }] of spirals.entries()) {
    const start = index ? marks.ascent : marks.descent
    const end = index ? marks.return : marks.screen
    for (let j = 0; j < 6; j++) {
      const angle = (index ? 0 : PI) + (index ? -1 : 1) * tau * (j + 0.5) / 6
      const px = x + (r - 0.069) * cos(angle), pz = z + (r - 0.069) * sin(angle)
      const base = clear(px, pz, 0, top) ? 0 : bottom - 0.13
      cyl(frame, nickel, px, (base + top) / 2, pz, 0.008, top - base)
      if (base) cyl(frame, nickel, px, (top + 2.65) / 2, pz, 0.008, 2.65 - top)
      else cyl(frame, ink, px, 0.012, pz, 0.028, 0.024)
      for (let u = (j + 0.5) / 6; u < turns; u++) {
        const p = at(start + (end - start) * u / turns)
        rod(frame, brass, [px,p.y-0.03,pz], [p.x,p.y-0.03,p.z], 0.014, true)
        cyl(frame, brass, px, p.y-0.03, pz, 0.014, 0.025, 0.014, 6)
      }
    }
  }
  for (let s = 0.477; s < total - 0.23; s += 0.51) {
    if ((s > marks.descent && s < marks.screen) || (s > marks.ascent && s < marks.return)
      || (s > marks.bridge - 0.3 && s < marks.bridge + 1.43)) continue
    const p = at(s), h = p.y - 0.023
    if (h > 1.7 || (s > marks.screen && s < marks.desk + 0.45)) {
      for (const side of sides) {
        const q = pose(s, 0.054 * side)
        if (!clear(q.x, q.z, p.y+0.1, 2.65)) continue
        cyl(frame, nickel, q.x, (2.65+h)/2, q.z, 0.0045, 2.65-h+0.03)
        cyl(frame, brass, q.x, 2.638, q.z, 0.019, 0.024)
        cyl(frame, brass, q.x, h, q.z, 0.012, 0.025)
      }
      rod(frame, brass, pose(s,-0.054,-0.03), pose(s,0.054,-0.03), 0.014, true)
    } else if (clear(p.x,p.z,0,h-0.05)) {
      const size = h < 0.05 ? 0.056 : 0.029
      box(frame, 0xbc7e47, p.x,h/2,p.z,size,h,size)
      if (h > 0.13) {
        box(frame, 0x714436,p.x,0.009,p.z,0.072,0.018,0.072)
        for (const side of sides) rod(frame, 0xd19659, [p.x,h-0.12,p.z], pose(s+side*0.123,0,-0.027),0.016,true)
      }
    }
  }
  batch(frame)
  const bridge = group(scene, 'Vermilion bridge')
  const red = k.finish('Red oxide truss',0xa53926,0.34,0.37)
  for (const side of sides) {
    const post = (i, y) => pose(marks.bridge - 0.08 + i * 0.14, side * 0.052, y)
    for (let i = 0; i < 10; i++) {
      for (const y of [-0.012,0.09]) rod(bridge, red, post(i,y), post(i+1,y), 0.012, true)
      rod(bridge, red, post(i,-0.012), post(i,0.09), 0.009,true)
      rod(bridge, red, post(i,i%2?0.09:0), post(i+1,i%2?0:0.09), 0.008,true)
      for (const h of [-0.009,0.086]) {
        const p = post(i,h)
        k.soft(bridge,red,p.x,p.y,p.z,0.016,0.019,0.023,0.002,4)
        cyl(bridge,brass,p.x,p.y,p.z,0.0045,0.021,0.0045,6).rotation.z=PI/2
        for (const sign of sides) k.ring(bridge,ink,p.x+sign*0.008,p.y,p.z,0.005,0.00082,'x')
      }
    }
    rod(bridge, red, post(10,-0.012), post(10,0.09), 0.009,true)
  }
  batch(bridge)
  // Timber galleries follow the same centreline as the train.
  function tunnel(name, from, to) {
    const a = group(scene, name)
    const n = Math.ceil((to-from)/0.086)
    const beams = [k.variant(k.wood,'Smoked oak',0xbf8f75),k.variant(k.wood,'Walnut',0xad7a64)]
    const pipe = []
    for (let i = 0; i <= n; i++) {
      const s = from + (to-from)*i/n
      const p = at(s), v = direction(s)
      const arch = group(a, 'Portal', p)
      arch.rotation.y = Math.atan2(v.x,v.z)
      const edge = !i || i === n
      const c = edge ? k.ply : beams[i%2]
      pipe.push(pose(s,-0.053,0.064))
      const rib = k.upright(arch,'Portal',c)
      if (edge) {
        const garland=group(arch,'Portal trim',[0,0.066,i?0.02:-0.02])
        if (!i) garland.rotation.y=PI
        decor.archTrim(garland)
        for (const side of sides) for (const y of [0.002,0.057]) {
          cyl(arch,nickel,side*0.067,y,0,0.004,0.038,0.004,8).rotation.x=PI/2
          box(arch,ink,side*0.067,y,0,0.0047,0.0009,0.0385)
        }
        for (let j=0;j<5;j++) {
          const theta=PI*(j+0.5)/5
          cyl(arch,brass,0.067*cos(theta),0.066+0.067*sin(theta),0,0.0033,0.038,0.0033,8).rotation.x=PI/2
        }
      } else rib.scale.y=0.55
      // Lay the roof and sills between ribs. Stagger the two rows of
      // clerestories so direct sunlight reaches the track along the bend.
      if (i === n) continue
      const step=(to-from)/n
      const bay=group(a,'Gallery bay',at(s+step/2))
      const axis=direction(s+step/2)
      bay.rotation.set(-Math.asin(axis.y),Math.atan2(axis.x,axis.z),0,'YXZ')
      for (const side of sides) {
        box(bay,c,side*0.068,-0.012,0,0.016,0.021,step)
        box(bay,c,side*0.068,0.065,0,0.015,0.009,step)
      }
      for (let j=0;j<13;j++) {
        if ((i%2===0 && (j===2 || j===3)) || (i%2===1 && (j===9 || j===10))) continue
        const theta=PI*(j+0.5)/13
        box(bay,k.ply,0.069*cos(theta),0.066+0.069*sin(theta),0,0.008,0.017,step).rotation.z=theta
      }
    }
    k.tube(a,brass,pipe,0.0025)
    batch(a)
  }
  tunnel('TV cabinet passage',marks.tunnel-0.67,marks.tunnel+0.53)
  tunnel('Through the bookcase',marks.desk+2.76,marks.desk+4.18)
  tunnel('Under the sideboard',marks.sideboard+0.4,marks.sideboard+1.41)
}

function signals(k,scene,route) {
  const { group, soft, box, cyl, ring, oval, batch, finish, brass, ink } = k
  const { marks, pose, direction, total } = route
  const all = group(scene,'Block signals')
  const positions = [
    [marks.descent-0.69,1], [marks.desk+2.29,-1], [marks.bridge-0.234,1],
    [marks.sideboard+0.18,-1], [marks.tea-0.594,1], [marks.tunnel-0.88,1],
    [marks.rug-0.5,-1], [marks.ascent-1.48,-1], [marks.return+1.48,1],
  ]
  const shade=k.gunmetal.clone()
  shade.side=k.T.DoubleSide
  const lamps = positions.map(([s,side],i) => {
    const v=direction(s)
    const a=group(all,'Signal '+(i+1),pose(s,0.054*side))
    a.rotation.y=Math.atan2(v.x,v.z)
    box(a,ink,-side*0.007,-0.013,0,0.033,0.009,0.022)
    cyl(a,ink,0,0.004,0,0.0088,0.021)
    cyl(a,brass,0,0.037,0,0.0034,0.063)
    for (const h of [0.02,0.031,0.042]) cyl(a,ink,0,h,0,0.0036,0.006)
    const {gunmetal,aged}=k
    soft(a,gunmetal,0,0.078,0,0.023,0.042,0.012,0.004)
    soft(a,aged,0,0.078,-0.0055,0.0226,0.041,0.0014,0.0006)
    soft(a,ink,0,0.078,-0.006,0.022,0.04,0.0014,0.0006)
    soft(a,gunmetal,0,0.078,0.006,0.018,0.035,0.002,0.001)
    for (const h of [0.069,0.087]) {
      cyl(a,gunmetal,0,h,0.007,0.0061,0.003).rotation.x=PI/2
      ring(a,ink,0,h,0.0082,0.005,0.00054,'z')
      for(let j=-1;j<=1;j++) box(a,ink,0,h+0.0018*j,0.0086,0.006,0.0007,0.0004)
    }
    for (const side of sides) for (const y of [0.0608,0.078,0.0952]) {
      for (const end of sides) {
        const x=side*0.0087
        cyl(a,aged,x,y,end*0.0068,0.00074,0.00072,0.00074,12).rotation.x=PI/2
        box(a,ink,x,y,end*0.00716,0.0011,0.00017,0.00005).rotation.z=side*0.64
      }
    }
    const red=finish('Stop '+(i+1),0xff2910,0.16), green=finish('Clear '+(i+1),0x34d472,0.16)
    for (const [h,m] of [[0.087,red],[0.069,green]]) {
      cyl(a,gunmetal,0,h,-0.0076,0.0077,0.0025).rotation.x=PI/2
      ring(a,aged,0,h,-0.009,0.0067,0.00072,'z')
      ring(a,brass,0,h,-0.0095,0.00626,0.00019,'z')
      oval(a,m,0,h,-0.009,0.0061,0.0061,0.0021)
      for(let j=1;j<7;j++) {
        const r=0.00088*j
        ring(a,m,0,h,-0.009-0.0021*Math.sqrt(1-(r/0.0061)**2),r,0.00014,'z')
      }
      // Curled sheet metal visor. The lower cut keeps the lens visible from the cab.
      const arc=[]
      for(let j=0;j<=18;j++) {
        const theta=(j-9)*0.175
        const edge=[0.008*sin(theta),h+0.008*cos(theta),-0.0095-0.005*cos(theta)]
        arc.push(edge)
      }
      const hood=new k.T.PlaneGeometry(1,1,18,1)
      arc.forEach(([x,y,z],j)=>{
        hood.attributes.position.setXYZ(j,x,y,z)
        hood.attributes.position.setXYZ(19+j,x,y,-0.007)
      })
      hood.computeVertexNormals()
      k.mesh(a,hood,shade)
      k.tube(a,gunmetal,arc,0.00031)
    }
    return {s,green,red}
  })
  batch(all)
  return distance => {
    for (const {s,green,red} of lamps) {
      const occupied = (distance-s+total)%total < 1.3
      red.color.setHex(occupied ? 0xff2c13 : 0x410c07)
      green.color.setHex(occupied ? 0x07352e : 0x2ce281)
    }
  }
}

function giftWagon(k,a,decor,jade,claret) {
  const {group,box,brass,rod,cyl}=k
  const {parcel,star,apple,paper,evergreen,foil,satin,gold}=decor
  box(a,k.wood,0,0.028,0,0.051,0.003,0.13)
  for (const side of sides) {
    box(a,claret,0,0.036,side*0.064,0.05,0.014,0.002)
    box(a,jade,side*0.0248,0.035,0,0.002,0.012,0.13)
    for (const y of [0.03,0.041]) box(a,brass,side*0.025,y,0,0.0025,0.001,0.13)
    for (let j=-2;j<=2;j++) {
      const z=0.031*j
      const x=side*0.026
      box(a,claret,x,0.036,z,0.002,0.018,0.003)
      cyl(a,brass,x,0.045,z,0.0018,0.0015)
      if (j<2) star(a,[x,0.0356,z+0.0155],0.0045,gold,side*PI/2)
    }
    rod(a,brass,[-0.025,0.043,side*0.064],[0.025,0.043,side*0.064],0.00098)
  }
  // Tie smaller packages on top of the larger boxes.
  const load=group(a,'Presents for the family',[0,0.0295,0])
  load.scale.setScalar(0.15)
  parcel(load,[0,0,0.268],0.257,0.228,0.253,0.03,apple,foil)
  parcel(load,[0,0,0],0.261,0.135,0.224,-0.036,paper,satin)
  parcel(load,[0,0.138,0],0.166,0.12,0.181,0.12,evergreen,foil)
  parcel(load,[-0.073,0,-0.263],0.122,0.175,0.242,0,apple,foil)
  parcel(load,[0.072,0,-0.26],0.129,0.21,0.212,0,paper,satin)
}

function rollingStock(k, scene, decor) {
  const { group, box, soft, oval, cyl, ring, rod, batch, finish, brass, nickel, ink } = k
  const enamel = (name,color) => {
    const m = new k.T.MeshPhysicalMaterial({color,
      roughness:0.63,metalness:0.62,clearcoat:0.91,clearcoatRoughness:0.123,
      roughnessMap:k.castingSkin.roughnessMap,normalMap:k.castingSkin.normalMap,map:k.castingSkin.map})
    m.name=name
    return m
  }
  const jade = enamel('Bottle green enamel',0x16664c)
  const claret = enamel('Lake red lacquer',0xa82017)
  const copper = finish('Steam pipe',0xe8884a,0.19,0.95)
  const roof = finish('Carriage roof',0xd5caba,0.29,0.64)
  const seats = finish('Velvet seats',0x804436,0.81)
  const lining = finish('Coach interior',0xb67740,0.54)
  const glazing = new k.T.MeshPhysicalMaterial({color:0xf8fbff,transmission:1,ior:1.47,roughness:0.043,thickness:0.00045})
  glazing.name = 'Carriage glazing'
  const lens = finish('Silvered reflector',0xe9dfc5,0.14,0.6)
  const tail = finish('Ruby glass',0xa51d0c,0.15)
  // Fill the arch under the rolled roof with a riveted end plate.
  function lintel(a,c,z,side) {
    const curve=[]
    const panel=new k.T.PlaneGeometry(1,1,32,1)
    for(let i=0;i<=32;i++) {
      const x=(i-16)*0.0015
      const y=0.053+0.0217*Math.sqrt(1-(x/0.0345)**2)
      panel.attributes.position.setXYZ(i,x,0.065,z)
      panel.attributes.position.setXYZ(33+i,x,y,z)
      curve.push([x,y,z])
      if(i%4===0) oval(a,brass,x,y-0.0011,z+side*0.00016,0.00046)
    }
    panel.computeVertexNormals()
    if(side===1) panel.rotateY(PI).translate(0,0,2*z)
    k.mesh(a,panel,c)
    k.tube(a,brass,curve,0.00046)
    soft(a,brass,0,0.065,z+side*0.00038,0.048,0.001,0.00087,0.00035,4)
    for (const h of [0.067,0.0685,0.07]) soft(a,ink,0,h,z+side*0.00034,0.013,0.00095,0.00064,0.00029,4)
  }
  const wheelRadius = 0.012
  const cars = []
  for (let i = 0; i < 3; i++) {
    const car = group(scene, ['Juniper · tank engine','Saffron · gift wagon','Cinnamon · rear coach'][i])
    const a = group(car, 'Bodywork')
    const wheels = []
    box(a,ink,0,0.024,0,0.048,0.007,0.134)
    for (const side of sides) {
      soft(a,brass,side*0.024,0.026,0,0.0012,0.002,0.134,0.00042,4)
      k.upright(a,'Chassis',0xb42717,[0,0.02,side*0.066])
      for (const x of sides) {
        cyl(a,ink,x*0.017,0.019,side*0.07,0.004,0.006).rotation.x = PI/2
        box(a,brass,x*0.018,0.024,side*0.068,0.002,0.002,0.001)
      }
      if (i || side < 0) box(a,ink,0,0.012,side*0.072,0.006,0.004,0.019)
    }
    for (const z of [-0.042,0.042,...(i ? [] : [0])]) {
      const axle = group(car, 'Driving axle', [0,wheelRadius,z])
      wheels.push(axle)
      rod(axle,nickel,[-0.021,0,0],[0.021,0,0],0.002)
      for (const side of sides) {
        const x = side*gauge/2
        ring(axle,nickel,side*0.018,0,0,0.0107,0.00039,'x')
        ring(axle,brass,side*0.018,0,0,0.0095,0.00024,'x')
        k.casting(axle,'Wheel',i ? ink : claret,[x,0,0]).rotation.z=side*PI/2
        k.casting(axle,'Tyre',nickel,[x,0,0]).rotation.z=side*PI/2
        cyl(axle,ink,x,0,0,0.0028,0.0054).rotation.z = PI/2
        cyl(axle,brass,x+side*0.004,0,0,0.003,0.003).rotation.z = PI/2
      }
      batch(axle)
    }
    const linkage = group(car, 'Coupling rods')
    if (!i) {
      for (const side of sides) {
        const x = side*0.023
        k.upright(linkage,'Coupling',nickel,[x,0,0],PI/2)
        for (const z of [-0.042,0,0.042]) cyl(linkage,brass,x,0,z,0.0027,0.004).rotation.z = PI/2
        // Bunker lining, access steps, cylinder and external pipework.
        for (const z of [-0.031,0.03]) box(a,brass,side*0.02362,0.039,z,0.0006,0.018,0.0008)
        for (const z of [-0.027,-0.018,-0.009,0,0.009,0.018,0.027]) {
          for (const h of [0.032,0.046]) cyl(a,brass,side*0.02355,h,z,0.00046,0.00068,0.00046,8).rotation.z=PI/2
        }
        box(a,ink,x,0.039,0,0.0018,0.01,0.018)
        box(a,brass,x*1.045,0.039,0,0.0005,0.0096,0.0176)
        box(a,jade,x*1.059,0.039,0,0.0005,0.008,0.016)
        ring(a,brass,side*0.02473,0.039,side*0.0031,0.00254,0.0004,'x')
        rod(a,brass,[side*0.02474,0.0414,side*-0.001],[side*0.02474,0.0414,side*-0.0054],0.0004)
        rod(a,brass,[side*0.02474,0.0414,side*-0.0054],[side*0.02474,0.0364,side*-0.0027],0.0004)
        for (const z of [-0.055,-0.039]) rod(a,brass,[x,0.014,z],[x,0.04,z],0.00069)
        for (const y of [0.015,0.021]) box(a,nickel,x,y,-0.047,0.007,0.001,0.019)
        cyl(a,jade,side*0.021,0.016,0.056,0.0056,0.014).rotation.x=PI/2
        cyl(a,brass,side*0.021,0.016,0.063,0.0052,0.002).rotation.x=PI/2
        k.tube(a,copper,[[x,0.038,-0.043],[side*0.025,0.029,-0.033],[side*0.025,0.028,0.033],
          [side*0.024,0.039,0.041],[side*0.018,0.039,0.044]],0.00082)
        soft(a,jade,side*0.018,0.039,-0.001,0.011,0.023,0.066,0.002)
        for (const y of [0.03,0.048]) box(a,brass,side*0.0236,y,0,0.0005,0.0007,0.063)
        rod(a,brass,[side*0.02,0.054,-0.03],[side*0.02,0.054,0.043],0.0008)
        for (const z of [-0.021,0.021]) cyl(a,brass,side*0.02,0.052,z,0.001,0.006)
        k.upright(a,'Cab',jade,[side*0.024,0,-0.048],PI/2)
        ring(a,brass,side*0.025,0.053,-0.048,0.007,0.00085,'x')
        cyl(a,glazing,side*0.024,0.053,-0.048,0.00696,0.00045).rotation.z=PI/2
        for (const y of [0.03,0.044,0.065]) box(a,brass,side*0.02486,y,-0.048,0.00036,0.00072,0.032)
        for (const z of [-0.064,-0.032]) cyl(a,brass,side*0.023,0.048,z,0.00145,0.041)
        const end = k.upright(a,'End',jade,[0,0,-0.048+side*0.017])
        end.scale.z=1.029
        lintel(a,jade,-0.048+side*0.0178,side)
        box(a,glazing,0,0.0546,-0.048+side*0.017,0.0149,0.015,0.0004)
        cyl(a,brass,side*0.013,0.053,-0.034,0.004,0.004).rotation.x=PI/2
        cyl(a,0xf3e4be,side*0.013,0.053,-0.0361,0.00355,0.0004).rotation.x=PI/2
        rod(a,ink,[side*0.013,0.053,-0.0364],[side*0.011,0.055,-0.0364],0.00033)
      }
      for (const side of sides) {
        ring(a,brass,side*0.0125,0.0634,-0.0301,0.0041,0.0005,'z')
        cyl(a,ink,side*0.0125,0.0634,-0.0299,0.0036,0.0006).rotation.x=PI/2
      }
      box(a,lining,0,0.028,-0.048,0.046,0.002,0.035)
      const cap=k.upright(a,'Canopy',ink,[0,0,-0.048])
      cap.scale.set(1.046,0.351,1.008)
      for(const side of sides) {
        k.tube(a,brass,Array.from({length:19},(_,j)=>{
          const theta=0.63+(PI-1.26)*j/18
          return [0.0361*cos(theta),0.0535+0.0227*sin(theta),-0.048+side*0.02284]
        }),0.00049)
        rod(a,brass,[side*0.025,0.047,-0.063],[side*0.025,0.063,-0.063],0.00068)
        for(const z of [-0.056,-0.019,0.016,0.053]) {
          soft(a,brass,side*0.0242,0.024,z,0.00078,0.004,0.004,0.00038,4)
          cyl(a,nickel,side*0.02467,0.024,z,0.0012,0.0008,0.0012,6).rotation.z=PI/2
        }
      }
      for (const side of sides) rod(a,brass,[side*0.029,0.066,-0.071],[side*0.029,0.066,-0.025],0.00086)
      cyl(a,jade,0,0.045,0.006,0.017,0.081).rotation.x = PI/2
      cyl(a,ink,0,0.045,0.051,0.0172,0.018).rotation.x = PI/2
      for (const z of [-0.024,0.005,0.03,0.043,0.061]) ring(a,brass,0,0.045,z,0.017,0.0008,'z')
      cyl(a,ink,0,0.045,0.061,0.0157,0.002).rotation.x=PI/2
      for (let j=0;j<12;j++) {
        const t=j*tau/12
        cyl(a,nickel,0.0142*cos(t),0.045+0.0142*sin(t),0.062,0.00085,0.0019,0.00085,6).rotation.x=PI/2
      }
      for (const side of sides) {
        rod(a,brass,[side*0.018,0.029,0.052],[side*0.018,0.049,0.052],0.0008)
        rod(a,brass,[side*0.018,0.049,0.052],[side*0.014,0.049,0.052],0.0008)
        cyl(a,copper,side*0.008,0.065,-0.014,0.0024,0.011)
        ring(a,brass,side*0.008,0.07,-0.014,0.0028,0.00063)
      }
      cyl(a,brass,0,0.062,0.042,0.009,0.004,0.006)
      // Turned brass lip, stepped throat and a woven spark arrester.
      const {aged,gunmetal}=k, z=0.042
      k.casting(a,'Stack',gunmetal,[0,0.063,z])
      for(const [y,r,t,m] of [[80.14,8.61,0.38,aged],[80.88,8.79,0.29,brass],
        [81.45,8.52,0.33,aged],[81.71,8.22,0.16,brass],[81.68,7.29,0.16,gunmetal],
        [80.78,6.84,0.16,gunmetal],[79.38,6.16,0.29,aged],[78.91,5.99,0.17,ink]]) {
        const g=new k.T.TorusGeometry(r/1000,t/1000,10,80)
        k.mesh(a,g,m,[0,y/1000,z]).rotation.x=PI/2
      }
      for(let i=0;i<12;i++){
        const h=i*tau/12
        oval(a,aged,0.00774*cos(h),0.08171,z+0.00774*sin(h),0.000208,0.000083,0.000208)
      }
      for(let j=-7;j<=7;j++) {
        const x=j*0.00077, b=Math.sqrt(0.006**2-x*x)
        rod(a,gunmetal,[x,0.0784,z-b],[x,0.0784,z+b],0.000087)
        rod(a,ink,[-b,0.07824,z+x],[b,0.07824,z+x],0.000087)
      }
      cyl(a,0x11100d,0,0.072,z,0.005,0.001)
      ring(a,copper,0,0.069,0.042,0.00596,0.00037)
      cyl(a,brass,0,0.062,0.012,0.008,0.01)
      oval(a,brass,0,0.067,0.012,0.008,0.006,0.008)
      cyl(a,brass,0,0.042,0.064,0.008,0.008).rotation.x = PI/2
      ring(a,brass,0,0.042,0.068,0.0069,0.0011,'z')
      ring(a,ink,0,0.042,0.066,0.008,0.0007,'z')
      cyl(a,lens,0,0.042,0.0681,0.006,0.0004).rotation.x=PI/2
      oval(a,glazing,0,0.042,0.0688,0.006,0.006,0.0014)
      for (let j=-2; j<=2; j++) {
        const x=j*0.002
        const span=Math.sqrt(0.0059**2-x*x)
        rod(a,nickel,[x,0.042-span,0.06845],[x,0.042+span,0.06845],0.00017)
      }
      decor.wreath(a,[0,0.043,0.065],0.0137)
      batch(linkage)
    } else if (i===1) {
      giftWagon(k,a,decor,jade,claret)
    } else {
      box(a,lining,0,0.028,0,0.048,0.002,0.123)
      for (let j=-3;j<=3;j++) {
        for (const side of sides) {
          soft(a,seats,side*0.0145,0.034,j*0.016,0.015,0.004,0.012,0.0018,4)
          soft(a,seats,side*0.0145,0.041,j*0.016-0.005,0.015,0.013,0.003,0.001,4)
        }
      }
      for (const z of [-0.044,-0.022,0,0.022,0.044]) {
        cyl(a,ink,0,0.076, z,0.0038,0.0025)
        cyl(a,nickel,0,0.0776,z,0.0048,0.001)
      }
      for (const s of sides) {
        for (let j=-3;j<=3;j++) {
          box(a,0x67150f,s*0.0251,0.0365,j*0.016,0.0009,0.008,0.0135)
          box(a,claret,s*0.0257,0.0365,j*0.016,0.0006,0.0066,0.0121)
        }
        for (const z of [-0.059,0.059]) rod(a,brass,[s*0.026,0.035,z],[s*0.026,0.061,z],0.00064)
      }
      k.upright(a,'Canopy',roof)
      for (const z of [-0.06,-0.032,0,0.032,0.06]) {
        const seam=Array.from({length:13},(_,j)=>{
          const theta=0.64+(PI-1.28)*j/12
          return [0.0345*cos(theta),0.053+0.0227*sin(theta),z]
        })
        k.tube(a,brass,seam,0.00037)
      }
      for (const side of sides) {
        lintel(a,claret,side*0.06179,side)
        k.upright(a,'Coach',claret,[side*0.0243,0,0],PI/2)
        k.upright(a,'End',claret,[0,0,side*0.061])
        for (const x of sides) {
          box(a,brass,x*0.009,0.047,side*0.06196,0.00067,0.037,0.0005)
          rod(a,brass,[x*0.017,0.03,side*0.062],[x*0.017,0.046,side*0.062],0.0007)
          cyl(a,brass,x*0.02,0.065,side*0.059,0.001,0.003)
        }
        box(a,brass,0,0.044,side*0.062,0.018,0.00077,0.00054)
        oval(a,brass,0.006,0.041,side*0.062,0.0012)
        box(a,glazing,side*0.0231,0.053,0,0.00046,0.019,0.112)
        box(a,glazing,0,0.053,side*0.0599,0.015,0.016,0.0005)
        for (const y of [0.031,0.042,0.063]) box(a,brass,side*0.025,y,0,0.001,0.001,0.12)
        for (let j=-3;j<=3;j++) {
          const z=0.016*j
          const rim = [[side*0.0251,0.045,z-0.006]]
          for (let n=0;n<=8;n++) rim.push([side*0.0251,0.058+0.004*sin(n*PI/8),z-0.006*cos(n*PI/8)])
          rim.push([side*0.0251,0.045,z+0.006])
          k.tube(a,brass,rim,0.00042)
          box(a,brass,side*0.025,0.057,z,0.0008,0.00068,0.012)
          box(a,brass,side*0.025,0.045,z,0.0008,0.00068,0.012)
        }
        for (let j=-3;j<=3;j++) decor.star(a,[side*0.026,0.0365,j*0.016],0.0034,decor.gold,side*PI/2)
        oval(a,tail,side*0.018,0.035,-0.062,0.0025)
      }
    }
    batch(a)
    cars.push({ car, wheels, linkage })
  }
  return (route, distance) => {
    for (const [i, { car, wheels, linkage }] of cars.entries()) {
      const s = distance - 0.153*i, v = route.direction(s,0.042)
      car.position.copy(route.at(s-0.042)).lerp(route.at(s+0.042),0.5)
      car.rotation.set(-Math.asin(v.y),Math.atan2(v.x,v.z),0,'YXZ')
      // A whole number of wheel revolutions closes the loop without a phase jump.
      const angle = s / route.total * tau * Math.round(route.total / (tau * wheelRadius))
      for (const axle of wheels) axle.rotation.x = angle
      linkage.position.set(0,wheelRadius+0.005*cos(angle),0.005*sin(angle))
    }
    return cars
  }
}

function drapes(k, room, x, width) {
  const { T, mesh, ring, tube, curtain, brass } = k
  for (const side of sides) {
    const g = new T.PlaneGeometry(1,1,84,30)
    const {position,uv} = g.attributes
    const edge = (u,v) => {
      const theta = tau*(u*6.25+0.043*sin(v*5+u*9))
      const hem = v*v*v
      const px = width/2 + 0.202 - u*(0.346+0.142*v) + 0.044*sin(4.1*v)
      const z = -2.219+(0.048+v*0.022)*cos(theta)+0.014*sin(3*theta+v*4)
      return [x+side*px,2.41-2.31*v+hem*0.011*sin(theta+0.2),z]
    }
    for (let i=0;i<position.count;i++) {
      const u=uv.getX(i),v=1-uv.getY(i)
      position.setXYZ(i,...edge(u,v))
      uv.setXY(i,2*u,4*v)
    }
    g.computeVertexNormals()
    mesh(room,g,curtain)
    for (const v of [0.027,0.988,1]) {
      tube(room,0xc4a686,Array.from({length:84},(_,i)=>edge(i/83,v)),0.0024)
    }
    for (let i=0;i<=6;i++) {
      const px=edge(i/6.25,0)[0]
      ring(room,brass,px,2.431,-2.23,0.034,0.003,'x')
    }
  }
}

// Sculpt each spray as many small folded blades so the sun breaks up
// naturally as it passes through the crowns outside the windows.
function courtyard(k, scene) {
  const { T, mesh, group, batch, finish, rng, rod } = k
  const trees = group(scene,'Courtyard maples')
  const bark = finish('Bark',0x4e4034,0.9)
  const foliage = [0x314a1a,0x3f6024,0x64912b,0x668937].map((color,i)=>{
    const m=finish('Summer leaves '+i,color,0.64,0,{side:T.DoubleSide})
    return {m,points:[],triangles:[]}
  })
  function spray(x,y,z) {
    for (let i=0;i<63;i++) {
      const angle = rng()*tau, r = 0.46*Math.sqrt(rng())
      const a = x+r*cos(angle), b = y+0.40*(rng()-0.5)-0.49*r*r, c = z+r*sin(angle)
      const f = rng()*tau, w = 0.029+0.035*rng(), d = 0.117+rng()*0.079
      const u = w*cos(f), v = w*sin(f), h = d*(rng()-0.39)
      const {points,triangles}=foliage[Math.floor(rng()*4)]
      const j = points.length/3
      points.push(a+d*sin(f),b+h,c-d*cos(f), a-u,b+0.01,c-v, a,b-0.013,c,
        a+u,b+0.014,c+v, a-d*sin(f),b-h,c+d*cos(f))
      triangles.push(j,j+1,j+2,j,j+2,j+3,j+2,j+1,j+4,j+3,j+2,j+4)
    }
  }
  function limb(x,y,z,angle,reach,depth) {
    const a=x+cos(angle)*reach, b=y+sin(angle)*reach, c=z+(rng()-0.5)*reach
    rod(trees,bark,[x,y,z],[a,b,c],0.049*reach)
    if (!depth) return spray(a,b,c)
    for (const turn of [-0.72,0,0.72]) limb(a,b,c,angle+turn+0.48*(rng()-0.5),reach*0.61,depth-1)
  }
  for (const [x,y,z] of [[-2.58,-2.15,-5.16],[1.88,-2.91,-5.8],[5.19,-2.06,-6.44]]) {
    for (const offset of [-0.63,0,0.63]) limb(x,y,z,PI/2+offset,1.81,3)
  }
  batch(trees)
  for (const {m,points,triangles} of foliage) {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(points,3))
    g.setIndex(triangles)
    g.computeVertexNormals()
    mesh(trees,g,m)
  }
}

function apartment(k, scene) {
  const { group, box, cyl, rod, batch, wood, nickel, finish, rng } = k
  const a = group(scene, 'Flat 502')
  const plaster = k.plaster, trim = 0xc79060
  const floor = group(scene,'Staggered oak boards')
  box(floor,0x714637,1.8,-0.037,0.25,7.8,0.07,5.4)
  for (let i = 0; i < 30; i++) {
    for (let j = -1; j < 7; j++) box(floor,k.plank[Math.floor(rng()*k.plank.length)],-1.46+j*1.18+(i%3)*0.393,-0.009,-2.31+0.18*i,1.179,0.018,0.1793)
  }
  batch(floor)
  box(a,plaster,1.8,2.7,0.25,7.8,0.1,5.4)
  for (const x of [-2.1,5.65]) {
    box(a,plaster,x,1.32,0.25,0.1,2.66,5.5)
    box(a,trim,x + (x<0?0.055:-0.055),0.042,0.25,0.014,0.084,5.3)
  }
  // Open the south wall behind the kitchen blinds.
  for (const [left,right,base,top] of [[-2.1,2.73,0,2.65],[4.31,5.7,0,2.65],
    [2.73,4.31,0,1.132],[2.73,4.31,2.288,2.65]]) {
    box(a,plaster,(left+right)/2,(base+top)/2,2.95,right-left,top-base,0.1)
  }
  box(a,trim,1.8,0.045,2.89,7.65,0.09,0.022)
  // Partition, including the two small openings for the railway.
  function wall(x,z0,z1,y0=0,y1=2.65) {
    box(a,plaster,x,(y0+y1)/2,(z0+z1)/2,0.1,y1-y0,z1-z0)
  }
  wall(2.05,-2.4,-1.97)
  wall(2.05,-1.97,-1.75,0,1.08)
  wall(2.05,-1.97,-1.75,1.33)
  wall(2.05,-1.75,-1.56)
  wall(2.05,-1.56,-1.34,0,2.06)
  wall(2.05,-1.56,-1.34,2.32)
  wall(2.05,-1.34,0.81)
  wall(2.05,0.81,2.77,2.23)
  wall(2.05,2.77,2.9)
  box(a,trim,2.05,2.22,1.79,0.14,0.065,2.05)
  for (const z of [0.81,2.77]) box(a,trim,2.05,1.1,z,0.14,2.23,0.063)
  for (const [x,w] of [[2.54,0.9],[5.18,0.84]]) {
    box(a,plaster,x,1.325,0.65,w,2.65,0.1)
  }
  box(a,plaster,3.87,2.43,0.65,1.78,0.44,0.1)
  for (const x of [2.99,4.76]) box(a,trim,x,1.11,0.65,0.065,2.22,0.14)
  box(a,trim,3.87,2.21,0.65,1.84,0.065,0.14)
  for (const [x,w] of [[-1.695,0.91],[1.62,0.76],[2.5725,0.945],[5.2175,0.965]]) {
    box(a,plaster,x,1.32,-2.45,w,2.66,0.1)
  }
  for (const [x,w] of [[0,2.48],[3.89,1.69]]) {
    box(a,plaster,x,0.33,-2.45,w,0.66,0.1)
    box(a,plaster,x,2.49,-2.45,w,0.32,0.1)
    box(a,wood,x,0.668,-2.38,w,0.045,0.22)
    for (const y of [0.72,1.94,2.31]) box(a,0x676568,x,y,-2.39,w,0.046,0.058)
    for (let j = 0; j <= 3; j++) box(a,0x57585a,x+w*(j/3-0.5),1.515,-2.39,0.04,1.63,0.06)
    rod(a,nickel,[x-w*0.6,2.45,-2.23],[x+w*0.6,2.45,-2.23],0.013)
    drapes(k,a,x,w)
    for (const side of sides) {
      box(a,nickel,x+side*w*0.166,1.382,-2.34,0.016,0.149,0.018)
      box(a,nickel,x+side*w*0.166,1.382,-2.35,0.019,0.04,0.052)
    }
  }
  const city = group(scene, 'Across the courtyard')
  const windows = [0x6a8195,0x8faabe,0x506b7d].map((c,i)=>finish('Courtyard glazing '+i,c,0.18,0.35))
  const blue = finish('Concrete',0xcac7bd,0.85)
  const coping = finish('Window ledges',0xefe8de,0.62)
  const lintel = finish('Courtyard shade',0x837871,0.58)
  for (let j = -3; j <= 3; j++) {
    const x = j*4.92-1.25, z = -11-rng()*3, h = 2.8+rng()*2.2
    box(city,blue,x,h-7,z,4.54,14,1)
    for (let f = 0; f < 7; f++) {
      box(city,blue,x,h-f*1.55,z+0.54,4.6,0.1,0.24)
      for (let i = -1; i <= 1; i++) {
        const m = windows[rng()<0.32?0:rng()<0.38?1:2]
        const ledgeX=x+i*1.48, ledgeY=h-f*1.55-1.18
        box(city,lintel,ledgeX,ledgeY+0.42,z+0.504,0.912,0.841,0.006)
        box(city,coping,ledgeX,ledgeY,z+0.643,0.984,0.059,0.34)
        if ((i+f+j)%3===0) {
          box(city,coping,ledgeX,ledgeY-0.109,z+0.79,1.265,0.098,0.617)
          for (let bar=-5;bar<=5;bar++) box(city,lintel,ledgeX+bar*0.115,ledgeY+0.143,z+1.08,0.018,0.431,0.026)
          box(city,coping,ledgeX,ledgeY+0.359,z+1.08,1.23,0.039,0.043)
        }
        for (const side of sides) {
          const px = x+i*1.48+0.207*side, py = h-f*1.55-0.75
          box(city,m,px,py,z+0.51,0.371,0.71,0.03)
          box(city,blue,px,py+0.17,z+0.531,0.38,0.027,0.025)
          box(city,blue,px+side*0.148,py,z+0.531,0.072,0.72,0.019)
          if (rng()<0.46) box(city,blue,px,py+0.27,z+0.535,0.376,0.19,0.02)
        }
      }
    }
  }
  // Sunlit paving outside the flat also reflects sky light up to the sills.
  box(city,0xada894,0,-3.4,0,52,0.18,52)
  courtyard(k,scene)
  batch(city)
  batch(a)
}

function details(k, scene) {
  const { group, box, soft, oval, cyl, ring, rod, tube, batch, brass, ink, wood, rng } = k
  const ceramic = k.finish('Celadon porcelain',0xe6e9db,0.18)
  const rim = k.finish('Cobalt glaze',0x275175,0.2)
  const blade=k.surface('Leaf veins',256,256,0.46,0.36,(i,j,u,v)=>{
    const x=abs(u-0.5), t=k.noise(u,v,16,16)
    const ridge=0.5+0.5*cos(7*tau*(v+0.61*x+0.32*x*x)+0.19*t)
    const rib=(x<0.011?1:0)+ridge**18*0.38
    const y=203+44*rib+22*k.noise(u,v,8,8)+t*11
    return [y+16*rib,y+14*rib,y,rib+t*0.14,0.063*t]
  })
  blade.side=k.T.DoubleSide
  const leaves=[0x629035,0x4a742e,0x8ba642,0x326445].map((c,i)=>k.variant(blade,'Pothos '+i,c))
  function plant(x,y,z,r) {
    const a = group(scene,'Pothos',[x,y,z])
    cyl(a,ceramic,0,r*0.64,0,r*0.8,r*1.28,r)
    cyl(a,ceramic,0,r*0.051,0,r*1.023,r*0.102)
    for (const h of [0.17,0.212,1.10]) ring(a,rim,0,r*h,0,r*(0.8+0.156*h),r*0.011)
    ring(a,0xf6e6cf,0,r*1.28,0,r,0.045*r)
    cyl(a,0x3e2919,0,r*1.26,0,r*0.94,0.04*r)
    for (let j = 0; j < 24; j++) {
      const u = j*2.4, h = 0.45+rng()*2.1, d = 1.93-h*0.5
      const p = [r*d*cos(u),r*(1.3+h),r*d*sin(u)]
      rod(a,0x536825,[0,r,0],p,r*0.024)
      const leaf = group(a,'Leaf',p)
      leaf.rotation.set(h*0.84-0.93,PI/2-u,0.24,'YXZ')
      const g = new k.T.PlaneGeometry(1,1,12,20)
      for (let t=0; t<=20; t++) for (let n=0; n<=12; n++) {
        const s=t/20, q=n/6-1
        const span = (0.024+sin(s*PI)**0.6)*(1.33-0.7*s)
        g.attributes.position.setXYZ(t*13+n,r*0.43*q*span*(1+0.031*sin(23*s+j)),r*(0.144*abs(q)*span-0.27*s*s),r*(s-0.28)*1.67)
      }
      g.computeVertexNormals()
      k.mesh(leaf,g,leaves[j%4])
      tube(leaf,0x889a41,[[0,0,-0.44*r],[0,-0.063*r,0.37*r],[0,-0.228*r,1.07*r]],r*0.008)
    }
    batch(a)
  }
  function oranges(a,x,y,z) {
    const profile=[[0,0],[0.069,0],[0.072,0.009],[0.087,0.012],[0.116,0.029],[0.135,0.052],
      [0.143,0.069],[0.139,0.072],[0.13,0.055],[0.112,0.034],[0.083,0.02],[0,0.016]]
    k.mesh(a,new k.T.LatheGeometry(profile.map(p=>new k.T.Vector2(...p)),64),ceramic,[x,y,z])
    ring(a,rim,x,y+0.069,z,0.141,0.003)
    ring(a,rim,x,y+0.057,z,0.1375,0.0015)
    for (let i=0;i<36;i++) {
      const u = tau*i/36
      oval(a,rim,x+0.127*cos(u),y+0.043,z+0.127*sin(u),0.0024,0.0032,0.0024)
    }
    for (let i = 0; i < 7; i++) {
      const u = x+(i<5?0.078:0.043)*cos(i<5?i*tau/5:i*PI)
      const v = z+(i<5?0.078*sin(i*tau/5):0.008)
      const h = y+(i<5?0.068:0.132)
      oval(a,k.peel,u,h,v,0.043,0.037,0.043)
      oval(a,0x587021,u,h+0.036,v,0.006,0.003,0.006)
    }
  }
  function tissues(a,x,y,z) {
    soft(a,0xd5b189,x,y+0.05,z,0.19,0.1,0.12,0.009)
    box(a,ink,x,y+0.101,z,0.11,0.002,0.016)
    for (const s of sides) box(a,0xffffff,x+s*0.018,y+0.128,z,0.082,0.071,0.003).rotation.set(s*0.23,0.44,s*-0.51)
  }
  function volume(a,p,c,w,h,d,angle) {
    const b=group(a,'Bound edition',p)
    b.rotation.y=angle
    soft(b,0xeddcbb,0,0,-0.002,w-0.01,h-0.007,d-0.01,0.0017,4)
    for(const side of sides) {
      soft(b,c,0,side*(h/2-0.0018),0,w,0.0036,d,0.0016,4)
      for(const y of [-0.004,0,0.005]) box(b,0xc6aa83,side*(w/2-0.005),y,0,0.00019,0.00044,d-0.018)
    }
    soft(b,c,0,0,d/2-0.004,w,h,0.012,0.005,6)
    for(let side of sides) for (let f of [0.37,0.405]) {
      box(b,brass,side*w*f,0,d/2+0.002,0.002,h*0.77,0.00036)
    }
    box(b,0xe0b675,0,0,d/2+0.002,w*0.22,0.002,0.00032)
  }
  function books(a,x,y,z,n) {
    const colors = [0xa44734,0x325863,0xffdc9e,0x6b826e,0x2b3743,0xc48648,0xe8d3b1]
    for (let i=0; i<n; i++) {
      const w = 0.023+0.033*rng(), h = 0.164+rng()*0.127
      const c = colors[Math.floor(rng()*colors.length)]
      box(a,c,x+w/2,y+h/2,z,w-0.001,h,0.176)
      for (const offset of [0.02,h-0.047,h-0.036]) box(a,0xeac69d,x+w/2,y+offset,z+0.089,w*0.72,0.004,0.002)
      x+=w
    }
  }
  function print(x,y,z,angle,scale) {
    const a = group(scene,'Botanical print',[x,y,z])
    a.rotation.y = angle
    a.scale.setScalar(scale)
    box(a,wood,0,0,0,0.51,0.68,0.036)
    box(a,0xfff7df,0,0,0.019,0.48,0.65,0.005)
    cyl(a,0xe88b53,0.073,0.123,0.024,0.098,0.002).rotation.x=PI/2
    for (let j=0;j<3;j++) {
      const x = (j-1)*0.105
      rod(a,0x394e39,[0,-0.18,0.028],[x,0.12+j*0.04,0.028],0.002)
      for (let i = 1; i<=6; i++) {
        const s = i%2?1:-1
        oval(a,[0x354c39,0x78805a,0xbbaa71][j],x*i/7+s*0.022,-0.18+(0.3+j*0.04)*i/7,0.03,0.019,0.052,0.002).rotation.z=-s*0.74
      }
    }
    oval(a,0x265362,0,-0.166,0.04,0.076,0.089,0.002)
    batch(a)
  }
  return { plant, oranges, tissues, books, volume, print }
}

// A sewn cushion has two bulging faces that taper towards a common welt.
function cushion(k,sofa,side) {
  const {T,mesh,group,tube}=k
  const a=group(sofa,'Cushion',[-1.293,0.677,0.05+side*0.706])
  a.rotation.set(0.27,side*0.24,0.51)
  const fabric = side>0 ? k.velvet : k.pillow
  const size=40
  function surface(u,v,face) {
    const fullness=Math.max(0,(1-u*u)*(1-v*v))
    const folds=(sin(19*u+3*v)+cos(17*v-2*u))*0.006*Math.exp(-fullness*5)
    const edge=fullness**0.53
    const tuck=0.029*Math.exp(-24*(u*u+v*v))
    return [face*(0.004+0.12*edge+folds*edge-tuck),
      v*(0.205-0.013*u*u)+0.006*sin(4*u),u*(0.215-0.014*v*v)+0.003*cos(7*v)]
  }
  for (const face of sides) {
    const g=new T.PlaneGeometry(1,1,size,size)
    const {position,uv}=g.attributes
    for (let i=0;i<position.count;i++) {
      const u=-face*(2*uv.getX(i)-1),v=2*uv.getY(i)-1
      position.setXYZ(i,...surface(u,v,face))
    }
    g.computeVertexNormals()
    mesh(a,g,fabric)
  }
  const rim=[]
  for (const [x,y] of [[1,-1],[1,1],[-1,1],[-1,-1]]) {
    for (let i=0; i<16; i++) {
      const t=i/16
      rim.push(surface((1-t)*x-t*y,(1-t)*y+t*x,0))
    }
  }
  tube(a,side>0?0x183e33:0xd2bea2,[...rim,rim[0]],0.0053)
  for (const face of sides) k.cyl(a,fabric,face*0.095,0,0,0.014,0.01).rotation.z=PI/2
}

function livingRoom(k, scene, props) {
  const { group, soft, box, cyl, oval, rod, ring, tube, batch, wood, ink, plaid, cloth, finish } = k
  const a = group(scene, 'Sunday on the sofa')
  for (const x of [-1.65,-0.98]) for (const z of [-0.94,1.03]) cyl(a,wood,x,0.076,z,0.032,0.15,0.046)
  soft(a,cloth,-1.32,0.215,0.05,0.91,0.21,2.26,0.076)
  soft(a,cloth,-1.684,0.56,0.05,0.206,0.78,2.23,0.089)
  for (const side of sides) {
    soft(a,cloth,-1.237,0.388,0.05+side*0.477,0.766,0.181,0.94,0.081)
    soft(a,cloth,-1.505,0.732,0.05+side*0.47,0.234,0.573,0.928,0.109).rotation.z = 0.17
    soft(a,cloth,-1.32,0.444,0.05+side*1.04,0.94,0.459,0.186,0.089)
    cushion(k,a,side)
    const z=0.05+side*0.477
    tube(a,0x776d63,[[-1.14,0.426,z-0.469],[-0.93,0.426,z-0.469],[-0.876,0.426,z-0.448],
      [-0.862,0.426,z-0.386],[-0.862,0.426,z],[-0.862,0.426,z+0.386],[-0.876,0.426,z+0.448],
      [-0.93,0.426,z+0.469],[-1.14,0.426,z+0.469]],0.0042)
  }
  // Draped check throw, with folds and tassels.
  const { T, mesh } = k
  const folds = [[-1.78,0.83],[-1.71,0.984],[-1.562,1.052],[-1.382,0.991],[-1.315,0.542],
    [-1.13,0.505],[-0.91,0.495],[-0.835,0.42],[-0.826,0.17]]
  const curve = new T.CatmullRomCurve3(folds.map(([x,y]) => new T.Vector3(x,y,0)))
  const g = new T.PlaneGeometry(1,1,42,56)
  for (let j=0; j<=56; j++) for (let i=0; i<=42; i++) {
    const u = i/42, v = j/56, p = curve.getPoint(v), d = curve.getTangent(v)
    const f = 0.013*sin(u*28+v*6)+0.005*cos(u*52-v*5)
    g.attributes.uv.setXY(j*43+i,u,3*v)
    g.attributes.position.setXYZ(j*43+i,p.x-d.y*f,p.y+d.x*f,0.12+u*0.48+v*0.098)
  }
  g.computeVertexNormals()
  plaid.side = T.DoubleSide
  mesh(a,g,plaid)
  for (let j=0; j<30; j++) rod(a,0xe8c479,[-0.826,0.186,0.22+j*0.016],[-0.822,0.112+0.01*sin(j),0.22+j*0.016],0.002)
  const stool = group(a,'Plant stand',[-1.566,0,-1.456])
  cyl(stool,wood,0,0.55,0,0.24,0.034,0.24,48)
  for (let i=0;i<3;i++) {
    const angle=i*tau/3
    rod(stool,wood,[0.203*cos(angle),0,0.203*sin(angle)],
      [0.155*cos(angle),0.54,0.155*sin(angle)],0.017)
  }
  ring(stool,0x745536,0,0.209,0,0.184,0.01)
  props.plant(-1.566,0.567,-1.456,0.131)
  const clock = group(a,'Half past six',[-2.017,1.61,0.475])
  clock.rotation.y = PI/2
  cyl(clock,wood,0,0,0,0.176,0.041).rotation.x = PI/2
  cyl(clock,0xfff7d6,0,0,0.022,0.16,0.007).rotation.x = PI/2
  ring(clock,k.brass,0,0,0.025,0.157,0.003,'z')
  cyl(clock,k.brass,0,0,0.034,0.011,0.009).rotation.x=PI/2
  for (let j=0;j<60;j++) {
    const t=j*tau/60
    box(clock,ink,0.149*cos(t),0.149*sin(t),0.026,0.005,0.0016,0.001).rotation.z=t
  }
  for (let j=0;j<12;j++) {
    const theta = j*PI/6
    box(clock,ink,0.136*cos(theta),0.136*sin(theta),0.027,0.015,0.004,0.002).rotation.z=theta
  }
  rod(clock,ink,[0,0,0.03],[-0.042,-0.06,0.03],0.006)
  rod(clock,ink,[0,0,0.03],[0,-0.11,0.03],0.004)
  rod(clock,0xa32d20,[0.03,0.02,0.036],[-0.093,-0.062,0.036],0.0013)
  soft(a,0xfffafa,-1.924,2.143,-1.249,0.224,0.312,0.885,0.052)
  box(a,ink,-1.808,2.074,-1.249,0.014,0.048,0.8)
  for (let j=0; j<3; j++) box(a,0xc6c7ba,-1.796,2.054+j*0.014,-1.249,0.046,0.005,0.8).rotation.z=-0.25
  const rug = group(scene,'Woven mat')
  box(rug,k.variant(k.pillow,'Wool backing',0xe7cca4),-0.09,0.0015,0.061,1.404,0.003,1.94)
  for (const side of sides) {
    for (let j = 0; j < 4; j++) {
      const edge = 0.044 + j*0.014
      const color = j%2 ? 0x94452a : 0xffdeae
      box(rug,color,-0.09,0.0034,0.061+side*(0.97-edge),1.404,0.0005,0.008)
      box(rug,color,-0.09+side*(0.702-edge),0.0038,0.061,0.008,0.0005,1.94)
    }
    for(let j=0;j<310;j++) {
      const x=-0.787+j*0.00449, z=0.061+side*0.965
      rod(rug,j%3?0xe6c59a:0xcdac80,[x,0.0018,z],[x+0.005*sin(j),0.0019,z+side*(0.039+0.006*cos(j*4))],0.00195)
    }
  }
  for (let j=0; j<8; j++) for (let i=0;i<5;i++) {
    const x = -0.532+i*0.221, z = -0.702+j*0.218
    box(rug,0xba9268,x,0.0036,z,0.092,0.00045,0.092).rotation.y=PI/4
    box(rug,0xe8c89c,x,0.004,z,0.068,0.00024,0.068).rotation.y=PI/4
  }
  batch(rug)
  const table = group(scene, 'Tea and tangerines',[-0.109,0,-0.012])
  soft(table,wood,0,0.395,0,0.642,0.055,1.093,0.027)
  for (const x of sides) for (const z of sides) rod(table,wood,[x*0.266,0,z*0.465],[x*0.218,0.39,z*0.414],0.028)
  props.oranges(table,0,0.425,0.174)
  props.tissues(table,0.041,0.425,-0.349)
  soft(table,ink,-0.18,0.437,-0.09,0.049,0.024,0.178,0.01)
  for (let i=0; i<14; i++) cyl(table,i?0xb3a794:0xe16848,-0.19+i%2*0.02,0.45,-0.151+0.019*Math.floor(i/2),0.005,0.002)
  const wool=k.surface('Ribbed felt',384,256,0.94,0.47,(i,j,u,v)=>{
    const tuft=k.noise(u,v,256,256)+0.58*k.noise(u,v,128,64)
    const rib=cos(tau*(u*18+0.15*k.noise(u,v,8,4)+0.13*sin(v*tau*17)))
    const n=tuft*27+rib*18
    return [183+n,141+n,121+n,0.35*tuft+0.47*rib,0.04*tuft]
  })
  wool.side=T.DoubleSide
  const sole=k.variant(k.cloth,'Suede sole',0xc6896d)
  sole.side=T.DoubleSide
  for (const s of sides) {
    const foot = group(a,'Slipper',[-0.337+s*0.097,0.004,0.928+s*0.042])
    foot.rotation.y=0.19+s*0.16
    const edge=(h,y,f)=>[0.064*f*cos(h)*(1-0.08*sin(h)),y,0.138*f*sin(h)]
    const base=new T.PlaneGeometry(1,1,64,8)
    const shape=[[0,0],[0.91,0],[0.978,0.003],[1,0.008],[1,0.018],[0.96,0.025],[0.88,0.027],[0.77,0.023],[0,0.023]]
    shape.forEach(([f,y],j)=>{
      for(let i=0;i<=64;i++) base.attributes.position.setXYZ(j*65+i,...edge(i*tau/64,y,f))
    })
    base.computeVertexNormals()
    mesh(foot,base,sole)
    for(const y of [0.009,0.019]) tube(foot,0xf0ccb0,Array.from({length:49},(_,i)=>edge(i*tau/48,y,0.994)),0.00138)
    const upper=new T.PlaneGeometry(1,1,40,32)
    const cuff=[]
    for(let j=0;j<=32;j++)for(let i=0;i<=40;i++){
      const h=i*PI/40, v=j/32, u=1-v
      const toe=Math.sqrt(1-0.9999*u*u)
      const p=[0.064*cos(h)*toe,0.018+0.077*sin(h)*toe*(0.72+0.28*v),-0.138*u+0.032*v**3*(1-1.2*sin(h))]
      upper.attributes.position.setXYZ(j*41+i,...p)
      if(j===32)cuff.push(p)
    }
    upper.computeVertexNormals()
    mesh(foot,upper,wool)
    tube(foot,0xe8be9e,cuff,0.0042)
    for(let j=0;j<40;j+=2) rod(foot,0xffdfc8,cuff[j],cuff[j+1],0.00431)
  }
  batch(table)
  batch(a)
  const tv = group(scene, 'Television and router')
  const glass = finish('Sleeping display',0x0c121b,0.19,0.34)
  soft(tv,wood,1.766,0.411,-0.872,0.45,0.051,1.728,0.015)
  box(tv,wood,1.767,0.192,-0.872,0.446,0.048,1.71)
  for (const z of [-1.7,-1.214,-0.57,-0.039]) box(tv,wood,1.767,0.303,z,0.438,0.181,0.028)
  for (const z of [-1.672,-0.195]) for (const x of [1.589,1.928]) cyl(tv,wood,x,0.09,z,0.023,0.178)
  soft(tv,ink,1.811,0.849,-0.865,0.056,0.69,1.214,0.018)
  box(tv,glass,1.781,0.849,-0.865,0.006,0.66,1.18)
  for (const z of [-1.25,-0.48]) for (const x of sides) rod(tv,ink,[1.811,0.53,z],[1.811+x*0.109,0.442,z],0.012)
  soft(tv,0xf1f0e4,1.663,0.239,-0.88,0.17,0.045,0.254,0.02)
  oval(tv,0x792b1e,1.78,0.511,-0.336,0.0028)
  for (let i=0;i<2;i++) {
    const plate = group(tv,'Socket',[1.994,0.511,-0.98+i*0.102])
    soft(plate,0xeee9dc,0,0,0,0.018,0.089,0.089,0.006)
    for (const side of sides) box(plate,ink,-0.009,0,side*0.011,0.003,0.013,0.004).rotation.x=side*0.42
  }
  tube(tv,ink,[[1.857,0.69,-0.897],[1.961,0.484,-0.919],[1.97,0.512,-0.98]],0.004)
  const led = 0x417750
  for (let j=0; j<4; j++) {
    cyl(tv,0xf5efdc,1.723,0.313,-0.974+j*0.067,0.005,0.144)
    oval(tv,led,1.577,0.24,-0.94+0.015*j,0.002)
  }
  for (const z of [-1.46,-0.293]) for (let i=0; i<4; i++) {
    props.volume(tv,[1.715,0.233+0.034*i,z],[0x954624,0xede7d1,0x345850,0xc29b51][i],
      0.325-i*0.021,0.034,0.24,-PI/2+0.07*sin(i*3.9))
  }
  batch(tv)
  props.plant(1.735,0.44,-1.591,0.081)
  props.plant(1.732,0.44,-0.133,0.085)
  props.plant(-0.83,0.695,-2.32,0.084)
  props.plant(1.25,0,-2.134,0.136)
  const vine = group(scene,'Hanging planter',[0.834,1.673,-2.187])
  cyl(vine,0xd08058,0,0,0,0.078,0.154,0.117)
  for (let j=0;j<3;j++) {
    const theta = j*tau/3
    rod(vine,0x866848,[0,0.972,0],[0.112*sin(theta),0.078,0.112*cos(theta)],0.003)
    const strand = []
    for (let i=0;i<12;i++) {
      const x = (j-1)*0.099+0.048*sin(i*0.53+j)
      const y = 0.12-i*(0.056-0.009*j)
      const z = 0.111+0.025*sin(i)
      strand.push([x,y,z])
      oval(vine,i%2?0x3b6032:0x668333,x+0.021*(i%2?1:-1),y,z,0.037,0.062,0.013).rotation.set(0.4,0.25*j,i%2?0.69:-0.7)
    }
    tube(vine,0x61703a,strand,0.003)
  }
  batch(vine)
  const side = group(scene,'Hall console')
  box(side,wood,0.08,0.549,2.697,2.92,0.052,0.37)
  for (let j=0;j<6;j++) {
    const x=-1.126+j*0.48
    soft(side,wood,x,0.307,2.674,0.472,0.453,0.364,0.009)
    cyl(side,ink,x,0.455,2.484,0.016,0.022).rotation.x=PI/2
  }
  const cubby = group(side,'Hall book nook',[1.143,0,2.65])
  cubby.rotation.y=PI
  box(cubby,wood,0,1.06,0,1.088,0.038,0.414)
  for (const x of sides) box(cubby,wood,x*0.505,0.818,-0.067,0.044,0.487,0.125)
  props.books(cubby,-0.4,1.082,0,17)
  props.plant(1.55,1.08,2.65,0.072)
  props.print(-0.283,1.59,2.872,PI,1.23)
  props.plant(-1.06,0.58,2.769,0.063)
  batch(side)
  cat(k,scene)
}

function cat(k,scene) {
  const { group, oval, cyl, tube, rod, batch } = k
  const a = group(scene,'Marmalade · lookout',[-1.146,0.694,-0.994])
  const ginger = 0xd8843e, cream = 0xffe7c6, stripe = 0x9b4923
  oval(a,ginger,-0.096,0.072,0,0.209,0.125,0.114)
  tube(a,stripe,[[-0.23,0.086,-0.028],[-0.308,0.06,0.08],[-0.24,0.024,0.14],[-0.12,0.021,0.123]],0.026)
  oval(a,ginger,0.085,0.13,0,0.103,0.096,0.103)
  for (const s of sides) {
    oval(a,cream,0.096,0.014,s*0.066,0.108,0.033,0.032)
    cyl(a,ginger,0.062,0.214,s*0.071,0.042,0.09,0.004,5).rotation.x=s*0.32
    oval(a,0x382419,0.176,0.136,s*0.044,0.009,0.015,0.013)
    oval(a,0xfff3dc,0.184,0.14,s*0.042,0.003)
    oval(a,cream,0.172,0.096,s*0.02,0.029,0.024,0.025)
    for (let j=0; j<3; j++) rod(a,cream,[0.19,0.095,s*0.036],[0.209,0.079+j*0.015,s*0.122],0.00065)
    for (let j=0; j<4; j++) oval(a,stripe,-0.195+j*0.054,0.133,s*0.071,0.013,0.049,0.019).rotation.x=s*-0.47
  }
  oval(a,0x7a3a2c,0.201,0.109,0,0.007,0.006,0.011)
  for (const i of [-1,0,1]) oval(a,stripe,0.142,0.198,i*0.022,0.012,0.029,0.005).rotation.z=0.69
  batch(a)
}

function nextDoor(k, scene, props) {
  const { group, box, soft, oval, rod, cyl, ring, tube, batch, ink, nickel, wood, plaid, brass } = k
  const study = group(scene,'The little study')
  box(study,wood,3.39,0.758,-2.087,2.42,0.054,0.587)
  for (const x of [2.251,4.545]) box(study,wood,x,0.377,-2.09,0.054,0.754,0.563)
  props.plant(4.282,0.793,-2.205,0.1)
  for (let j=0;j<4;j++) props.volume(study,[3.84,0.804+j*0.038,-2.127],
    [0x8c4532,0x3b6b65,0xf8c065,0x556673][j],0.257,0.038,0.16,-1.23+j*0.12)
  cyl(study,0xc07844,3.282,0.845,-2.22,0.037,0.114)
  for (let i=0; i<6; i++) cyl(study,i%2?0x366577:0xd69431,3.282+0.01*sin(i),0.902,-2.22+0.014*cos(i),0.004,0.17).rotation.z=0.29*sin(i)
  soft(study,0x356053,2.728,0.46,-1.303,0.489,0.103,0.456,0.042)
  soft(study,0x356053,2.728,0.726,-1.081,0.49,0.51,0.073,0.032)
  for (const i of sides) for (const j of sides) rod(study,wood,[2.728+i*0.215,0,-1.303+j*0.21],[2.728+i*0.17,0.46,-1.303+j*0.168],0.023)
  const shelf = group(study,'Library',[5.445,0,-0.94])
  shelf.rotation.y=-PI/2
  for (const x of [-1.084,0,1.084]) box(shelf,wood,x,1.12,0,0.039,2.24,0.267)
  for (const y of [0.09,0.42,0.75,1.14,1.49,1.84,2.21]) {
    box(shelf,wood,0,y,0,2.2,0.033,0.284)
    if (y<2.2) {
      props.books(shelf,-1.048,y+0.017,-0.012,15+Math.round(y*2))
      props.books(shelf,0.057,y+0.017,-0.005,18)
    }
  }
  const bookend = k.finish('Stoneware',0x397c77,0.26)
  for (const [x,y] of [[0.837,0.437],[-0.295,1.507],[0.887,1.857]]) {
    cyl(shelf,bookend,x,y+0.078,0,0.06,0.136,0.043)
    ring(shelf,brass,x,y+0.145,0,0.046,0.005)
    oval(shelf,bookend,x,y+0.064,0,0.079,0.064,0.079)
  }
  const notebook = group(study,'Open notebook',[2.931,0.797,-2.092])
  notebook.rotation.y=-0.17
  soft(notebook,bookend,0,0,0,0.313,0.019,0.218,0.008)
  for (const side of sides) {
    box(notebook,0xfff4d9,0.076*side,0.012,0,0.147,0.008,0.209)
    for (let i=0;i<17;i++) box(notebook,0xb3c1c0,0.076*side,0.0163,i*0.011-0.089,0.128,0.0003,0.00062)
  }
  rod(notebook,ink,[0.032,0.021,-0.083],[0.112,0.021,0.046],0.005)
  batch(study)
  const dining = group(scene,'Supper for two')
  soft(dining,wood,3.348,0.727,1.563,1.175,0.062,0.784,0.03)
  soft(dining,plaid,3.348,0.755,1.563,1.18,0.018,0.793,0.009)
  for (const i of sides) {
    for (const j of sides) box(dining,wood,3.348+i*0.501,0.348,1.563+j*0.306,0.066,0.696,0.066)
    const x=3.348+i*0.68
    soft(dining,wood,x,0.448,1.563,0.434,0.055,0.43,0.024)
    soft(dining,k.pillow,x,0.501,1.563,0.412,0.066,0.416,0.032)
    for (const j of sides) {
      cyl(dining,wood,x+i*0.19,0.463,1.563+j*0.178,0.021,0.916)
      cyl(dining,wood,x-i*0.158,0.221,1.563+j*0.172,0.021,0.442)
    }
    k.upright(dining,'Chair',wood,[x+i*0.19,0.825,1.563],PI/2)
  }
  const tea = k.finish('Porcelain',0xe8edd9,0.17)
  const coaster = k.finish('Bamboo mat',0x966339,0.62)
  for (const [x,z] of [[3.04,1.847],[3.716,1.31]]) {
    cyl(dining,coaster,x,0.769,z,0.08,0.009)
    cyl(dining,tea,x,0.788,z,0.074,0.03,0.104)
    ring(dining,0x3f7377,x,0.803,z,0.103,0.002)
    cyl(dining,tea,x,0.855,z,0.04,0.107,0.056)
    ring(dining,tea,x,0.909,z,0.055,0.0026)
    ring(dining,tea,x+0.053,0.854,z,0.032,0.006,'z')
    cyl(dining,0x6c3014,x,0.909,z,0.051,0.0016)
    ring(dining,0x3f7377,x,0.889,z,0.053,0.0014)
  }
  props.oranges(dining,3.057,0.765,1.57)
  props.tissues(dining,3.677,0.765,1.75)
  const recess = group(dining,'Breakfast window',[3.52,1.71,2.864])
  for (const side of sides) {
    box(recess,0xece5d5,side*0.79,0,0,0.048,1.21,0.066)
    box(recess,0xece5d5,0,side*0.578,0,1.62,0.054,0.071)
  }
  box(recess,wood,0,-0.605,-0.023,1.697,0.049,0.188)
  box(recess,0x88776a,0,0,-0.016,0.039,1.13,0.035)
  for (let j=0;j<18;j++) {
    box(recess,0xe4d7bc,0,0.551-j*0.045,-0.073,1.59,0.005,0.055).rotation.x=0.59
  }
  for (const side of sides) cyl(recess,0x996947,side*0.606,0.166,-0.071,0.0025,0.821)
  cyl(recess,0x68513a,-0.823,0.113,-0.086,0.002,0.918)
  oval(recess,wood,-0.823,-0.355,-0.086,0.009,0.022,0.009)
  props.plant(4.039,1.133,2.833,0.073)
  const thermos = group(dining,'Vacuum flask',[3.626,0.768,1.51])
  cyl(thermos,tea,0,0.134,0,0.066,0.264,0.061)
  cyl(thermos,nickel,0,0.276,0,0.062,0.032,0.052)
  cyl(thermos,0x295b56,0,0.318,0,0.052,0.053,0.049)
  for (const y of [0.016,0.228,0.249]) ring(thermos,0x377067,0,y,0,0.064,0.002)
  tube(thermos,0x295b56,[[0,0.265,0.05],[0,0.241,0.092],[0,0.105,0.094],[0,0.085,0.057]],0.009)
  batch(dining)
  const kitchen = group(scene,'Kitchenette')
  for (const z of [1.011,1.55,2.089]) {
    for (const [y,h,d] of [[0.441,0.84,0.571],[1.966,0.727,0.343]]) {
      soft(kitchen,y<1?0x739080:0xeee4ce,5.59-d/2,y,z,d,h,0.535,0.009)
      rod(kitchen,brass,[5.57-d,y+(y<1?0.29:-0.26),z-0.073],[5.57-d,y+(y<1?0.29:-0.26),z+0.073],0.008)
    }
  }
  const tile = k.finish('Ivory tile',0xf0eadc,0.23)
  box(kitchen,0xb5ad9d,5.592,1.252,1.54,0.018,0.7,1.646)
  for (let row=0; row<6; row++) for (let col=0; col<7; col++) {
    box(kitchen,tile,5.578,0.968+row*0.115,0.847+col*0.23,0.019,0.112,0.227)
  }
  rod(kitchen,nickel,[5.483,1.482,0.853],[5.483,1.482,2.276],0.009)
  for (const z of [0.853,2.276]) rod(kitchen,nickel,[5.483,1.482,z],[5.576,1.482,z],0.012)
  for (let i=0;i<4;i++) {
    const z = 1.439+i*0.151
    ring(kitchen,brass,5.483,1.465,z,0.024,0.0026,'z')
    cyl(kitchen,ink,5.483,1.382,z,0.011,0.139)
    cyl(kitchen,nickel,5.483,1.264,z,0.005,0.122)
    if (i%2) oval(kitchen,nickel,5.481,1.189,z,0.019,0.063,0.043)
    else soft(kitchen,wood,5.481,1.189,z,0.016,0.114,0.073,0.008)
  }
  for (const z of [0.797,1.653]) {
    cyl(kitchen,tea,5.235,0.987,z,0.061,0.147)
    cyl(kitchen,wood,5.235,1.064,z,0.064,0.015)
    cyl(kitchen,brass,5.235,1.08,z,0.014,0.019)
  }
  box(kitchen,0xfff4df,5.282,0.89,1.55,0.633,0.047,1.646)
  box(kitchen,nickel,5.262,0.918,1.24,0.398,0.019,0.595)
  box(kitchen,ink,5.262,0.93,1.24,0.356,0.009,0.548)
  tube(kitchen,nickel,[[5.48,0.92,1.24],[5.48,1.198,1.24],[5.34,1.248,1.24],[5.304,1.178,1.24]],0.015)
  soft(kitchen,0xf6ede4,5.26,1.043,1.926,0.295,0.264,0.319,0.095)
  soft(kitchen,ink,5.26,1.114,1.926,0.298,0.036,0.322,0.017)
  soft(kitchen,0xc5c9c7,5.249,0.966,2.617,0.677,1.91,0.55,0.032)
  box(kitchen,ink,4.912,0.811,2.617,0.015,0.014,0.525)
  for (let j=0;j<6;j++) cyl(kitchen,[0x316d79,0xfaa331,0xca402c][j%3],4.9,1.28+j*0.078,2.618+sin(j*4)*0.159,0.032,0.017,0.029,6).rotation.z=PI/2
  props.plant(5.292,0.916,2.228,0.074)
  batch(kitchen)
}

// Fresh-cut sprigs for the fir, garlands and the engine's little wreath.
// Keep the needles as a few meshes even when a bough has many offshoots.
function trimmings(k) {
  const {T,mesh,group,finish,vec,rng,box,soft,ring}=k
  const pine=[0x1d4934,0x296341,0x52905d,0x90b585,0xfffcf0].map((c,i)=>
    finish('Spruce '+i,c,0.74,0,{side:T.DoubleSide}))
  const berry=finish('Lacquered cranberry',0xba0917,0.135,0.43)
  const gold=finish('Gold leaf',0xeeb35c,0.212,0.87)
  const pearl=finish('Pearl glass',0xfff2d5,0.23,0.24)
  const satin=finish('Scarlet ribbon',0xc50d1e,0.37,0.08,{side:T.DoubleSide})
  const foil=finish('Champagne ribbon',0xffd079,0.29,0.52,{side:T.DoubleSide})
  function printed(name,base,mark,motif) {
    return k.surface(name,256,256,0.57,0.14,(i,j,u,v)=>{
      const x=u-0.5,y=v-0.5
      const h=Math.atan2(y,x)
      const r=hypot(x,y)
      const star=r<0.178*(0.19+0.81*(0.5+0.5*cos(6*h))**5)
      const dot=hypot(abs(x)-0.49,abs(y)-0.49)<0.041
      const line=abs(abs(x)+abs(y)-0.5)
      const shape=motif===1 ? r<0.045 : star
      const gilt=shape||dot||(motif===2 && line<0.009)
      const [a,b,c]=gilt ? mark : base
      const grain=k.noise(u,v,128,128), n=grain*8+4*k.noise(u,v,8,8)
      return [a+n,b+n,c+n,grain*0.35+(gilt?0.46:0),gilt?0.27:grain*0.059]
    })
  }
  const evergreen=printed('Evergreen lattice',[17,76,61],[202,166,95],2)
  const paper=printed('Snowflake tissue',[243,220,181],[167,98,52],0)
  const apple=printed('Crimson tissue',[165,18,27],[241,180,104],1)
  const ornaments=[berry,gold,pearl,berry,gold]
  const bead=new T.SphereGeometry(1,18,12)
  function ball(a,c,p,r) {
    mesh(a,bead,c,p).scale.setScalar(r)
  }
  function sprays(a) {
    const sets=pine.map(()=>[])
    function twig(p,q,r,n) {
      const axis=q.clone().sub(p), d=axis.clone().normalize()
      const u=new T.Vector3(-d.z,0,d.x)
      if (u.lengthSq()<0.001) u.set(1,0,0)
      u.normalize()
      const v=d.clone().cross(u)
      const point=(t,x,y)=>p.clone().addScaledVector(axis,t).addScaledVector(u,x).addScaledVector(v,y)
      const tri=(i,b,c,e)=>sets[i].push(b.x,b.y,b.z,c.x,c.y,c.z,e.x,e.y,e.z)
      // Tapered core, then alternating blades at the tips.
      for(let j=0;j<6;j++) {
        const h=j*PI/3, s=h+PI/3
        const base=point(-0.06,r*0.23*cos(h),r*0.23*sin(h))
        const mid=point(0.52,r*0.59*cos(s),r*0.59*sin(s))
        const prev=point(0.52,r*0.59*cos(h),r*0.59*sin(h))
        tri(j%2,base,mid,prev)
        tri(1,prev,mid,q)
      }
      for(let i=0;i<n;i++) {
        const t=i/n, h=i*2.4+0.6*rng(), x=cos(h), y=sin(h)
        const w=r*(0.78+0.32*rng())*(1-t*0.64)
        const start=point(t*0.87,r*0.21*x,r*0.21*y)
        const tip=point(t*0.8+0.18+0.1*rng(),w*x,w*y)
        const edge=point(t*0.87+0.09,r*(0.318*x-0.146*y),r*(0.318*y+0.146*x))
        const shade=rng()
        tri(t>0.66 && shade>0.67 && y>0 ? 4 : Math.floor(shade*2.47+t*0.76+0.26),start,edge,tip)
      }
    }
    function bake() {
      sets.forEach((coords,i)=>{
        if (!coords.length) return
        const g=new T.BufferGeometry()
        g.setAttribute('position',new T.Float32BufferAttribute(coords,3))
        g.computeVertexNormals()
        mesh(a,g,pine[i])
      })
    }
    return {twig,bake}
  }
  function star(a,p,r,c=gold,turn=0) {
    const g=new T.BufferGeometry(), coords=[]
    function point(i) {
      const h=i*PI/5, s=i%2?0.45:1
      return [-s*sin(h),s*cos(h),0]
    }
    for(let i=0;i<10;i++) {
      coords.push(0,0,0.31,...point(i),...point(i+1),0,0,-0.31,...point(i+1),...point(i))
    }
    g.setAttribute('position',new T.Float32BufferAttribute(coords,3))
    g.computeVertexNormals()
    const o=mesh(a,g,c,p)
    o.scale.setScalar(r)
    o.rotation.y=turn
  }
  function bow(a,p,r,c=satin,flat=false) {
    const knot=group(a,'Tied ribbon',p)
    knot.scale.setScalar(r)
    if(flat) knot.rotation.x=-PI/2
    soft(knot,c,0,0,0.13,0.39,0.41,0.36,0.12,4)
    for(const s of sides) {
      const loop=new T.PlaneGeometry(1,1,16,4)
      for(let i=0;i<=16;i++) for(let j=0;j<=4;j++) {
        const h=i*tau/16, v=j*0.5-1, x=(1-cos(h))*0.5
        loop.attributes.position.setXYZ(j*17+i,s*(0.05+x*0.96+0.05*v),x*0.32+v*(0.125+0.176*x),
          0.27+0.213*sin(h)+0.065*v*v+x*v*0.072)
      }
      loop.computeVertexNormals()
      mesh(knot,loop,c)
      if(flat) {
        for(const row of [0,4]) {
          const edge=Array.from({length:17},(_,j)=>new T.Vector3().fromBufferAttribute(loop.attributes.position,row*17+j))
          k.tube(knot,gold,edge,0.008)
        }
      }
      const tail=new T.PlaneGeometry(1,1,4,8)
      for(let i=0;i<=8;i++) for(let j=0;j<=4;j++) {
        const t=i/8, v=j*0.5-1
        tail.attributes.position.setXYZ(i*5+j,s*(0.095+t*0.41+0.095*sin(t*5)+0.165*v),
          -t*(0.98+s*0.1)+(1-abs(v))*t**7*0.16,flat ? 0.065+0.047*sin(t*5+v*0.47) : 0.06+0.13*sin(t*4+v*0.35))
      }
      tail.computeVertexNormals()
      mesh(knot,tail,c)
    }
    return knot
  }
  function parcel(a,p,w,h,d,turn,wrap,ribbon) {
    const gift=group(a,'Christmas parcel',p)
    gift.rotation.y=turn
    const band=Math.min(w,d)*0.136
    // Map the printed paper in object space, continuously around the lid.
    function wrapped(y,width,height,depth) {
      const body=soft(gift,0xffffff,0,y,0,width,height,depth,0.0038,6)
      body.material=wrap
      const {position:q,normal:n,uv}=body.geometry.attributes
      for(let i=0;i<q.count;i++){
        const u=abs(n.getX(i))>0.64 ? q.getZ(i) : q.getX(i)
        const v=abs(n.getY(i))>0.64 ? q.getZ(i) : q.getY(i)+y
        uv.setXY(i,0.41+u*22,0.17+v*22)
      }
    }
    wrapped(h*0.421,w,h*0.842,d)
    wrapped(h*0.918,w+0.004,h*0.164,d+0.004)
    for (const turn of [0,1]) {
      const strap=group(gift,'Woven band')
      strap.rotation.y=turn*PI/2
      const span=(turn?w:d)+0.007
      soft(strap,ribbon,0,h/2,0,band,h+0.003+turn*0.0014,span,0.0028,6)
      for(const side of sides) {
        const x=band*side*0.417, y=h+0.0016+turn*0.00072
        k.tube(strap,gold,[[x,y,-span/2+0.002],[x,y,0],[x,y,span/2-0.002]],0.00046)
        for (const end of sides) k.rod(strap,gold,[x,0,span/2*end],[x,y-0.002,span/2*end],0.00043)
      }
    }
    const tie=bow(gift,[0,h+0.003,0],band*2.6,ribbon,true)
    tie.rotation.set(-PI/2,0,turn+0.43,'YXZ')
  }
  function wreath(a,p,r,turn=0) {
    const b=group(a,'Holly wreath',p)
    b.rotation.y=turn
    b.scale.setScalar(r)
    const {twig,bake}=sprays(b)
    ring(b,pine[0],0,0,0,1,0.174,'z')
    for(let i=0;i<62;i++) {
      const h=i*tau/62, t=h+0.27, w=1+0.22*sin(i*2.4)
      twig(vec([cos(h),sin(h),0]),vec([w*cos(t),w*sin(t),0.18+0.12*cos(i*2.4)]),0.154,14)
      if(i%3===0) ball(b,i%2?berry:gold,[cos(h),sin(h),0.265],0.109)
    }
    bake()
    bow(b,[0,0.91,0.33],0.591)
  }
  function swag(a,start,end,dip,r) {
    const {twig,bake}=sprays(a)
    const p=vec(start), q=vec(end), axis=q.clone().sub(p)
    const n=Math.ceil(axis.length()/r*1.95)
    const point=t=>p.clone().lerp(q,t).addScaledVector(vec([0,-1,0]),dip*4*t*(1-t))
    const side=vec([-axis.z,0,axis.x]).normalize()
    k.tube(a,pine[0],Array.from({length:9},(_,i)=>point(i/8)),r*0.43)
    for(let i=0;i<n;i++) {
      const h=i*2.4, t=i/n, tip=point(t+2.4/n).addScaledVector(side,r*cos(h))
      tip.y+=r*sin(h)
      twig(point(t),tip,r*0.62,14)
      if(i%5===2) {
        const pos=point(t).addScaledVector(side,r*0.69)
        pos.y-=0.78*r
        ball(a,ornaments[i%3],pos,r*0.59)
      }
    }
    bake()
  }
  function archTrim(a) {
    const {twig,bake}=sprays(a)
    for(let j=0;j<55;j++) {
      const h=0.14+j*(PI-0.28)/54, t=h+0.14
      const r=0.067+0.005*sin(j*2.4)
      twig(vec([0.067*cos(h),0.067*sin(h),0]),vec([r*cos(t),r*sin(t),0.006]),0.005,14)
      if(j%4===1) ball(a,j%8===1?berry:gold,[0.067*cos(h),0.067*sin(h),0.009],0.004)
    }
    bake()
    bow(a,[0,0.065,0.009],0.016)
  }
  return {archTrim,sprays,star,ball,bow,parcel,wreath,swag,ornaments,gold,foil,pearl,satin,apple,paper,evergreen}
}

// Spruce sprays for the track-level view. Grow the needles around a woody
// stem, in slightly flattened fans on the lateral shoots.
function fir(k,tree) {
  const {T,vec,rng,finish,mesh}=k
  const palette=[0x463526,0x0c271e,0x103323,0x1c482f,0x29573b,0x376843,0x577c49,0x77965d]
  const bins=palette.map(()=>[]), glass=[], shoots=[]
  function twig(p,q,r) {
    shoots.push({segment:new T.Line3(p,q),start:bins.map(a=>a.length)})
    const d=q.clone().sub(p), axis=d.clone().normalize()
    const x=vec([-d.z,0,d.x]).normalize(), y=x.clone().cross(axis)
    const point=(t,a=0,b=0)=>p.clone().addScaledVector(d,t).addScaledVector(x,a).addScaledVector(y,b)
    const add=(bin,a,b,c)=>bins[bin].push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z)
    const thick=r*0.047
    for(let j=0;j<4;j++) {
      const foot=h=>point(0,thick*cos(h),thick*sin(h))
      add(0,foot(j*PI/2),foot((j+1)*PI/2),q)
    }
    const outer=hypot(q.x,q.z)>0.23 && q.y<0.99
    const length3=d.length()
    const n=Math.ceil(length3*(outer?1320:785))
    for(let i=0;i<n;i++) {
      const t=i/n, h=i*2.39996+0.41*rng()
      const a=cos(h), b=sin(h), length=r*(0.38+0.36*rng())*(1-0.39*t)
      const w=(outer?0.00099:0.0015)*(0.74+0.44*rng())
      const push=length*(0.46+t*0.53)/length3
      const side=length*a, top=length*(0.69*b+0.16)
      const start=point(t,-w*b,w*a)
      const edge=point(t+0.021,w*b,-w*a)
      const tip=point(t+push,side,top)
      const shade=Math.min(7,1+Math.floor(rng()*3.1+1.54*t+0.9*(b+1)+(outer?0.39:0)))
      if(outer) {
        const mid=point(t+push*0.52,side*0.6+w*b,top*0.58-w*a)
        add(shade,start,edge,mid)
        add(shade,start,mid,tip)
      } else add(shade,start,edge,tip)
    }
  }
  function bake() {
    const pt=new T.Vector3()
    for(const shoot of shoots) {
      shoot.hide=glass.some(b=>b.distanceToPoint(shoot.segment.closestPointToPoint(b.center,true,pt))<0.013)
    }
    bins.forEach((a,j)=>{
      let n=0
      for(let i=0;i<shoots.length;i++){
        const end=shoots[i+1]?.start[j]??a.length
        if(shoots[i].hide)continue
        for(let t=shoots[i].start[j];t<end;t++)a[n++]=a[t]
      }
      a.length=n
      if(!a.length)return
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(a,3))
      g.computeVertexNormals()
      mesh(tree,g,finish('Fir '+j,palette[j],0.52,0,{side:T.DoubleSide}))
      a.length=0
    })
  }
  return {twig,bake,glass}
}
function christmasTree(k,scene,decor) {
  const {group,vec,rod,cyl,rng,batch,ring}=k
  const {star,bow,parcel,gold,foil,satin,apple,paper,evergreen,ornaments}=decor
  const tree=group(scene,'Christmas morning',[-0.205,0,-1.112])
  cyl(tree,0x583925,0,0.921,0,0.036,1.842,0.009)
  cyl(tree,0x184b39,0,0.097,0,0.132,0.193,0.156)
  for (const y of [0.025,0.164,0.19]) ring(tree,gold,0,y,0,0.132+0.127*y,0.005)
  const {twig,bake,glass}=fir(k,tree), buds=[]
  const globe=new k.T.SphereGeometry(1,48,32)
  const painted=k.surface('Gilt snow stars',768,384,0.205,0.062,(i,j,u,v)=>{
    const h=abs(v-0.5)
    const dx=u*12%1-0.5, dy=(v-0.5)*6
    const a=Math.atan2(dy,dx)*6
    const glint=hypot(dx,dy)<0.29*(0.21+0.79*(0.5+0.5*cos(a))**6)
    const band=abs(h-0.084)<0.004 || abs(h-0.068)<0.002 || abs(h-0.112)<0.002
    const dot=hypot(abs(dx)-0.5,dy)<0.031
    return glint || band || dot ? [255,193,92,1,-0.064] : [172,12,24,0,0.02]
  })
  painted.metalness=0.48
  const finish=[painted,ornaments[1],ornaments[0],ornaments[2],painted]
  const cap=new k.T.CylinderGeometry(0.177,0.21,0.18,24)
  function bauble(tip,p,size,index) {
    glass.push(new k.T.Sphere(p,size+0.009))
    const b=group(tree,'Hand painted glass',p)
    b.scale.setScalar(size)
    k.mesh(b,globe,finish[index])
    k.mesh(b,cap,k.aged,[0,1.04,0])
    for(let j=0;j<12;j++){
      const h=j*PI/6
      cyl(b,gold,0.197*sin(h),1.02,0.197*cos(h),0.021,0.124,0.011,6)
    }
    ring(b,gold,0,1.124,0,0.18,0.018)
    ring(b,k.aged,0,1.21,0,0.097,0.016,'z')
    rod(tree,k.aged,tip,[p.x,p.y+1.297*size,p.z],0.00061)
  }
  const reach=t=>0.47*(1-t)**0.84+0.021
  const height=t=>0.408+1.399*t
  function radial(h,y,r) { return vec([r*sin(h),y,r*cos(h)]) }
  for(let i=0;i<14;i++) {
    const t=i/14, n=Math.round(15-8*t)
    for(let j=0;j<n;j++) {
      const h=tau*j/n+i*2.4+0.16*rng()
      const y=height(t)+0.055*(rng()-0.5), r=reach(t)*(0.86+0.15*rng())
      const base=radial(h,y+0.067,0.007), tip=radial(h,y+t*0.035,r)
      rod(tree,0x47351d,base,tip,0.0026)
      const last=tip.clone().sub(base)
      const bud=tip.clone().addScaledVector(last,0.039)
      bud.y+=0.021
      buds.push([tip.clone().lerp(base,0.14),bud])
      for(let u=0;u<6;u++) {
        const f=u/6, root=base.clone().lerp(tip,f)
        const length=(0.163-0.071*t)*(1-0.28*f)
        for(let b=-1;b<=1;b++) {
          const end=root.clone().add(radial(h+b*(0.96-0.46*f),length*(b?0.05:0.53)+0.053*(rng()-0.5),length*(0.95-0.33*f)))
          const thick=(0.05-0.021*t)*(1-0.17*f)
          twig(root,end,thick)
          if (u>=2) for(const side of sides) {
            const start=root.clone().lerp(end,0.46+0.14*rng())
            const fork=start.clone().add(radial(h+b*(0.96-0.46*f)+side*0.68,
              length*(rng()*0.36-0.125),length*(0.33+0.23*rng())))
            twig(start,fork,thick*0.71)
          }
        }
      }
      if(i%2===0 && j%2===0 && (i || cos(h)>-0.66)) {
        const p=radial(h,tip.y,reach(t)+0.027), size=(0.055-0.019*t)*(0.83+0.21*rng())
        p.y-=size*1.39+0.027
        bauble(tip,p,size,(i+j/2)%5)
      }
    }
  }
  for(const [start,end] of buds) twig(start,end,0.027)
  bake()
  // A string of gilt beads dips between the tips of successive boughs.
  const chain=[]
  for(let i=0;i<=240;i++) {
    const t=i/255, h=i*tau/60
    const p=radial(h,height(t)+0.014-0.067*sin(3*h)**2,reach(t)+0.024)
    for(const sphere of glass) {
      const d=sphere.center.distanceTo(p), safe=sphere.radius+0.011
      if(d<safe) p.sub(sphere.center).setLength(safe).add(sphere.center)
    }
    chain.push(p)
    if(i%2===0) decor.ball(tree,gold,p,0.0067)
    if(i%30===0 && i<240) {
      const knot=bow(tree,p,0.066-t*0.022)
      knot.rotation.set(-0.24,h,0.14*cos(i),'YXZ')
    }
  }
  k.tube(tree,k.aged,chain,0.00127)
  star(tree,[0,1.922,0],0.172,gold,-0.17)
  cyl(tree,gold,0,1.813,0,0.016,0.104,0.012)
  parcel(tree,[-0.177,0,0.212],0.178,0.17,0.173,-0.11,apple,foil)
  parcel(tree,[-0.087,0,0.424],0.284,0.122,0.157,0.08,evergreen,foil)
  parcel(tree,[0.23,0,0.241],0.216,0.164,0.239,0.22,paper,satin)
  parcel(tree,[0.341,0,-0.08],0.244,0.191,0.213,-0.12,apple,foil)
  parcel(tree,[0.442,0,0.128],0.127,0.097,0.124,-0.08,evergreen,satin)
  batch(tree)
}

function christmas(k,scene,route,decor) {
  const {group,rod,batch}=k
  const {swag,bow,wreath,star,gold,pearl,parcel,paper,satin,apple,foil}=decor
  christmasTree(k,scene,decor)
  const a=group(scene,'Boughs and folded stars')
  // Fasten the window decorations to the curtain poles.
  for(const [x,w] of [[0,2.28],[3.89,1.58]]) {
    for(const s of sides) {
      const edge=[x+s*w/2,2.45,-2.212]
      swag(a,edge,[x,2.45,-2.212],0.22,0.051)
      bow(a,[edge[0],2.39,-2.144],0.103)
      for(const [u,len,r] of [[0.16,0.432,0.079],[0.319,0.674,0.125]]) {
        const px=x+s*w*u
        rod(a,gold,[px,2.45,-2.222],[px,2.45-len,-2.222],0.0014)
        star(a,[px,2.45-len,-2.222],r,u<0.2?gold:pearl,s*0.36)
      }
    }
    bow(a,[x,2.407,-2.155],0.129)
  }
  wreath(a,[-1.973,1.556,-0.27],0.26,PI/2)
  wreath(a,[2.151,1.51,-0.48],0.266,PI/2)
  for(const s of sides) {
    swag(a,[3.875,2.197,0.761],[3.875+s*0.877,2.197,0.761],0.19,0.049)
    bow(a,[3.875+s*0.855,2.158,0.823],0.112)
  }
  bow(a,[3.875,2.16,0.823],0.116)
  // Swags run outside the trusses, clear of both the carriages and camera.
  for(const side of sides) {
    const point=i=>route.pose(route.marks.bridge-0.08+i*0.28,side*0.069,0.094)
    for(let i=0;i<5;i++) swag(a,point(i),point(i+1),0.043,0.012)
    for(let i=0;i<=5;i++) {
      const p=point(i)
      p.x-=side*0.015
      bow(a,p,0.024).rotation.y=-side*PI/2
    }
  }
  // Small parcels sit alongside the line in the shadow of the TV cabinet.
  parcel(a,[0.946,0,-1.15],0.128,0.083,0.123,-0.16,apple,foil)
  parcel(a,[1.127,0,-1.131],0.157,0.064,0.127,0.12,paper,satin)
  parcel(a,[1.028,0,-0.98],0.103,0.093,0.11,0.23,apple,foil)
  batch(a)
}

function direct(camera, route, s, view, cars) {
  const { pose, marks } = route
  function mount(index,x,y,z) {
    const {car}=cars[index]
    camera.position.set(x,y,z).applyQuaternion(car.quaternion).add(car.position)
  }
  const fixed = trackside[view]
  if (fixed) {
    const [eye,target,angle]=fixed
    camera.position.set(...eye)
    camera.lookAt(...target)
    camera.fov=angle
  } else if (view==='Inside spiral') {
    const [down,up]=spirals
    const {x,z}=s<marks.ascent ? down : up
    camera.position.set(x,route.at(s).y+0.085,z)
    camera.lookAt(pose(s-0.117,0,0.047))
    camera.fov=48
  } else if (view==='Carriage') {
    // Look past the window jamb of the rear coach, along the parcels.
    mount(2,0.034,0.077,0.056)
    camera.lookAt(pose(s+0.04,0,0.054))
    camera.fov=61
  } else if (view==='Look back') {
    // The rear of the cab faces the load and the track just travelled.
    mount(0,-0.012,0.098,-0.068)
    camera.lookAt(pose(s-0.31,0,0.058))
    camera.fov=59
  } else {
    // Aim into bends before the front axle reaches them.
    mount(0,0.008,0.103,0.0075)
    camera.lookAt(pose(s+0.215,0,0.077).lerp(pose(s+0.41,0,0.059),0.34))
    camera.fov=60
  }
  const aboard=view==='Driver' || view==='Carriage' || view==='Look back'
  if(aboard) {
    // Motion follows the wheel phase and the curvature, even when scrubbing.
    const phase=tau*s/route.total
    const bend=route.direction(s-0.12).cross(route.direction(s+0.12)).y
    camera.rotateZ(-0.009*bend+0.0013*sin(phase*193))
    camera.rotateX(0.00048*sin(phase*513)+0.00035*sin(phase*187))
  }
  const forward=camera.getWorldDirection(camera.position.clone())
  const distance=p=>Math.max(0.05,p.sub(camera.position).dot(forward))
  let fStop=5.6, focusDistance=3
  if (aboard) {
    const drive=view==='Driver'
    fStop=drive ? 51 : 24
    focusDistance=drive ? 0.32 : 0.158
  } else if (fixed) {
    const fallback=distance(camera.position.clone().set(...fixed[1]))
    const offset=view==='Gift wagon' ? 0.13 : view==='Above the sofa' ? 0 : 0.052
    const target=pose(s-offset,0,0.042)
    const separation=target.distanceTo(camera.position.clone().set(...fixed[1]))
    const w=Math.min(1,Math.max(0,(separation-0.86)/0.66))
    // Hold focus at the passing point as the engine leaves the frame.
    const depth=Math.max(view==='Above the sofa' ? 0.307 : 0.34,distance(target))
    focusDistance=depth+(fallback-depth)*w*w*(3-2*w)
    fStop=view==='Tunnel' ? 10 : view==='Above the sofa' ? 11 : 6.7
  } else focusDistance=distance(pose(s-0.117,0,0.047))
  camera.userData.mutracerLens={fStop,focusDistance}
  camera.updateProjectionMatrix()
}

export async function setup({ THREE: T, load, rng, progress }) {
  const scene = new T.Scene()
  scene.name = 'Christmas Express'
  const camera = new T.PerspectiveCamera(55,16/9,0.003,80)
  const route = railway(T)
  const sun = daylight(T,scene)
  await progress?.(0.02,'Loading machined parts')
  const parts = await load.gltf('./millwork.glb')
  const kit = workshop(T,rng,parts.scene)
  await progress?.(0.14,'Laying track')
  const decor = trimmings(kit)
  permanentWay(kit,scene,route,decor)
  await progress?.(0.49,'Building the flat')
  apartment(kit,scene)
  const props = details(kit,scene)
  livingRoom(kit,scene,props)
  await progress?.(0.74,'Setting the table')
  nextDoor(kit,scene,props)
  christmas(kit,scene,route,decor)
  const move = rollingStock(kit,scene,decor)
  const signal = signals(kit,scene,route)
  rigs.set(scene,{ sun, route, move, signal, time: timetable(route) })
  return { scene, camera }
}

export function frame({ scene, camera, t, state }) {
  const { sun, route, move, signal, time } = rigs.get(scene)
  sun.intensity = 9.63 * state.sun
  const s = time(t)
  const cars = move(route,s)
  signal(s)
  const view = views[state.view]
  direct(camera,route,s,view==='Journey' ? journey(t) : view,cars)
}
