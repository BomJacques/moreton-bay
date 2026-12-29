// Her four sails as cloth held at three corners: main, mizzen, the staysail clipped to its stay, and the genoa. Worked out afresh each frame from the wind she feels.
// Shapes: photo for the look, scaled for the masts and booms, guess for the headsails' back corners. How far each has swung comes from the simulation, which also works out how hard they pull.
import * as THREE from 'three/webgpu'
import { breadth, sheer, RIG } from '../sim/ketch.ts'
/** `belly` is how full it is cut. `edge` is how far the back edge stands off a straight line, in shares of the foot, in short straight runs. */
export const SAILS = [
  { ...RIG[0], belly: 0.1, edge: [0, 0.045, 0.06, 0.045, 0] },
  { ...RIG[1], belly: 0.09, edge: [0, 0.03, 0.04, 0.03, 0] },
  { ...RIG[2], belly: 0.12, edge: [0, -0.02, -0.03, -0.02, 0] },
  { ...RIG[3], belly: 0.13, edge: [0, -0.02, -0.035, -0.02, 0] },
]
const NS = 16, NH = 28, ROW = NS + 1, EACH = ROW * (NH + 1), ROPES: [number, number][] = [[2, 0.35], [3, -3.9]], VERTS = EACH * 4 + ROPES.length * 6
export class Sails {
  geometry = new THREE.BufferGeometry(); /** How far each sail has swung out, radians, positive to port. */ swing = [0.12, 0.1, 0.2, 0.23]; /** Three corners of each, in her own axes. */ corners = SAILS.map(() => [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()])
  /** 1 filled to port, -1 to starboard, less when slack. */ fill = [1, 1, 1, 1]; /** Shaking, 0 to 1. */ shake = [0, 0, 0, 0]; /** Share of each left up: main and mizzen are lowered part way, the headsails rolled up or let down. */ up = [1, 1, 1, 1]; /** Side the wind comes from: 1 starboard. */ side = 1
  private p = new Float32Array(VERTS * 3); private n = new Float32Array(VERTS * 3); private lp: THREE.BufferAttribute; private ln: THREE.BufferAttribute
  constructor() {
    const cloth = new Float32Array(VERTS * 4), idx: number[] = []
    for (let k = 0; k < 4; k++) for (let i = 0; i <= NH; i++) for (let j = 0; j <= NS; j++) { const v = k * EACH + i * ROW + j, h = i / NH; cloth.set([j / NS, h, k, 0], v * 4); if (i < NH && j < NS) idx.push(v, v + 1, v + ROW, v + 1, v + ROW + 1, v + ROW) }
    for (let r = 0; r < ROPES.length; r++) { const o = EACH * 4 + r * 6; for (let i = 0; i < 6; i++) cloth.set([0, 0, 4, 0], (o + i) * 4); for (let i = 0; i < 3; i++) { const a = o + i, b = o + (i + 1) % 3; idx.push(a, b, a + 3, b, b + 3, a + 3) } }
    this.lp = new THREE.BufferAttribute(this.p, 3); this.ln = new THREE.BufferAttribute(this.n, 3); this.lp.setUsage(THREE.DynamicDrawUsage); this.ln.setUsage(THREE.DynamicDrawUsage); this.geometry.setAttribute('position', this.lp); this.geometry.setAttribute('normal', this.ln); this.geometry.setAttribute('cloth', new THREE.BufferAttribute(cloth, 4)); this.geometry.setIndex(idx); this.shape(0)
  }
  /** Lets the sails follow the wind she feels: `ahead` is how much of it blows from the bow, `across` how much from starboard, m/s. */
  trim(ahead: number, across: number, swing: number[], bite: number[], up: number[], side: number, time: number, dt: number) {
    const speed = Math.hypot(ahead, across), ease = 1 - Math.exp(-dt * 1.4), press = Math.min(speed / 3.5, 1)
    this.side = side
    // A sail nearly in line with the wind cannot fill, and shakes.
    for (let k = 0; k < 4; k++) { const luff = Math.max(Math.min(Math.max((0.19 - bite[k]) / 0.13, 0), 1) * press, Math.min(Math.max((speed - 7) / 26, 0), 0.32));        // and in a strong wind even a full sail trembles
      this.shake[k] += (luff - this.shake[k]) * ease; this.fill[k] += (this.side * press * (1 - 0.75 * luff) - this.fill[k]) * ease; this.swing[k] = swing[k]; this.up[k] = up[k] }
    this.shape(time)
  }
  private shape(time: number) {
    const p = this.p, n = this.n
    for (let k = 0; k < 4; k++) {
      const A = SAILS[k], left = this.up[k], fill = this.fill[k], shake = this.shake[k], mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t), S = { ...A, head: k < 3 ? mix(A.foot, A.head, left) : A.head, clew: k < 3 ? A.clew : mix(mix(A.foot, A.head, 0.3), A.clew, left) }, foot = S.foot[0] - S.clew[0]
      if (left < 0.01) { for (let v = k * EACH * 3; v < (k + 1) * EACH * 3; v += 3) { p[v] = S.foot[0]; p[v + 1] = S.foot[1]; p[v + 2] = 0; n[v] = n[v + 2] = 0; n[v + 1] = 1 } for (const c of this.corners[k]) c.set(S.foot[0], S.foot[1], 0); continue }        // right down: under its cover
      for (let i = 0; i <= NH; i++) {
        const h = i / NH, e = h * 4, q = Math.min(Math.floor(e), 3), off = (S.edge[q] + (S.edge[q + 1] - S.edge[q]) * (e - q)) * foot, lx = S.foot[0] + (S.head[0] - S.foot[0]) * h, ly = S.foot[1] + (S.head[1] - S.foot[1]) * h
        const ex = S.clew[0] + (S.head[0] - S.clew[0]) * h - off, ey = S.clew[1] + (S.head[1] - S.clew[1]) * h, chord = Math.max(lx - ex, 0.06), a = this.swing[k] + Math.sign(this.swing[k]) * h * 0.16, ca = Math.cos(a), sa = Math.sin(a)
        for (let j = 0; j <= NS; j++) {
          const s = j / NS, v = (k * EACH + i * ROW + j) * 3, hold = k < 2 ? Math.min(h * 5, 1) : 0.55 + 0.45 * Math.min(h * 3, 1), out = chord * (S.belly * (0.25 + 0.75 * Math.abs(fill)) * Math.sign(fill) * Math.sin(Math.PI * s ** 0.72) * hold + shake * 0.05 * s * Math.min(h * 4, 1) * Math.min((1 - h) * 5, 1) * Math.sin(time * 17 + k * 2 - s * 7 + h * 9))
          p[v] = lx - chord * s * ca + out * sa; p[v + 1] = ly + (ey - ly) * s - (k > 1 ? 0.12 * Math.sin(Math.PI * s) * (1 - h) ** 6 : 0); p[v + 2] = -(chord * s * sa + out * ca)
        }
      }
      for (let i = 0; i <= NH; i++) for (let j = 0; j <= NS; j++) {
        const at = (a: number, b: number) => (k * EACH + a * ROW + b) * 3, v = at(i, j), s0 = at(i, Math.max(j - 1, 0)), s1 = at(i, Math.min(j + 1, NS)), h0 = at(Math.max(i - 1, 0), j), h1 = at(Math.min(i + 1, NH), j), ax = p[s1] - p[s0], ay = p[s1 + 1] - p[s0 + 1], az = p[s1 + 2] - p[s0 + 2], bx = p[h1] - p[h0], by = p[h1 + 1] - p[h0 + 1], bz = p[h1 + 2] - p[h0 + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = Math.hypot(x, y, z) || 1
        n[v] = x / l; n[v + 1] = y / l; n[v + 2] = z / l
      }
      const c = this.corners[k], o = k * EACH; c[0].fromArray(p, o * 3); c[1].fromArray(p, (o + NS) * 3); c[2].fromArray(p, (o + NH * ROW) * 3)
    }
    // The rope from each headsail's back corner to the deck on the side it has gone to.
    for (let r = 0; r < ROPES.length; r++) { const [k, x] = ROPES[r], c = this.corners[k][1], z = -Math.sign(this.swing[k]) * (r ? breadth(x) - 0.1 : 1.05), y = r ? sheer(x) + 0.1 : 1.67, o = (EACH * 4 + r * 6) * 3; for (let i = 0; i < 6; i++) { const a = i * 2.0944, low = i > 2, v = o + i * 3; p[v] = (low ? x : c.x) + Math.cos(a) * 0.004; p[v + 1] = (low ? y : c.y) + 0.004 * Math.sin(a); p[v + 2] = (low ? z : c.z) + Math.sin(a) * 0.009; n[v] = Math.cos(a); n[v + 1] = 0; n[v + 2] = Math.sin(a) } }
    this.lp.needsUpdate = this.ln.needsUpdate = true
  }
}
