// Shrinks the Blender export for the web: blender/drone.glb -> public/models/drone.glb
// Positions stay as floats, because quantizing them would add transforms to the nodes the site animates.
import { statSync } from 'node:fs'
import { NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions'
import { dedup, prune, quantize, reorder, weld } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'

const IN = 'blender/drone.glb', OUT = 'public/models/drone.glb'
await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const doc = await io.read(IN)
for (const mesh of doc.getRoot().listMeshes())
  for (const prim of mesh.listPrimitives()) {
    // Only the carbon weave is textured.
    if (prim.getMaterial()?.getName() !== 'carbon') prim.setAttribute('TEXCOORD_0', null)
    // Rounding to 1/8192 of a unit is invisible and compresses far better.
    const pos = prim.getAttribute('POSITION'), a = pos.getArray()
    for (let i = 0; i < a.length; i++) a[i] = Math.round(a[i] * 8192) / 8192
    pos.setArray(a)
  }
await doc.transform(dedup(), prune({ keepAttributes: true, keepLeaves: true }), weld(), quantize({ pattern: /^NORMAL$/, quantizeNormal: 8 }), reorder({ encoder: MeshoptEncoder, target: 'size' }))
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE })
await io.write(OUT, doc)
console.log(`${(statSync(IN).size / 1024).toFixed(0)} KB -> ${(statSync(OUT).size / 1024).toFixed(0)} KB`)
