// Tree shapes, one unit tall, grown from rules: trunk, limbs, then sprays of leaves at their ends. Shapes and colours are invented to suit each kind.
import * as THREE from 'three/webgpu'
import { SPREAD } from '../sim/trees.ts'
type V = [number, number, number]
interface Kind { first: number; limbs: number; rise: number; girth: number; sprays: number; size: number; cell: number; crown: (t: number) => number; wood: V; leaf: V; lean: number; /** Branches in each ring, when they grow in rings. */ rings?: number }
// crown(t): width of the crown at height t (0 at the lowest limb, 1 at the top), against its widest.
const dome = (t: number) => Math.sqrt(Math.max(1 - (t * 1.25 - 0.45) ** 2 / 0.72, 0.03)), cone = (t: number) => 1.05 - t * 0.9
const K: Kind[] = [
  { first: 0.38, limbs: 11, rise: 0.75, girth: 0.02, sprays: 300, size: 0.1, cell: 0, crown: t => 0.7 + 0.4 * Math.sin(t * 2.6), wood: [0.42, 0.37, 0.31], leaf: [0.052, 0.07, 0.036], lean: 0.1 },
  { first: 0.3, limbs: 13, rise: 0.95, girth: 0.024, sprays: 330, size: 0.085, cell: 3, crown: dome, wood: [0.5, 0.45, 0.38], leaf: [0.047, 0.067, 0.034], lean: 0.08 },
  { first: 0.16, limbs: 20, rise: 0.5, girth: 0.02, sprays: 330, size: 0.11, cell: 1, crown: t => cone(t) * 0.95 + 0.1, wood: [0.17, 0.14, 0.115], leaf: [0.05, 0.06, 0.037], lean: 0.12 },
  { first: 0.14, limbs: 11, rise: 0.6, girth: 0.034, sprays: 300, size: 0.15, cell: 3, crown: dome, wood: [0.2, 0.17, 0.145], leaf: [0.05, 0.068, 0.034], lean: 0.2 },
  { first: 0.1, limbs: 13, rise: 0.7, girth: 0.028, sprays: 360, size: 0.14, cell: 2, crown: dome, wood: [0.24, 0.21, 0.18], leaf: [0.045, 0.074, 0.028], lean: 0.1 },
  { first: 0.34, limbs: 24, rise: 0.25, girth: 0.02, sprays: 320, size: 0.09, cell: 1, crown: cone, wood: [0.2, 0.14, 0.1], leaf: [0.036, 0.056, 0.026], lean: 0.03 },
  { first: 0.2, limbs: 14, rise: 0.7, girth: 0.03, sprays: 360, size: 0.13, cell: 2, crown: dome, wood: [0.24, 0.2, 0.16], leaf: [0.042, 0.07, 0.027], lean: 0.06 },
  // Norfolk pine: straight, with level branches in rings, one above the other.
  { first: 0.13, limbs: 60, rise: 0.1, girth: 0.017, sprays: 460, size: 0.05, cell: 1, crown: t => 1.02 - t * 0.93, wood: [0.17, 0.135, 0.11], leaf: [0.044, 0.068, 0.034], lean: 0.008, rings: 6 },
]
export const VARIANTS = 2, SHAPES = K.length * VARIANTS
export function treeShape(kind: number, variant: number): THREE.BufferGeometry {
  let s = 977 + kind * 131 + variant * 7919; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }, k = K[kind], wide = SPREAD[kind]
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = []           // col: colour, then how open to the sky; uv.x below 0 marks wood
  const mid = new THREE.Vector3(0, k.first + (1 - k.first) * 0.45, 0), half = (1 - k.first) * 0.55
  const open = (p: THREE.Vector3) => { const d = Math.hypot((p.x - mid.x) / wide, (p.z - mid.z) / wide, (p.y - mid.y) / half); return Math.min(Math.max(0.02 + 0.62 * d ** 3 + 0.36 * (p.y - mid.y) / half, 0.11), 1) }
  const a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3(), t = new THREE.Vector3()
  const tube = (pts: THREE.Vector3[], r0: number, r1: number, sides: number) => {
    const base = pos.length / 3
    pts.forEach((p, i) => {
      t.subVectors(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]).normalize(); a.set(Math.abs(t.x) > 0.9 ? 0 : 1, 0, Math.abs(t.x) > 0.9 ? 1 : 0).cross(t).normalize(); b.crossVectors(t, a)
      const u = i / (pts.length - 1), r = r0 + (r1 - r0) * u, o = p.y < k.first ? 0.22 + 0.2 * p.y / k.first : 0.2 + 0.7 * open(p), dark = 0.85 + 0.3 * R()
      for (let q = 0; q <= sides; q++) { const w = q / sides * 6.2832; n.set(0, 0, 0).addScaledVector(a, Math.cos(w)).addScaledVector(b, Math.sin(w)); pos.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r); nor.push(n.x, n.y, n.z); uv.push(-1, u); col.push(k.wood[0] * dark, k.wood[1] * dark, k.wood[2] * dark, o) }
    })
    for (let i = 0; i + 1 < pts.length; i++) for (let q = 0; q < sides; q++) { const e = base + i * (sides + 1) + q; idx.push(e, e + 1, e + sides + 1, e + 1, e + sides + 2, e + sides + 1) }
  }
  const lx = (R() - 0.5) * k.lean * 2, lz = (R() - 0.5) * k.lean * 2, trunk = (y: number) => new THREE.Vector3(lx * y * y + Math.sin(y * 7 + variant) * k.lean * 0.12, y, lz * y * y + Math.cos(y * 6) * k.lean * 0.12)
  const foot = pos.length / 3; tube([-0.03, 0.03, 0.12, 0.28, 0.45, 0.62, 0.78, 0.92].map(trunk), k.girth, k.girth * 0.2, 9)
  for (let i = 0; i < 10; i++) { const o = (foot + i) * 3, c = trunk(-0.03); pos[o] = c.x + (pos[o] - c.x) * 1.7; pos[o + 2] = c.z + (pos[o + 2] - c.z) * 1.7 }      // spreads into the ground
  const tips: THREE.Vector3[] = []
  for (let i = 0; i < k.limbs; i++) {
    const u = k.rings ? Math.floor(i / k.rings) / (k.limbs / k.rings) : (i + R() * 0.7) / k.limbs, y = k.first + (0.93 - k.first) * u, from = trunk(y * 0.94), ang = k.rings ? i / k.rings * 6.2832 + Math.floor(i / k.rings) * 0.5 + R() * 0.15 : i * 2.4 + R() * 0.8, len = Math.max(wide * k.crown(u) * (0.75 + 0.35 * R()), 0.04), up = len * k.rise * (0.6 + R() * 0.6)
    const to = new THREE.Vector3(from.x + Math.cos(ang) * len, Math.min(from.y + up, 0.97), from.z + Math.sin(ang) * len), c = from.clone().lerp(to, 0.5); c.y -= up * 0.12
    tube([from, c, to], k.girth * (0.5 - 0.25 * u), k.girth * 0.12, 5); tips.push(to, to.clone(), c.clone().lerp(to, 0.4))
    for (let j = 0; j < 3; j++) { const e = c.clone().lerp(to, R() * 0.7), g = to.clone().add(new THREE.Vector3(R() - 0.5, (R() * 0.7 - 0.2) * (k.rings ? 0.2 : 1), R() - 0.5).multiplyScalar(len * (k.rings ? 0.7 : 0.95))); g.y = Math.min(g.y, 0.98); tube([e, g], k.girth * 0.16, k.girth * 0.05, 3); tips.push(g, g.clone()) }
  }
  tips.push(trunk(0.95), trunk(0.97), trunk(0.92))
  const x = new THREE.Vector3(), y = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler()
  for (let i = 0; i < k.sprays; i++) {
    const at = tips[i % tips.length], clump = k.size * 0.85, p = new THREE.Vector3(at.x + (R() + R() - 1) * clump, Math.min(at.y + (R() + R() - 0.9) * clump * (k.rings ? 0.3 : 0.7), 1), at.z + (R() + R() - 1) * clump)
    e.set(k.rings ? 1.57 + (R() - 0.5) * 1.1 : (R() - 0.5) * 2.2, R() * 6.2832, (R() - 0.5) * 1.6); q.setFromEuler(e); const z = k.size * (0.6 + 0.5 * R()); x.set(z, 0, 0).applyQuaternion(q); y.set(0, z, 0).applyQuaternion(q)
    // Leaves are lit as part of the whole crown, not as flat cards.
    n.set((p.x - at.x) / clump * 0.8 + (p.x - mid.x) / wide, (p.y - mid.y) / half + 0.35, (p.z - at.z) / clump * 0.8 + (p.z - mid.z) / wide).normalize(); const o = open(p), v = 0.75 + 0.5 * R(), warm = R() * 0.25, base = pos.length / 3
    for (const [cx, cy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(p.x + (x.x * cx + y.x * cy) * 0.5, p.y + (x.y * cx + y.y * cy) * 0.5, p.z + (x.z * cx + y.z * cy) * 0.5); nor.push(n.x, n.y, n.z); uv.push((k.cell + 0.5 + cx * 0.48) / 4, 0.5 + cy * 0.48); col.push(k.leaf[0] * v * (1 + warm), k.leaf[1] * v, k.leaf[2] * v * (1 - warm), o) }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
  const g = new THREE.BufferGeometry(), at = (name: string, d: number[], m: number) => g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(d), m))
  at('position', pos, 3); at('normal', nor, 3); at('uv', uv, 2); at('tone', col, 4); g.setIndex(idx); return g
}
/** Four sprays of leaves side by side: long and hanging, needles, broad, short and stiff. Drawn once at the start. */
export function leafSheet(): THREE.CanvasTexture {
  const S = 256, c = document.createElement('canvas'); c.width = S * 4; c.height = S; const g = c.getContext('2d')!; let s = 4242; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
  const leaf = (x: number, y: number, a: number, l: number, w: number) => { const v = 150 + R() * 105; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.45, -w, l, 0); g.quadraticCurveTo(l * 0.45, w, 0, 0); g.fill(); g.restore() }
  for (let k = 0; k < 4; k++) {
    g.save(); g.beginPath(); g.rect(k * S + 3, 3, S - 6, S - 6); g.clip()
    for (let i = 0; i < [75, 210, 80, 110][k]; i++) {
      const r = Math.sqrt(R()) * S * 0.34, a = R() * 6.2832, x = k * S + S / 2 + Math.cos(a) * r, y = S / 2 + Math.sin(a) * r
      if (k === 0) leaf(x, y - 18, Math.PI / 2 + (R() - 0.5) * 1.5, 50 + R() * 26, 6.5); else if (k === 1) leaf(x, y - 20, Math.PI / 2 + (R() - 0.5) * 1.9, 55 + R() * 35, 2.4); else if (k === 2) leaf(x, y, a + (R() - 0.5), 30 + R() * 16, 12); else leaf(x, y, a + (R() - 0.5) * 1.6, 28 + R() * 20, 6)
    }
    g.restore()
  }
  // Colour is spread under the clear parts, so distant leaves do not turn dark at the edges.
  const im = g.getImageData(0, 0, c.width, S); for (let i = 0; i < im.data.length; i += 4) if (im.data[i + 3] < 8) { im.data[i] = im.data[i + 1] = im.data[i + 2] = 200; im.data[i + 3] = 1 } g.putImageData(im, 0, 0)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t
}
