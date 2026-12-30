// Birds, leaping fish, and what they do to the water: rings, froth, thrown drops and the ruffled patch over a school. Where they are comes from sim/life.ts; the shapes are built here from tubes and thin sheets, at the real size of each kind (estimated where DATA.md says so).
import * as THREE from 'three/webgpu'
import { Fn, If, Loop, Break, attribute, varying, vec3, vec4, float, uniform, uniformArray, select, normalize, positionWorld, cameraPosition, modelWorldMatrix, smoothstep, max, min, abs, step, sin, cos, exp, mix, dot, sqrt, cross, mx_noise_vec3 } from 'three/tsl'
import { MOST_DROPS, MOST_RINGS, type BirdKind, type Life, WAYS } from '../sim/life.ts'
import type { Field } from './field.ts'
import { BARE, DOWN, FIN, SCALES, VANES, hide, wetness } from './hide.ts'
import { U, behindWater, curved, finish, sunHere, trueHeight } from './shared.ts'
type N = any; type V = [number, number, number]
/** A smooth curve through points that never swings past them. */
function smooth(xs: number[], ys: number[], x: number): number {
  const n = xs.length, slope = (i: number) => (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i] || 1e-6), at = (i: number) => { if (i === 0) return slope(0); if (i === n - 1) return slope(n - 2); const a = slope(i - 1), b = slope(i); return a * b <= 0 ? 0 : 2 * a * b / (a + b) }
  let i = 0; while (i < n - 2 && xs[i + 1] < x) i++; const h = xs[i + 1] - xs[i] || 1e-6, t = Math.min(Math.max((x - xs[i]) / h, 0), 1), u = 1 - t; return ys[i] * u * u * (1 + 2 * t) + ys[i + 1] * t * t * (3 - 2 * t) + h * t * u * (at(i) * u - at(i + 1) * t)
}
type Stop = [number, number, number, number, V, V]
/** Rings and froth on the water where something went in or came out. */
export class Rings {
  private a = Array.from({ length: MOST_RINGS }, () => new THREE.Vector4()); private b = Array.from({ length: MOST_RINGS }, () => new THREE.Vector4()); private A: N = uniformArray(this.a); private B: N = uniformArray(this.b); private count: N = uniform(0); private patch: N = uniform(new THREE.Vector4(0, 0, 1, 0)); private time: N = uniform(0)
  set(l: Life, x: number, z: number, time: number, on: boolean) {
    let n = 0; if (on) for (const r of l.rings) { const dx = r.x - x, dz = r.z - z; if (dx * dx + dz * dz > 14400) continue; this.a[n].set(dx, dz, r.age + 0.05, r.size); this.b[n++].set(r.hard, r.froth, 0.4 + r.age * 0.95, 0) } this.count.value = n; this.time.value = time % 1000
    const h = l.school; if (h && on) this.patch.value.set(h.x - x, h.z - z, h.r, h.on); else this.patch.value.w = 0
  }
  /** Slopes and froth, p metres from the eye. Rings are deep-water waves from one point: long ones outrun short ones, so at radius r after t seconds the wave there has k = g t^2 / 4 r^2. */
  at = (p: N, foot: N): N => (Fn(() => {
    const out = vec3(0).toVar() as N
    If(this.count.greaterThan(0.5).and(p.length().lessThan(125)), () => { Loop(MOST_RINGS, ({ i }: N) => {
      If(float(i).greaterThanEqual(this.count), () => { Break() }); const A = this.A.element(i) as N, B = this.B.element(i) as N, d = p.sub(A.xy) as N, r = d.length().max(0.02).toVar() as N
      If(r.lessThan(B.z.add(1)), () => {
        const t = A.z as N, k = t.mul(t).mul(9.81 / 4).div(r.mul(r)) as N, ka = k.mul(A.w) as N, high = ka.mul(exp(ka.mul(ka).negate()).mul(0.55).add(exp(ka.mul(-0.75)).mul(0.5))).mul(smoothstep(B.z.add(1), B.z.mul(0.6), r)).mul(sqrt(A.w.div(r.add(A.w)))).mul(B.x).mul(exp(t.div(-3))).mul(smoothstep(9, 6, t)).mul(2.6) as N, seen = smoothstep(float(3).div(k), float(1.2).div(k), foot) as N
        out.x.addAssign(d.x.div(r).mul(sin(k.mul(r))).mul(high).mul(seen)); out.y.addAssign(d.y.div(r).mul(sin(k.mul(r))).mul(high).mul(seen)); const wide = A.w.mul(1.3).add(t.mul(0.22)) as N; out.z.assign(max(out.z, B.y.mul(exp(t.div(-1.3))).mul(1.5).mul(smoothstep(wide, wide.mul(0.3), r))))
      })
    }) })
    // Small fish crowding at the top make the water shiver.
    If(this.patch.w.greaterThan(0.01), () => { const r = p.sub(this.patch.xy).length().div(this.patch.z) as N; If(r.lessThan(1.25), () => { const q = p.sub(this.patch.xy) as N, n = mx_noise_vec3(vec3(q.mul(5.5), this.time.mul(2.6))).xy.add(mx_noise_vec3(vec3(q.mul(1.1), this.time.mul(0.9))).yx.mul(0.6)) as N; out.xy.addAssign(n.mul(0.17).mul(this.patch.w).mul(smoothstep(1.25, 0.5, r)).mul(smoothstep(0.4, 0.05, foot))) }) })
    return out
  }) as N)()
}
/** Corners gathered into a shape. part: for wings the side (-1, 1) and how far out the joint is, metres; 0 for the body; and which way a wing's skin is puffed out there, up 1 or down -1. */
class Form {
  pos: number[] = []; nor: number[] = []; col: number[] = []; part: number[] = []; /** Surface coordinate, counted in scales or feathers; what it is made of; share of open sky it sees. */ hide: number[] = []; /** A rough copy of the solid parts, to cast shade. */ private solid: number[] = []
  private put(p: V[], n: V[], c: V[], part: [number, number], puff: number[] = [0, 0, 0, 0], uv: number[][] = [[0, 0], [0, 0], [0, 0], [0, 0]], kind = BARE) { for (const i of [0, 1, 2, 0, 2, 3]) { this.pos.push(...p[i]); this.nor.push(...n[i]); this.col.push(...c[i]); this.part.push(...part, puff[i]); this.hide.push(uv[i][0], uv[i][1], kind, 1) } }
  private block(p: V[]) { for (const i of [0, 1, 2, 0, 2, 3]) this.solid.push(...p[i]) }
  /** A round body along a path in the upright plane. Each stop: x, y, half width, half height, colour above, colour below. cells: scales or feathers round it. bare: the stop where skin or bill begins. mark: colours painted on, by place along x and angle from the top. */
  tube(stops: Stop[], sides = 16, kind = DOWN, cells = 26, bare = 99, fine = 3, mark?: (x: number, a: number, c: V) => V) {
    const far = [0]; for (let i = 1; i < stops.length; i++) far.push(far[i - 1] + Math.hypot(stops[i][0] - stops[i - 1][0], stops[i][1] - stops[i - 1][1]))
    const pick = (g: (s: Stop) => number, d: number) => smooth(far, stops.map(g), d), when: { d: number; i: number }[] = []; for (let i = 0; i + 1 < stops.length; i++) for (let j = 0; j < fine; j++) when.push({ d: far[i] + (far[i + 1] - far[i]) * j / fine, i }); when.push({ d: far[stops.length - 1], i: stops.length - 1 })
    const fineStops = when.map(({ d }) => [pick(s => s[0], d), pick(s => s[1], d), pick(s => s[2], d), pick(s => s[3], d), [0, 1, 2].map(j => pick(s => s[4][j], d)), [0, 1, 2].map(j => pick(s => s[5][j], d))] as Stop)
    const rings = (stops: Stop[], sides: number) => { let u = 200; const all = stops.map((s, i) => { const a = stops[Math.max(i - 1, 0)], b = stops[Math.min(i + 1, stops.length - 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l, ux = -ty, uy = tx, gh = (b[3] - a[3]) / l, gw = (b[2] - a[2]) / l
      if (i) u -= Math.hypot(s[0] - stops[i - 1][0], s[1] - stops[i - 1][1]) / Math.max(Math.PI * (s[2] + s[3]) / cells, 0.004)      // plates get smaller where the body does; u falls toward the head
      return Array.from({ length: sides + 1 }, (_, k) => { const t = k / sides * 2 * Math.PI, c = Math.cos(t), q = Math.sin(t), w = Math.min(Math.max(c * 1.6 + 0.5, 0), 1), nl = Math.hypot(c / s[3], q / s[2]) || 1, up = c / s[3] / nl, out = q / s[2] / nl, back = -(gh * c * c + gw * q * q), m = Math.hypot(1, back), x = s[0] + ux * c * s[3], paint = s[4].map((v, j) => s[5][j] + (v - s[5][j]) * w) as V; return { p: [x, s[1] + uy * c * s[3], q * s[2]] as V, n: [(ux * up + tx * back) / m, (uy * up + ty * back) / m, out / m] as V, c: mark ? mark(x, Math.min(t, 2 * Math.PI - t), paint) : paint, uv: [u, k / sides * cells] } }) }); return all }
    const ring = rings(fineStops, sides), rough = rings(stops, 8)
    for (let i = 0; i + 1 < ring.length; i++) for (let k = 0; k < sides; k++) { const q = [ring[i][k], ring[i + 1][k], ring[i + 1][k + 1], ring[i][k + 1]]; this.put(q.map(v => v.p), q.map(v => v.n), q.map(v => v.c), [0, 0], undefined, q.map(v => v.uv), when[i].i >= bare ? BARE : kind) }
    for (let i = 0; i + 1 < rough.length; i++) for (let k = 0; k < 8; k++) this.block([rough[i][k].p, rough[i + 1][k].p, rough[i + 1][k + 1].p, rough[i][k + 1].p]); return this
  }
  /** Wings laid back along the body, x0 at the shoulder to x1 past the tail: a shell standing a little off the back and flank, from angle a0 to a1 off the top. */
  folded(stops: Stop[], x0: number, x1: number, a0: number, a1: number, off: number, paint: (t: number) => V, rows = 7) {
    const NA = 14, NB = 6, far = stops.map(s => s[0]), n = far.findIndex((x, i) => i && x < far[i - 1]), S = n > 0 ? stops.slice(0, n) : stops, xs = S.map(s => s[0]), at = (k: 1 | 2 | 3, x: number) => smooth(xs, S.map(s => s[k]), Math.max(x, xs[0]))
    for (const s of [-1, 1]) { const P = (i: number, j: number): V => { const t = i / NA, u = j / NB, x = x0 + (x1 - x0) * t, pinch = 1 - t ** 3 * 0.85, a = a0 + (a0 + (a1 - a0) * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(t * 1.6 + 0.12, 0.5))) * pinch - a0) * u, lift = off * (1 - (2 * u - 1) ** 4 * 0.9) * Math.min(t * 6, 1), h = Math.max(at(3, x), 0.35 * at(3, xs[1])) + lift, w = Math.max(at(2, x), 0.35 * at(2, xs[1])) + lift; return [x, at(1, x) + Math.cos(a) * h, s * Math.sin(a) * w] }
      const N = (i: number, j: number): V => { const a = P(Math.max(i - 1, 0), j), b = P(Math.min(i + 1, NA), j), c = P(i, Math.max(j - 1, 0)), d = P(i, Math.min(j + 1, NB)), e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - c[0], d[1] - c[1], d[2] - c[2]]; const q: V = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = (Math.hypot(...q) || 1) * (q[2] * s + q[1] < 0 ? -1 : 1); return [q[0] / l, q[1] / l, q[2] / l] }
      for (let i = 0; i < NA; i++) for (let j = 0; j < NB; j++) { const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const; this.put(q.map(([a, b]) => P(a, b)), q.map(([a, b]) => N(a, b)), q.map(([a]) => paint(a / NA)), [0, 0], undefined, q.map(([a, b]) => [a / NA, b / NB * rows]), VANES); if (i % 2 === 0 && j % 3 === 0) this.block([P(i, j), P(i + 2, j), P(i + 2, j + 3), P(i, j + 3)]) } } return this
  }
  /** A thin flat sheet, seen from both sides: two corners at the root, two at the tip. rays: how many feathers or fin rays across it, counted from first. */
  sheet(p: V[], n: V, c: V, kind = VANES, rays = 5, first = 0) { const u0 = kind === VANES ? 0.5 : 0; this.put(p, [n, n, n, n], [c, c, c, c], [0, 0], undefined, [[u0, first], [u0, first + rays], [1, first + rays], [1, first]], kind); this.block(p); return this }
  /** An eye on each side: a round wet bead, dark in the middle. half: how wide the head is there. ring: colour round it. */
  eyes(x: number, y: number, half: number, size: number, ring?: V) {
    const big = size * (ring ? 1.7 : 1.15), steps = [0, 0.3, 0.57, 0.61, 0.85, 1.12], NA = 14; for (const s of [-1, 1]) { const at = (k: number, a: number) => { const q = steps[k], t = Math.min(q, 1) * 1.15; return { p: [x + Math.cos(a) * q * big, y + Math.sin(a) * q * big, s * (half * 0.93 + big * (0.4 * Math.cos(t * 1.3) - 0.12))] as V, n: [Math.cos(a) * Math.sin(t), Math.sin(a) * Math.sin(t), s * Math.cos(t)] as V, c: (ring && k >= 3 ? ring : BLACK) as V } }
      for (let k = 0; k + 1 < steps.length; k++) for (let i = 0; i < NA; i++) { const a = i / NA * 2 * Math.PI, b = (i + 1) / NA * 2 * Math.PI, q = [at(k, a), at(k + 1, a), at(k + 1, b), at(k, b)]; this.put(q.map(v => v.p), q.map(v => v.n), q.map(v => v.c), [0, 0]) } } return this
  }
  /** Both wings. half: metres from shoulder to tip. chord: metres front to back at each step out, and how far its front edge is set back. paint(t, u): colour out along the wing and from front to back. */
  wings(half: number, x: number, y: number, chord: (t: number) => [number, number], paint: (t: number, u: number) => V, vanes = 24) {
    const NS = 14, NC = 5; for (const s of [-1, 1]) for (const d of [1, -1]) for (let i = 0; i < NS; i++) for (let j = 0; j < NC; j++) { const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => { const t = a / NS, u = b / NC, [c, back] = chord(t); return { p: [x - back - c * u, y + Math.sin(Math.PI * Math.min(u * 1.4, 1)) * c * 0.07, s * t * half] as V, n: [0.25 - u * 0.5, d, 0] as V, puff: b > 0 && b < NC && a < NS ? d : 0, uv: [u, t * vanes], c: paint(Math.min(t + 0.5 / NS, 1), (j + 0.5) / NC) } }); this.put(q.map(v => v.p), q.map(v => v.n), q.map(v => v.c), [s, half * 0.45], q.map(v => v.puff), q.map(v => v.uv), VANES); if (d > 0 && j === 0 && i % 2 === 0) { const e = (a: number, u: number): V => { const t = a / NS, [c, back] = chord(t); return [x - back - c * u, y, s * t * half] }; this.block([e(i, 0), e(i + 2, 0), e(i + 2, 1), e(i, 1)]) } } return this
  }
  /** Works out how much of the open world each place on the skin sees past the rest of the animal: 18 lines out from every corner, near things counting most. */
  private shade() {
    // Both halves of an animal are alike, so one side serves for both. Only solid parts within reach are tried.
    const S = new Float64Array(this.solid), T = S.length / 9, P = this.pos, NN = this.nor; let lo = 1e9, hi = -1e9; for (let i = 0; i < S.length; i += 3) { lo = Math.min(lo, S[i]); hi = Math.max(hi, S[i]) }
    const size = hi - lo, reach = size * 0.4, known = new Map<number, number>(), RAYS = 18, mid = new Float64Array(T * 4), near = new Int32Array(T), ray = Array.from({ length: RAYS }, (_, i) => { const r = Math.sqrt((i + 0.5) / RAYS), a = i * 2.39996; return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)] })
    for (let q = 0; q < T; q++) { const o = q * 9; for (let k = 0; k < 3; k++) mid[q * 4 + k] = (S[o + k] + S[o + 3 + k] + S[o + 6 + k]) / 3; for (let c = 0; c < 3; c++) mid[q * 4 + 3] = Math.max(mid[q * 4 + 3], Math.hypot(S[o + c * 3] - mid[q * 4], S[o + c * 3 + 1] - mid[q * 4 + 1], S[o + c * 3 + 2] - mid[q * 4 + 2])) }
    for (let v = 0; v < P.length / 3; v++) {
      const px = P[v * 3], py = P[v * 3 + 1], l = Math.hypot(NN[v * 3], NN[v * 3 + 1], NN[v * 3 + 2]) || 1, flip = P[v * 3 + 2] < -1e-9 ? -1 : 1, pz = P[v * 3 + 2] * flip, nx = NN[v * 3] / l, ny = NN[v * 3 + 1] / l, nz = NN[v * 3 + 2] / l * flip
      const key = (((Math.round((px - lo) / size * 500) + 200) * 1024 + Math.round(py / size * 500) + 500) * 1024 + Math.round(pz / size * 500)) * 343 + Math.round(nx * 3 + 3) * 49 + Math.round(ny * 3 + 3) * 7 + Math.round(nz * 3 + 3); let open = known.get(key)
      if (open === undefined) {
        const hx = Math.abs(nx) > 0.8 ? 0 : 1, hy = 1 - hx; let tx = hy * nz, ty = -hx * nz, tz = hx * ny - hy * nx; const tl = Math.hypot(tx, ty, tz); tx /= tl; ty /= tl; tz /= tl; const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx, off = size * 0.012, ox = px + nx * off, oy = py + ny * off, oz = pz + nz * off; let shut = 0, n = 0
        for (let q = 0; q < T; q++) { const x = mid[q * 4] - ox, y = mid[q * 4 + 1] - oy, z = mid[q * 4 + 2] - oz, r = mid[q * 4 + 3]; if (x * nx + y * ny + z * nz > -r && x * x + y * y + z * z < (reach + r) ** 2) near[n++] = q * 9 }
        for (const [u, w, k] of ray) {
          const dx = tx * u + bx * w + nx * k, dy = ty * u + by * w + ny * k, dz = tz * u + bz * w + nz * k; let hit = reach
          for (let q = 0; q < n; q++) { const o = near[q], ax = S[o], ay = S[o + 1], az = S[o + 2], ex = S[o + 3] - ax, ey = S[o + 4] - ay, ez = S[o + 5] - az, fx = S[o + 6] - ax, fy = S[o + 7] - ay, fz = S[o + 8] - az, cx = dy * fz - dz * fy, cy = dz * fx - dx * fz, cz = dx * fy - dy * fx, det = ex * cx + ey * cy + ez * cz; if (Math.abs(det) < 1e-12) continue; const sx = ox - ax, sy = oy - ay, sz = oz - az, U0 = (sx * cx + sy * cy + sz * cz) / det; if (U0 < 0 || U0 > 1) continue; const gx = sy * ez - sz * ey, gy = sz * ex - sx * ez, gz = sx * ey - sy * ex, V0 = (dx * gx + dy * gy + dz * gz) / det; if (V0 < 0 || U0 + V0 > 1) continue; const t = (fx * gx + fy * gy + fz * gz) / det; if (t > size * 0.004 && t < hit) hit = t }
          shut += 1 - Math.sqrt(hit / reach)
        }
        open = 1 - shut / RAYS; known.set(key, open)
      }
      this.hide[v * 4 + 3] = open
    }
  }
  geometry(most: number) {
    this.shade()
    const g = new THREE.InstancedBufferGeometry(); for (const [k, d, n] of [['position', this.pos, 3], ['normal', this.nor, 3], ['paint', this.col, 3], ['part', this.part, 3], ['hide', this.hide, 4]] as const) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(d), n))
    for (const k of ['spot', 'pose', 'more']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a) } g.instanceCount = 0; return g
  }
}
const BLACK: V = [0.012, 0.013, 0.016], WHITE: V = [0.5, 0.5, 0.485], PALE: V = [0.33, 0.35, 0.37], UP: V = [0, 1, 0], SIDE: V = [0, 0, 1], taper = (root: number, tip: number, back: number, round = 1.6) => (t: number): [number, number] => [(root + (tip - root) * t) * Math.sqrt(Math.max(1 - (t * 0.985) ** (round * 5), 0.02)), back * t ** 1.5]
/** Each kind in the air, and those that swim, on the water. */
function shapeOf(kind: BirdKind, sits: boolean): Form {
  const f = new Form(); switch (kind) {
    case 'cormorant': { const FACE: V = [0.5, 0.28, 0.05], BILL: V = [0.2, 0.19, 0.17]
      if (sits) { const body: Stop[] = [[-0.24, 0, 0.02, 0.015, BLACK, BLACK], [-0.17, 0.015, 0.075, 0.05, BLACK, BLACK], [0, 0.02, 0.1, 0.075, BLACK, WHITE], [0.13, 0.02, 0.085, 0.07, BLACK, WHITE], [0.2, 0.05, 0.045, 0.05, BLACK, WHITE], [0.215, 0.13, 0.027, 0.03, BLACK, WHITE], [0.2, 0.21, 0.023, 0.025, BLACK, WHITE], [0.205, 0.275, 0.022, 0.024, BLACK, WHITE], [0.232, 0.312, 0.024, 0.027, BLACK, WHITE], [0.268, 0.322, 0.02, 0.02, BLACK, FACE], [0.283, 0.324, 0.009, 0.01, BILL, FACE], [0.345, 0.335, 0.006, 0.006, BILL, BILL], [0.352, 0.328, 0.002, 0.004, BILL, BILL]]; return f.eyes(0.238, 0.318, 0.024, 0.005).tube(body, 16, DOWN, 26, 9).sheet([[-0.2, 0.03, -0.04], [-0.2, 0.03, 0.04], [-0.37, 0.0, 0.05], [-0.37, 0.0, -0.05]], UP, BLACK).folded(body, 0.12, -0.3, 0.12, 1.75, 0.012, () => BLACK, 7) }
      f.eyes(0.352, 0.038, 0.025, 0.005).tube([[-0.24, 0, 0.02, 0.02, BLACK, BLACK], [-0.14, 0, 0.065, 0.06, BLACK, BLACK], [0, 0, 0.08, 0.075, BLACK, WHITE], [0.12, 0.005, 0.06, 0.06, BLACK, WHITE], [0.2, 0.0, 0.032, 0.035, BLACK, WHITE], [0.28, 0.012, 0.024, 0.026, BLACK, WHITE], [0.345, 0.03, 0.025, 0.028, BLACK, WHITE], [0.38, 0.032, 0.016, 0.017, BLACK, FACE], [0.44, 0.034, 0.006, 0.007, BILL, BILL], [0.45, 0.028, 0.002, 0.003, BILL, BILL]], 16, DOWN, 26, 7).sheet([[-0.2, 0.005, -0.03], [-0.2, 0.005, 0.03], [-0.4, 0, 0.055], [-0.4, 0, -0.055]], UP, BLACK)
      return f.wings(0.62, 0.11, 0.035, taper(0.19, 0.11, 0.12), () => BLACK) }
    case 'pelican': { const BILL: V = [0.62, 0.36, 0.29], POUCH: V = [0.6, 0.33, 0.22], DARK: V = [0.02, 0.02, 0.022]
      if (sits) { const body: Stop[] = [[-0.5, 0.1, 0.03, 0.02, DARK, WHITE], [-0.38, 0.1, 0.15, 0.1, DARK, WHITE], [-0.1, 0.1, 0.22, 0.17, DARK, WHITE], [0.2, 0.09, 0.19, 0.16, WHITE, WHITE], [0.34, 0.14, 0.1, 0.11, WHITE, WHITE], [0.4, 0.26, 0.055, 0.06, WHITE, WHITE], [0.36, 0.42, 0.045, 0.048, WHITE, WHITE], [0.34, 0.54, 0.045, 0.048, WHITE, WHITE], [0.38, 0.62, 0.055, 0.06, WHITE, WHITE], [0.45, 0.625, 0.045, 0.045, WHITE, BILL], [0.475, 0.606, 0.026, 0.028, BILL, POUCH]]; return f.eyes(0.395, 0.635, 0.054, 0.011, [0.6, 0.42, 0.08]).tube(body, 18, DOWN, 34).tube([[0.46, 0.61, 0.028, 0.03, BILL, POUCH], [0.58, 0.55, 0.026, 0.045, BILL, POUCH], [0.74, 0.47, 0.024, 0.03, BILL, POUCH], [0.88, 0.41, 0.018, 0.009, BILL, POUCH]], 12, BARE).folded(body, 0.25, -0.56, 0.1, 1.5, 0.022, t => t > 0.42 ? DARK : WHITE, 9) }
      f.eyes(0.45, 0.145, 0.055, 0.011, [0.6, 0.42, 0.08]).tube([[-0.5, 0, 0.03, 0.02, DARK, WHITE], [-0.36, 0, 0.1, 0.07, DARK, WHITE], [-0.05, 0, 0.145, 0.115, WHITE, WHITE], [0.2, 0.01, 0.115, 0.1, WHITE, WHITE], [0.32, 0.05, 0.065, 0.08, WHITE, WHITE], [0.41, 0.12, 0.055, 0.06, WHITE, WHITE], [0.52, 0.13, 0.045, 0.045, WHITE, BILL], [0.548, 0.112, 0.026, 0.028, BILL, POUCH]], 18, DOWN, 34).tube([[0.53, 0.115, 0.028, 0.03, BILL, POUCH], [0.66, 0.075, 0.026, 0.05, BILL, POUCH], [0.82, 0.035, 0.024, 0.03, BILL, POUCH], [0.95, 0.01, 0.018, 0.009, BILL, POUCH]], 12, BARE).sheet([[-0.4, 0.02, -0.08], [-0.4, 0.02, 0.08], [-0.6, 0.0, 0.1], [-0.6, 0.0, -0.1]], UP, DARK)
      return f.wings(1.2, 0.2, 0.07, taper(0.4, 0.24, 0.14, 2.2), (t, u) => t > 0.52 || u > 0.66 ? DARK : WHITE) }
    case 'gull': { const RED: V = [0.5, 0.06, 0.02]
      if (sits) { const body: Stop[] = [[-0.24, 0.05, 0.012, 0.012, BLACK, WHITE], [-0.15, 0.045, 0.045, 0.032, PALE, WHITE], [0, 0.04, 0.07, 0.058, PALE, WHITE], [0.09, 0.045, 0.055, 0.052, PALE, WHITE], [0.125, 0.085, 0.034, 0.038, WHITE, WHITE], [0.14, 0.13, 0.03, 0.033, WHITE, WHITE], [0.17, 0.142, 0.021, 0.021, WHITE, WHITE], [0.185, 0.14, 0.007, 0.009, RED, RED], [0.215, 0.134, 0.003, 0.003, RED, RED]]; return f.eyes(0.153, 0.147, 0.029, 0.004, [0.5, 0.06, 0.02]).tube(body, 16, DOWN, 24, 7).folded(body, 0.085, -0.275, 0.1, 1.65, 0.007, t => t > 0.8 ? BLACK : [0.15, 0.16, 0.175], 6) }
      f.eyes(0.168, 0.02, 0.026, 0.004, [0.5, 0.06, 0.02]).tube([[-0.14, 0, 0.02, 0.015, WHITE, WHITE], [-0.06, 0, 0.045, 0.04, PALE, WHITE], [0.03, 0, 0.055, 0.052, PALE, WHITE], [0.11, 0.006, 0.036, 0.038, WHITE, WHITE], [0.155, 0.012, 0.03, 0.032, WHITE, WHITE], [0.185, 0.01, 0.018, 0.018, WHITE, WHITE], [0.195, 0.008, 0.006, 0.008, RED, RED], [0.225, 0.004, 0.003, 0.003, RED, RED]], 16, DOWN, 24, 6).sheet([[-0.1, 0.004, -0.02], [-0.1, 0.004, 0.02], [-0.22, 0, 0.05], [-0.22, 0, -0.05]], UP, WHITE)
      return f.wings(0.47, 0.08, 0.02, taper(0.14, 0.065, 0.11, 1.4), t => t > 0.84 ? BLACK : t > 0.7 ? WHITE : PALE) }
    case 'tern': { const YELLOW: V = [0.6, 0.42, 0.05]
      f.tube([[-0.13, 0, 0.012, 0.01, PALE, WHITE], [-0.06, 0, 0.034, 0.03, PALE, WHITE], [0.03, 0, 0.043, 0.042, PALE, WHITE], [0.1, 0.004, 0.032, 0.034, WHITE, WHITE], [0.145, 0.008, 0.028, 0.03, BLACK, WHITE], [0.178, 0.006, 0.016, 0.017, BLACK, WHITE], [0.185, 0.004, 0.006, 0.008, YELLOW, YELLOW], [0.245, -0.006, 0.002, 0.002, YELLOW, YELLOW]], 14, DOWN, 22, 6); for (const s of [-1, 1]) f.sheet([[-0.1, 0.002, 0], [-0.1, 0.002, s * 0.02], [-0.25, 0, s * 0.055], [-0.16, 0, s * 0.012]], UP, PALE)
      return f.wings(0.53, 0.07, 0.016, taper(0.105, 0.03, 0.15, 1.8), t => t > 0.85 ? [0.14, 0.15, 0.16] : PALE) }
    default: { const BLUE: V = [0.012, 0.022, 0.06], RUST: V = [0.3, 0.09, 0.03], BUFF: V = [0.45, 0.4, 0.34]
      f.tube([[-0.05, 0, 0.005, 0.004, BLUE, BUFF], [-0.02, 0, 0.014, 0.012, BLUE, BUFF], [0.018, 0, 0.017, 0.016, BLUE, BUFF], [0.045, 0.002, 0.014, 0.014, BLUE, RUST], [0.06, 0.002, 0.008, 0.008, RUST, RUST], [0.069, 0.001, 0.002, 0.002, BLACK, BLACK]], 12, DOWN, 18, 4); for (const s of [-1, 1]) f.sheet([[-0.035, 0.001, 0], [-0.035, 0.001, s * 0.008], [-0.1, 0, s * 0.024], [-0.062, 0, s * 0.005]], UP, BLUE)
      return f.wings(0.145, 0.035, 0.007, taper(0.045, 0.012, 0.055, 1.6), () => BLUE) }
  }
}
/** A mullet a metre long, to be scaled: blunt head, silver sides, forked tail. */
function fishShape(): Form {
  const BACK: V = [0.07, 0.09, 0.08], SILVER: V = [0.5, 0.53, 0.53]; const f = new Form().eyes(0.4, 0.025, 0.06, 0.013, [0.5, 0.42, 0.15]).tube([[-0.38, 0, 0.012, 0.035, BACK, SILVER], [-0.25, 0, 0.04, 0.065, BACK, SILVER], [-0.05, 0, 0.075, 0.105, BACK, SILVER], [0.17, 0, 0.085, 0.115, BACK, SILVER], [0.33, 0.005, 0.075, 0.09, BACK, SILVER], [0.43, 0.01, 0.055, 0.055, BACK, SILVER], [0.48, 0.008, 0.02, 0.02, BACK, SILVER], [0.488, 0.007, 0.004, 0.004, BACK, SILVER]], 20, SCALES, 34), FINS: V = [0.3, 0.33, 0.29]
  for (const s of [-1, 1]) f.sheet([[-0.36, 0, 0], [-0.36, s * 0.045, 0], [-0.6, s * 0.17, 0], [-0.46, s * 0.012, 0]], SIDE, FINS, FIN, 13); f.sheet([[0.05, 0.1, 0], [-0.06, 0.09, 0], [-0.08, 0.13, 0], [0.02, 0.2, 0]], SIDE, FINS, FIN, 13); f.sheet([[-0.14, 0.08, 0], [-0.24, 0.06, 0], [-0.26, 0.1, 0], [-0.17, 0.15, 0]], SIDE, FINS, FIN, 13); f.sheet([[-0.12, -0.08, 0], [-0.24, -0.06, 0], [-0.26, -0.11, 0], [-0.15, -0.16, 0]], SIDE, FINS, FIN, 13); return f
}
/** The fish that take a bait, a metre long. h, w: half height and half width at eight places from tail to nose, for the build of each kind. */
export const CATCH = ['flathead', 'bream', 'whiting', 'diver', 'tailor', 'snapper', 'sweetlip', 'mackerel'] as const
function catchShape(kind: string): Form {
  const X = [-0.4, -0.31, -0.18, 0, 0.17, 0.3, 0.41, 0.49], slim = [0.02, 0.03, 0.058, 0.08, 0.085, 0.073, 0.047, 0.012], deep = [0.04, 0.052, 0.115, 0.178, 0.19, 0.155, 0.09, 0.02], SILVER: V = [0.48, 0.5, 0.5]
  const L: Record<string, { h: number[]; w: number[]; back: V; belly: V; fin: V; fork: number; eye: number }> = {
    flathead: { h: [0.018, 0.024, 0.04, 0.052, 0.055, 0.046, 0.032, 0.012], w: [0.015, 0.03, 0.055, 0.075, 0.092, 0.105, 0.085, 0.03], back: [0.16, 0.12, 0.07], belly: [0.55, 0.52, 0.45], fin: [0.2, 0.17, 0.11], fork: 0.02, eye: 0.034 },
    bream: { h: deep, w: [0.014, 0.022, 0.045, 0.068, 0.075, 0.068, 0.045, 0.012], back: [0.17, 0.18, 0.13], belly: SILVER, fin: [0.5, 0.38, 0.06], fork: 0.09, eye: 0.03 }, whiting: { h: slim, w: slim.map(v => v * 0.8), back: [0.3, 0.27, 0.18], belly: [0.56, 0.56, 0.52], fin: [0.48, 0.4, 0.15], fork: 0.06, eye: 0.025 },
    diver: { h: slim.map(v => v * 1.08), w: slim.map(v => v * 0.8), back: [0.22, 0.19, 0.12], belly: [0.55, 0.55, 0.51], fin: [0.4, 0.36, 0.24], fork: 0.06, eye: 0.028 }, tailor: { h: [0.026, 0.034, 0.08, 0.112, 0.114, 0.1, 0.066, 0.02], w: [0.012, 0.022, 0.045, 0.062, 0.066, 0.06, 0.04, 0.012], back: [0.05, 0.12, 0.12], belly: SILVER, fin: [0.18, 0.24, 0.2], fork: 0.12, eye: 0.022 },
    snapper: { h: [0.036, 0.048, 0.105, 0.17, 0.195, 0.182, 0.115, 0.022], w: [0.014, 0.022, 0.05, 0.075, 0.084, 0.078, 0.052, 0.014], back: [0.36, 0.085, 0.06], belly: [0.5, 0.36, 0.34], fin: [0.34, 0.1, 0.07], fork: 0.11, eye: 0.027 }, sweetlip: { h: deep.map(v => v * 0.98), w: [0.014, 0.022, 0.046, 0.068, 0.076, 0.07, 0.046, 0.014], back: [0.24, 0.18, 0.07], belly: [0.48, 0.43, 0.32], fin: [0.38, 0.24, 0.1], fork: 0.05, eye: 0.03 },
    mackerel: { h: [0.014, 0.024, 0.06, 0.084, 0.088, 0.076, 0.05, 0.012], w: [0.012, 0.018, 0.038, 0.054, 0.058, 0.052, 0.035, 0.01], back: [0.05, 0.1, 0.13], belly: SILVER, fin: [0.08, 0.1, 0.11], fork: 0.17, eye: 0.018 } }
  const k = L[kind], at = (x: number, a: number[]) => smooth(X, a, Math.min(Math.max(x, X[0]), X[7])), f = new Form()
  const cells = { flathead: 46, bream: 40, whiting: 40, diver: 40, tailor: 44, snapper: 38, sweetlip: 38, mackerel: 60 }[kind] ?? 40, NX = 46, blend = (c: V, d: V, t: number): V => c.map((v, j) => v + (d[j] - v) * Math.min(Math.max(t, 0), 1)) as V, spot = (x: number, a: number, px: number, py: number, rx: number, ry: number) => 1.5 - 1.5 * Math.hypot((x - px) / rx, (Math.cos(a) - py) / ry)
  // Bars and spots, painted into the skin. py: height on the flank, 1 the top of the back.
  const mark = (x: number, a: number, c: V): V => { const c1 = Math.cos(a); if (x > 0.33) return c
    if (kind === 'mackerel') { for (const j of [0, 1, 2]) { const q = (x + 0.24 + j * 0.021) / 0.062, px = x - (q - Math.round(q)) * 0.062; if (x < 0.27) c = blend(c, [0.1, 0.14, 0.16], spot(x, a, px, 0.42 - j * 0.32, 0.019, 0.17) * 0.8) } }
    if (kind === 'diver') { const q = (x + 0.22) / 0.075 + (c1 > 0.3 ? 0.35 : 0); c = blend(c, [0.12, 0.09, 0.05], (0.34 - Math.abs(q - Math.round(q))) * 4 * Math.min(Math.max((c1 + 0.25) * 2, 0), 0.75)) }
    if (kind === 'snapper') for (let i = 0; i < 16; i++) c = blend(c, [0.08, 0.32, 0.72], spot(x, a, -0.2 + (i * 0.137) % 0.44, 0.86 - (i % 4) * 0.2, 0.012, 0.075))
    if (kind === 'sweetlip') { const q = (x + 0.2) / 0.07; c = blend(c, [0.13, 0.09, 0.04], (0.3 - Math.abs(q - Math.round(q))) * 4 * Math.min(Math.max((c1 + 0.45) * 1.8, 0), 0.7)) }
    if (kind === 'flathead') { const v = Math.sin(x * 61 + a * 3) * Math.sin(x * 37 - a * 7 + 1) + 0.6 * Math.sin(x * 113 + a * 11); c = blend(c, [0.05, 0.036, 0.02], (v - 0.15) * 0.9 * Math.min(Math.max(c1 + 0.5, 0), 1)) } return c }
  f.eyes(0.385, kind === 'flathead' ? 0.021 : at(0.385, k.h) * 0.3, at(0.385, k.w) * (kind === 'flathead' ? 0.7 : 0.97), k.eye * (kind === 'flathead' ? 0.33 : 0.52), [0.55, 0.46, 0.16]).tube(Array.from({ length: NX + 2 }, (_, i) => { const e = i > NX, x = e ? 0.496 : X[0] + (X[7] - X[0]) * i / NX; return [x, kind === 'snapper' ? 0.012 * Math.exp(-(((x - 0.27) / 0.12) ** 2)) : 0, e ? 0.003 : at(x, k.w), e ? 0.003 : at(x, k.h), k.back, k.belly] as Stop }), 28, SCALES, cells, 99, 1, mark)
  const top = (x: number) => at(x, k.h) * 0.97, tail = k.h[0], span = 0.13 + k.fork * 0.55; for (const s of [-1, 1]) f.sheet([[-0.39, 0, 0], [-0.39, s * tail, 0], [-0.5 - k.fork * 0.55, s * span, 0], [-0.5 + k.fork * 0.12, s * 0.012, 0]], SIDE, k.fin, FIN, 17)
  // Along the back a spiny fin and a soft one, below it one more, and one at each side behind the gills.
  const run = (a: number, b: number, up: number, s: number) => { const n = 9; for (let i = 0; i < n; i++) { const x = (j: number) => a + (b - a) * j / n, tall = (j: number) => up * Math.sin(Math.PI * Math.min((j / n) * 0.72 + 0.24, 1)) ** 0.8; f.sheet([[x(i), s * top(x(i)), 0], [x(i + 1), s * top(x(i + 1)), 0], [x(i + 1) - 0.03, s * (top(x(i + 1)) + tall(i + 1)), 0], [x(i) - 0.03, s * (top(x(i)) + tall(i)), 0]], SIDE, k.fin, FIN, 3, i * 3) } }
  run(0.21, -0.02, k.h[3] > 0.15 ? 0.075 : 0.06, 1); run(-0.05, -0.29, 0.045, 1); run(-0.08, -0.27, 0.04, -1); for (const s of [-1, 1]) f.sheet([[0.2, -0.02, s * at(0.2, k.w)], [0.18, -0.05, s * at(0.18, k.w)], [0.04, -0.075, s * (at(0.08, k.w) + 0.035)], [0.06, -0.02, s * (at(0.08, k.w) + 0.03)]], SIDE, k.fin, FIN, 13)
  return f
}
/** A fish on the line. hangs: out of the water, so the waves do not lift it. */
export interface Shown { kind: string; x: number; y: number; z: number; aim: number; roll: number; pitch: number; long: number; hangs: boolean }
const MOST = 48
export class LifeView {
  group = new THREE.Group(); /** Birds and fish without the drops, for the mirror. */ bodies = new THREE.Group(); near = false; private rings: Rings; private parts = new Map<string, THREE.InstancedBufferGeometry>(); private dropGeo = new THREE.InstancedBufferGeometry(); private dropMesh: THREE.Mesh; private thin: N = uniform(0.001); private counts = new Map<string, number>(); /** When each bird last went under: cormorants' feathers soak, the others shed water. */ private dipped = new WeakMap<object, number>()
  constructor(field: Field, rings: Rings) {
    this.rings = rings; this.group.add(this.bodies); const plumage = this.skin(field, false), scales = this.skin(field, true), add = (k: string, f: Form, m: THREE.Material, most = MOST) => { const g = f.geometry(most), mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; this.parts.set(k, g); this.bodies.add(mesh) }
    for (const k of ['cormorant', 'pelican', 'gull', 'tern', 'swallow'] as const) add(k, shapeOf(k, false), plumage); for (const k of ['cormorant', 'pelican', 'gull'] as const) add(`${k} afloat`, shapeOf(k, true), plumage); add('fish', fishShape(), scales); for (const k of CATCH) add(k, catchShape(k), scales, 2)
    // Thrown drops: small discs facing the eye, drawn a little longer than wide, never thinner than a pixel but fainter instead.
    const g = this.dropGeo; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new THREE.InstancedBufferAttribute(new Float32Array(MOST_DROPS * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('spot', a); g.instanceCount = 0
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), p: N = attribute('position', 'vec3'), spot: N = attribute('spot', 'vec4'), here = vec3(spot.x, spot.y.add(U.tide).add(field.height(spot.xz, 0.4, 2)), spot.z) as N, base = (modelWorldMatrix as N).mul(vec4(here, 1)).xyz as N, to = cameraPosition.sub(base) as N, away = to.length() as N, side = normalize(cross(vec3(0, 1, 0), to)) as N, size = max(spot.w, away.mul(this.thin)) as N, q = varying(p.xy) as N
    m.positionNode = curved(here.add(side.mul(p.x.mul(size))).add(vec3(0, p.y.mul(size).mul(1.7), 0))); const k = dot(normalize(positionWorld.sub(cameraPosition)), U.sun).max(0).pow(6).mul(2).add(0.5) as N; m.outputNode = vec4((U.open as N).add((sunHere as N).mul(max(U.sun.y, 0.05)).mul(k)).mul(0.9 / Math.PI), smoothstep(1, 0.4, dot(q, q)).mul(varying(min(spot.w.div(size), 1).pow(0.9))).mul(0.8)) as N
    this.dropMesh = new THREE.Mesh(g, m); this.dropMesh.frustumCulled = false; this.dropMesh.renderOrder = 8; this.group.add(this.dropMesh)
  }
  private skin(field: Field, wet: boolean) {
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), p0: N = attribute('position', 'vec3'), n0: N = attribute('normal', 'vec3'), part: N = attribute('part', 'vec3'), away = (modelWorldMatrix as N).mul(vec4((attribute('spot', 'vec4') as N).xyz, 1)).xyz.sub(cameraPosition).length() as N, spot: N = attribute('spot', 'vec4'), pose: N = attribute('pose', 'vec4'), more: N = attribute('more', 'vec4')      // spot: place and heading. pose: bank, pitch, wing angle, outer wing angle. more: size, fold
    const wing = step(0.5, abs(part.x)) as N, open = more.y.oneMinus() as N, far = abs(p0.z) as N, inner = min(far, part.y) as N, outer = max(far.sub(part.y), 0) as N, a1 = pose.z as N, a2 = pose.z.add(pose.w) as N, s = part.x as N
    // Two joints a side. Folding draws the wing in and sweeps its outer part back.
    const flap = vec3(p0.x.sub(outer.mul(more.y).mul(1.15)), p0.y.add(inner.mul(sin(a1)).add(outer.mul(sin(a2))).mul(open.mul(0.9).add(0.1))), s.mul(inner.mul(cos(a1)).mul(open.mul(0.85).add(0.15)).add(outer.mul(cos(a2)).mul(open)))) as N, tilt = select(far.greaterThan(part.y), a2, a1) as N, nw = vec3(n0.x, n0.y.mul(cos(tilt)), n0.y.mul(sin(tilt)).mul(s).negate()) as N, p1 = (mix(p0, flap, wing).mul(more.x) as N).add((vec3(0, cos(tilt) as N, sin(tilt).mul(s).negate() as N) as N).mul((part.z as N).mul(max(part.y.mul(0.03), away.mul(this.thin).mul(1.3))))) as N, n1 = mix(n0, nw, wing) as N
    const cb = cos(pose.x) as N, sb = sin(pose.x) as N, cp = cos(pose.y) as N, sp = sin(pose.y) as N, c = cos(spot.w) as N, q = sin(spot.w) as N, spin = (v: N): N => { const a = vec3(v.x, v.y.mul(cb).sub(v.z.mul(sb)), v.z.mul(cb).add(v.y.mul(sb))) as N, b = vec3(a.x.mul(cp).sub(a.y.mul(sp)), a.y.mul(cp).add(a.x.mul(sp)), a.z) as N; return vec3(b.x.mul(c).sub(b.z.mul(q)), b.y, b.x.mul(q).add(b.z.mul(c))) }
    const wave = field.height(spot.xz, 0.6, 2).mul(smoothstep(6, 1.5, spot.y)).mul(more.z.oneMinus()) as N, local = spin(p1).add(vec3(spot.x, spot.y.add(U.tide).add(wave), spot.z)) as N, h = trueHeight(local) as N; m.positionNode = curved(local); m.vertexNode = behindWater(local)
    const view = normalize(positionWorld.sub(cameraPosition)) as N, n = normalize(varying(spin(n1)) as N) as N, face = select(dot(view, n).greaterThan(0), n.negate(), n) as N, skin = varying(attribute('hide', 'vec4')) as N, high = h.sub(U.tide).sub(varying(wave)) as N
    const lit = hide({ p: varying(p0), up: normalize(varying(n0) as N), uv: skin.xy, kind: skin.z, ao: skin.w, colour: varying(attribute('paint', 'vec3')), view, n: face, wet: wet ? float(1) : wetness(varying(more.w), high), high }, wet)
    m.outputNode = finish(h)(lit) as N; return m
  }
  place(l: Life, x: number, z: number, ox: number, oz: number, time: number, fov: number, tall: number, on: boolean, shown: Shown | null = null) {
    this.rings.set(l, x, z, time, on); this.group.visible = on; this.near = false; if (!on) return; this.group.position.set(x - ox, 0, z - oz); this.thin.value = Math.tan(fov * Math.PI / 360) / tall * 1.1; this.counts.clear()
    const put = (k: string, px: number, py: number, pz: number, aim: number, bank: number, pitch: number, a: number, b: number, size: number, fold: number, hangs = 0, wet = 0) => { const g = this.parts.get(k)!, i = this.counts.get(k) ?? 0; if (i >= MOST) return; this.counts.set(k, i + 1); (g.getAttribute('spot') as THREE.InstancedBufferAttribute).setXYZW(i, px, py, pz, aim); (g.getAttribute('pose') as THREE.InstancedBufferAttribute).setXYZW(i, bank, pitch, a, b); (g.getAttribute('more') as THREE.InstancedBufferAttribute).setXYZW(i, size, fold, hangs, wet) }
    for (const b of l.birds) {
      if (b.doing === 'under') { this.dipped.set(b, time); continue } const dx = b.x - x, dz = b.z - z; if (dx * dx + dz * dz < 160 * 160 && b.y < 25) this.near = true; const soaks = b.kind === 'cormorant' ? 60 : 9; if (b.y < 0 || b.y < 0.1 && b.doing === 'dive') this.dipped.set(b, time); const since = time - (this.dipped.get(b) ?? -1e6), swims = b.doing === 'sit' || b.doing === 'hop', swing = WAYS[b.kind].swing * b.beating, up = b.kind === 'gull' || b.kind === 'tern' ? 0.16 : 0.06, bend = b.kind === 'gull' || b.kind === 'tern' ? -0.3 : -0.08, s = Math.sin(b.phase)
      put(swims ? `${b.kind} afloat` : b.kind, dx, b.y - (swims ? 0 : s * swing * 0.03), dz, b.aim, b.bank, b.pitch, s * swing + up + 0.08 * b.beating, Math.sin(b.phase - 1.1) * swing * 0.9 + bend, b.size, b.fold, 0, since >= 0 ? Math.exp(-since / soaks) : 0)
    }
    for (const f of l.fish) put('fish', f.x - x, f.y, f.z - z, f.aim, f.roll, Math.atan2(f.vy, Math.hypot(f.vx, f.vz)), 0, 0, f.long, 0); if (l.fish.length || shown) this.near = true; if (shown) put(shown.kind, shown.x - x, shown.y, shown.z - z, shown.aim, shown.roll, shown.pitch, 0, 0, shown.long, 0, +shown.hangs)
    for (const [k, g] of this.parts) { g.instanceCount = this.counts.get(k) ?? 0; if (g.instanceCount) for (const a of ['spot', 'pose', 'more']) g.getAttribute(a).needsUpdate = true }
    const d = this.dropGeo.getAttribute('spot') as THREE.InstancedBufferAttribute; l.drops.forEach((q, i) => d.setXYZW(i, q.x - x, q.y, q.z - z, q.size)); this.dropGeo.instanceCount = l.drops.length; this.dropMesh.visible = l.drops.length > 0; d.needsUpdate = true; for (const m of this.bodies.children) m.visible = ((m as THREE.Mesh).geometry as THREE.InstancedBufferGeometry).instanceCount as number > 0
  }
}
