// Lets triangles share the points that are the same in every way. The card then works each point out once instead of about five times; the picture cannot change.
import * as THREE from 'three/webgpu'
/** The same geometry with an index. Points are the same only when every number of every attribute is, to the last bit. */
export function share(g: THREE.BufferGeometry): THREE.BufferGeometry {
  if (g.index) return g
  const n = g.attributes.position.count, list = Object.entries(g.attributes).map(([name, a]) => { const f = (a as THREE.BufferAttribute).array as Float32Array; return { name, size: a.itemSize, f, bits: new Uint32Array(f.buffer, f.byteOffset, f.length) } })
  if (list.some(a => !(a.f instanceof Float32Array))) return g
  let room = 1; while (room < n * 2) room *= 2; const table = new Int32Array(room).fill(-1), index = new Uint32Array(n), kept = new Uint32Array(n); let count = 0
  for (let i = 0; i < n; i++) {
    let h = 2166136261; for (const { size, bits } of list) for (let k = i * size, e = k + size; k < e; k++) { h = Math.imul(h ^ bits[k], 16777619); h ^= h >>> 15 }
    for (let s = h & (room - 1); ; s = (s + 1) & (room - 1)) {
      const at = table[s]; if (at < 0) { table[s] = count; kept[count] = i; index[i] = count++; break }
      const j = kept[at]; let same = true; for (const { size, bits } of list) for (let k = 0; same && k < size; k++) same = bits[i * size + k] === bits[j * size + k]
      if (same) { index[i] = at; break }
    }
  }
  const out = new THREE.BufferGeometry(); for (const { name, size, f } of list) { const a = new Float32Array(count * size); for (let i = 0; i < count; i++) for (let k = 0; k < size; k++) a[i * size + k] = f[kept[i] * size + k]; out.setAttribute(name, new THREE.BufferAttribute(a, size)) }
  out.setIndex(new THREE.BufferAttribute(index, 1)); return out
}
