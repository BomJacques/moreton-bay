// Her four sails as cloth held at three corners: main, mizzen, the staysail clipped to its stay, and the genoa. Worked out afresh each frame from the wind she feels.
// Shapes: photo for the look, scaled for the masts and booms, guess for the headsails' back corners. How far each has swung comes from the simulation, which also works out how hard they pull.
import * as THREE from 'three/webgpu'
import { breadth, sheer, RIG } from '../sim/ketch.ts'
/** `belly` is how full it is cut. `edge` is how far the back edge stands off a straight line, in shares of the foot; its middle number sets one smooth curve. */
export const SAILS = [
  { ...RIG[0], belly: 0.1, edge: [0, 0.045, 0.06, 0.045, 0] },
  { ...RIG[1], belly: 0.09, edge: [0, 0.03, 0.04, 0.03, 0] },
  { ...RIG[2], belly: 0.12, edge: [0, -0.02, -0.03, -0.02, 0] },
  { ...RIG[3], belly: 0.13, edge: [0, -0.02, -0.035, -0.02, 0] },
]
const NS = 22, NH = 40, ROW = NS + 1, EACH = ROW * (NH + 1), ROPES: [number, number][] = [[2, 0.35], [3, -3.9]], /** Pieces in each rope: through the eyelet, a strand back on either side of it, the knot, and the rope away; sides to each. */ BITS = 5, SIDES = 6, /** The eyelet, m from both edges, as boat.ts draws it, and how tall it takes each sail to be. */ EYE = 0.11, TALL = [11.8, 5.6, 8.5, 11.6], VERTS = EACH * 4 + ROPES.length * BITS * SIDES * 2
export class Sails {
  geometry = new THREE.BufferGeometry(); /** How far each sail has swung out, radians, positive to port. */ swing = [0.12, 0.1, 0.2, 0.23]; /** Three corners of each, in her own axes. */ corners = SAILS.map(() => [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()])
  /** 1 filled to port, -1 to starboard, less when slack. */ fill = [1, 1, 1, 1]; /** Shaking, 0 to 1. */ shake = [0, 0, 0, 0]; /** Share of each left up: main and mizzen are lowered part way, the headsails rolled up or let down. */ up = [1, 1, 1, 1]; /** Side the wind comes from: 1 starboard. */ side = 1
  /** Main and mizzen mast over the side; and how torn each sail is. */ gone = [false, false]; torn = [0, 0, 0, 0]
  private p = new Float32Array(VERTS * 3); private n = new Float32Array(VERTS * 3); private lp: THREE.BufferAttribute; private ln: THREE.BufferAttribute
  constructor() {
    const cloth = new Float32Array(VERTS * 4), idx: number[] = []
    for (let k = 0; k < 4; k++) for (let i = 0; i <= NH; i++) for (let j = 0; j <= NS; j++) { const v = k * EACH + i * ROW + j, h = i / NH; cloth.set([j / NS, h, k, 0], v * 4); if (i < NH && j < NS) idx.push(v, v + 1, v + ROW, v + 1, v + ROW + 1, v + ROW) }
    for (let r = 0; r < ROPES.length; r++) for (let q = 0; q < BITS; q++) { const o = EACH * 4 + (r * BITS + q) * SIDES * 2; for (let i = 0; i < SIDES * 2; i++) cloth.set([0, 0, 4, 0], (o + i) * 4); for (let i = 0; i < SIDES; i++) { const a = o + i, b = o + (i + 1) % SIDES; idx.push(a, b, a + SIDES, b, b + SIDES, a + SIDES) } }
    this.lp = new THREE.BufferAttribute(this.p, 3); this.ln = new THREE.BufferAttribute(this.n, 3); this.lp.setUsage(THREE.DynamicDrawUsage); this.ln.setUsage(THREE.DynamicDrawUsage); this.geometry.setAttribute('position', this.lp); this.geometry.setAttribute('normal', this.ln); this.geometry.setAttribute('cloth', new THREE.BufferAttribute(cloth, 4)); this.geometry.setIndex(idx); this.shape(0)
  }
  /** Lets the sails follow the wind she feels: `ahead` is how much of it blows from the bow, `across` how much from starboard, m/s. */
  trim(ahead: number, across: number, swing: number[], bite: number[], up: number[], side: number, time: number, dt: number) {
    const speed = Math.hypot(ahead, across), ease = 1 - Math.exp(-dt * 1.4), press = Math.min(speed / 3.5, 1)
    this.side = side
    // A sail nearly in line with the wind cannot fill, and shakes.
    for (let k = 0; k < 4; k++) { const luff = Math.max(this.torn[k] * press, Math.min(Math.max((0.19 - bite[k]) / 0.13, 0), 1) * press, Math.min(Math.max((speed - 7) / 26, 0), 0.32));        // and in a strong wind even a full sail trembles
      this.shake[k] += (luff - this.shake[k]) * ease; this.fill[k] += (this.side * press * (1 - 0.75 * luff) - this.fill[k]) * ease; this.swing[k] = swing[k]; this.up[k] = this.gone[k === 1 ? 1 : 0] ? 0 : up[k] }
    this.shape(time)
  }
  private shape(time: number) {
    const p = this.p, n = this.n
    for (let k = 0; k < 4; k++) {
      const A = SAILS[k], left = this.up[k], fill = this.fill[k], shake = this.shake[k], mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t), S = { ...A, head: k < 3 ? mix(A.foot, A.head, left) : A.head, clew: k < 3 ? A.clew : mix(mix(A.foot, A.head, 0.3), A.clew, left) }, foot = S.foot[0] - S.clew[0]
      if (left < 0.01) { for (let v = k * EACH * 3; v < (k + 1) * EACH * 3; v += 3) { p[v] = S.foot[0]; p[v + 1] = S.foot[1]; p[v + 2] = 0; n[v] = n[v + 2] = 0; n[v + 1] = 1 } for (const c of this.corners[k]) c.set(S.foot[0], S.foot[1], 0); continue }        // right down: under its cover
      for (let i = 0; i <= NH; i++) {
        const h = i / NH, off = S.edge[2] * Math.sin(Math.PI * h) * foot, lx = S.foot[0] + (S.head[0] - S.foot[0]) * h, ly = S.foot[1] + (S.head[1] - S.foot[1]) * h
        const ex = S.clew[0] + (S.head[0] - S.clew[0]) * h - off, ey = S.clew[1] + (S.head[1] - S.clew[1]) * h, chord = Math.max(lx - ex, 0.06), a = this.swing[k] + Math.sign(this.swing[k]) * h * 0.16, ca = Math.cos(a), sa = Math.sin(a)
        for (let j = 0; j <= NS; j++) {
          const s = j / NS, v = (k * EACH + i * ROW + j) * 3, hold = k < 2 ? Math.min(h * 5, 1) : 0.55 + 0.45 * Math.min(h * 3, 1), out = chord * (S.belly * (0.25 + 0.75 * Math.abs(fill)) * Math.sign(fill) * Math.sin(Math.PI * s ** 0.72) * hold + shake * 0.05 * s * Math.min(h * 4, 1) * Math.min((1 - h) * 5, 1) * Math.sin(time * 17 + k * 2 - s * 7 + h * 9)) + 0.022 * Math.sign(fill) * Math.max((s - 0.86) / 0.14, 0) ** 2 * Math.sin(Math.PI * h) * (1 + 0.6 * Math.sin(h * 23 + k) + shake * 3 * Math.sin(time * 23 + h * 31))        // the back edge curls a little and trembles
          // Rags stream and flog, each in its own time, and droop towards their ends.
          const rip = this.torn[k], q = rip ? h * TALL[k] * (k < 3 ? left : 1) + 0.4 * s * chord : 0, wild = rip ? Math.min(rip * 2.5, 1) * s * (0.6 + 0.4 * Math.sin(q * 5.1 + k)) * chord : 0, flog = wild * 0.2 * (Math.sin(time * 11 + q * 3.7 - s * 6) + 0.5 * Math.sin(time * 19 + q * 8 - s * 11)) * Math.min(Math.abs(fill) * 2 + 0.15, 1)
          p[v] = lx - chord * s * ca + (out + flog) * sa; p[v + 1] = ly + (ey - ly) * s - wild * s * 0.3 - (k > 1 ? 0.12 * Math.sin(Math.PI * s) * (1 - h) ** 6 : 0); p[v + 2] = -(chord * s * sa + (out + flog) * ca)
        }
      }
      for (let i = 0; i <= NH; i++) for (let j = 0; j <= NS; j++) {
        const at = (a: number, b: number) => (k * EACH + a * ROW + b) * 3, v = at(i, j), s0 = at(i, Math.max(j - 1, 0)), s1 = at(i, Math.min(j + 1, NS)), h0 = at(Math.max(i - 1, 0), j), h1 = at(Math.min(i + 1, NH), j), ax = p[s1] - p[s0], ay = p[s1 + 1] - p[s0 + 1], az = p[s1 + 2] - p[s0 + 2], bx = p[h1] - p[h0], by = p[h1 + 1] - p[h0 + 1], bz = p[h1 + 2] - p[h0 + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = Math.hypot(x, y, z) || 1
        n[v] = x / l; n[v + 1] = y / l; n[v + 2] = z / l
      }
      const c = this.corners[k], o = k * EACH; c[0].fromArray(p, o * 3); c[1].fromArray(p, (o + NS) * 3); c[2].fromArray(p, (o + NH * ROW) * 3)
    }
    // The rope from the eyelet in each headsail's back corner to the deck on the side it has gone to, tied with a loop and a knot.
    for (let r = 0; r < ROPES.length; r++) {
      const [k, x] = ROPES[r], z = -Math.sign(this.swing[k]) * (r ? breadth(x) - 0.1 : 1.05), y = r ? sheer(x) + 0.1 : 1.67, A = SAILS[k], u = EYE / (A.foot[0] - A.clew[0]) * NS, w = EYE / TALL[k] * NH, o = k * EACH, a = (o + NS) * 3, b = a - 3, d = a + ROW * 3, m = (o + NS) * 3, E = this.eye.set(p[a] + (p[b] - p[a]) * u + (p[d] - p[a]) * w, p[a + 1] + (p[b + 1] - p[a + 1]) * u + (p[d + 1] - p[a + 1]) * w, p[a + 2] + (p[b + 2] - p[a + 2]) * u + (p[d + 2] - p[a + 2]) * w)
      const F = this.front.set(n[m], n[m + 1], n[m + 2]).multiplyScalar(0.012).add(E), B = this.back.set(n[m], n[m + 1], n[m + 2]).multiplyScalar(-0.012).add(E), L = this.low.set(x, y, z), K = this.knot.copy(L).sub(E).normalize().multiplyScalar(0.2).add(E), O = this.past.copy(L).sub(E).normalize().multiplyScalar(0.27).add(E), t = this.up[k] < 0.01 || this.torn[k] > 0.1 ? 0 : 1        // torn out of its corner, the sail has let go of the rope
      this.tube(r * BITS, F, B, 0.007 * t); this.tube(r * BITS + 1, F, K, 0.007 * t); this.tube(r * BITS + 2, B, K, 0.007 * t); this.tube(r * BITS + 3, K, O, 0.017 * t); this.tube(r * BITS + 4, O, L, 0.008 * t)
    }
    this.lp.needsUpdate = this.ln.needsUpdate = true
  }
  private eye = new THREE.Vector3(); private front = new THREE.Vector3(); private back = new THREE.Vector3(); private low = new THREE.Vector3(); private knot = new THREE.Vector3(); private past = new THREE.Vector3(); private d = new THREE.Vector3(); private s = new THREE.Vector3(); private t = new THREE.Vector3()
  /** A straight piece of rope. */
  private tube(piece: number, a: THREE.Vector3, b: THREE.Vector3, r: number) {
    const D = this.d.copy(b).sub(a).normalize(), S = this.s.set(-D.z, 0, D.x); if (S.lengthSq() < 1e-4) S.set(1, 0, 0); S.normalize(); const T = this.t.crossVectors(D, S), o = EACH * 4 + piece * SIDES * 2
    for (let i = 0; i < SIDES * 2; i++) { const q = i / SIDES * 2 * Math.PI, c = Math.cos(q), s = Math.sin(q), e = i < SIDES ? a : b, v = (o + i) * 3, x = S.x * c + T.x * s, y = S.y * c + T.y * s, z = S.z * c + T.z * s; this.p[v] = e.x + x * r; this.p[v + 1] = e.y + y * r; this.p[v + 2] = e.z + z * r; this.n[v] = x; this.n[v + 1] = y; this.n[v + 2] = z }
  }
}
