// Gets the graphics card's programs ready before they are needed, so that nothing freezes the first time it comes into sight: the boat, the harbour, trees, reef, rain.
import * as THREE from 'three/webgpu'
type N = any
/** One thing of each kind in the scene, hidden or not: a kind is a material on a make of geometry. */
function kinds(scene: THREE.Object3D) {
  const seen = new Set<string>(), one = new Set<THREE.Object3D>(); scene.traverse(o => { const m = o as THREE.Mesh; if (!m.material || !m.geometry || !Object.keys(m.geometry.attributes).length) return; const mats = Array.isArray(m.material) ? m.material : [m.material], key = mats.map(x => x.uuid).join() + Object.entries(m.geometry.attributes).map(([k, a]) => k + a.itemSize + ((a as N).isInstancedBufferAttribute ? 'i' : '')).sort().join() + m.type + !!m.geometry.index; if (!seen.has(key)) { seen.add(key); one.add(o) } }); return one
}
/** Prepares one of each kind for drawing into a target. Only what is chosen is shown while the list is made; everything is put back before anything can be drawn. */
export async function prepare(r: THREE.WebGPURenderer, scene: THREE.Object3D, camera: THREE.Camera, target: THREE.RenderTarget | null, count?: (done: number, of: number) => void) {
  const one = kinds(scene), kept: [THREE.Object3D, boolean, number, boolean][] = []; scene.traverse(o => { kept.push([o, o.visible, o.layers.mask, o.frustumCulled]); o.visible = true; o.frustumCulled = false; if ((o as THREE.Mesh).material && !one.has(o)) o.layers.mask = 0 })
  const was = r.getRenderTarget(); let work: Promise<void>
  try { r.setRenderTarget(target); work = (r as N).compileAsync(scene, camera, null, (e: ProgressEvent) => count?.(e.loaded, e.total)) } finally { r.setRenderTarget(was); for (const [o, v, l, f] of kept) { o.visible = v; o.layers.mask = l; o.frustumCulled = f } }
  await work; return one.size
}
/** Waits for the card to finish what it has been given. */
export const settled = async (r: THREE.WebGPURenderer) => { await (r.backend as N).device?.queue?.onSubmittedWorkDone?.() }
