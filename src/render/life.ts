// Birds, leaping fish, and what they do to the water: rings, froth, thrown drops and the ruffled patch over a school. Where they are comes from sim/life.ts; the shapes are built here from tubes and thin sheets, at the real size of each kind (estimated where DATA.md says so).
import * as THREE from 'three/webgpu'
import { Fn, If, Loop, Break, attribute, varying, vec3, vec4, float, uniform, uniformArray, select, normalize, positionWorld, cameraPosition, modelWorldMatrix, smoothstep, max, min, abs, step, sin, cos, exp, mix, dot, reflect, sqrt, cross, mx_noise_vec3 } from 'three/tsl'
import { MOST_DROPS, MOST_RINGS, type BirdKind, type Life, WAYS } from '../sim/life.ts'
import type { Field } from './field.ts'
import { U, behindWater, curved, finish, litBy, skyNow, sunHere, trueHeight } from './shared.ts'
type N = any; type V = [number, number, number]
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
  pos: number[] = []; nor: number[] = []; col: number[] = []; part: number[] = []
  private put(p: V[], n: V[], c: V[], part: [number, number], puff: number[] = [0, 0, 0, 0]) { for (const i of [0, 1, 2, 0, 2, 3]) { this.pos.push(...p[i]); this.nor.push(...n[i]); this.col.push(...c[i]); this.part.push(...part, puff[i]) } }
  /** A round body along a path in the upright plane. Each stop: x, y, half width, half height, colour above, colour below. */
  tube(stops: [number, number, number, number, V, V][], sides = 10) {
    const ring = stops.map((s, i) => { const a = stops[Math.max(i - 1, 0)], b = stops[Math.min(i + 1, stops.length - 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = -(b[1] - a[1]) / l, uy = (b[0] - a[0]) / l; return Array.from({ length: sides + 1 }, (_, k) => { const t = k / sides * 2 * Math.PI, c = Math.cos(t), q = Math.sin(t), w = Math.min(Math.max(c * 1.6 + 0.5, 0), 1), nl = Math.hypot(c / s[3], q / s[2]) || 1; return { p: [s[0] + ux * c * s[3], s[1] + uy * c * s[3], q * s[2]] as V, n: [ux * c / s[3] / nl, uy * c / s[3] / nl, q / s[2] / nl] as V, c: s[4].map((v, j) => s[5][j] + (v - s[5][j]) * w) as V } }) })
    for (let i = 0; i + 1 < ring.length; i++) for (let k = 0; k < sides; k++) { const q = [ring[i][k], ring[i + 1][k], ring[i + 1][k + 1], ring[i][k + 1]]; this.put(q.map(v => v.p), q.map(v => v.n), q.map(v => v.c), [0, 0]) } return this
  }
  /** A thin flat sheet, seen from both sides. */
  sheet(p: V[], n: V, c: V) { this.put(p, [n, n, n, n], [c, c, c, c], [0, 0]); return this }
  /** An eye on each side: a dark bead standing a hair proud of the head. half: how wide the head is there. ring: colour round it. */
  eyes(x: number, y: number, half: number, size: number, ring?: V) { for (const s of [-1, 1]) for (const [k, c, o] of [[size * 1.7, ring, 0], [size, BLACK, 0.0008]] as const) if (c) { const z = s * (half * 0.93 + o), n: V = [0.2, 0.3, s]; for (let i = 0; i < 4; i++) { const p = (a: number): V => [x + Math.cos(a) * k, y + Math.sin(a) * k, z]; const a = i * Math.PI / 2; this.put([[x, y, z + s * 0.001], p(a), p(a + Math.PI / 4), p(a + Math.PI / 2)], [n, n, n, n], [c, c, c, c], [0, 0]) } } return this }
  /** Both wings. half: metres from shoulder to tip. chord: metres front to back at each step out, and how far its front edge is set back. paint(t, u): colour out along the wing and from front to back. */
  wings(half: number, x: number, y: number, chord: (t: number) => [number, number], paint: (t: number, u: number) => V) {
    const NS = 9, NC = 3; for (const s of [-1, 1]) for (const d of [1, -1]) for (let i = 0; i < NS; i++) for (let j = 0; j < NC; j++) { const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => { const t = a / NS, u = b / NC, [c, back] = chord(t); return { p: [x - back - c * u, y + Math.sin(Math.PI * Math.min(u * 1.4, 1)) * c * 0.07, s * t * half] as V, n: [0.25 - u * 0.5, d, 0] as V, puff: b > 0 && b < NC && a < NS ? d : 0, c: paint(Math.min(t + 0.5 / NS, 1), (j + 0.5) / NC) } }); this.put(q.map(v => v.p), q.map(v => v.n), q.map(v => v.c), [s, half * 0.45], q.map(v => v.puff)) } return this
  }
  geometry(most: number) {
    const g = new THREE.InstancedBufferGeometry(); for (const [k, d, n] of [['position', this.pos, 3], ['normal', this.nor, 3], ['paint', this.col, 3], ['part', this.part, 3]] as const) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(d), n))
    for (const k of ['spot', 'pose', 'more']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a) } g.instanceCount = 0; return g
  }
}
const BLACK: V = [0.012, 0.013, 0.016], WHITE: V = [0.68, 0.68, 0.66], PALE: V = [0.33, 0.35, 0.37], UP: V = [0, 1, 0], SIDE: V = [0, 0, 1], taper = (root: number, tip: number, back: number, round = 1.6) => (t: number): [number, number] => [(root + (tip - root) * t) * Math.sqrt(Math.max(1 - (t * 0.985) ** (round * 5), 0.02)), back * t ** 1.5]
/** Each kind in the air, and those that swim, on the water. */
function shapeOf(kind: BirdKind, sits: boolean): Form {
  const f = new Form(); switch (kind) {
    case 'cormorant': { const FACE: V = [0.5, 0.28, 0.05], BILL: V = [0.2, 0.19, 0.17]
      if (sits) return f.eyes(0.238, 0.318, 0.024, 0.005).tube([[-0.24, 0, 0.02, 0.015, BLACK, BLACK], [-0.17, 0.015, 0.075, 0.05, BLACK, BLACK], [0, 0.02, 0.1, 0.075, BLACK, WHITE], [0.13, 0.02, 0.085, 0.07, BLACK, WHITE], [0.2, 0.05, 0.045, 0.05, BLACK, WHITE], [0.215, 0.13, 0.027, 0.03, BLACK, WHITE], [0.2, 0.21, 0.023, 0.025, BLACK, WHITE], [0.205, 0.275, 0.022, 0.024, BLACK, WHITE], [0.232, 0.312, 0.024, 0.027, BLACK, WHITE], [0.268, 0.322, 0.02, 0.02, BLACK, FACE], [0.283, 0.324, 0.009, 0.01, BILL, FACE], [0.345, 0.335, 0.006, 0.006, BILL, BILL], [0.352, 0.328, 0.002, 0.004, BILL, BILL]]).sheet([[-0.2, 0.03, -0.04], [-0.2, 0.03, 0.04], [-0.37, 0.0, 0.05], [-0.37, 0.0, -0.05]], UP, BLACK)
      f.eyes(0.352, 0.038, 0.025, 0.005).tube([[-0.24, 0, 0.02, 0.02, BLACK, BLACK], [-0.14, 0, 0.065, 0.06, BLACK, BLACK], [0, 0, 0.08, 0.075, BLACK, WHITE], [0.12, 0.005, 0.06, 0.06, BLACK, WHITE], [0.2, 0.0, 0.032, 0.035, BLACK, WHITE], [0.28, 0.012, 0.024, 0.026, BLACK, WHITE], [0.345, 0.03, 0.025, 0.028, BLACK, WHITE], [0.38, 0.032, 0.016, 0.017, BLACK, FACE], [0.44, 0.034, 0.006, 0.007, BILL, BILL], [0.45, 0.028, 0.002, 0.003, BILL, BILL]]).sheet([[-0.2, 0.005, -0.03], [-0.2, 0.005, 0.03], [-0.4, 0, 0.055], [-0.4, 0, -0.055]], UP, BLACK)
      return f.wings(0.62, 0.11, 0.035, taper(0.19, 0.11, 0.12), () => BLACK) }
    case 'pelican': { const BILL: V = [0.62, 0.36, 0.29], POUCH: V = [0.6, 0.33, 0.22], DARK: V = [0.02, 0.02, 0.022]
      if (sits) return f.eyes(0.395, 0.635, 0.054, 0.011, [0.6, 0.42, 0.08]).tube([[-0.5, 0.1, 0.03, 0.02, DARK, WHITE], [-0.38, 0.1, 0.15, 0.1, DARK, WHITE], [-0.1, 0.1, 0.22, 0.17, DARK, WHITE], [0.2, 0.09, 0.19, 0.16, WHITE, WHITE], [0.34, 0.14, 0.1, 0.11, WHITE, WHITE], [0.4, 0.26, 0.055, 0.06, WHITE, WHITE], [0.36, 0.42, 0.045, 0.048, WHITE, WHITE], [0.34, 0.54, 0.045, 0.048, WHITE, WHITE], [0.38, 0.62, 0.055, 0.06, WHITE, WHITE], [0.45, 0.625, 0.045, 0.045, WHITE, BILL]]).tube([[0.46, 0.61, 0.028, 0.03, BILL, POUCH], [0.58, 0.55, 0.026, 0.045, BILL, POUCH], [0.74, 0.47, 0.024, 0.03, BILL, POUCH], [0.88, 0.41, 0.018, 0.009, BILL, POUCH]], 8)
      f.eyes(0.45, 0.145, 0.055, 0.011, [0.6, 0.42, 0.08]).tube([[-0.5, 0, 0.03, 0.02, DARK, WHITE], [-0.36, 0, 0.1, 0.07, DARK, WHITE], [-0.05, 0, 0.145, 0.115, WHITE, WHITE], [0.2, 0.01, 0.115, 0.1, WHITE, WHITE], [0.32, 0.05, 0.065, 0.08, WHITE, WHITE], [0.41, 0.12, 0.055, 0.06, WHITE, WHITE], [0.52, 0.13, 0.045, 0.045, WHITE, BILL]]).tube([[0.53, 0.115, 0.028, 0.03, BILL, POUCH], [0.66, 0.075, 0.026, 0.05, BILL, POUCH], [0.82, 0.035, 0.024, 0.03, BILL, POUCH], [0.95, 0.01, 0.018, 0.009, BILL, POUCH]], 8).sheet([[-0.4, 0.02, -0.08], [-0.4, 0.02, 0.08], [-0.6, 0.0, 0.1], [-0.6, 0.0, -0.1]], UP, DARK)
      return f.wings(1.2, 0.2, 0.07, taper(0.4, 0.24, 0.14, 2.2), (t, u) => t > 0.52 || u > 0.66 ? DARK : WHITE) }
    case 'gull': { const RED: V = [0.5, 0.06, 0.02]
      if (sits) return f.eyes(0.153, 0.147, 0.029, 0.004, [0.5, 0.06, 0.02]).tube([[-0.24, 0.05, 0.012, 0.012, BLACK, WHITE], [-0.15, 0.045, 0.045, 0.032, PALE, WHITE], [0, 0.04, 0.07, 0.058, PALE, WHITE], [0.09, 0.045, 0.055, 0.052, PALE, WHITE], [0.125, 0.085, 0.034, 0.038, WHITE, WHITE], [0.14, 0.13, 0.03, 0.033, WHITE, WHITE], [0.17, 0.142, 0.021, 0.021, WHITE, WHITE], [0.185, 0.14, 0.007, 0.009, RED, RED], [0.215, 0.134, 0.003, 0.003, RED, RED]])
      f.eyes(0.168, 0.02, 0.026, 0.004, [0.5, 0.06, 0.02]).tube([[-0.14, 0, 0.02, 0.015, WHITE, WHITE], [-0.06, 0, 0.045, 0.04, PALE, WHITE], [0.03, 0, 0.055, 0.052, PALE, WHITE], [0.11, 0.006, 0.036, 0.038, WHITE, WHITE], [0.155, 0.012, 0.03, 0.032, WHITE, WHITE], [0.185, 0.01, 0.018, 0.018, WHITE, WHITE], [0.195, 0.008, 0.006, 0.008, RED, RED], [0.225, 0.004, 0.003, 0.003, RED, RED]]).sheet([[-0.1, 0.004, -0.02], [-0.1, 0.004, 0.02], [-0.22, 0, 0.05], [-0.22, 0, -0.05]], UP, WHITE)
      return f.wings(0.47, 0.08, 0.02, taper(0.14, 0.065, 0.11, 1.4), t => t > 0.84 ? BLACK : t > 0.7 ? WHITE : PALE) }
    case 'tern': { const YELLOW: V = [0.6, 0.42, 0.05]
      f.tube([[-0.13, 0, 0.012, 0.01, PALE, WHITE], [-0.06, 0, 0.034, 0.03, PALE, WHITE], [0.03, 0, 0.043, 0.042, PALE, WHITE], [0.1, 0.004, 0.032, 0.034, WHITE, WHITE], [0.145, 0.008, 0.028, 0.03, BLACK, WHITE], [0.178, 0.006, 0.016, 0.017, BLACK, WHITE], [0.185, 0.004, 0.006, 0.008, YELLOW, YELLOW], [0.245, -0.006, 0.002, 0.002, YELLOW, YELLOW]]); for (const s of [-1, 1]) f.sheet([[-0.1, 0.002, 0], [-0.1, 0.002, s * 0.02], [-0.25, 0, s * 0.055], [-0.16, 0, s * 0.012]], UP, PALE)
      return f.wings(0.53, 0.07, 0.016, taper(0.105, 0.03, 0.15, 1.8), t => t > 0.85 ? [0.14, 0.15, 0.16] : PALE) }
    default: { const BLUE: V = [0.012, 0.022, 0.06], RUST: V = [0.3, 0.09, 0.03], BUFF: V = [0.45, 0.4, 0.34]
      f.tube([[-0.05, 0, 0.005, 0.004, BLUE, BUFF], [-0.02, 0, 0.014, 0.012, BLUE, BUFF], [0.018, 0, 0.017, 0.016, BLUE, BUFF], [0.045, 0.002, 0.014, 0.014, BLUE, RUST], [0.06, 0.002, 0.008, 0.008, RUST, RUST], [0.069, 0.001, 0.002, 0.002, BLACK, BLACK]], 8); for (const s of [-1, 1]) f.sheet([[-0.035, 0.001, 0], [-0.035, 0.001, s * 0.008], [-0.1, 0, s * 0.024], [-0.062, 0, s * 0.005]], UP, BLUE)
      return f.wings(0.145, 0.035, 0.007, taper(0.045, 0.012, 0.055, 1.6), () => BLUE) }
  }
}
/** A mullet a metre long, to be scaled: blunt head, silver sides, forked tail. */
function fishShape(): Form {
  const BACK: V = [0.07, 0.09, 0.08], SILVER: V = [0.5, 0.53, 0.53]; const f = new Form().eyes(0.4, 0.025, 0.06, 0.013, [0.5, 0.42, 0.15]).tube([[-0.38, 0, 0.012, 0.035, BACK, SILVER], [-0.25, 0, 0.04, 0.065, BACK, SILVER], [-0.05, 0, 0.075, 0.105, BACK, SILVER], [0.17, 0, 0.085, 0.115, BACK, SILVER], [0.33, 0.005, 0.075, 0.09, BACK, SILVER], [0.43, 0.01, 0.055, 0.055, BACK, SILVER], [0.48, 0.008, 0.02, 0.02, BACK, SILVER]], 12), FIN: V = [0.3, 0.33, 0.29]
  for (const s of [-1, 1]) f.sheet([[-0.36, 0, 0], [-0.36, s * 0.045, 0], [-0.6, s * 0.17, 0], [-0.46, s * 0.012, 0]], SIDE, FIN); f.sheet([[0.05, 0.1, 0], [-0.06, 0.09, 0], [-0.08, 0.13, 0], [0.02, 0.2, 0]], SIDE, FIN); f.sheet([[-0.14, 0.08, 0], [-0.24, 0.06, 0], [-0.26, 0.1, 0], [-0.17, 0.15, 0]], SIDE, FIN); f.sheet([[-0.12, -0.08, 0], [-0.24, -0.06, 0], [-0.26, -0.11, 0], [-0.15, -0.16, 0]], SIDE, FIN); return f
}
/** The fish that take a bait, a metre long. h, w: half height and half width at eight places from tail to nose, for the build of each kind. */
export const CATCH = ['flathead', 'bream', 'whiting', 'diver', 'tailor', 'snapper', 'sweetlip', 'mackerel'] as const
function catchShape(kind: string): Form {
  const X = [-0.4, -0.31, -0.18, 0, 0.17, 0.3, 0.41, 0.49], slim = [0.02, 0.03, 0.058, 0.08, 0.085, 0.073, 0.047, 0.012], deep = [0.04, 0.052, 0.115, 0.178, 0.19, 0.155, 0.09, 0.02], SILVER: V = [0.48, 0.5, 0.5]
  const L: Record<string, { h: number[]; w: number[]; back: V; belly: V; fin: V; fork: number; eye: number }> = {
    flathead: { h: [0.018, 0.024, 0.04, 0.052, 0.055, 0.046, 0.032, 0.012], w: [0.015, 0.03, 0.055, 0.075, 0.092, 0.105, 0.085, 0.03], back: [0.16, 0.12, 0.07], belly: [0.55, 0.52, 0.45], fin: [0.2, 0.17, 0.11], fork: 0.02, eye: 0.034 },
    bream: { h: deep, w: [0.014, 0.022, 0.045, 0.068, 0.075, 0.068, 0.045, 0.012], back: [0.17, 0.18, 0.13], belly: SILVER, fin: [0.5, 0.38, 0.06], fork: 0.09, eye: 0.03 }, whiting: { h: slim, w: slim.map(v => v * 0.8), back: [0.3, 0.27, 0.18], belly: [0.56, 0.56, 0.52], fin: [0.48, 0.4, 0.15], fork: 0.06, eye: 0.025 },
    diver: { h: slim.map(v => v * 1.08), w: slim.map(v => v * 0.8), back: [0.22, 0.19, 0.12], belly: [0.55, 0.55, 0.51], fin: [0.4, 0.36, 0.24], fork: 0.06, eye: 0.028 }, tailor: { h: [0.026, 0.034, 0.08, 0.112, 0.114, 0.1, 0.066, 0.02], w: [0.012, 0.022, 0.045, 0.062, 0.066, 0.06, 0.04, 0.012], back: [0.05, 0.12, 0.12], belly: SILVER, fin: [0.18, 0.24, 0.2], fork: 0.12, eye: 0.022 },
    snapper: { h: [0.036, 0.048, 0.105, 0.17, 0.195, 0.182, 0.115, 0.022], w: [0.014, 0.022, 0.05, 0.075, 0.084, 0.078, 0.052, 0.014], back: [0.42, 0.13, 0.1], belly: [0.55, 0.42, 0.4], fin: [0.45, 0.17, 0.12], fork: 0.11, eye: 0.027 }, sweetlip: { h: deep.map(v => v * 0.98), w: [0.014, 0.022, 0.046, 0.068, 0.076, 0.07, 0.046, 0.014], back: [0.24, 0.18, 0.07], belly: [0.48, 0.43, 0.32], fin: [0.38, 0.24, 0.1], fork: 0.05, eye: 0.03 },
    mackerel: { h: [0.014, 0.024, 0.06, 0.084, 0.088, 0.076, 0.05, 0.012], w: [0.012, 0.018, 0.038, 0.054, 0.058, 0.052, 0.035, 0.01], back: [0.05, 0.1, 0.13], belly: SILVER, fin: [0.08, 0.1, 0.11], fork: 0.17, eye: 0.018 } }
  const k = L[kind], at = (x: number, a: number[]) => { let i = 0; while (i < 6 && X[i + 1] < x) i++; const t = Math.min(Math.max((x - X[i]) / (X[i + 1] - X[i]), 0), 1); return a[i] + (a[i + 1] - a[i]) * t }, f = new Form()
  f.eyes(0.385, kind === 'flathead' ? 0.026 : at(0.385, k.h) * 0.3, at(0.385, k.w) * (kind === 'flathead' ? 0.7 : 0.97), k.eye * 0.55, [0.55, 0.46, 0.16]).tube(X.map((x, i) => [x, kind === 'snapper' ? 0.012 * Math.exp(-(((x - 0.27) / 0.12) ** 2)) : 0, k.w[i], k.h[i], k.back, k.belly] as [number, number, number, number, V, V]), 14)
  const top = (x: number) => at(x, k.h) * 0.97, tail = k.h[0], span = 0.13 + k.fork * 0.55; for (const s of [-1, 1]) f.sheet([[-0.39, 0, 0], [-0.39, s * tail, 0], [-0.5 - k.fork * 0.55, s * span, 0], [-0.5 + k.fork * 0.12, s * 0.012, 0]], SIDE, k.fin)
  // Along the back a spiny fin and a soft one, below it one more, and one at each side behind the gills.
  const run = (a: number, b: number, up: number, s: number) => { const n = 5; for (let i = 0; i < n; i++) { const x = (j: number) => a + (b - a) * j / n, tall = (j: number) => up * Math.sin(Math.PI * Math.min((j / n) * 0.72 + 0.24, 1)) ** 0.8; f.sheet([[x(i), s * top(x(i)), 0], [x(i + 1), s * top(x(i + 1)), 0], [x(i + 1) - 0.03, s * (top(x(i + 1)) + tall(i + 1)), 0], [x(i) - 0.03, s * (top(x(i)) + tall(i)), 0]], SIDE, k.fin) } }
  run(0.21, -0.02, k.h[3] > 0.15 ? 0.075 : 0.06, 1); run(-0.05, -0.29, 0.045, 1); run(-0.08, -0.27, 0.04, -1); for (const s of [-1, 1]) f.sheet([[0.2, -0.02, s * at(0.2, k.w)], [0.18, -0.05, s * at(0.18, k.w)], [0.04, -0.075, s * (at(0.08, k.w) + 0.035)], [0.06, -0.02, s * (at(0.08, k.w) + 0.03)]], SIDE, k.fin)
  // Bars or spots where the kind has them: small patches laid on the skin.
  const patch = (x: number, y: number, a: number, b: number, c: V) => { for (const s of [-1, 1]) { const z = (u: number, v: number) => s * (at(u, k.w) * Math.sqrt(Math.max(1 - (v / at(u, k.h)) ** 2, 0)) + 0.0025), P = (u: number, v: number): V => [u, v, z(u, v)], n: V = [0, y / at(x, k.h) * 0.6, s]; f.sheet([P(x - a, y), P(x, y - b), P(x + a, y), P(x, y + b)], n, c) } }
  if (kind === 'mackerel') for (let i = 0; i < 9; i++) for (const j of [0, 1]) patch(-0.24 + i * 0.062 + j * 0.03, 0.022 - j * 0.03, 0.013, 0.012, [0.16, 0.2, 0.21]); if (kind === 'diver') for (let i = 0; i < 7; i++) patch(-0.22 + i * 0.075, 0.03, 0.01, 0.035, [0.14, 0.11, 0.07]); if (kind === 'snapper') for (let i = 0; i < 11; i++) patch(-0.14 + (i * 0.137) % 0.36, 0.1 - (i % 4) * 0.026, 0.006, 0.006, [0.1, 0.3, 0.6]); if (kind === 'sweetlip') for (let i = 0; i < 7; i++) patch(-0.2 + i * 0.07, 0.03, 0.012, at(-0.2 + i * 0.07, k.h) * 0.6, [0.13, 0.09, 0.04]); if (kind === 'flathead') for (let i = 0; i < 12; i++) patch(-0.3 + i * 0.05, 0.012 + (i % 3) * 0.008, 0.012, 0.008, [0.08, 0.06, 0.035]); return f
}
/** A fish on the line. hangs: out of the water, so the waves do not lift it. */
export interface Shown { kind: string; x: number; y: number; z: number; aim: number; roll: number; pitch: number; long: number; hangs: boolean }
const MOST = 48
export class LifeView {
  group = new THREE.Group(); /** Birds and fish without the drops, for the mirror. */ bodies = new THREE.Group(); near = false; private rings: Rings; private parts = new Map<string, THREE.InstancedBufferGeometry>(); private dropGeo = new THREE.InstancedBufferGeometry(); private dropMesh: THREE.Mesh; private thin: N = uniform(0.001); private counts = new Map<string, number>()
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
    const col = varying(attribute('paint', 'vec3')) as N, view = normalize(positionWorld.sub(cameraPosition)) as N, n = normalize(varying(spin(n1)) as N) as N, face = select(dot(view, n).greaterThan(0), n.negate(), n) as N, thin = varying(wing) as N
    // Light comes through spread feathers from behind.
    let lit = litBy(col, face, float(1)).add(sunHere.mul(max(dot(face, U.sun).negate(), 0)).mul(col).mul(thin).mul(0.35 / Math.PI)) as N
    if (wet) { const r = reflect(view, face) as N, F = float(0.05).add(float(0.95).mul(dot(view, face).abs().oneMinus().pow(5))).add(col.g.mul(0.35)) as N, half = normalize((U.sun as N).sub(view)) as N; lit = lit.mul(F.oneMinus()).add(skyNow(normalize(vec3(r.x, r.y.abs().max(0.03), r.z)), float(3)).mul(F)).add(sunHere.mul(dot(face, half).max(0).pow(90)).mul(F).mul(5)) }        // wet scales flash in the sun or the moon
    m.outputNode = finish(h)(lit) as N; return m
  }
  place(l: Life, x: number, z: number, ox: number, oz: number, time: number, fov: number, tall: number, on: boolean, shown: Shown | null = null) {
    this.rings.set(l, x, z, time, on); this.group.visible = on; this.near = false; if (!on) return; this.group.position.set(x - ox, 0, z - oz); this.thin.value = Math.tan(fov * Math.PI / 360) / tall * 1.1; this.counts.clear()
    const put = (k: string, px: number, py: number, pz: number, aim: number, bank: number, pitch: number, a: number, b: number, size: number, fold: number, hangs = 0) => { const g = this.parts.get(k)!, i = this.counts.get(k) ?? 0; if (i >= MOST) return; this.counts.set(k, i + 1); (g.getAttribute('spot') as THREE.InstancedBufferAttribute).setXYZW(i, px, py, pz, aim); (g.getAttribute('pose') as THREE.InstancedBufferAttribute).setXYZW(i, bank, pitch, a, b); (g.getAttribute('more') as THREE.InstancedBufferAttribute).setXYZW(i, size, fold, hangs, 0) }
    for (const b of l.birds) {
      if (b.doing === 'under') continue; const dx = b.x - x, dz = b.z - z; if (dx * dx + dz * dz < 160 * 160 && b.y < 25) this.near = true; const swims = b.doing === 'sit' || b.doing === 'hop', swing = WAYS[b.kind].swing * b.beating, up = b.kind === 'gull' || b.kind === 'tern' ? 0.16 : 0.06, bend = b.kind === 'gull' || b.kind === 'tern' ? -0.3 : -0.08, s = Math.sin(b.phase)
      put(swims ? `${b.kind} afloat` : b.kind, dx, b.y - (swims ? 0 : s * swing * 0.03), dz, b.aim, b.bank, b.pitch, s * swing + up + 0.08 * b.beating, Math.sin(b.phase - 1.1) * swing * 0.9 + bend, b.size, b.fold)
    }
    for (const f of l.fish) put('fish', f.x - x, f.y, f.z - z, f.aim, f.roll, Math.atan2(f.vy, Math.hypot(f.vx, f.vz)), 0, 0, f.long, 0); if (l.fish.length || shown) this.near = true; if (shown) put(shown.kind, shown.x - x, shown.y, shown.z - z, shown.aim, shown.roll, shown.pitch, 0, 0, shown.long, 0, +shown.hangs)
    for (const [k, g] of this.parts) { g.instanceCount = this.counts.get(k) ?? 0; if (g.instanceCount) for (const a of ['spot', 'pose', 'more']) g.getAttribute(a).needsUpdate = true }
    const d = this.dropGeo.getAttribute('spot') as THREE.InstancedBufferAttribute; l.drops.forEach((q, i) => d.setXYZW(i, q.x - x, q.y, q.z - z, q.size)); this.dropGeo.instanceCount = l.drops.length; this.dropMesh.visible = l.drops.length > 0; d.needsUpdate = true; for (const m of this.bodies.children) m.visible = ((m as THREE.Mesh).geometry as THREE.InstancedBufferGeometry).instanceCount as number > 0
  }
}
