// Draws the foreshore set down in src/sim/foreshore.ts: flats with balconies, rows of shops, the jetty's shelter and entrance, the lagoon and the memorials.
import * as THREE from 'three/webgpu'
import { FLATS, HALLS, LAGOON, LANE, ROWS, type Flats, type Look, type P2 } from '../sim/foreshore.ts'
import { tight, WHITE, STEEL, type Shape, type V } from './harbour.ts'
const chance = (a: number, b = 0) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v) }
const pick = <T,>(l: T[], r: number) => l[Math.min(Math.floor(r * l.length), l.length - 1)]
type Ground = (x: number, z: number) => number
/** wide, tall: spacing of windows. glassy: share of glass; 1 to 1.5 glass doors to the floor, 2 shopfront, 3 a balustrade of glass. */
type Face = [wide: number, tall: number, glassy: number]
const PLAIN: Face = [4, 3, 0], RAIL: Face = [4, 3, 3], SHOP: Face = [2.4, 3, 2]
const ROOF: V = [0.56, 0.56, 0.54], GREY: V = [0.3, 0.3, 0.29]
/** Corners for the town's own paint. `fine` parts are left out from afar. Points are metres on the map. */
class Walls {
  main = this.empty(); small = this.empty(); fine = false; seed = 0.3; private cx: number; private cz: number
  constructor(cx: number, cz: number) { this.cx = cx; this.cz = cz }
  private empty() { return { pos: [] as number[], nor: [] as number[], dye: [] as number[], uv: [] as number[], grid: [] as number[] } }
  private tri(a: V, b: V, c: V, n: V, d: number[], t: number[], f: Face) { const o = this.fine ? this.small : this.main; for (const p of [a, b, c]) o.pos.push(p[0] - this.cx, p[1], p[2] - this.cz); o.uv.push(...t); for (let i = 0; i < 3; i++) { o.nor.push(...n); o.dye.push(...d); o.grid.push(...f, 0) } }
  quad(a: V, b: V, c: V, d: V, paint: V, face: Face = PLAIN, t = [0, -1, 0, -1, 0, -1, 0, -1]) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, w = n.map(k => k / l) as V, y = [tight(...paint), 0, this.seed, 0]
    this.tri(a, b, c, w, y, [t[0], t[1], t[2], t[3], t[4], t[5]], face); this.tri(a, c, d, w, y, [t[0], t[1], t[4], t[5], t[6], t[7]], face)
  }
  /** An upright wall from a to b. foot: the floor that windows are counted from. */
  wall(a: P2, b: P2, y0: number, y1: number, paint: V, face: Face = PLAIN, foot = y0) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.03) return; const f: Face = face[2] ? [l / Math.max(Math.round(l / face[0]), 1), face[1], face[2]] : face, o = face[2] ? 0 : -1e4; this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], paint, f, [0, y0 - foot + o, l, y0 - foot + o, l, y1 - foot + o, 0, y1 - foot + o]) }
  ring(p: P2[], y0: number, y1: number, paint: V, face?: Face, foot?: number) { p.forEach((a, i) => this.wall(a, p[(i + 1) % p.length], y0, y1, paint, face, foot)) }
  lid(p: P2[], y: number, paint: V, metal = 0) { const d = [tight(...paint), 1, this.seed, metal]; for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(p.map(a => new THREE.Vector2(...a)), [])) this.tri([p[i][0], y, p[i][1]], [p[j][0], y, p[j][1]], [p[k][0], y, p[k][1]], [0, 1, 0], d, [p[i][0], 0, p[j][0], 0, p[k][0], 0], [9, 9, 0]) }
  slab(p: P2[], y0: number, y1: number, edge: V, top: V = edge, metal = 0) { this.ring(p, y0, y1, edge); this.lid(p, y1, top, metal); this.lid(p, y0, edge) }
  /** along: metres each way from the middle along (ux, uz); wide: across it. */
  box(x: number, z: number, ux: number, uz: number, along: number, wide: number, y0: number, y1: number, paint: V, top = paint) { const c = (a: number, b: number): P2 => [x + ux * a - uz * b, z + uz * a + ux * b], p = [c(-along, -wide), c(along, -wide), c(along, wide), c(-along, wide)]; this.slab(p, y0, y1, paint, top) }
  geometry() { const main = this.main.pos.length / 3, q = new THREE.BufferGeometry(); for (const [k, n] of [['pos', 3], ['nor', 3], ['dye', 4], ['uv', 2], ['grid', 4]] as const) { const d = new Float32Array(this.main[k].length + this.small[k].length); d.set(this.main[k]); d.set(this.small[k], this.main[k].length); q.setAttribute({ pos: 'position', nor: 'normal', dye: 'dye', uv: 'uv', grid: 'grid' }[k], new THREE.BufferAttribute(d, n)) } return { q, main } }
}
const area = (p: P2[]) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0)
const outward = (a: P2, b: P2): P2 => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l] }
/** The outline moved out (or in, below 0) by d metres. */
const grow = (p: P2[], d: number): P2[] => p.map((a, i) => { const m = outward(p[(i + p.length - 1) % p.length], a), n = outward(a, p[(i + 1) % p.length]), k = Math.max(1 + m[0] * n[0] + m[1] * n[1], 0.5); return [a[0] + (m[0] + n[0]) / k * d, a[1] + (m[1] + n[1]) / k * d] })
interface Style { wall: V; two: V; rail: 'glass' | 'solid'; top: V; all?: boolean }
const STYLE: Record<Look, Style> = {
  cream: { wall: [0.62, 0.54, 0.4], two: [0.68, 0.64, 0.55], rail: 'solid', top: ROOF }, white: { wall: [0.72, 0.72, 0.7], two: [0.5, 0.51, 0.52], rail: 'solid', top: ROOF }, sand: { wall: [0.6, 0.53, 0.43], two: [0.7, 0.69, 0.66], rail: 'glass', top: ROOF },
  grey: { wall: [0.62, 0.63, 0.64], two: [0.16, 0.18, 0.21], rail: 'glass', top: ROOF }, aqua: { wall: [0.68, 0.7, 0.7], two: [0.2, 0.5, 0.56], rail: 'glass', top: ROOF }, curve: { wall: [0.74, 0.74, 0.73], two: [0.6, 0.62, 0.63], rail: 'glass', top: [0.62, 0.62, 0.61], all: true }, solar: { wall: [0.72, 0.71, 0.69], two: [0.42, 0.43, 0.44], rail: 'glass', top: [0.05, 0.055, 0.07] },
  copper: { wall: [0.64, 0.59, 0.49], two: [0.46, 0.2, 0.11], rail: 'glass', top: GREY }, komo: { wall: [0.66, 0.61, 0.51], two: [0.13, 0.085, 0.06], rail: 'glass', top: GREY }, timber: { wall: [0.73, 0.73, 0.71], two: [0.42, 0.24, 0.12], rail: 'glass', top: ROOF }, wedge: { wall: [0.7, 0.69, 0.66], two: [0.2, 0.2, 0.21], rail: 'solid', top: ROOF }, mirada: { wall: [0.7, 0.69, 0.66], two: [0.36, 0.29, 0.22], rail: 'glass', top: ROOF, all: true },
}
function tower(w: Walls, f: Flats, ground: Ground) {
  const p = area(f.p) < 0 ? [...f.p].reverse() : f.p, s = STYLE[f.look], high = 3.05, r = (n: number) => chance(f.p[0][0] * 0.37 + f.p[0][1] * 0.11, n), at = p.map(a => ground(...a)), low = Math.min(...at), foot = Math.max(...at) * 0.6 + low * 0.4, base = foot + (f.storeys > 9 ? 5 : 3.6), top = base + (f.storeys - 1) * high, komo = f.look === 'komo' || f.look === 'copper'; w.seed = r(1) * 6 + 0.2
  w.ring(p, low - 0.6, base, s.two, [3.6, 4, 2], foot); if (komo) for (const [i, a] of p.entries()) { const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = outward(a, b); for (let d = 2; d < l; d += 6) { const t = d / l; w.box(a[0] + (b[0] - a[0]) * t + n[0] * 1.6, a[1] + (b[1] - a[1]) * t + n[1] * 1.6, n[0], n[1], 1.6, 0.6, foot - 1, base, s.wall) } }
  // A flat roof reaches out over the walls, as on most of the photographed ones, with the lifts and plant above it.
  const lip = grow(p, komo ? 1.6 : 0.9); w.slab(lip, top, top + 0.35, s.two, s.top); const mid = p.reduce((c, a) => [c[0] + a[0] / p.length, c[1] + a[1] / p.length] as P2, [0, 0] as P2), long = p.map((a, i) => [a, p[(i + 1) % p.length]] as const).sort((a, b) => Math.hypot(b[1][0] - b[0][0], b[1][1] - b[0][1]) - Math.hypot(a[1][0] - a[0][0], a[1][1] - a[0][1]))[0], L = Math.hypot(long[1][0] - long[0][0], long[1][1] - long[0][1]), ux = (long[1][0] - long[0][0]) / L, uz = (long[1][1] - long[0][1]) / L
  w.box(mid[0], mid[1], ux, uz, Math.min(L * 0.2, 6), 2.6, top + 0.35, top + 3, s.wall, GREY); w.fine = true; w.box(mid[0] + ux * L * 0.3, mid[1] + uz * L * 0.3, ux, uz, 1.6, 1.3, top + 0.35, top + 1.7, GREY); w.box(mid[0] - ux * L * 0.28, mid[1] - uz * L * 0.28, ux, uz, 2.2, 1, top + 0.35, top + 1.4, [0.5, 0.5, 0.5]); w.fine = false
  let run = 0; p.forEach((a, i) => {
    const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = outward(a, b), sea = n[0] > 0.35 || s.all || (n[1] < -0.8 && r(5) < 0.5), bays = Math.max(Math.round(l / (sea ? 6.2 : 7.5)), 1); if (l < 0.05) return
    const at = (t: number, out = 0): P2 => [a[0] + (b[0] - a[0]) * t + n[0] * out, a[1] + (b[1] - a[1]) * t + n[1] * out]
    if (f.look === 'copper' && (n[1] < -0.8 || n[0] < -0.8)) { const t = n[1] < -0.8 ? 1 : 0.35, from = n[1] < -0.8 ? 0 : 0; w.wall(at(from), at(t), base, top, s.two); w.fine = true; for (let y = base; y < top - 1; y += 3.05) for (let k = 0; k < l * t / 3; k++) if (chance(k + y, i) < 0.45) w.wall(at(k * 3 / l, 0.05), at(Math.min((k + 1) * 3 / l, t), 0.05), y, Math.min(y + 3.05, top), [0.56, 0.27, 0.16]); w.fine = false; if (t < 1) w.wall(at(t), at(1), base, top, s.wall, [3.4, high, 0.62], base); return }
    for (let k = 0; k < bays; k++, run++) {
      const t0 = k / bays, t1 = (k + 1) / bays, wide = l / bays, open = l > 3.4 && (sea ? !(bays > 2 && run % 4 === 3) : run % 5 === 2 && !komo), A = at(t0), B = at(t1)
      if (!open) { const dark = !sea && run % 4 === 1; w.wall(A, B, base, top, dark ? s.two : s.wall, [dark ? 1.9 : 2.7, high, l < 3.4 ? 0 : dark ? 0.85 : 0.4], base); continue }
      w.wall(A, B, base, top, s.wall, [Math.min(wide / 2, 2.6), high, 1.3], base); const d = s.all ? 2.1 : 1.7, C = at(t0, d), D = at(t1, d); w.fine = true
      for (let j = 0; j < f.storeys - 1; j++) { const y = base + j * high; w.slab([A, B, D, C], y - 0.22, y, s.wall, GREY); const glass = s.rail === 'glass' || (j + run) % 3 === 0, paint: V = glass ? [0.34, 0.42, 0.43] : s.wall; for (const [q, e] of s.all ? [[C, D]] : [[C, D], [A, C], [D, B]]) { w.wall(q, e, y, y + 1.02, paint, glass ? RAIL : PLAIN) } }
      w.fine = false; if (!s.all) { w.wall(A, C, base, top, s.wall); if (run % 2) w.wall(at(t0 + 0.35 / l, d), at(t0, d), base, top, s.two) }
      if (s.all && k % 2 === 0) w.wall(A, at(t0, d * 0.8), base, top, s.two)
    }
  })
  if (f.look === 'solar') { w.fine = true; for (const k of [-0.25, 0.2]) w.box(mid[0] - uz * k * 14, mid[1] + ux * k * 14, ux, uz, L * 0.38, 1.7, top + 0.5, top + 0.62, [0.03, 0.035, 0.05]); w.fine = false }
}
const SHOPS: V[] = [[0.68, 0.66, 0.6], [0.72, 0.72, 0.7], [0.6, 0.52, 0.4], [0.55, 0.38, 0.27], [0.5, 0.58, 0.62], [0.66, 0.6, 0.5], [0.42, 0.44, 0.45], [0.3, 0.17, 0.11], [0.62, 0.55, 0.36], [0.56, 0.62, 0.58], [0.7, 0.68, 0.64]]
const SIGNS: V[] = [[0.05, 0.18, 0.42], [0.55, 0.07, 0.05], [0.03, 0.03, 0.035], [0.62, 0.42, 0.05], [0.04, 0.3, 0.32], [0.7, 0.7, 0.68], [0.1, 0.32, 0.12], [0.6, 0.2, 0.05]]
function shops(w: Walls, ground: Ground) {
  for (const row of ROWS) for (let i = 0; i + 1 < row.line.length; i++) {
    const A = row.line[i], B = row.line[i + 1], l = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / l, uz = (B[1] - A[1]) / l, n: P2 = [uz, -ux], at = (d: number, out = 0): P2 => [A[0] + ux * d + n[0] * out, A[1] + uz * d + n[1] * out]
    for (let d = 0, k = 0; d < l - 0.5; k++) {
      const r = (q: number) => chance(A[0] * 0.13 + k * 7.7, q + A[1] * 0.01), mz = A[1] + uz * (d + 5), comino = row.name === 'parade 1' && i === 3 - 1 && k === 0, dark = row.name === 'parade 2' && mz > 2947, pub = row.name === 'parade 3' && mz > 3058 && mz < 3090
      let wide = comino ? 22 : dark || pub ? Math.min(l - d, 40) : 6 + r(1) * 8; if (l - d - wide < 5) wide = l - d; const z0 = d, z1 = d + wide; d = z1; w.seed = r(9) * 6 + 0.2
      const floors = comino || dark ? 3 : pub ? 2 : 1 + Math.floor(r(2) ** 1.3 * row.high * 0.999), g = Math.min(ground(...at(z0)), ground(...at(z1))), foot = Math.max(ground(...at(z0)), ground(...at(z1))), deck = foot + 4 + (floors - 1) * 3.5, wall = comino ? [0.4, 0.27, 0.165] as V : dark ? [0.1, 0.11, 0.125] as V : pub ? [0.7, 0.67, 0.58] as V : pick(SHOPS, r(3)), sign = pick(SIGNS, r(4)), para = comino ? 0.7 : 0.5 + r(5) * 1.1, top = deck + para, deep = -row.deep * (0.72 + r(6) * 0.28), F0 = at(z0), F1 = at(z1), B0 = at(z0, deep), B1 = at(z1, deep), rear = deck - (floors > 1 ? 0 : 0.5)
      // Front: glass at the street, a band for signs, rooms above; plain sides and back.
      w.wall(F1, F0, g - 0.5, foot + 0.35, wall); w.wall(F1, F0, foot + 0.35, foot + 2.75, wall, SHOP, foot); w.wall(F1, F0, foot + 2.75, foot + 3.9, wall)
      if (floors > 1) w.wall(F1, F0, foot + 3.9, deck, wall, dark ? [1.6, 3.5, 0.94] : [comino ? 2.75 : 2 + r(7) * 1.6, 3.5, comino ? 0.5 : 0.42 + r(8) * 0.3], foot + 3.9); w.wall(F1, F0, floors > 1 ? deck : foot + 3.9, top, wall)
      w.wall(F0, B0, g - 0.5, top - 0.2, wall); w.wall(B1, F1, g - 0.5, top - 0.2, wall); w.wall(B0, B1, g - 0.5, rear + 0.2, wall, [4, 3.5, floors > 1 ? 0.3 : 0.15], foot); w.quad([F0[0], deck - 0.1, F0[1]], [F1[0], deck - 0.1, F1[1]], [B1[0], rear, B1[1]], [B0[0], rear, B0[1]], pick([ROOF, [0.62, 0.62, 0.6], [0.4, 0.41, 0.4], GREY] as V[], r(10)))
      w.fine = true; const cx = (z0 + z1) / 2
      if (!row.sea) { w.slab([at(z0, 0.02), at(z1, 0.02), at(z1, 2.4), at(z0, 2.4)], foot + 2.85, foot + 3.1, pick([WHITE, sign], r(11)), ROOF); w.fine = false; continue }
      // Awning over the footpath, its edge painted as a sign, and here and there a white canopy over tables by the kerb.
      w.slab([at(z0, 0.02), at(z1, 0.02), at(z1, 3.4), at(z0, 3.4)], foot + 2.9, foot + 3.35, r(12) < 0.55 ? WHITE : sign, ROOF); const mark = wide * 0.36; w.wall(at(cx + mark, 3.46), at(cx - mark, 3.46), foot + 2.95, foot + 3.32, sign); if (r(13) < 0.6 && !comino) w.wall(at(cx + mark, 0.08), at(cx - mark, 0.08), top - para - 0.1, top - para + 0.75, pick(SIGNS, r(14)))
      const shape = r(15); if (comino) { w.box(...at(cx), ux, uz, 5.5, 0.25, top, top + 1.5, wall); for (let j = 1; j < 3; j++) for (const y of [0.55, 2.35]) w.slab([at(z0 + 0.4, 0.02), at(z1 - 0.4, 0.02), at(z1 - 0.4, 0.75), at(z0 + 0.4, 0.75)], foot + 3.9 + (j - 1) * 3.5 + y, foot + 4 + (j - 1) * 3.5 + y + (y > 1 ? 0.12 : 0), [0.13, 0.36, 0.38]) }
      else if (shape < 0.25) w.box(...at(cx), ux, uz, wide * 0.28, 0.2, top - 0.2, top + 0.8, wall); else if (shape < 0.4) for (const e of [z0 + 0.4, z1 - 0.4]) w.box(...at(e), ux, uz, 0.35, 0.25, top - 0.2, top + 0.6, wall); else if (shape < 0.6) w.slab([at(z0, 0.02), at(z1, 0.02), at(z1, 0.3), at(z0, 0.3)], top - 0.22, top + 0.02, WHITE)
      if (floors > 1 && r(16) < 0.35 && !comino && !dark) { w.slab([at(z0 + 0.5, 0.02), at(z1 - 0.5, 0.02), at(z1 - 0.5, 1.9), at(z0 + 0.5, 1.9)], foot + 3.7, foot + 3.9, WHITE); w.wall(at(z1 - 0.5, 1.88), at(z0 + 0.5, 1.88), foot + 3.9, foot + 4.9, [0.34, 0.42, 0.43], RAIL) }
      if (r(17) < 0.42) { const y = foot + 2.7, c = [at(cx - 3, 4), at(cx + 3, 4), at(cx + 3, 7.4), at(cx - 3, 7.4)]; const t = at(cx, 5.7); c.forEach((q, j) => { const e = c[(j + 1) % 4]; w.quad([q[0], y, q[1]], [e[0], y, e[1]], [t[0], y + 1.5, t[1]], [t[0], y + 1.5, t[1]], WHITE); w.wall([q[0] - 0.06, q[1]], [q[0] + 0.06, q[1]], foot, y, STEEL) }) }
      for (let e = z0 + 3; e < z1 - 2; e += 7) w.box(...at(e, deep * (0.3 + r(e) * 0.4)), ux, uz, 0.8, 0.6, deck - 0.4, deck + 0.7, [0.52, 0.52, 0.5])
      w.fine = false
    }
  }
}
function halls(w: Walls, ground: Ground) {
  for (const h of HALLS) {
    const p = area(h.p) < 0 ? [...h.p].reverse() : h.p, g = p.map(a => ground(...a)), low = Math.min(...g), foot = Math.max(...g), top = foot + h.h; w.seed = 1.7; w.ring(p, low - 0.5, foot + 3.2, [0.3, 0.31, 0.32], [4.5, 3.4, 2], foot); w.ring(p, foot + 3.2, top, [0.68, 0.67, 0.64]); w.lid(p, top - 0.5, [0.66, 0.66, 0.65])
    w.fine = true; const out = grow(p, 2.6); w.slab(out, foot + 3.2, foot + 3.6, WHITE, ROOF); w.ring(grow(p, 0.06), top - 1.6, top - 0.9, [0.08, 0.32, 0.42]); const m = p.reduce((c, a) => [c[0] + a[0] / p.length, c[1] + a[1] / p.length] as P2, [0, 0] as P2)
    for (let i = 0; i < 14; i++) { const a = p[i % p.length], t = 0.25 + chance(i, 3) * 0.5; w.box(m[0] + (a[0] - m[0]) * t, m[1] + (a[1] - m[1]) * t, 0.97, 0.24, 1.5 + chance(i) * 3, 1.3, top - 0.5, top + 1.2, [0.5, 0.5, 0.5]) } w.fine = false
  }
}
/** Flats, shops and halls, in cells of a few hundred metres. */
export function frontWalls(cx: number, cz: number, ground: Ground, put: (g: THREE.BufferGeometry, main: number, x: number, z: number, r: number) => void) {
  const send = (w: Walls) => { const { q, main } = w.geometry(); q.computeBoundingSphere(); const b = q.boundingSphere!; put(q, main, b.center.x + cx, b.center.z + cz, b.radius) }, cells = new Map<string, Flats[]>()
  for (const f of FLATS) { const k = `${Math.floor(f.p[0][0] / 400)}/${Math.floor(f.p[0][1] / 400)}`; cells.set(k, [...cells.get(k) ?? [], f]) }
  for (const l of cells.values()) { const w = new Walls(cx, cz); for (const f of l) tower(w, f, ground); send(w) } const w = new Walls(cx, cz); shops(w, ground); halls(w, ground); send(w)
}
const CLAY: V = [0.25, 0.092, 0.058], POST: V = [0.62, 0.53, 0.33], BLUE: V = [0.12, 0.3, 0.5], STONE: V = [0.2, 0.17, 0.14]
/** What stands on the jetty and in the parks. x, z of the shapes are from the town's middle. */
export function landmarks(s: Shape, cx: number, cz: number, ground: Ground, lamps: V[]) {
  const X = (x: number) => x - cx, Z = (z: number) => z - cz, up: V = [0, 1, 0]
  const pyramid = (x: number, z: number, r0: number, r1: number, y0: number, y1: number, sides: number, turn: number, paint: V) => { for (let k = 0; k < sides; k++) { const a = turn + k * 2 * Math.PI / sides, b = a + 2 * Math.PI / sides, P = (w: number, r: number, y: number): V => [X(x) + Math.cos(w) * r, y, Z(z) + Math.sin(w) * r]; s.quad(P(b, r0, y0), P(a, r0, y0), P(a, r1, y1), P(b, r1, y1), paint, 0) } }
  // The shelter on Redcliffe Jetty: eight sides, tiled, with a gable over the walk at each end, blue edges and cream posts. After photographs of 2011 and 2017; sizes read off the aerial and estimated.
  { const x = -12498.1, z = 2704.6, y = 3.6, e = y + 3.15, t = y + 7, R = 12, a0 = 0.39; pyramid(x, z, R, 0.1, e, t, 8, a0, CLAY); pyramid(x, z, R + 0.05, R + 0.05, e - 0.28, e, 8, a0, BLUE); pyramid(x, z, R, 0.1, e - 0.05, t - 0.15, 8, a0, [0.5, 0.5, 0.46])
    for (let k = 0; k < 8; k++) { const a = a0 + k * Math.PI / 4, b = a + Math.PI / 4, P = (w: number, d: number): [number, number] => [X(x) + Math.cos(w) * d, Z(z) + Math.sin(w) * d], [ax, az] = P(a, R - 0.8), [bx, bz] = P(b, R - 0.8); for (let j = 0; j < 3; j++) { const q = ax + (bx - ax) * j / 3, w = az + (bz - az) * j / 3; s.rod([q, y, w], [q, e, w], 0.09, POST, 0, 6); s.rod([q, e - 0.7, w], [q + (bx - ax) / 14, e - 0.05, w + (bz - az) / 14], 0.05, BLUE, 0, 4) } const [ix, iz] = P(a, R * 0.5); s.rod([ix, y, iz], [ix, e + 1.8, iz], 0.1, POST, 0, 6) }
    const L = Math.hypot(22, 3.1), ux = 22 / L, uz = -3.1 / L; for (const k of [-1, 1]) { const g = (o: number, w: number, h: number): V => [X(x) + ux * k * o - uz * w, h, Z(z) + uz * k * o + ux * w], n = (w: number): V => { const v = [-uz * w * 1.7, 3.4, ux * w * 1.7], l = Math.hypot(...v); return v.map(c => c / l) as V }; for (const w of [-1, 1]) { const m = n(w); s.quad(g(R + 0.3, 3.4 * w, e), g(R + 0.3, 0, e + 1.7), g(5.8, 0, e + 1.72), g(9.6, 3.4 * w, e), CLAY, 0, undefined, [m, m, m, m]); s.rod(g(R + 0.35, 3.4 * w, e), g(R + 0.35, 0, e + 1.7), 0.14, BLUE, 0, 4) } }
    for (const w of [0.8, 2.4, 4, 5.6]) { const a = w, q = X(x) + Math.cos(a) * 6.5, v = Z(z) + Math.sin(a) * 6.5; s.box(q - 0.8, q + 0.8, y + 0.42, y + 0.5, 0.22, [0.3, 0.2, 0.12], 0, { z: v }) } lamps.push([x, e - 0.3, z]) }
  // Its entrance on the Parade: cream walls under a white curved roof, open in the middle, slatted shade behind.
  { const g = ground(-12610, 2720), x0 = X(-12614.5), x1 = X(-12605.8), z0 = Z(2709), z1 = Z(2731), m = Z(2720.4), CREAM: V = [0.7, 0.64, 0.5]; for (const [a, b] of [[z0, m - 2.6], [m + 2.6, z1]]) { const q = s.box(x0 + 0.6, x1, g - 0.4, g + 3.6, (b - a) / 2, CREAM, 0, { z: (a + b) / 2 }); s.band(q, 0.42, 0.72, [0, 2], 0.12) } s.box(x0 + 0.6, x1, g + 2.7, g + 3.6, 2.7, CREAM, 0, { z: m })
    for (let k = 0; k < 8; k++) { const f = (t: number) => g + 3.75 + Math.sin(t * Math.PI) * 1.1, a = k / 8, b = (k + 1) / 8, p = x0 - 0.5 + (x1 - x0 + 1) * a, q = x0 - 0.5 + (x1 - x0 + 1) * b; s.quad([p, f(a), z1 + 0.6], [q, f(b), z1 + 0.6], [q, f(b), z0 - 0.6], [p, f(a), z0 - 0.6], WHITE, 0); for (const z of [z0, z1]) s.quad([p, g + 3.5, z], [q, g + 3.5, z], [q, f(b), z], [p, f(a), z], CREAM, 0) }
    for (let z = z0 - 2; z < z1 + 4; z += 0.7) s.box(x1, x1 + 4.8, g + 3.3, g + 3.5, 0.08, WHITE, 0, { z }); for (let z = z0 - 2; z < z1 + 4; z += 4.6) s.rod([x1 + 4.6, g - 0.5, z], [x1 + 4.6, g + 3.4, z], 0.12, WHITE, 0, 6); lamps.push([-12610, g + 3, 2720.4]) }
  const obelisk = (x: number, z: number, h: number, r: number, paint: V) => { const g = ground(x, z); for (const [k, w] of [[0, 2.4], [1, 1.8], [2, 1.35]]) s.box(X(x) - r * w, X(x) + r * w, g - 0.3 + k * 0.3, g + 0.1 + k * 0.32, r * w, [0.42, 0.4, 0.36], 0, { z: Z(z) }); s.box(X(x) - r, X(x) + r, g + 0.7, g + h, r, paint, 0, { rf: r * 0.32, ra: r * 0.32, side: r * 0.32, z: Z(z) }); s.box(X(x) - r * 0.68, X(x) + r * 0.68, g + h, g + h + r * 0.8, r * 0.68, paint, 0, { rf: r * 0.6, ra: r * 0.6, side: r * 0.6, z: Z(z) }) }
  obelisk(-12597, 2585, 5.2, 0.75, STONE); obelisk(-12429, 3394, 6.2, 0.8, [0.34, 0.3, 0.25])
  // OPTO: a tapering steel mast with two orange rings that turn in the wind (here they stand still).
  { const x = X(-12597), z = Z(2831), g = ground(-12597, 2831); s.rod([x, g - 0.3, z], [x, g + 8, z], 0.55, STEEL, 0, 14, 0.12); for (const [ox, y, tilt] of [[-1.35, 8.7, 0.42], [1.1, 7.9, -0.5]]) for (let k = 0; k < 20; k++) { const p = (i: number): V => { const a = i / 20 * 2 * Math.PI; return [x + ox + Math.cos(a) * 1.3, g + y + Math.cos(a) * tilt * 1.3, z + Math.sin(a) * 1.3] }; s.rod(p(k), p(k + 1), 0.09, [0.75, 0.25, 0.03], 0, 8) } }
  // The bandstand at Suttons Beach, 1998. Being moved a little during the works there; drawn where it stood.
  { const x = -12611.6, z = 3655, g = ground(x, z) + 0.35; pyramid(x, z, 5.4, 5.4, g - 0.8, g, 8, 0.39, [0.36, 0.2, 0.13]); pyramid(x, z, 5.4, 0.02, g, g + 0.01, 8, 0.39, [0.42, 0.36, 0.3]); pyramid(x, z, 5.6, 1.5, g + 2.9, g + 4.3, 8, 0.39, CLAY); pyramid(x, z, 1.25, 1.25, g + 4.3, g + 5.1, 8, 0.39, [0.5, 0.45, 0.25]); pyramid(x, z, 1.7, 0.75, g + 5.1, g + 5.9, 8, 0.39, CLAY); pyramid(x, z, 0.75, 0.02, g + 5.9, g + 6.9, 8, 0.39, CLAY); for (let k = 0; k < 8; k++) { const a = 0.39 + k * Math.PI / 4; s.rod([X(x) + Math.cos(a) * 4.9, g, Z(z) + Math.sin(a) * 4.9], [X(x) + Math.cos(a) * 4.9, g + 2.95, Z(z) + Math.sin(a) * 4.9], 0.09, POST, 0, 6) } }
  // Settlement Cove Lagoon: a pale basin of clear water with sand round it, stone islands and shade sails.
  { const top = Math.max(...LAGOON.water.map(a => ground(...a))) + 0.12, flat = (p: P2[], y: number, side: V, paint: V) => s.slab(p.map(a => [X(a[0]), Z(a[1])]), y - 1.2, y, side, paint); flat(LAGOON.sand, top, [0.4, 0.35, 0.27], [0.55, 0.46, 0.33]); flat(LAGOON.water, top + 0.04, [0.2, 0.5, 0.5], [0.13, 0.42, 0.42])
    for (const [x, z, r] of LAGOON.isles) { for (let k = 0; k < 11; k++) { const a = k * 0.571, d = r * (0.7 + chance(k, x) * 0.3); pyramid(x + Math.cos(a) * d * 0.7, z + Math.sin(a) * d * 1.2, 0.8, 0.35, top - 0.1, top + 0.55, 5, k, [0.22, 0.18, 0.15]) } for (const o of [-1, 1.2]) { const h = 5 + chance(x, o) * 2; s.rod([X(x + o), top, Z(z + o)], [X(x + o * 1.3), top + h, Z(z + o)], 0.17, [0.2, 0.17, 0.13], 0, 6, 0.11); for (let k = 0; k < 11; k++) { const a = k * 0.57, c: V = [X(x + o * 1.3), top + h, Z(z + o)], u = Math.cos(a), v = Math.sin(a), m: V = [c[0] + u * 1.5, c[1] + 0.55, c[2] + v * 1.5], e: V = [c[0] + u * 2.9, c[1] - 0.7, c[2] + v * 2.9]; s.quad(c, [m[0] - v * 0.35, m[1], m[2] + u * 0.35], e, [m[0] + v * 0.35, m[1], m[2] - u * 0.35], [0.05, 0.09, 0.025], 0, undefined, [up, up, up, up]) } } }
    LAGOON.sails.forEach(([x, z, r], i) => { const g = ground(x, z); s.rod([X(x), g - 0.3, Z(z)], [X(x), g + 4.6, Z(z)], 0.1, STEEL, 0, 6); pyramid(x, z, r, 0.1, g + 2.9, g + 4.5, 4, i * 0.7, i % 3 === 1 ? [0.55, 0.42, 0.28] : [0.06, 0.18, 0.36]) }) }
  // Surf club on the point, and the small tiled shelters north of the jetty.
  { const g = ground(-12406, 3434), q = s.box(X(-12414), X(-12398), g - 0.5, g + 7, 6.5, [0.66, 0.66, 0.64], 0, { z: Z(3434) }); s.band(q, 0.12, 0.42, [0, 1, 2, 3], 0.06); s.band(q, 0.62, 0.88, [0, 1, 2, 3], 0.05); s.box(X(-12415.5), X(-12396), g + 3.6, g + 3.85, 8, WHITE, 0, { z: Z(3434) }); s.box(X(-12415), X(-12397), g + 7, g + 7.3, 7.4, [0.05, 0.14, 0.28], 0, { z: Z(3434) }) }
  for (const [x, z, r] of [[-12611, 2499.5, 4], [-12604, 2492.5, 2.8], [-12615, 2507, 2.4]]) { const g = ground(x, z); pyramid(x, z, r * 1.3, 0.05, g + 2.6, g + 4.1, 4, 0.5, CLAY); for (let k = 0; k < 4; k++) { const a = 0.5 + k * Math.PI / 2; s.rod([X(x) + Math.cos(a) * r, g - 0.3, Z(z) + Math.sin(a) * r], [X(x) + Math.cos(a) * r, g + 2.8, Z(z) + Math.sin(a) * r], 0.08, POST, 0, 5) } }
  // Bee Gees Way: painted gateways over the lane and a long white shade.
  { const [a, b] = [LANE.at, LANE.to], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, at = (d: number, o: number, y: number): V => [X(a[0] + ux * d - uz * o), y, Z(a[1] + uz * d + ux * o)], paint: V[] = [[0.75, 0.32, 0.03], [0.62, 0.5, 0.06], [0.55, 0.12, 0.08], [0.6, 0.3, 0.36], [0.62, 0.5, 0.06]]; paint.forEach((c, i) => { const d = 1.5 + i * 11, g = ground(a[0] + ux * d, a[1] + uz * d); for (const [o0, o1, y0, y1] of [[2.6, 2.6, 0, 3.6], [2.6, -0.6, 3.6, 3.6]]) s.rod(at(d, o0, g + y0), at(d, o1, g + y1), 0.28, c, 0, 4) }); const g = ground(a[0] - 10, a[1] + 2) + 4.4; s.quad(at(2, 3.4, g), at(54, 3.4, g + 0.4), at(54, 0.4, g + 0.9), at(2, 0.4, g + 0.6), WHITE, 0) }
}
