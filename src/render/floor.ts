// Seagrass, weed, rock and coral as real shapes on the sea floor near the eye. Where they grow comes from the habitat maps, through growth() in terrain.ts; the shapes are invented.
import * as THREE from 'three/webgpu'
import { attribute, varying, vec2, vec3, vec4, float, cameraPosition, modelWorldMatrix, normalize, sin, cos, smoothstep, exp, max, mx_noise_float } from 'three/tsl'
import { SIZE, type Terrain } from '../sim/terrain.ts'
import { U, behindWater, curved, finish, litBy, trueHeight } from './shared.ts'
import { growth } from './terrain.ts'
import type { Field } from './field.ts'
import type { Solid } from './close.ts'
type N = any
type Shape = { pos: number[]; nor: number[]; tone: number[]; idx: number[] }                          // tone: colour, then openness; for blades the height along the blade is in position.y
const empty = (): Shape => ({ pos: [], nor: [], tone: [], idx: [] })
const random = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
/** A tuft of strap leaves (eelgrass, Zostera): one unit tall. */
function tuft(seed: number, blades: number, width: number, spread: number, colour: [number, number, number]): Shape {
  const s = empty(), R = random(seed)
  for (let b = 0; b < blades; b++) {
    const a = R() * 6.283, r = Math.sqrt(R()) * spread, x = Math.cos(a) * r, z = Math.sin(a) * r, t = R() * 6.283, lean = 0.15 + R() * 0.5, h = 0.55 + R() * 0.45, w = width * (0.7 + R() * 0.6), v = 0.7 + R() * 0.6, old = R() < 0.18 ? 1 : 0, base = s.pos.length / 3
    for (let k = 0; k < 4; k++) { const u = k / 3, bend = lean * u * u * h, half = k === 3 ? w * 0.3 : w; for (const e of [-1, 1]) { s.pos.push(x + Math.cos(t) * bend - Math.sin(t) * half * e, u * h * (1 - lean * 0.25 * u), z + Math.sin(t) * bend + Math.cos(t) * half * e); s.nor.push(-Math.cos(t) * 0.35, 0.85, -Math.sin(t) * 0.35); s.tone.push(colour[0] * v * (1 + old * 1.6), colour[1] * v * (1 + old * 0.5), colour[2] * v, 0.25 + 0.75 * u) } }
    for (let k = 0; k < 3; k++) { const o = base + k * 2; s.idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2) }
  }
  return s
}
const hash3 = (x: number, y: number, z: number) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
const noise3 = (x: number, y: number, z: number) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (t: number) => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k), l = (a: number, b: number, t: number) => a + (b - a) * t, q = (b: number, c: number) => l(hash3(i, j + b, k + c), hash3(i + 1, j + b, k + c), u); return l(l(q(0, 0), q(1, 0), v), l(q(0, 1), q(1, 1), v), w) * 2 - 1 }
/** A lump of rock or a rounded coral, half in the sand, about one unit across. */
function lump(seed: number, rough: number, flat: number, bumps: number, colour: (n: number, y: number) => [number, number, number]): Shape {
  const s = empty(), g = new THREE.IcosahedronGeometry(1, 13), p = g.attributes.position, at = new Map<string, number>(), v = new THREE.Vector3(), o = seed * 7.3
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const key = `${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)}`; let k = at.get(key)
    if (k === undefined) {
      const n = noise3(v.x * 1.4 + o, v.y * 1.4, v.z * 1.4) * 0.6 + noise3(v.x * 3.3 + o, v.y * 3.3, v.z * 3.3) * 0.28 + noise3(v.x * 7 + o, v.y * 7, v.z * 7) * 0.08, knob = bumps ? Math.abs(noise3(v.x * bumps + o, v.y * bumps, v.z * bumps)) * 0.09 : 0, r = 0.5 * (1 + n * rough - knob)
      const c = colour(noise3(v.x * 2.5 + o, v.y * 2.5 + 9, v.z * 2.5), v.y); k = s.pos.length / 3; at.set(key, k); s.pos.push(v.x * r, v.y * r * flat, v.z * r); s.nor.push(0, 0, 0); s.tone.push(...c.map(t => t * (1 - knob * 4)), Math.min(Math.max(0.3 + v.y * 0.9 + n * 0.3, 0.12), 1))
    }
    s.idx.push(k)
  }
  return soften(s)
}
/** Branching coral: forked tapering fingers. */
function branching(seed: number, colour: [number, number, number]): Shape {
  const s = empty(), R = random(seed), a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3()
  const grow = (from: THREE.Vector3, dir: THREE.Vector3, len: number, r: number, left: number) => {
    const to = from.clone().addScaledVector(dir, len), base = s.pos.length / 3; a.set(1, 0, 0); if (Math.abs(dir.x) > 0.8) a.set(0, 0, 1); a.cross(dir).normalize(); b.crossVectors(dir, a)
    for (const [p, q, e] of [[from, r, 0], [to, left ? r * 0.72 : r * 0.35, 1]] as const) for (let k = 0; k < 5; k++) { const w = k / 5 * 6.283, pale = !left && e ? 1.9 : 1; n.set(0, 0, 0).addScaledVector(a, Math.cos(w)).addScaledVector(b, Math.sin(w)); s.pos.push(p.x + n.x * q, p.y + n.y * q, p.z + n.z * q); s.nor.push(n.x, n.y, n.z); s.tone.push(colour[0] * pale, colour[1] * pale, colour[2] * pale, Math.min(0.2 + p.y * 1.6, 1)) }
    for (let k = 0; k < 5; k++) { const c = base + k, d = base + (k + 1) % 5; s.idx.push(c, d, c + 5, d, d + 5, c + 5) }
    if (left) for (let i = 0; i < (left > 1 ? 3 : 2); i++) grow(to, dir.clone().add(new THREE.Vector3(R() - 0.5, R() * 0.35, R() - 0.5).multiplyScalar(1.25)).normalize(), len * (0.65 + R() * 0.3), r * 0.7, left - 1)
  }
  for (let i = 0; i < 9; i++) { const w = i * 2.4 + R(), t = 0.25 + R() * 0.8; grow(new THREE.Vector3(Math.cos(w) * 0.06, -0.05, Math.sin(w) * 0.06), new THREE.Vector3(Math.cos(w) * t, 0.8, Math.sin(w) * t).normalize(), 0.17 + R() * 0.06, 0.034, 3) }
  return s
}
function soften(s: Shape): Shape { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(s.pos), 3)); g.setIndex(s.idx); g.computeVertexNormals(); s.nor = [...g.attributes.normal.array]; return s }

interface Layer { mesh: THREE.Mesh<THREE.InstancedBufferGeometry>; reach: number; per: number; room: number; a: THREE.InstancedBufferAttribute; b: THREE.InstancedBufferAttribute; seed: number; soft: boolean; low: number; high: number; cell: number; roof: number }
const hash = (i: number, j: number, k: number) => hash3(i, j, k)
export class Floor {
  group = new THREE.Group(); private layers: Layer[] = []; private at = { x: 1e9, z: 1e9, y: 0 }; private map: Uint8ClampedArray; private n: number; private terrain: Terrain; private detail = true
  constructor(terrain: Terrain, field: Field, habitat: THREE.Texture) {
    this.terrain = terrain
    const im = habitat.image as HTMLImageElement, c = document.createElement('canvas'); c.width = c.height = this.n = im.width; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(im, 0, 0); this.map = g.getImageData(0, 0, im.width, im.height).data
    const rock = (n: number, y: number): [number, number, number] => { const m = Math.min(Math.max(0.5 + n + y * 0.4, 0), 1); return [0.1 + 0.03 * (1 - m), 0.085 + 0.02 * m, 0.055 - 0.012 * m] }        // brown turf of algae on top
    const layer = (s: Shape, soft: boolean, reach: number, per: number, low: number, high: number) => this.add(s, soft, reach, per, low, high, field, habitat)
    layer(tuft(11, 16, 0.018, 0.36, [0.05, 0.085, 0.026]), true, 9, 34, 0.1, 0.24); layer(tuft(12, 11, 0.03, 0.55, [0.047, 0.078, 0.026]), true, 26, 7, 0.12, 0.27)
    layer(lump(1, 0.6, 0.72, 0, rock), false, 34, 0.55, 0.25, 1.1); layer(lump(2, 0.65, 0.62, 0, rock), false, 34, 0.45, 0.15, 0.7)
    layer(lump(3, 0.22, 0.7, 11, (n, y) => [0.13 + 0.03 * n, 0.11 + 0.02 * y, 0.05]), false, 28, 0.35, 0.12, 0.5)               // rounded corals, brown to olive
    layer(lump(4, 0.3, 0.6, 7, n => [0.11, 0.12 + 0.03 * n, 0.06]), false, 28, 0.3, 0.1, 0.4)
    layer(branching(5, [0.16, 0.115, 0.06]), false, 22, 0.35, 0.18, 0.5); layer(tuft(13, 46, 0.017, 0.24, [0.07, 0.056, 0.02]), false, 24, 1.1, 0.12, 0.34)   // branching coral, brown weed
    for (const k of [6, 7]) this.add(lump(k, 0.55, 0.72, 0, rock), false, 118, 0.07, 1.3, 4.2, field, habitat, 7, 0.9)       // boulders big enough to break the surface: sizes and places invented, only where the map has rock
  }
  private add(s: Shape, soft: boolean, reach: number, per: number, low: number, high: number, f: Field, habitat: THREE.Texture, cell = 1, roof = -0.35) {
    const g = new THREE.InstancedBufferGeometry(), set = (k: string, d: number[], m: number) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(d), m)); set('position', s.pos, 3); set('normal', s.nor, 3); set('tone', s.tone, 4); g.setIndex(s.idx)
    const room = Math.ceil(4 * (reach / cell + 3) ** 2 * per) + 64, a = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(room * 2), 2); a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('plantA', a); g.setAttribute('plantB', b); g.instanceCount = 0
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), A: N = attribute('plantA', 'vec4'), B: N = attribute('plantB', 'vec2'), p: N = attribute('position', 'vec3'), n0: N = attribute('normal', 'vec3'), t: N = attribute('tone', 'vec4')
    const base: N = (modelWorldMatrix.mul(vec4(A.xyz, 1)) as N).xyz, flat: N = base.xz.sub(cameraPosition.xz), d = flat.length(), grow = growth(habitat, base.xz.add(U.origin), d.max(1)), much: N = soft ? grow.weed : cell > 1 ? float(1) : grow.rock
    const size = A.w.mul(smoothstep(B.y.mul(0.6), B.y.mul(0.6).add(0.35), much)).mul(float(1).sub(smoothstep(reach * 0.75, reach, d))), ca = cos(B.x), sa = sin(B.x), spin = (v: N): N => vec3(v.x.mul(ca).add(v.z.mul(sa)), v.y, v.z.mul(ca).sub(v.x.mul(sa)))
    let q: N = spin(p).mul(size)
    if (soft || high <= 0.5 && s.idx.length < 1500) {                      // bends with the water moving over the floor: the real waves, weaker with depth
      const deep = max(U.tide.sub(base.y), 0.1) as N, push = f.move(flat, 2.5, 2).xz.mul(exp(deep.mul(-0.22))).mul(1.6).add(vec2(mx_noise_float(base.xz.div(3)), mx_noise_float(base.zx.div(3).add(7))).mul(0.12)) as N, k = p.y.mul(p.y).mul(size), bend = push.div(push.length().mul(1.4).add(1)).mul(k).mul(1.3) as N
      q = q.add(vec3(bend.x, push.length().min(1).mul(k).mul(-0.28), bend.y))
    }
    const local: N = A.xyz.add(q), h = trueHeight(local); m.positionNode = curved(local); m.vertexNode = behindWater(local)
    const n: N = normalize(varying(spin(n0))), w: N = varying(vec3(local.x, local.y, local.z)), shade = soft ? float(1) : mx_noise_float(w.mul(9)).mul(0.35).add(mx_noise_float(w.mul(31)).mul(0.3)).add(1)
    m.outputNode = finish(h)(litBy(t.rgb.mul(shade).mul(varying(B.y.mul(0.5).add(0.75))), n, t.a) as N)
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; this.group.add(mesh); this.layers.push({ mesh, reach, per, room, a, b, seed: this.layers.length * 17 + 3, soft, low, high, cell, roof })
  }
  private has(x: number, z: number, c: number) { const i = Math.floor((x / SIZE + 0.5) * this.n), j = Math.floor((z / SIZE + 0.5) * this.n); if (i < 1 || j < 1 || i >= this.n - 1 || j >= this.n - 1) return false; for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (this.map[((j + b) * this.n + i + a) * 4 + c] > 6) return true; return false }
  /** The boulders around a place, for the water to flow round. */
  boulders(x: number, z: number, reach: number): Solid[] {
    const out: Solid[] = []; for (const l of this.layers) if (l.cell > 1) { const C = l.cell; for (let j = Math.floor((z - reach) / C); j <= (z + reach) / C; j++) for (let i = Math.floor((x - reach) / C); i <= (x + reach) / C; i++) { if (!this.has(i * C, j * C, 1)) continue; const count = Math.floor(l.per + hash(i, j, l.seed)); for (let k = 0; k < count; k++) { const px = (i + hash(i, j, l.seed + k * 5 + 1)) * C, pz = (j + hash(i, j, l.seed + k * 5 + 2)) * C, py = this.terrain.height(px, pz); if (py > l.roof || py < -3) continue; const r = hash(i, j, l.seed + k * 5 + 3), size = l.low + (l.high - l.low) * r * r; out.push({ x: px, z: pz, size, top: py + size * 0.34 }) } } }
    return out
  }
  update(x: number, y: number, z: number, ox: number, oz: number) {
    const near = y - this.terrain.height(x, z) < 25; for (const l of this.layers) { l.mesh.visible = near && l.mesh.geometry.instanceCount > 0; l.mesh.position.set(this.at.x - ox, 0, this.at.z - oz) }
    if (!near || Math.hypot(x - this.at.x, z - this.at.z) < 2 && this.detail === this.terrain.invented) return
    this.detail = this.terrain.invented; this.at.x = Math.round(x); this.at.z = Math.round(z)
    for (const l of this.layers) {
      const a = l.a.array as Float32Array, b = l.b.array as Float32Array, C = l.cell, R = (l.reach + 2) / C, X = this.at.x / C, Z = this.at.z / C; let n = 0
      // One metre squares fixed to the world, so nothing moves when the eye does.
      for (let j = Math.floor(Z - R); j <= Z + R; j++) for (let i = Math.floor(X - R); i <= X + R; i++) {
        if (Math.hypot(i - X, j - Z) > R || !this.has(i * C, j * C, l.soft ? 0 : 1)) continue
        const count = Math.floor(l.per + hash(i, j, l.seed))
        for (let k = 0; k < count && n < l.room; k++) { const px = (i + hash(i, j, l.seed + k * 5 + 1)) * C, pz = (j + hash(i, j, l.seed + k * 5 + 2)) * C, py = this.terrain.height(px, pz); if (py > l.roof || C > 1 && py < -3) continue; const r = hash(i, j, l.seed + k * 5 + 3); a[n * 4] = px - this.at.x; a[n * 4 + 1] = py - 0.02; a[n * 4 + 2] = pz - this.at.z; a[n * 4 + 3] = l.low + (l.high - l.low) * r * r; b[n * 2] = hash(i, j, l.seed + k * 5 + 4) * 6.283; b[n * 2 + 1] = hash(i, j, l.seed + k * 5 + 5); n++ }
      }
      l.mesh.geometry.instanceCount = n; l.mesh.visible = n > 0; l.a.needsUpdate = l.b.needsUpdate = true; l.mesh.position.set(this.at.x - ox, 0, this.at.z - oz)
    }
  }
}
