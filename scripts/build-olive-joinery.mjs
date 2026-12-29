// Run with node --experimental-strip-types scripts/build-olive-joinery.mjs on Node 22.
import { readFile } from 'node:fs/promises'
import { createModeler } from '../../mutracer/viewer/sculta/mesh.ts'
import { Document, NodeIO } from '@gltf-transform/core'

const pieces = {
  Worktop:
    'box(3530,1160,80) | bevel(all,4,segs=4) | cut(box(640,460,140,at=(-680,-40,0)) | bevel(vertical,27,segs=9)) | smooth(42)',
  Basin:
    'box(660,480,163) | bevel(vertical,33,segs=8) | bevel(bottom_rim,19,segs=5) | cut(box(646,466,200,at=(0,0,25)) | bevel(all,30,segs=7)) | cut(cyl(45,60,at=(0,0,-80),segs=48)) | smooth(45)',
  Strainer: 'cyl(47,2,segs=48) | cut(cyl(35,8,segs=48))',
}
const wasm = new URL('../../mutracer/viewer/sculta/sculta.wasm', import.meta.url)
const model = createModeler(await WebAssembly.compile(await readFile(wasm)))
const doc = new Document()
const scene = doc.createScene()
const buffer = doc.createBuffer()
const attr = (type, data) => doc.createAccessor().setType(type).setArray(data).setBuffer(buffer)
for (const [name, expr] of Object.entries(pieces)) {
  const { parts } = model({ id: 0, script: 'units("mm")\npiece = ' + expr })
  if (parts.length !== 1) throw Error('Expected a single body')
  const [{ p, n, i }] = parts
  const xyz = Float32Array.from(p, (x) => x / 1000)
  const primitive = doc
    .createPrimitive()
    .setAttribute('POSITION', attr('VEC3', xyz))
    .setAttribute('NORMAL', attr('VEC3', n))
    .setIndices(attr('SCALAR', i.every(index => index < 65535) ? new Uint16Array(i) : i))
  if (name === 'Worktop') {
    const uv = []
    for (let j = 0; j < p.length; j += 3)
      uv.push(0.5 + (p[j] + p[j + 1]) / 3860, 0.5 + (p[j + 2] + p[j + 1]) / 3860)
    primitive.setAttribute('TEXCOORD_0', attr('VEC2', new Float32Array(uv)))
  }
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(primitive)))
  console.log(
    name,
    i.length / 3,
    primitive.getAttribute('POSITION').getMin([]),
    primitive.getAttribute('POSITION').getMax([])
  )
}
await new NodeIO().write(new URL('../sources/olive-house/joinery.glb', import.meta.url).pathname, doc)
