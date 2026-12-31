// The ketch, built from code after the user's own photos. Measured places come from sim/ketch.ts; the size of fittings is judged by eye against people and posts in the photos. BOAT.md says which is which.
import * as THREE from 'three/webgpu'
import { share } from './share.ts'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { PORTS, PORT_W, PORT_H } from './rooms.ts'
import { SIZE } from '../sim/sizes.ts'
import { KETCH_LAMPS, TINNY_LAMPS } from '../sim/navlights.ts'
import { TINNY as HUNG } from '../sim/tinny.ts'
import { EDITS, change, isCopy, type Edits, type Piece } from './edits.ts'
import { HOUSE, EXHAUST, WASTE, STERN, BOW, SPRIT, HALF_LINE, KEEL_END, belly, breadth, corner, keel, sheer, width, MAIN, MIZZEN, BULWARK, FRONT, BACK, DRAIN, DRAINS, edge, deckAt, cabinHalf } from '../sim/ketch.ts'
type V = [number, number, number]; type C = [number, number, number]
const WHITE: C = [0.7, 0.7, 0.67], RED: C = [0.15, 0.024, 0.018], BLUE: C = [0.15, 0.27, 0.43], COVER: C = [0.012, 0.07, 0.3], METAL: C = [0.36, 0.37, 0.37], STEEL: C = [0.27, 0.27, 0.26], WIRE: C = [0.115, 0.118, 0.122], DARK: C = [0.012, 0.014, 0.017], WOOD: C = [0.27, 0.12, 0.04], WHEEL: C = [0.48, 0.035, 0.02], BRONZE: C = [0.16, 0.11, 0.06], ROPE: C = [0.42, 0.37, 0.27], RUST: C = [0.14, 0.06, 0.03], CANVAS: C = [0.55, 0.53, 0.47]
const lerp = (a: number, b: number, t: number) => a + (b - a) * t, step = (a: number, b: number, x: number) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t) }
export { MAIN, MIZZEN }
export { BULWARK, FRONT, BACK }
export const HELM: V = [-1.2, SIZE.wheelHeight, -SIZE.wheelSide], RIMWHEEL = SIZE.wheelSize, RUDDER = -4.5, SCREW: V = [-4.25, -0.95, 0], STEP = -2.85, ROOF = SIZE.roof, /** Middle of the fluorescent tube under the wheelhouse roof, which lies across her, and half its length. */ TUBE: V = [-1.05, 2.335, 0], TUBE_HALF = 0.29
/** Port holes with a light on behind them, counted from the bow: which one, which side (1 starboard, 0 both), how bright. The sixth to eighth are the cockpit's own and stay dark. Which are lit is made up. */
const LAMPS: [number, number, number][] = [[1, 0, 1], [2, 0, 0.8], [4, 1, 0.45], [9, 0, 0.7]]
/** The tinny on its davits: middle of its bottom, half its length and width. Its bow points to starboard. */ /** Height at which a mast that goes over the side breaks, m above the waterline. */ export const SNAP = 3.75
export { TINNY } from '../sim/tinny.ts'
/** The same, as places in her own axes with their brightness: filled in as she is built. */
export const LIT: [number, number, number, number][] = []
/** The bowsprit rises at the slope the deck edge has at the bow. */
const RISE = 0.135, sprit = (x: number) => 1.42 + RISE * (x - 5.35)
/** Half width of the deck, where it meets the sides. */
// edge, deck and the side of the cabin are in sim/ketch.ts, where the water on deck needs them too.
/** Height of the deck, with its slight rise to the middle. */
const deck = deckAt, cabin = cabinHalf
/** Half width of the long cabin, and height of its top. Aft it follows the hull, so the side decks keep their width. */
const topOf = (x: number) => { const t = Math.max((-1.5 - x) / 3.78, 0); return 1.565 + 0.006 * Math.max(x + 1.5, 0) - 0.085 * t * (1.3 - 0.3 * t) }, ARROW = 0.2, RAKE = 0.37, top = (x: number, z: number) => topOf(x) + 0.06 * (1 - (z / cabin(Math.min(x, FRONT))) ** 2)
/** The anchor's line, to port of the bowsprit. */ export const PORT = -0.33
/** Rounding of the cabin's edges. */ const RIM = 0.032, curl = (v: number): [number, number, number] => { if (v <= 0.55) return [v / 0.55, 0, 0]; const a = (v - 0.55) / 0.45 * Math.PI / 2; return [1, RIM * (1 - Math.cos(a)), RIM * Math.sin(a)] }, camber = (z: number, c: number) => 0.06 * (1 - Math.min((z / c) ** 2, 1))
/** An opening from x0 to x1: a slot, or an oval. */
type Hole = [number, number, boolean?]
class Kit {
  pos: number[] = []; nor: number[] = []; col: number[] = []; feel: number[] = []; tri = 0; solid: number[] = []
  /** What is being built now, the name its pieces carry in the boat editor, and where each piece begins. Pieces are counted in the order they are added, so add new ones at the end of their name. */ what = ''; marks: [number, string, string][] = []; private mark(kind: string) { this.marks.push([this.pos.length / 3, this.what, kind]) }
  /** Every fitting: a geometry, its colour, how shiny it is (0 dull, 0.3 paint, 0.8 metal), the radius if it is thin enough to need widening far away, and which moving part it belongs to. */
  put(g: THREE.BufferGeometry, c: C, gloss = 0.25, at?: THREE.Matrix4 | V, thin = 0, part = 0) {
    this.mark('fitting'); const q = g.index ? g.toNonIndexed() : g; if (at) q.applyMatrix4(Array.isArray(at) ? new THREE.Matrix4().makeTranslation(...at) : at); const P = q.attributes.position, N = q.attributes.normal
    for (let i = 0; i < P.count; i++) { this.pos.push(P.getX(i), P.getY(i), P.getZ(i)); this.nor.push(N.getX(i), N.getY(i), N.getZ(i)); this.col.push(...c); this.feel.push(gloss, thin, part) }
  }
  /** Moves everything built since a point: x to its new place, its light with it. slope: how the new x changes along x and along y there. */
  warp(from: number, to: (x: number, y: number) => number) {
    for (let i = from * 3; i < this.pos.length; i += 3) { const x = this.pos[i], y = this.pos[i + 1], X = to(x, y), a = (to(x + 1e-3, y) - to(x - 1e-3, y)) / 2e-3, b = (to(x, y + 1e-3) - to(x, y - 1e-3)) / 2e-3, nx = this.nor[i] / a, ny = this.nor[i + 1] - b * nx, l = Math.hypot(nx, ny, this.nor[i + 2]) || 1; this.pos[i] = X; this.nor[i] = nx / l; this.nor[i + 1] = ny / l; this.nor[i + 2] /= l }
  }
  /** Every box has its edges eased, as painted steel and worn timber do: a sharp edge catches no light. */
  box(a: V, b: V, c: C, gloss = 0.25, round = -1) { const s = [0, 1, 2].map(i => Math.abs(b[i] - a[i])) as V, least = Math.min(...s), r = round < 0 ? (least > 0.011 ? Math.min(least * 0.22, 0.008) : 0) : Math.min(round, least * 0.49); this.put(r > 0 ? new RoundedBoxGeometry(...s, 2, r) : new THREE.BoxGeometry(...s), c, gloss, [0, 1, 2].map(i => (a[i] + b[i]) / 2) as V) }
  /** A pipe, rope or wire through the points. */
  tube(pts: V[], r: number | ((t: number) => number), c: C, gloss = 0.3, sides = 8, thin = false, part = 0) {
    this.mark(thin ? 'wire or rope' : 'pipe'); const n = pts.length, v = pts.map(p => new THREE.Vector3(...p)), rings: THREE.Vector3[][] = [], outs: THREE.Vector3[][] = []; let side = new THREE.Vector3()
    for (let i = 0; i < n; i++) {
      const d = new THREE.Vector3().subVectors(v[Math.min(i + 1, n - 1)], v[Math.max(i - 1, 0)]).normalize(); if (!i) side = new THREE.Vector3(...(Math.abs(d.y) > 0.9 ? [1, 0, 0] : [0, 1, 0]) as V); side.addScaledVector(d, -side.dot(d)).normalize(); const up = new THREE.Vector3().crossVectors(d, side), R = typeof r === 'number' ? r : r(i / (n - 1)); rings[i] = []; outs[i] = []
      for (let k = 0; k <= sides; k++) { const a = k / sides * 2 * Math.PI, o = new THREE.Vector3().addScaledVector(side, Math.cos(a)).addScaledVector(up, Math.sin(a)); outs[i].push(o); rings[i].push(v[i].clone().addScaledVector(o, R)) }
    }
    const add = (i: number, k: number) => { this.pos.push(...rings[i][k].toArray()); this.nor.push(...outs[i][k].toArray()); this.col.push(...c); this.feel.push(gloss, thin ? (typeof r === 'number' ? r : r(i / (n - 1))) : 0, part) }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < sides; k++) for (const [a, b] of [[0, 0], [0, 1], [1, 0], [0, 1], [1, 1], [1, 0]]) add(i + a, k + b)
    if (!thin) for (const [i, s] of [[0, -1], [n - 1, 1]]) { const d = new THREE.Vector3().subVectors(v[i], v[i + (i ? -1 : 1)]).normalize(); void s; for (let k = 0; k < sides; k++) for (const p of [v[i], rings[i][k], rings[i][k + 1]]) { this.pos.push(...p.toArray()); this.nor.push(...d.toArray()); this.col.push(...c); this.feel.push(gloss, 0, part) } }
  }
  wire(a: V, b: V, r = 0.005, c: C = WIRE, sag = 0, part = 0, end = part) { const from = this.feel.length; const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = sag ? 8 : end === part && long > 2.2 ? Math.min(Math.ceil(long / 0.7), 16) : 1; this.tube(Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)] as V }), r, c, c === WIRE ? 0.78 : 0.4, 6, true, part); if (n > 1) for (let i = from; i < this.feel.length; i += 3) { const p = i, t = Math.min(Math.max(((this.pos[p] - a[0]) * (b[0] - a[0]) + (this.pos[p + 1] - a[1]) * (b[1] - a[1]) + (this.pos[p + 2] - a[2]) * (b[2] - a[2])) / long ** 2, 0), 1); this.feel[i + 2] = part + 0.4 * Math.sin(Math.PI * t) }        /* how free each place is to shake in the wind: not at the ends */ if (end !== part) for (let i = from; i < this.feel.length; i += 3) { const q = i, p = q; if (Math.hypot(this.pos[p] - b[0], this.pos[p + 1] - b[1], this.pos[p + 2] - b[2]) < Math.hypot(this.pos[p] - a[0], this.pos[p + 1] - a[1], this.pos[p + 2] - a[2])) this.feel[i + 2] = end } }
  /** A curved skin over u and v from 0 to 1. `from` is a point behind it, so that it faces the right way. */
  skin(f: (u: number, v: number) => V, nu: number, nv: number, c: C | ((p: V) => C), gloss: number, from: (p: V) => V, part = 0) {
    this.mark('plate'); const e = 1e-3, P = (u: number, v: number) => new THREE.Vector3(...f(u, v)), pts: THREE.Vector3[] = [], ns: THREE.Vector3[] = []
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv, p = P(u, v), a = P(Math.min(u + e, 1), v).sub(P(Math.max(u - e, 0), v)), b = P(u, Math.min(v + e, 1)).sub(P(u, Math.max(v - e, 0))), n = a.cross(b); if (n.lengthSq() < 1e-20) n.set(0, 0, p.z || 1); n.normalize(); if (n.dot(p.clone().sub(new THREE.Vector3(...from(p.toArray() as V)))) < 0) n.negate(); pts.push(p); ns.push(n) }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j; for (const k of [a, a + 1, a + nv + 1, a + 1, a + nv + 2, a + nv + 1]) { const p = pts[k].toArray() as V; this.pos.push(...p); this.nor.push(...ns[k].toArray()); this.col.push(...(typeof c === 'function' ? c(p) : c)); this.feel.push(gloss, 0, part) } }
  }
  /** Cuts openings right through the skin added since vertex `from`: from x0 to x1, and from the line y = floor(x) up to h above it. */
  cut(from: number, holes: Hole[], floor: (x: number) => number, h: number) {
    type P = number[]; const old = { pos: this.pos.splice(from * 3), nor: this.nor.splice(from * 3), col: this.col.splice(from * 3), feel: this.feel.splice(from * 3) }
    const split = (poly: P[], f: (p: P) => number): [P[], P[]] => { const out: P[] = [], rest: P[] = []; poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length], a = f(p), b = f(q); (a < 0 ? out : rest).push(p); if (a < 0 !== b < 0) { const m = p.map((v, j) => lerp(v, q[j], a / (a - b))); out.push(m); rest.push(m) } }); return [out, rest] }
    for (let t = 0; t < old.pos.length; t += 9) {
      const tri = [0, 3, 6].map(i => { const p = old.pos.slice(t + i, t + i + 3); return [...p, ...old.nor.slice(t + i, t + i + 3), p[1] - floor(p[0])] }); let keep: P[][] = [tri]
      for (const [x0, x1, oval] of holes) if (tri.some(p => p[0] > x0) && tri.some(p => p[0] < x1) && tri.some(p => p[6] > 0) && tri.some(p => p[6] < h)) keep = keep.flatMap(poly => { const parts: P[][] = []; let rest = poly; for (const f of oval ? Array.from({ length: 16 }, (_, i) => { const a = i * Math.PI / 8, c = Math.cos(a) * 2 / (x1 - x0), s = Math.sin(a) * 2 / h, m = (x0 + x1) / 2; return (p: P) => 1 - (p[0] - m) * c - (p[6] - h / 2) * s }) : [(p: P) => p[0] - x0, (p: P) => x1 - p[0], (p: P) => p[6], (p: P) => h - p[6]]) { if (rest.length < 3) break; const [o, r] = split(rest, f); if (o.length > 2) parts.push(o); rest = r } return parts })
      for (const poly of keep) for (let i = 1; i < poly.length - 1; i++) for (const p of [poly[0], poly[i], poly[i + 1]]) { this.pos.push(p[0], p[1], p[2]); this.nor.push(p[3], p[4], p[5]); this.col.push(...old.col.slice(t, t + 3)); this.feel.push(...old.feel.slice(t, t + 3)) }
    }
  }
}
/** A flat wall with rounded window holes. Corners: bottom left, bottom right, top right, top left. Windows are shares of the wall. */
function wall(k: Kit, glass: THREE.BufferGeometry[], [A, B, Cc, D]: V[], thick: number, windows: [number, number, number, number][], inward: V, colour: C = WHITE) {
  const v = [A, B, Cc, D].map(p => new THREE.Vector3(...p)), ex = v[1].clone().sub(v[0]).normalize(), n = ex.clone().cross(v[3].clone().sub(v[0])).normalize(), ey = n.clone().cross(ex), flat = v.map(p => { const d = p.clone().sub(v[0]); return new THREE.Vector2(d.dot(ex), d.dot(ey)) })
  const at = (u: number, w: number) => { const a = flat[0].clone().lerp(flat[1], u), b = flat[3].clone().lerp(flat[2], u); return a.lerp(b, w) }, shape = new THREE.Shape(flat)
  for (const [u0, w0, u1, w1] of windows) {
    const c = [at(u0, w0), at(u1, w0), at(u1, w1), at(u0, w1)], r = 0.085, h = (S: THREE.Path) => { c.forEach((p, i) => { const before = c[(i + 3) % 4], next = c[(i + 1) % 4], a = p.clone().lerp(before, r / p.distanceTo(before)), b = p.clone().lerp(next, r / p.distanceTo(next)); i ? S.lineTo(a.x, a.y) : S.moveTo(a.x, a.y); S.quadraticCurveTo(p.x, p.y, b.x, b.y) }); S.closePath(); return S }
    shape.holes.push(h(new THREE.Path())); const g = new THREE.ShapeGeometry(h(new THREE.Shape()) as THREE.Shape, 16); g.applyMatrix4(new THREE.Matrix4().makeBasis(ex, ey, n).setPosition(v[0].clone())); glass.push(g)
    // Black rubber round the pane.
    const ring = h(new THREE.Path()).getPoints(16).filter((p, i, all) => !i || p.distanceTo(all[i - 1]) > 1e-4); if (ring[0].distanceTo(ring[ring.length - 1]) > 1e-4) ring.push(ring[0]); k.tube(ring.map(p => v[0].clone().addScaledVector(ex, p.x).addScaledVector(ey, p.y).toArray() as V), 0.012, DARK, 0.2, 8)
    // The plate swells a little round each window.
    const mid = c.reduce((s, p) => s.add(p), new THREE.Vector2()).divideScalar(4), size = c[2].clone().sub(c[0]).multiplyScalar(0.5); k.tube(ring.map(p => v[0].clone().addScaledVector(ex, mid.x + (p.x - mid.x) * (1 + 0.026 / Math.abs(size.x))).addScaledVector(ey, mid.y + (p.y - mid.y) * (1 + 0.026 / Math.abs(size.y))).toArray() as V), 0.013, colour, 0.35, 10)
  }
  const s = n.dot(new THREE.Vector3(...inward)) > 0 ? 1 : -1, g = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 16 }); g.applyMatrix4(new THREE.Matrix4().makeBasis(ex, ey, n).setPosition(v[0].clone().addScaledVector(n, s > 0 ? 0 : -thick))); k.put(g, colour, 0.35)
}
/** A plough anchor: its crown at the origin, the shank running back along -x to the ring, the share below with its point under the shank. About 1.05 m long. */
export function plough(k: Kit, at: THREE.Matrix4) {
  const v = new THREE.Vector3(), P = (x: number, y: number, z: number): V => v.set(x, y, z).applyMatrix4(at).toArray() as V, G: C = [0.2, 0.19, 0.175]
  k.tube([P(0, 0, 0), P(-0.35, 0.012, 0), P(-1.0, -0.004, 0)], t => 0.034 - 0.012 * t, RUST, 0.2, 10); k.tube([P(0.02, 0.01, 0), P(0.045, -0.035, 0), P(0.035, -0.1, 0), P(-0.01, -0.13, 0)], 0.032, RUST, 0.2, 10); k.tube([P(0.02, -0.02, -0.05), P(0.02, -0.02, 0.05)], 0.018, G, 0.3, 10)
  { const r = Array.from({ length: 15 }, (_, i) => { const a = i / 14 * 2 * Math.PI; return P(-1.03 - 0.032 * Math.cos(a), -0.004 + 0.032 * Math.sin(a), 0) }); k.tube(r, 0.009, G, 0.4, 8) }
  for (const s of [-1, 1]) for (const e of [0, 0.008]) k.skin((a, b) => { const w = 0.185 * Math.max(1 - a, 0) ** 0.6; return P(0.02 - 0.6 * a, -0.1 - 0.13 * a + 0.05 * a * a - e - (0.075 * b ** 1.7 + 0.03 * Math.sin(b * 3.1)) * (1 - 0.75 * a), s * b * w) }, 12, 8, G, 0.3, p => { const q = P(-0.25, e ? 1 : -3, 0); return [q[0], q[1], (p[2] + q[2]) / 2] })
}
/** The same anchor on its own, for where it lies on the bottom. */
export const anchorShape = () => { const k = new Kit(); plough(k, new THREE.Matrix4()); return { pos: k.pos, nor: k.nor, col: k.col } }
/** Dark corners: how much of the sky each point can see, from 14 short rays through a coarse block model of her. */
function shade(k: Kit): Float32Array {
  const S = 0.09, X = 180, Y = 60, Z = 56, ox = -7.4, oy = -0.3, oz = -2.52, full = new Uint8Array(X * Y * Z), P = k.pos, n = P.length / 9, a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0]
  for (let t = 0; t < n; t++) { if (k.feel[t * 9 + 1] > 0 || k.feel[t * 9 + 2] > 11.5 && k.feel[t * 9 + 2] < 14.5) continue; for (let i = 0; i < 3; i++) { a[i] = P[t * 9 + i]; b[i] = P[t * 9 + 3 + i]; c[i] = P[t * 9 + 6 + i] } const m = Math.min(Math.ceil(Math.max(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]), Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2])) / (S * 0.7)), 160); for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) { const u = i / m, v = j / m, w = 1 - u - v, x = Math.floor((a[0] * w + b[0] * u + c[0] * v - ox) / S), y = Math.floor((a[1] * w + b[1] * u + c[1] * v - oy) / S), z = Math.floor((a[2] * w + b[2] * u + c[2] * v - oz) / S); if (x >= 0 && y >= 0 && z >= 0 && x < X && y < Y && z < Z) full[(z * Y + y) * X + x] = 1 } }
  const rays: V[] = []; for (let i = 0; i < 28; i++) { const y = 1 - (i + 0.5) / 14, r = Math.sqrt(1 - y * y), f = i * 2.39996; rays.push([Math.cos(f) * r, y, Math.sin(f) * r]) }
  const out = new Float32Array(P.length / 3), known = new Map<string, number>()
  for (let i = 0; i < out.length; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], nx = k.nor[i * 3], ny = k.nor[i * 3 + 1], nz = k.nor[i * 3 + 2]; if (y > 4.8) { out[i] = 1; continue } const key = `${Math.round(x * 40)},${Math.round(y * 40)},${Math.round(z * 40)},${Math.round(nx * 3)},${Math.round(ny * 3)},${Math.round(nz * 3)}`, had = known.get(key); if (had !== undefined) { out[i] = had; continue }
    let open = 0, sum = 0; for (const [dx, dy, dz] of rays) { const w = dx * nx + dy * ny + dz * nz; if (w < 0.12) continue; sum += w; let free = 1; for (let s = 0.2; s < 1.5; s += S) { const gx = Math.floor((x + nx * 0.07 + dx * s - ox) / S), gy = Math.floor((y + ny * 0.07 + dy * s - oy) / S), gz = Math.floor((z + nz * 0.07 + dz * s - oz) / S); if (gx < 0 || gy < 0 || gz < 0 || gx >= X || gy >= Y || gz >= Z) break; if (full[(gz * Y + gy) * X + gx]) { free = Math.min(s / 1.5, 1) ** 1.5; break } } open += w * free }
    out[i] = sum ? 0.25 + 0.75 * open / sum : 1; known.set(key, out[i])
  }
  // So few rays through so coarse a model leave smudges on flat faces. Each face is evened out over half a metre, apart from faces that look another way, so only the broad fall of light stays; creases are shaded finely in the shader.
  const B = 0.12, bins = new Map<number, [number, number]>(), of = (i: number, dx = 0, dy = 0, dz = 0) => { const a = Math.abs(k.nor[i * 3]), b = Math.abs(k.nor[i * 3 + 1]), c = Math.abs(k.nor[i * 3 + 2]), w = a > b && a > c ? 0 : b > c ? 1 : 2; return ((((Math.floor((P[i * 3 + 2] + 4) / B) + dz) * 256 + Math.floor((P[i * 3 + 1] + 3) / B) + dy) * 256 + Math.floor((P[i * 3] + 9) / B) + dx) * 6) + w * 2 + +(k.nor[i * 3 + w] > 0) }
  for (let i = 0; i < out.length; i++) { if (P[i * 3 + 1] > 4.8) continue; const c = of(i), b = bins.get(c); if (b) { b[0] += out[i]; b[1]++ } else bins.set(c, [out[i], 1]) }
  const even = new Map<number, number>(); for (let i = 0; i < out.length; i++) {
    if (P[i * 3 + 1] > 4.8) continue; const c = of(i); let v = even.get(c)
    if (v === undefined) { let s = 0, n = 0; for (let z = -4; z <= 4; z++) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const r = x * x + y * y + z * z; if (r > 18) continue; const b = bins.get(c + ((z * 256 + y) * 256 + x) * 6); if (b) { const w = 1 - r / 20; s += b[0] / b[1] * w; n += w } } even.set(c, v = s / n) }
    out[i] = v
  }
  return out
}
/** How far every place in and round her is from her nearest surface, up to 0.6 m, in steps of 5 cm: from this the shading of creases is worked out for each dot of the picture. Things that move or hang loose are left out. */
export const NEAR = { step: 0.05, at: [-7.4, -0.5, -2.4] as V, size: [290, 78, 96] as V, reach: 0.6 }
/** index: which three corners make each triangle; feel: four numbers for each corner. */
export function nearness(P: ArrayLike<number>, feel: ArrayLike<number>, index: ArrayLike<number>, grid = NEAR): Uint8Array {
  const { step: S, at: [ox, oy, oz], size: [X, Y, Z], reach } = grid, FAR = 1e6, d = new Float32Array(X * Y * Z).fill(FAR), to = new Float32Array(X * Y * Z * 3), n = index.length / 3
  for (let t = 0; t < n; t++) {
    const f = index[t * 3] * 4, o = index[t * 3] * 3, p = index[t * 3 + 1] * 3, q = index[t * 3 + 2] * 3; if (feel[f + 1] > 0 || feel[f + 2] > 0.5 && feel[f + 2] < 14.5) continue
    const ax = P[o], ay = P[o + 1], az = P[o + 2], bx = P[p] - ax, by = P[p + 1] - ay, bz = P[p + 2] - az, cx = P[q] - ax, cy = P[q + 1] - ay, cz = P[q + 2] - az, m = Math.min(Math.ceil(Math.max(Math.hypot(bx, by, bz), Math.hypot(cx, cy, cz), Math.hypot(cx - bx, cy - by, cz - bz)) / (S * 0.5)) || 1, 400)
    for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) {
      const u = i / m, v = j / m, gx = (ax + bx * u + cx * v - ox) / S, gy = (ay + by * u + cy * v - oy) / S, gz = (az + bz * u + cz * v - oz) / S, x = Math.floor(gx), y = Math.floor(gy), z = Math.floor(gz); if (x < 1 || y < 1 || z < 1 || x >= X - 1 || y >= Y - 1 || z >= Z - 1) continue
      for (let k = z - 1; k <= z + 1; k++) for (let h = y - 1; h <= y + 1; h++) { const e = (k + 0.5 - gz) ** 2 + (h + 0.5 - gy) ** 2, r = (k * Y + h) * X; for (let w = x - 1; w <= x + 1; w++) { const q = e + (w + 0.5 - gx) ** 2; if (q < d[r + w]) { d[r + w] = q; const c = (r + w) * 3; to[c] = gx; to[c + 1] = gy; to[c + 2] = gz } } }
    }
  }
  // Each place then hears from its neighbours, to and fro along each direction, which point of her is nearest, and measures the way there itself. Counting in whole steps instead would leave streaks on flat walls.
  const most = (reach / S + 1) ** 2, hear = (i: number, j: number, x: number, y: number, z: number) => { if (d[j] > most) return; const c = j * 3, a = to[c], b = to[c + 1], e = to[c + 2], q = (x + 0.5 - a) ** 2 + (y + 0.5 - b) ** 2 + (z + 0.5 - e) ** 2; if (q < d[i]) { d[i] = q; const o = i * 3; to[o] = a; to[o + 1] = b; to[o + 2] = e } }, XY = X * Y
  for (let round = 0; round < 2; round++) {
    for (let z = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (let x = 0, i = (z * Y + y) * X; x < X; x++, i++) { if (x) hear(i, i - 1, x, y, z); if (y) hear(i, i - X, x, y, z); if (z) hear(i, i - XY, x, y, z) }
    for (let z = Z - 1; z >= 0; z--) for (let y = Y - 1; y >= 0; y--) for (let x = X - 1, i = (z * Y + y) * X + x; x >= 0; x--, i--) { if (x < X - 1) hear(i, i + 1, x, y, z); if (y < Y - 1) hear(i, i + X, x, y, z); if (z < Z - 1) hear(i, i + XY, x, y, z) }
  }
  return Uint8Array.from(d, v => Math.round(Math.min(Math.sqrt(v) * S / reach, 1) * 255))
}
/** Lays the editor's changes over the pieces, just before her corners are shaded. */
function revise(k: Kit, glass: THREE.BufferGeometry[], edits: Edits, out?: Piece[]) {
  const copies = Object.keys(edits).filter(c => isCopy(edits[c])), tally = new Map<string, number>(), name = (what: string) => { const n = (tally.get(what) ?? 0) + 1; tally.set(what, n); return `${what}/${n}` }
  const old = { pos: k.pos, nor: k.nor, col: k.col, feel: k.feel }, some = Object.keys(edits).length > 0, append = (to: number[], a: number[]) => { for (const v of a) to.push(v) }
  if (some) { k.pos = []; k.nor = []; k.col = []; k.feel = [] }
  if (some || out) k.marks.forEach(([from, what, kind], i) => {
    const id = name(what), a = from * 3, b = (i + 1 < k.marks.length ? k.marks[i + 1][0] * 3 : old.pos.length); if (b <= a) return
    const [pos, nor, col, feel] = [old.pos, old.nor, old.col, old.feel].map(q => q.slice(a, b)); out?.push({ id, what, kind, shell: 'outside', pos, nor, col, moves: feel[2] })
    if (some) for (const key of [id, ...copies.filter(c => edits[c].of === id)]) { const e = edits[key]; if (e?.hide) continue; const p = pos.slice(), n = nor.slice(), cut = e ? change(p, n, e) : null, take = (a: number[]) => cut ? cut.from.flatMap(i => a.slice(i * 3, i * 3 + 3)) : a; append(k.pos, cut?.pos ?? p); append(k.nor, cut?.nor ?? n); append(k.feel, take(feel)); const c = e?.colour ? new THREE.Color(e.colour) : null, paint = take(col); append(k.col, c ? paint.map((_, j) => [c.r, c.g, c.b][j % 3]) : paint) }
  })
  for (const g of glass.splice(0)) { const q = g.index ? g.toNonIndexed() : g, id = name('Window glass'), pos = Array.from(q.attributes.position.array), nor = Array.from(q.attributes.normal.array); out?.push({ id, what: 'Window glass', kind: 'pane', shell: 'glass', pos, nor, col: [0.2, 0.35, 0.4], moves: 0 })
    for (const key of [id, ...copies.filter(c => edits[c].of === id)]) { const e = edits[key]; if (e?.hide) continue; const p = pos.slice(), n = nor.slice(); if (e) change(p, n, e); const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); glass.push(G) } }
}
/** `edits`: the changes made in the boat editor. `out`: filled with every piece as drawn here, before those changes, for the editor. */
export function buildKetch(edits: Edits = EDITS, out?: Piece[]): { body: THREE.BufferGeometry; glass: THREE.BufferGeometry } {
  LIT.length = 0
  const k = new Kit(), glass: THREE.BufferGeometry[] = [], both = (f: (s: number) => void) => { f(1); f(-1) }
  k.what = 'Hull'; 
  // ---- Hull. White steel topsides, dark red bottom, raked stem, counter stern, long keel.
  // Each row of the skin runs right to the raked stem, so both sides end on the same clean line.
  const gutter = (x: number) => sheer(x) - BULWARK, drains: Hole[] = DRAINS        // slots through the bulwark, midway between the posts
  const LOW = 0.2, stem = (y: number) => lerp(HALF_LINE, BOW, y / sheer(BOW)), lineX = (u: number, end: number) => { const e = 0.5 - 0.5 * Math.cos(u * Math.PI); return lerp(STERN, end, lerp(u, e, 0.85)) }
  // One row of the skin always runs along the corner in her plating, with others close beside it. Rows that crossed it at a slant showed as steps in the light aft (user).
  const crowd = (v: number, share: number, c: number) => { c = Math.min(Math.max(c, 0), 1); return v < share ? c * (1 - (1 - v / share) ** 1.7) : c + (1 - c) * ((v - share) / (1 - share)) ** 1.7 }
  // Her stern plate leans back 0.13 m at the top. All her last 1.5 m is drawn upright and then stretched aft to meet it, so side plates, rail and deck run on in one line to the corner. A strip put in to fill the gap stood at another angle to the light and showed as a dark wedge (user).
  const lean = (x: number, y: number) => { const t = Math.min(Math.max((-5.2 - x) / 1.5, 0), 1), e = Math.max(x, STERN), low = belly(e); return x - 0.13 * t * t * Math.min(Math.max((y - low) / (sheer(e) - low), 0), 1) }, hullFrom = k.pos.length / 3
  both(s => {
    let from = k.pos.length / 3; k.skin((u, v0) => { const x0 = lineX(u, stem(lerp(LOW, sheer(BOW), v0))), low0 = x0 > 0 ? LOW : Math.max(LOW, belly(x0)), v = lerp(crowd(v0, 14 / 44, (corner(x0) - low0) / (sheer(x0) - low0)), v0, step(0, 1.5, x0)), x = x0 > 0 ? lineX(u, stem(lerp(LOW, sheer(BOW), v))) : x0, b = x > 0 ? LOW : Math.max(LOW, belly(x)), y = lerp(b, lerp(sheer(x), sheer(BOW), u ** 40), v); return [x, y, s * width(x, y)] }, 220, 44, WHITE, 0.33, p => [p[0] * 0.9, p[1], 0]); k.cut(from, drains, gutter, DRAIN)
    k.skin((u, v) => { const x = lineX(u, stem(LOW)), a = belly(x), e = Math.max(LOW, a), y = lerp(a, e, lerp(crowd(v, 28 / 44, (corner(x) - a) / Math.max(e - a, 1e-4)), v ** 1.6, step(0, 1.5, x))); return [x, y - 1e-4, s * width(x, y)] }, 220, 44, RED, 0.13, p => [p[0] * 0.9, p[1] + 0.6, 0])
    k.skin((u, v) => { const x = lerp(KEEL_END, 4.1, u), y = lerp(keel(x), belly(x) + 0.06, v); return [x, y, s * lerp(0.13, 0.2, v) * step(4.1, 2.4, x)] }, 50, 4, RED, 0.12, p => [p[0], p[1], 0])
    k.skin((u, v) => [lerp(KEEL_END, 4.1, u), keel(lerp(KEEL_END, 4.1, u)), s * 0.13 * v * step(4.1, 2.4, lerp(KEEL_END, 4.1, u))], 40, 1, RED, 0.12, p => [p[0], p[1] + 1, 0])
    k.what = 'Hull'; 
  // Bulwark: its inner face, its rounded top, and the lining of the slots that let water off the deck. Their floors run with the deck.
    from = k.pos.length / 3; k.skin((u, v) => { const x = lerp(STERN + 0.05, BOW - 0.12, u); const y = lerp(deck(x, edge(x)) + 0.002, sheer(x), v); return [x, y, s * Math.max(width(x, y) - 0.045, 0.003)] }, 240, 2, WHITE, 0.3, p => [p[0], p[1], p[2] + s]); k.cut(from, drains, gutter, DRAIN)
    k.tube(Array.from({ length: 241 }, (_, i) => { const x = lineX(i / 240, BOW); return [x, sheer(x) + 0.005, s * (breadth(x) - 0.012)] as V }), 0.029, WHITE, 0.32, 20)
    for (const [x0, x1, oval] of drains) {
      const through = (x: number, h: number, w: number): V => { const y = gutter(x) + h, z = width(x, y); return [x, y, s * lerp(z - 0.046, z, w)] }, mid = gutter((x0 + x1) / 2) + DRAIN / 2
      if (oval) { k.skin((u, w) => through((x0 + x1) / 2 + (x1 - x0) / 2 * Math.cos(u * 2 * Math.PI), DRAIN / 2 * (1 + Math.sin(u * 2 * Math.PI)), w), 16, 1, WHITE, 0.2, p => [2 * p[0] - (x0 + x1) / 2, 2 * p[1] - mid, p[2]]); continue }
      for (const h of [0, DRAIN]) k.skin((u, w) => through(lerp(x0, x1, u), h, w), 5, 1, WHITE, 0.2, p => [p[0], p[1] + (h ? 1 : -1), p[2]])
      for (const x of [x0, x1]) k.skin((u, w) => through(x, DRAIN * u, w), 1, 1, WHITE, 0.2, p => [p[0] + (x === x0 ? -1 : 1), mid, p[2]])
    }
    // Oval hole with a white ring for the mooring lines, near the bow.
    { const x = 5.05, y = sheer(x) - 0.16, a = Math.atan2(breadth(4.7) - breadth(5.4), 0.7), m = new THREE.Matrix4().makeRotationY(s > 0 ? a : Math.PI - a).setPosition(x, y, s * (width(x, y) + 0.012)), g = new THREE.TorusGeometry(0.1, 0.015, 8, 28); g.scale(1.35, 0.85, 1); k.put(g, WHITE, 0.4, m); const h = new THREE.CircleGeometry(0.1, 16); h.scale(1.35, 0.85, 1); k.put(h, DARK, 0, m) }
  })
  const tail = STERN; k.skin((u, v) => { const y = lerp(belly(tail), sheer(tail), v); return [tail, y, lerp(-1, 1, u) * width(tail, y)] }, 14, 72, WHITE, 0.32, p => [p[0] + 1, p[1], p[2]]); {       // the rail runs on from both sides, bends round the corners and crosses the stern in one piece
    const y = sheer(tail) + 0.005, z = breadth(tail) - 0.012, x = tail, R = 0.05, bend = Array.from({ length: 9 }, (_, i) => { const a = i / 8 * Math.PI / 2; return [x + R - R * Math.sin(a), y, z - R + R * Math.cos(a)] as V }), half = [[tail + 0.12, sheer(tail + 0.12) + 0.005, breadth(tail + 0.12) - 0.012] as V, ...bend.map(q => [q[0], y, q[2] + (q[0] - x) * 0.57] as V)]; k.tube([...half, [x, y, 0], ...half.map(q => [q[0], q[1], -q[2]] as V).reverse()], 0.029, WHITE, 0.32, 20)
    // The inner faces of the bulwark, on round the corner and across.
    k.skin((u, v) => { const h = lerp(deck(tail) - 0.06, sheer(tail), v); return [tail + 0.045, h, lerp(-1, 1, u) * (width(tail, h) - 0.03)] }, 14, 2, WHITE, 0.3, p => [p[0] - 1, p[1], p[2]])
    both(s => k.skin((u, v) => { const h = lerp(deck(tail) - 0.06, sheer(tail), v); const x = lerp(tail + 0.06, tail + 0.03, u); return [x, h, s * (width(Math.max(x, tail), h) - 0.045)] }, 8, 2, WHITE, 0.3, p => [p[0], p[1], p[2] + s]))
  }
  k.warp(hullFrom, lean)
  // The keel's square back end, and the edges of the rudder.
  k.skin((u, v) => [KEEL_END, lerp(keel(KEEL_END + 1e-3), belly(KEEL_END) + 0.06, v), lerp(-1, 1, u) * lerp(0.13, 0.2, v)], 2, 4, RED, 0.12, p => [p[0] + 1, p[1], p[2]])
  { const back = (v: number) => -5.14 + 0.08 * v, up = (x: number, v: number) => lerp(-1.42, Math.min(belly(x) - 0.03, -0.05), v), z = (u: number) => 0.035 * Math.sin(u * Math.PI) + 0.012, mid = (RUDDER - 5.14) / 2
    k.skin((u, v) => [RUDDER, up(RUDDER, v), lerp(-0.012, 0.012, u)], 1, 6, RED, 0.12, p => [mid, p[1], 0], 2); k.skin((u, v) => [back(v), up(back(v), v), lerp(-0.012, 0.012, u)], 1, 6, RED, 0.12, p => [mid, p[1], 0], 2)
    for (const e of [0, 1]) k.skin((u, v) => { const x = lerp(RUDDER, back(e), u); return [x, up(x, e), lerp(-1, 1, v) * z(u)] }, 6, 1, RED, 0.12, p => [p[0], p[1] + (e ? -1 : 1), 0], 2) }
  k.what = 'Rudder and propeller'; 
  // ---- Rudder and propeller, which move.
  k.skin((u, v) => { const x = lerp(RUDDER, -5.14 + 0.08 * v, u); return [x, lerp(-1.42, Math.min(belly(x) - 0.03, -0.05), v), 0.035 * Math.sin(u * Math.PI) + 0.012] }, 6, 6, RED, 0.12, p => [p[0], p[1], -1], 2); k.skin((u, v) => { const x = lerp(RUDDER, -5.14 + 0.08 * v, u); return [x, lerp(-1.42, Math.min(belly(x) - 0.03, -0.05), v), -0.035 * Math.sin(u * Math.PI) - 0.012] }, 6, 6, RED, 0.12, p => [p[0], p[1], 1], 2)
  for (let i = 0; i < 3; i++) { const g = new THREE.SphereGeometry(1, 10, 8); g.scale(0.02, 0.15, 0.09); g.translate(0, 0.16, 0); g.rotateY(0.5); g.rotateX(i * 2.0944); k.put(g, BRONZE, 0.6, SCREW, 0, 3) } k.tube([[SCREW[0] - 0.1, SCREW[1], 0], [KEEL_END + 0.02, SCREW[1], 0]], 0.05, BRONZE, 0.5, 10, false, 3)
  k.what = 'Deck'; const deckFrom = k.pos.length / 3
  // ---- Deck: white, with pale blue non-slip panels parted by white lines.
  const deckPatch = (a:number,b:number,left:number,right:number) => k.skin((u, v) => { const x = lerp(a,b,u), z = lerp(left===-2 ? -edge(x)+0.03 : left,right===2 ? edge(x)-0.03 : right,v); return [x, deck(x, z), z] }, 80, 16, WHITE, 0.2, p => [p[0], p[1] - 1, p[2]]); deckPatch(STERN + 0.02, BACK + 0.03, -2, 2); k.warp(deckFrom, lean); deckPatch(FRONT + 0.34, BOW - 0.15, -2, 2)
  // Beside the cabin there are side decks only: inside it are the rooms.
  both(s => k.skin((u, v) => { const x = lerp(BACK + 0.03, FRONT + 0.36, u), z = s * lerp(cabin(Math.min(x, FRONT)) - 0.02, edge(x) - 0.006, v); return [x, deck(x, z), z] }, 100, 4, WHITE, 0.2, p => [p[0], p[1] - 1, p[2]]))
  const panel = (x0: number, x1: number, z0: (x: number) => number, z1: (x: number) => number, y: (x: number, z: number) => number) => k.skin((u, v) => { const x = lerp(x0, x1, u), z = lerp(z0(x), z1(x), v); return [x, y(x, z) + 0.007, z] }, Math.max(Math.round(Math.abs(x1 - x0) / 0.22), 1), 4, BLUE, 0, p => [p[0], p[1] - 1, p[2]])
  both(s => { for (const [a, b] of [[3.45, 2.2], [2.12, 0.75], [0.67, -0.75], [-0.83, -2.3], [-2.38, -3.85], [-3.93, -5.2]]) panel(a, b, x => s * (cabin(x) + 0.09), x => s * (edge(x) - 0.15), deck); panel(5.0, 4.3, () => s * 0.04, x => s * (edge(x) - 0.15), deck); panel(-5.42, -6.45, () => s * 0.04, x => s * (edge(x) - 0.15), deck) })
  k.what = 'Long cabin'; 
  // ---- Long cabin with its row of small square windows under white hoods.
  /** Marks what is drawn in f as one of the parts that move or can be left out: 15 the panes of cut port holes, 16 and 17 what of the cockpit hangs over the galley and the wet room. */
  const moving = (part: number, f: () => void) => { const i = k.feel.length; f(); for (let n = i; n < k.feel.length; n += 3) k.feel[n + 2] = part }
  const SPLIT = -0.61, WELL: [number, number, number, number] = [STEP + 0.02, -0.54, -0.99, 0.62], FLOOR = 0.65        /* 1.74 m under the roof: a person of 6 ft had to bend their head (user) */
  both(s => {
    const open = PORTS.filter(p => p[1] === s).map(p => p[0] + STERN), from = k.pos.length / 3; for (const [a, b] of [[FRONT, STEP], [STEP, BACK]]) k.skin((u, v) => { const [h, into, up] = curl(v), x = lerp(a === FRONT ? FRONT + RAKE * (1 - h) - into : a, b === BACK ? BACK + into : b, u), c = cabin(x), z = c + 0.025 * (1 - h) - into; return [x, lerp(deck(x, z), topOf(x) - RIM, h) + up + camber(z, c), s * z] }, 34, 12, WHITE, 0.3, p => [p[0], p[1], 0]); k.cut(from, open.map(x => [x - PORT_W, x + PORT_W] as Hole), x => 1.305 + 0.016 * (x + 0.75) - PORT_H, PORT_H * 2)
    for (let i = 0; i < 11; i++) { const x = 3.3 - i * 0.81, y = 1.305 + 0.016 * (x + 0.75), z = cabin(x) + 0.008, a = Math.atan2(cabin(x - 0.1) - cabin(x + 0.1), 0.2), m = new THREE.Matrix4().makeRotationY(s * a).setPosition(x, y, s * z); const through = open.some(q => Math.abs(q - x) < 0.01), bar = (w: number, h: number, px: number, py: number) => { const g = new RoundedBoxGeometry(w, h, 0.04, 2, 0.007); g.translate(px, py, 0); k.put(g, WHITE, 0.3, m) }; if (through) { for (const e of [-1, 1]) { bar(0.29, 0.017, 0, e * 0.0825); bar(0.017, 0.15, e * 0.1375, 0) } if (x - STERN < 2.2) { const g = new THREE.PlaneGeometry(0.26, 0.15); g.applyMatrix4(m); glass.push(g) } /* the others have glass that opens inward with its frame: rooms.ts */ } else k.put(new RoundedBoxGeometry(0.29, 0.18, 0.04, 4, 0.016), WHITE, 0.3, m); const on = LAMPS.find(l => l[0] === i && (!l[1] || l[1] === s)); if (on) LIT.push([x, y, s * z, on[2]]); moving(through ? 15 : 0, () => k.put(new THREE.BoxGeometry(0.26, 0.15, 0.046), on ? [0.012, 0.014, 0.017 * on[2]] : DARK, on ? 0.72 : 0.7, m)) }
  })
  // Its front leans back from the foot, and is slightly pointed; its back is nearly flat.
  k.skin((u, v) => { const [h, into, up] = curl(v), x = FRONT + RAKE * (1 - h) - into, c = cabin(x), b = c + 0.025 * (1 - h) - into, q = lerp(-1, 1, u), X = x + ARROW * (1 - Math.abs(q)); return [X, lerp(deck(X, q * b), topOf(x) - RIM, h) + up + camber(q * b, c), q * b] }, 14, 12, WHITE, 0.3, p => [p[0] - 1, p[1] - 0.5, p[2]])
  k.skin((u, v) => { const [h, into, up] = curl(v), q = lerp(-1, 1, u), c = cabin(BACK + into), z = q * (c + 0.025 * (1 - h) - into), x = BACK - 0.05 * (1 - q * q) + into; return [x, lerp(deck(x, z), topOf(BACK) - RIM, h) - 0.03 * Math.max(1 - 12 * h, 0) + up + camber(z, c), z] }, 14, 12, WHITE, 0.3, p => [p[0] + 1, p[1], p[2]])
  const roof = (x0: number, x1: number, z0: (x: number) => number, z1: (x: number) => number, over = 0) => k.skin((u, v) => { const x = lerp(x0, x1, u), z = lerp(z0(x), z1(x), v); return [x, top(over ? over : x, z), z] }, Math.max(Math.round(Math.abs(x0 - x1) / 0.2), 2), 8, WHITE, 0.25, p => [p[0], p[1] - 1, p[2]])
  const lip = (x: number) => cabin(x) - RIM; { const F = FRONT - RIM, nose = (x: number) => lip(F) * (1 - (x - F) / ARROW); roof(F + ARROW, F, x => -nose(x), nose); roof(F, -0.06, x => -lip(x), lip); roof(-0.06,WELL[1],x=>-lip(x),()=>-0.15); roof(-0.06,WELL[1],()=>WELL[3],lip) } roof(WELL[1], STEP + 1e-3, x => -lip(x), () => WELL[2]); roof(WELL[1], STEP + 1e-3, () => WELL[3], lip); roof(STEP - 1e-3, -3.46, x => -lip(x), () => 0.05); roof(STEP - 1e-3, -3.46, () => 0.59, lip); roof(-3.46, -5, x => -lip(x), lip); k.skin((u, v) => { const q = lerp(-1, 1, v), x = lerp(-5, BACK + RIM - 0.05 * (1 - q * q), u), z = q * lip(Math.max(x, BACK + RIM)); return [x, top(Math.max(x, BACK + RIM), z), z] }, 3, 8, WHITE, 0.25, p => [p[0], p[1] - 1, p[2]])
  both(s => { panel(3.5, 2.86, () => s * 0.05, x => s * (cabin(x) - 0.09), top); panel(2.78, 1.72, () => s * 0.46, x => s * (cabin(x) - 0.09), top); panel(1.64, 0.60, () => s * 0.05, x => s * (cabin(x) - 0.09), top); panel(STEP - 0.1, -3.62, () => s > 0 ? 0.66 : -0.05, x => s * (cabin(x) - 0.09), top); panel(-3.7, -4.38, () => s * 0.05, x => s * (cabin(x) - 0.09), top); panel(-4.52, -5.2, () => s * 0.33, x => s * (cabin(x) - 0.09), top); panel(-1.56, STEP + 0.08, () => s > 0 ? WELL[3] + 0.08 : WELL[2] - 0.08, x => s * (cabin(x) - 0.09), top) })
  k.what = 'Cockpit well'; 
  // The well: floor and sides, running from the cockpit into the wheelhouse.
  { const [a, b, c, d] = WELL, wallTo = (p: V, q: V, from: V) => k.skin((u, v) => [lerp(p[0], q[0], u), lerp(FLOOR, top((p[0] + q[0]) / 2 > STEP ? Math.max(lerp(p[0], q[0], u), STEP + 0.01) : 0, lerp(p[2], q[2], u)) + (p[2] === c && q[2] === c ? 0.02 : 0), v), lerp(p[2], q[2], u)], 14, 4, WHITE, 0.25, () => from); const sole = (x0: number, x1: number, z0: number, z1: number) => k.skin((u, v) => [lerp(x0, x1, u), FLOOR, lerp(z0, z1, v)], 8, 4, [0.13, 0.17, 0.2], 0, p => [p[0], -9, p[2]]); sole(a, -2.4, 0.04, d); sole(-2.4, b, SPLIT, d); moving(16, () => { sole(a, b, c, SPLIT); wallTo([a, 0, c], [b, 0, c], [-1, 1, -9]); wallTo([a, 0, c], [a, 0, SPLIT], [-9, 1, 0]); wallTo([b, 0, c], [b, 0, SPLIT], [9, 1, 0]) }); moving(17, () => { sole(a, -2.4, SPLIT, 0.04); wallTo([a, 0, SPLIT], [a, 0, 0], [-9, 1, 0]) }); wallTo([a, 0, d], [b, 0, d], [-1, 1, 9]); wallTo([b, 0, SPLIT], [b, 0, -0.15], [9, 1, 0])
    // The wall astern, with the way down to the after cabin in it.
    for (const [z0, z1, y0, y1] of [[0, 0.05, FLOOR, 9], [0.59, d, FLOOR, 9], [0.05, 0.59, FLOOR, 0.945]]) k.skin((u, v) => { const z = lerp(z0, z1, u); return [a, lerp(y0, Math.min(y1, top(a, z)), v), z] }, 2, 3, WHITE, 0.25, () => [-9, 1, 0])
    { const rim = (x: number, z: number): V => [x, top(x > STEP ? Math.max(x, STEP + 0.01) : x, z) + 0.004, z], n = 14, line: V[] = []; for (let i = 0; i <= n; i++) line.push(rim(lerp(b, a, i / n), c)); for (let i = 1; i <= 6; i++) line.push(rim(a, lerp(c, d, i / 6))); for (let i = 1; i <= n; i++) line.push(rim(lerp(a, b, i / n), d)); k.tube(line, 0.022, WHITE, 0.3, 12) }        // a rounded rim to the cockpit
    k.what = 'Cockpit seats and lockers'; cockpit(k, FLOOR, moving) }
  // Two winches for the genoa's sheets on each side of the cockpit (user). Place from an old side-on photo that shows one round thing on the coaming there; size and make are estimated. The sheet comes from the block on the rail to the after one, takes three turns and ends in a coil; the other stands free.
  k.what = 'Genoa winches'; both(s => {
    for (const x of [-2.3, -1.6]) { const z = s * 1.12, y = top(x, z) - 0.006, drum: [number, number][] = [[0, 0.088], [0.012, 0.088], [0.016, 0.08], [0.03, 0.078], [0.04, 0.066], [0.075, 0.058], [0.115, 0.06], [0.135, 0.071], [0.15, 0.076], [0.158, 0.072], [0.164, 0.05], [0.166, 0.03]]
    k.tube(drum.map(d => [x, y + d[0], z] as V), t => drum[Math.round(t * (drum.length - 1))][1], STEEL, 0.85, 28); k.tube([[x, y + 0.16, z], [x, y + 0.1672, z]], 0.014, [0.02, 0.02, 0.02], 0.2, 8); if (x > -2) continue
    const R = 0.066, turns = Array.from({ length: 85 }, (_, i) => { const t = i / 84, a = t * 3.25 * 2 * Math.PI; return [x + R * Math.sin(a + Math.PI / 2 * s), y + 0.062 + 0.045 * t, z + R * Math.cos(a + Math.PI / 2 * s)] as V }); k.tube(turns, 0.0075, ROPE, 0, 6)
    const from: V = [-3.9, sheer(-3.9) + 0.1, s * (breadth(-3.9) - 0.1)]; k.tube(Array.from({ length: 13 }, (_, i) => { const t = i / 12, e = turns[0]; return [lerp(from[0], e[0], t), lerp(from[1], e[1], t) - 0.03 * Math.sin(Math.PI * t), lerp(from[2], e[2], t)] as V }), 0.0075, ROPE, 0, 6)
    const cx = x + 0.3, cz = s * 1.08, end = turns[84]; k.tube([end, ...Array.from({ length: 76 }, (_, i) => { const a = i / 75 * 4 * 2 * Math.PI + Math.PI, q = 0.095 + 0.008 * Math.sin(i * 0.7); const X = cx + q * Math.cos(a), Z = cz + q * 0.8 * Math.sin(a); return [X, top(X, Z) + 0.01 + 0.0035 * i / 19, Z] as V })], 0.0075, ROPE, 0, 6) }
  }); k.what = 'Cockpit seats and lockers'
  k.what = 'Wheelhouse'; 
  // ---- Wheelhouse: raked front with three windows, two down each side, open at the back.
  { const y0 = 1.575, b0 = HOUSE[0], b1 = HOUSE[1], f0 = 0.30, f1 = f0 - 0.36, r = -1.48, H = ROOF - 0.05
    const breaks = [0,0.25,0.75,1], front = (u:number,w:number):V => { const beam=lerp(b0,b1,w), z=(2*u-1)*beam; return [lerp(f0,f1,w)+0.4*Math.min(beam/2,beam-Math.abs(z)),lerp(y0,H,w),z] }
    both(s => wall(k, glass, [[f0, y0, s * b0], [r, y0, s * b0], [r, H, s * b1], [f1, H, s * b1]], 0.05, [[0.1, 0.2, 0.47, 0.88], [0.55, 0.2, 0.92, 0.88]], [0, 0, -s]))
    // Its sides stand flush with the raised cabin, as the two photos from the bow show and the user remembered. A strip below them closes the round of the cabin's edge.
    both(s => k.skin((u, v) => [lerp(f0 - 0.02, r, u), lerp(1.5, y0 + 0.004, v), s * (b0 + 0.006)], 12, 2, WHITE, 0.32, p => [p[0], p[1], 0]))
    const sh = new THREE.Shape(), X0 = r - 0.28, X1 = f1 + 0.14, Zr = b1 + 0.07, q = 0.16; sh.moveTo(X0 + q, -Zr); sh.lineTo(X1 - q, -Zr); sh.quadraticCurveTo(X1, -Zr, X1, -Zr + q); sh.lineTo(X1+0.2*b1,-b1/2); sh.lineTo(X1+0.2*b1,b1/2); sh.lineTo(X1, Zr - q); sh.quadraticCurveTo(X1, Zr, X1 - q, Zr); sh.lineTo(X0 + q, Zr); sh.quadraticCurveTo(X0, Zr, X0, Zr - q); sh.lineTo(X0, -Zr + q); sh.quadraticCurveTo(X0, -Zr, X0 + q, -Zr)
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3, curveSegments: 6 }); g.rotateX(Math.PI / 2); k.put(g, WHITE, 0.32, [0, ROOF + 0.02, 0]); const inner = new THREE.ShapeGeometry(sh, 6); inner.rotateX(-Math.PI / 2); inner.scale(0.93, 1, 0.9); k.put(inner, BLUE, 0, [(X0 + X1) / 2 * 0.07, ROOF + 0.043, 0])
    for (const s of [-1, 1]) { k.tube([[X1 - 0.15, ROOF + 0.04, s * 0.86], [X1 - 0.17, ROOF + 0.12, s * 0.86], [X0 + 0.25, ROOF + 0.12, s * 0.86], [X0 + 0.23, ROOF + 0.04, s * 0.86]], 0.016, STEEL, 0.7); k.box([r - 0.02, y0, s * b1 * 0.99 - 0.035], [r + 0.05, ROOF, s * b1 * 0.99 + 0.035], WOOD, 0.4, 0.01) }
    moving(16, () => { k.box([-0.54,1.57,-1.1],[-0.12,1.61,-0.15],WHITE); k.box([-0.54,1.57,0.62],[-0.12,1.61,1.1],WHITE) })
    // Inside, after the photos: a white front with the gauges beside the wheel, a dark way down to the cabin to starboard of it, varnished timber round every window, instruments hung from the ceiling.
    k.box([-0.555, FLOOR, -0.61], [-0.535, 1.57, -0.15], WHITE); k.box([-0.57, 1.18, -0.57], [-0.555, 1.53, -0.19], DARK)
    for (const [y, offset, r] of [[1.45, -0.2, 0.042], [1.45, -0.02, 0.042], [1.3, -0.11, 0.055], [1.27, -0.24, 0.026], [1.27, 0.03, 0.026]]) { const z=offset-0.27; const ring = new THREE.TorusGeometry(r, 0.005, 8, 24); ring.rotateY(Math.PI / 2); k.put(ring, STEEL, 0.8, [-0.576, y, z]); k.tube([[-0.577, y, z], [-0.578, y + r * 0.7, z + r * 0.35]], 0.0022, WHITE, 0.1, 5); for (let i = 0; i < 9; i++) { const a = -2.2 + i * 0.55, c = Math.cos(a), q = Math.sin(a); k.tube([[-0.5765, y + c * r * 0.72, z + q * r * 0.72], [-0.5765, y + c * r * 0.88, z + q * r * 0.88]], 0.0015, WHITE, 0.1, 4) } }

    /** A varnished board from a to b on the inner face of a wall that faces n. */
    const board = (a: V, b: V, n: V, wide: number, thick = 0.016) => { const A = new THREE.Vector3(...a), y = new THREE.Vector3(...b).sub(A), l = y.length(), N = new THREE.Vector3(...n).normalize(); y.divideScalar(l); const x = y.clone().cross(N).normalize(); k.put(new RoundedBoxGeometry(wide, l, thick, 2, 0.005), WOOD, 0.42, new THREE.Matrix4().makeBasis(x, y, N).setPosition(A.addScaledVector(y, l / 2).addScaledVector(N, 0.05 + thick / 2))) }
    const Sd = (s: number, u: number, w: number): V => [lerp(lerp(f0, f1, w), r, u), lerp(y0, H, w), s * lerp(b0, b1, w)]
    fitWindscreen(k,glass,front,breaks,board)
    both(s => { const n: V = [0, -0.264, -s]; for (const u of [0.05, 0.51, 0.955]) board(Sd(s, u, 0.04), Sd(s, u, 0.985), n, u === 0.51 ? 0.1 : 0.085); board(Sd(s, 0.03, 0.095), Sd(s, 0.97, 0.095), n, 0.13, 0.014); board(Sd(s, 0.03, 0.945), Sd(s, 0.97, 0.945), n, 0.075, 0.014)
      // Outside: rounded corners where the plates meet, a small round brass-rimmed port between the side windows, and a chromed lamp at each front corner of the roof.
      k.tube([[f0 - 0.022, y0 - 0.03, s * (b0 - 0.022)], [f1 - 0.022, H, s * (b1 - 0.022)]], 0.03, WHITE, 0.35, 14); k.tube([[f0 - 0.02, y0 + 0.004, s * (b0 - 0.015)], [r, y0 + 0.004, s * (b0 - 0.015)]], 0.024, WHITE, 0.35, 10)
      { const p = Sd(s, 0.51, 0.62), N = new THREE.Vector3(0, 0.264, s).normalize(), at = (d: number) => new THREE.Vector3(...p).addScaledVector(N, d).toArray() as V; k.tube([at(-0.01), at(0.012)], 0.048, BRONZE, 0.7, 24); k.tube([at(0), at(0.014)], 0.034, [0.1, 0.13, 0.13], 0.7, 20) }
      k.tube([[f1 + 0.06, ROOF - 0.05, s * 0.93], [f1 + 0.09, ROOF - 0.05, s * 0.935], [f1 + 0.16, ROOF - 0.05, s * 0.95]], t => 0.018 + 0.027 * t, METAL, 0.85, 14) })
    k.tube(breaks.slice(1).flatMap((b, i) => Array.from({ length: i === 2 ? 9 : 8 }, (_, j) => { const p = front(lerp(breaks[i], b, j / 8), 0); p[1] = Math.max(p[1], top(p[0], p[2]) + 0.012); return p })), 0.024, WHITE, 0.35, 10)        // follows the round of the cabin top
    k.box([X0 + 0.02, ROOF - 0.115, -Zr + 0.06], [X0 + 0.065, ROOF - 0.02, Zr - 0.06], WHITE, 0.32, 0.018)        // the deep white beam across the open back

    { const hung = (z: number, wide: number, tall: number, low: number, c: C) => { const y = ROOF - low; k.box([-0.86, y - tall, z - wide / 2], [-0.66, y, z + wide / 2], c, 0.35, 0.018); k.box([-0.867, y - tall * 0.86, z - wide * 0.42], [-0.858, y - tall * 0.16, z + wide * (wide > 0.25 ? 0.05 : 0.2)], [0.02, 0.028, 0.032], 0.7, 0.003); for (const e of [-1, 1]) k.box([-0.78, y - tall * 0.5, z + e * (wide / 2 + 0.006) - 0.004], [-0.74, ROOF - 0.03, z + e * (wide / 2 + 0.006) + 0.004], STEEL, 0.5); for (let i = 0; i < 4; i++) k.tube([[-0.86, y - tall * (0.22 + 0.19 * i), z + wide * 0.32], [-0.872, y - tall * (0.22 + 0.19 * i), z + wide * 0.32]], 0.008, STEEL, 0.4, 8) }; hung(-0.12, 0.2, 0.17, 0.09, DARK); hung(0.42, 0.34, 0.2, 0.06, [0.05, 0.052, 0.055]); for (const z of [0.2, 0.655]) { const g = new THREE.SphereGeometry(0.062, 18, 12); g.scale(0.8, 1, 1); k.put(g, [0.36, 0.37, 0.36], 0.3, [-0.77, ROOF - 0.13, z]) } }        // the sounder, the radio and its two round speakers
    k.tube([[-1.3, ROOF - 0.03, 0.78], [-1.3, ROOF - 0.1, 0.78]], 0.004, STEEL, 0.6, 6); k.tube([[-1.3, ROOF - 0.1, 0.78], [-1.3, ROOF - 0.13, 0.78], [-1.3, ROOF - 0.17, 0.78], [-1.3, ROOF - 0.2, 0.78]], t => [0.012, 0.03, 0.036, 0.055][Math.round(t * 3)], BRONZE, 0.7, 18)        // the bell

    both(s => { const z = s * 0.52, x = X0 + 0.22; k.tube([[x, ROOF + 0.04, z], [x, ROOF + 0.06, z], [x, ROOF + 0.1, z], [x, ROOF + 0.15, z], [x, ROOF + 0.155, z]], t => [0.055, 0.052, 0.036, 0.046, 0.03][Math.round(t * 4)], STEEL, 0.8, 18) }) }        // winches on the roof
  k.what = 'Fluorescent tube'; 
  // ---- A fluorescent tube in a white fitting under the roof.
  { const [x, y, z] = TUBE, L = TUBE_HALF; k.box([x - 0.045, y + 0.022, z - L - 0.03], [x + 0.045, ROOF - 0.045, z + L + 0.03], WHITE, 0.35, 0.008); for (const s of [-1, 1]) k.box([x - 0.016, y - 0.018, z + s * L - 0.012], [x + 0.016, y + 0.024, z + s * L + 0.012], WHITE, 0.3, 0.004); k.tube([[x, y, z - L], [x, y, z + L]], 0.013, [0.72, 0.73, 0.7], 0.91, 14) }
  k.what = 'Steering wheel'; 
  // ---- The wheel, under the wheelhouse roof: red, six spokes, an inner ring at half its size, on a white pedestal with a bronze compass housing.
  { const [hx, hy, hz] = HELM, turn = (g: THREE.BufferGeometry) => { g.rotateY(Math.PI / 2); return g }; k.put(turn(new THREE.TorusGeometry(RIMWHEEL, 0.016, 12, 56)), WHEEL, 0.5, HELM, 0, 1); k.put(turn(new THREE.TorusGeometry(RIMWHEEL / 2, 0.012, 8, 40)), WHEEL, 0.5, HELM, 0, 1); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; k.tube([[hx, hy, hz], [hx, hy + Math.cos(a) * RIMWHEEL, hz + Math.sin(a) * RIMWHEEL]], 0.012, WHEEL, 0.5, 8, false, 1) } k.tube([[hx - 0.05, hy, hz], [hx + 0.14, hy, hz]], 0.035, STEEL, 0.7, 12, false, 1)
    k.box([hx + 0.1, FLOOR, hz - 0.17], [hx + 0.36, hy + 0.36, hz + 0.17], WHITE, 0.35, 0.07); k.tube([[hx + 0.23, hy + 0.34, hz], [hx + 0.23, hy + 0.43, hz]], 0.13, BRONZE, 0.5, 18); const g = new THREE.SphereGeometry(0.115, 18, 9, 0, 2 * Math.PI, 0, Math.PI / 2); k.put(g, BRONZE, 0.6, [hx + 0.23, hy + 0.42, hz]) }
  k.what = 'Exhaust and waste outlets'; 
  // ---- Port side at the waterline, below the cockpit: the exhaust pipe with a collar welded round it, and the smaller sewage outlet.
  for (const [[x, y, z], r] of [[EXHAUST, 0.05], [WASTE, 0.026]] as const) { k.tube([[x, y, z + 0.03], [x, y, z - 0.012]], r + 0.022, WHITE, 0.33, 20); k.tube([[x, y, z + 0.02], [x, y - 0.004, z - 0.05]], r, STEEL, 0.4, 20, true); k.tube([[x, y - 0.002, z - 0.02], [x, y - 0.004, z - 0.0515]], r - 0.007, [0.012, 0.012, 0.012], 0, 18) }
  k.what = 'Hatches, vents and rails'; 
  // ---- On the cabin: hatches, cowl vents with red throats, rails.
  k.box([2.02, 1.61, -0.38], [2.72, 1.76, 0.38], WHITE, 0.3, 0.03); k.box([2.08, 1.75, -0.31], [2.66, 1.772, 0.31], DARK, 0.7, 0.01); k.box([-5.05, 1.5, -0.26], [-4.58, 1.69, 0.26], WHITE, 0.3, 0.03); k.box([-5.0, 1.68, -0.2], [-4.63, 1.702, 0.2], DARK, 0.7, 0.01)
  { const x0 = -6.28, x1 = -5.72, y = deck(-6, 0); k.box([x0, y - 0.03, -0.3], [x1, y + 0.1, 0.3], WHITE, 0.3, 0.025); k.box([x0 - 0.02, y + 0.115, -0.32], [x1 + 0.02, y + 0.16, 0.32], WHITE, 0.3, 0.015); for (const z of [-0.17, 0.17]) k.box([x1 - 0.04, y + 0.1, z - 0.03], [x1 + 0.05, y + 0.175, z + 0.03], STEEL, 0.6, 0.005) }        // hatch in the stern deck, just ahead of the davits
  const cowl = (x: number, z: number, face: number) => { const y = top(x, z), d: V = [Math.cos(face), 0, Math.sin(face)]; k.box([x - 0.11, y - 0.011, z - 0.11], [x + 0.11, y + 0.2, z + 0.11], WHITE, 0.3, 0.02); const pts: V[] = [[x, y + 0.18, z], [x, y + 0.28, z]]; for (let i = 1; i <= 6; i++) { const a = i / 6 * Math.PI / 2; pts.push([x + d[0] * 0.12 * (1 - Math.cos(a)), y + 0.28 + 0.12 * Math.sin(a), z + d[2] * 0.12 * (1 - Math.cos(a))]) } pts.push([x + d[0] * 0.17, y + 0.4, z + d[2] * 0.17]); k.tube(pts, t => lerp(0.07, 0.125, step(0.35, 1, t)), METAL, 0.85, 16); const g = new THREE.CircleGeometry(0.112, 18); k.put(g, [0.2, 0.012, 0.012], 0.1, new THREE.Matrix4().makeRotationY(Math.PI / 2 - face).setPosition(x + d[0] * 0.173, y + 0.4, z + d[2] * 0.173)) }
  cowl(2.95, 0.5, 0); cowl(2.95, -0.5, Math.PI); cowl(0.85, 0.86, 0.3); cowl(0.85, -0.86, Math.PI); cowl(-3.85, 0.6, Math.PI)
  both(s => k.tube([[1.6, 1.59, s * (cabin(1.6) - 0.09)], [1.55, 1.685, s * (cabin(1.55) - 0.09)], [0.95, 1.685, s * (cabin(0.95) - 0.09)], [0.35, 1.685, s * (cabin(0.35) - 0.09)], [0.3, 1.59, s * (cabin(0.3) - 0.09)]], 0.014, WOOD, 0.4))
  k.what = 'Windlass, posts and gas bottles'; 
  // ---- Foredeck: windlass and rusty chain, mooring posts. Aft: gas bottles.
  { const x = 4.72, y = deck(4.72); k.box([x - 0.16, y, -0.2], [x + 0.16, y + 0.22, 0.2], WHITE, 0.3, 0.03); k.tube([[x, y + 0.28, -0.36], [x, y + 0.28, 0.36]], 0.055, STEEL, 0.4, 14); for (const z of [-0.33, 0.33]) k.tube([[x, y + 0.28, z - 0.06], [x, y + 0.28, z], [x, y + 0.28, z + 0.06]], t => 0.1 - 0.035 * Math.sin(t * Math.PI), RUST, 0.2, 14); k.tube([[x + 0.1, y + 0.3, 0.12], [5.55, sheer(5.55) + 0.06, 0.02], [6.0, sprit(6) + 0.11, -0.12], [6.35, sprit(6.35) + 0.05, PORT * 0.65]], 0.018, RUST, 0, 6, true) }
  both(s => { for (const x of [3.9, 3.72, -4.6, -4.78]) { const z = s * (edge(x) - 0.1), y = deck(x, z); k.tube([[x, y, z], [x, y + 0.26, z]], 0.045, WHITE, 0.3, 12); k.tube([[x, y + 0.25, z], [x, y + 0.275, z]], 0.055, WHITE, 0.3, 12) } })
  for (const z of [-0.75, -0.45]) { const y = deck(-5.75, z); k.tube([[-5.75, y, z], [-5.75, y + 0.04, z], [-5.75, y + 0.36, z], [-5.75, y + 0.44, z]], t => t < 0.2 || t > 0.9 ? 0.09 : 0.13, [0.5, 0.52, 0.5], 0.3, 16) }
  k.what = 'Guard rails'; 
  // ---- Posts with black caps and two wires, all the way round; brackets inside the bulwark.
  both(s => { const heads: V[] = [], mids: V[] = []; for (let x = 5.35; x > -6.5; x -= 0.88) { const z = s * (breadth(x) - 0.09), low = s * (edge(x) - 0.07), y = deck(x, low), h = sheer(x) + 0.55; k.tube([[x, y, low], [x, sheer(x), z], [x, h, z + s * 0.02]], 0.019, STEEL, 0.5, 8); k.tube([[x, h - 0.03, z + s * 0.02], [x, h + 0.035, z + s * 0.02]], 0.026, DARK, 0.1, 8); k.box([x - 0.035, y, low - 0.03 * s], [x + 0.035, y + 0.2, low + 0.05 * s], WHITE, 0.3); heads.push([x, h - 0.05, z + s * 0.02]); mids.push([x, h - 0.32, z + s * 0.012]) } for (const l of [heads, mids]) for (let i = 1; i < l.length; i++) k.wire(l[i - 1], l[i], 0.004) })
  k.what = 'Bow platform'; 
  // ---- Bow platform on white pipes, its rail, and the plough anchor under it. It carries on the rising line of the deck edge.
  { const y = sprit, rail = (x: number) => 1.95 + 0.125 * (x - 5.35), upper = (x: number) => 2.25 + 0.13 * (x - 5.35), side = breadth(5.35) - 0.07; { const hoop = (h: (x: number) => number, wide: number, r: number) => { const half: V[] = [[5.35, h(5.35), side], [6.4, h(6.4), 0.3 * wide], [7.1, h(7.1), 0.27 * wide], [SPRIT - 0.14, h(SPRIT) - 0.03, 0.215 * wide], [SPRIT, h(SPRIT) + 0.01, 0.09 * wide]], all = [...half, ...half.map(p => [p[0], p[1], -p[2]] as V).reverse()]; k.tube(new THREE.CatmullRomCurve3(all.map(p => new THREE.Vector3(...p)), false, 'centripetal').getPoints(64).map(p => p.toArray() as V), r, STEEL, 0.6, 10) }; hoop(rail, 1, 0.016); hoop(upper, 1.1, 0.018); both(s => { k.tube([[5.36, upper(5.36), s * side], [5.27, upper(5.27) - 0.012, s * (side + 0.012)], [5.2, upper(5.2) - 0.05, s * (side + 0.022)], [5.1, rail(5.1) + 0.02, s * (side + 0.035)], [4.97, sheer(4.97) - 0.01, s * (side + 0.075)]], 0.018, STEEL, 0.6, 10); k.tube([[5.36, rail(5.36), s * side], [5.12, rail(5.12), s * (side + 0.034)]], 0.016, STEEL, 0.6, 10) }) }        // rails round the bow, one rounded hoop each
    both(s => { k.tube([[5.35, y(5.35), s * 0.24], [6.4, y(6.4), s * 0.2], [SPRIT - 0.12, y(SPRIT - 0.12), s * 0.13]], 0.06, WHITE, 0.3, 12); for (let i = 0; i < 5; i++) { const x = lerp(6.05, SPRIT - 0.35, i / 4), z = lerp(0.2, 0.14, i / 4); k.tube([[x - 0.18, y(x) + 0.04, s * z], [x, rail(x), s * lerp(0.302, 0.262, i / 4)], [x + 0.12, upper(x + 0.12), s * lerp(0.328, 0.28, i / 4)]], 0.013, STEEL, 0.6, 7) } }); for (let i = 0; i < 6; i++) { const x = lerp(5.75, SPRIT - 0.57, i / 5); k.put(new THREE.BoxGeometry(0.2, 0.025, 0.4 - i * 0.016), WOOD, 0.1, new THREE.Matrix4().makeRotationZ(Math.atan(RISE)).setPosition(x + 0.1, y(x + 0.1) + 0.068, 0)) }
     k.box([stem(0.15) - 0.03, 0.1, -0.012], [stem(0.15) + 0.05, 0.2, 0.012], STEEL, 0.5);        // stainless stay from the stem to the end of the sprit
    k.tube([[SPRIT - 0.16, y(SPRIT) + 0.03, -0.14], [SPRIT - 0.16, y(SPRIT) + 0.03, 0.14]], 0.05, STEEL, 0.5, 12);         // the anchor, its roller and its guides are with the fittings below

     }
  k.what = 'Masts'; 
  // ---- Masts, spreaders, looped steps, winches.
  const TOP = 15.2, SMALL = 8.9, rig = (x: number, y0: number, y1: number, r0: number, r1: number) => { k.tube([[x, y0, 0], [x, SNAP - 0.015, 0], [x, SNAP + 0.015, 0], [x, lerp(SNAP, y1, 0.5), 0], [x, y1, 0]], t => lerp(r0, r1, ([y0, SNAP, SNAP, lerp(SNAP, y1, 0.5), y1][Math.round(t * 4)] - y0) / (y1 - y0)), METAL, 0.68, 16); k.box([x - 0.17, y0 - 0.02, -0.17], [x + 0.17, y0 + 0.03, 0.17], METAL, 0.6, 0.01) }
  rig(MAIN, topOf(MAIN) + 0.06, TOP, 0.1, 0.072); rig(MIZZEN, topOf(MIZZEN) + 0.04, SMALL, 0.075, 0.055)
  const loops = (x: number, y0: number, y1: number, r: number) => { let s = 1; for (let y = y0; y < y1; y += 0.42, s = -s) k.tube([[x + 0.02, y, s * r], [x + 0.03, y, s * (r + 0.14)], [x, y + 0.03, s * (r + 0.16)], [x - 0.02, y + 0.12, s * (r + 0.1)], [x - 0.02, y + 0.15, s * r]], 0.007, STEEL, 0.6, 5, true) }; loops(MAIN, 4.35, 14.5, 0.085); loops(MIZZEN, 3.8, 8.5, 0.062)
  const S1 = 6.7, S2 = 10.9, S3 = 6.1; both(s => { k.tube([[MAIN, S1, 0], [MAIN - 0.06, S1 + 0.05, s * 1.0]], 0.026, METAL, 0.7); k.tube([[MAIN, S2, 0], [MAIN - 0.05, S2 + 0.05, s * 0.78]], 0.022, METAL, 0.7); k.tube([[MIZZEN, S3, 0], [MIZZEN - 0.04, S3 + 0.04, s * 0.62]], 0.02, METAL, 0.7); for (const y of [2.08, 2.32]) k.tube([[MAIN, y, s * 0.09], [MAIN, y, s * 0.15], [MAIN, y, s * 0.2]], t => 0.055 - 0.02 * Math.sin(t * Math.PI), STEEL, 0.8, 14); k.tube([[MAIN, 2.32, s * 0.21], [MAIN + 0.03, 2.5, s * 0.23]], 0.011, DARK, 0.3, 6) })
  k.box([MAIN + 0.07, S1 - 0.35, -0.05], [MAIN + 0.18, S1 - 0.22, 0.05], STEEL, 0.6, 0.02); k.tube([[MAIN, TOP, 0], [MAIN, TOP + 0.55, 0]], 0.006, STEEL, 0.4, 5, true); { const g = new THREE.SphereGeometry(0.09, 12, 8); g.scale(1, 0.5, 1); k.put(g, DARK, 0.3, [MAIN - 0.05, 8.6, 0.72]) }
  k.what = 'Rigging fittings'; 
  // ---- Fittings: what every wire, rope and boom is fastened to. Their pattern is the usual one for such a boat; the photos are too coarse to show hers.
  const along = (a: V, b: V, d: number): V => { const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); return [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * d / l) as V }
  const around = (y: number) => lerp(0.1, 0.072, (y - topOf(MAIN) - 0.06) / (TOP - topOf(MAIN) - 0.06)), aroundSmall = (y: number) => lerp(0.075, 0.055, (y - topOf(MIZZEN) - 0.04) / (SMALL - topOf(MIZZEN) - 0.04))
  /** A steel band round a mast, with a plate each side for the wires. Gives the hole in the plate. */
  const band = (x: number, y: number, r: number, tall = 0.05) => k.tube([[x, y - tall / 2, 0], [x, y, 0], [x, y + tall / 2, 0]], r + 0.007, STEEL, 0.8, 18)
  const tang = (x: number, y: number, r: number, s: number, dx = 0): V => { k.box([x + dx - 0.022, y - 0.05, s * (r - 0.02)], [x + dx + 0.022, y + 0.02, s * (r + 0.035)], STEEL, 0.8, 0.004); return [x + dx, y - 0.03, s * (r + 0.02)] }
  /** The pressed socket on the end of a wire. */
  const socket = (a: V, b: V, r: number, part = 0) => k.tube([a, along(a, b, 0.05), along(a, b, 0.13), along(a, b, 0.16)], t => t < 0.2 ? 0.019 : t < 0.9 ? Math.max(r * 2.1, 0.0128) : r * 1.4, STEEL, 0.8, 8, false, part)
  const stay = (a: V, b: V, r: number, part = 0, end = part, c: C = WIRE) => { k.wire(a, b, r, c, 0, part, end); socket(a, b, r, part); socket(b, a, r, end) }
  /** A rigging screw standing on `a` and pulling towards `b`: fork, barrel and stud. Gives the place where its wire starts. */
  const screw = (a: V, b: V, part = 0): V => { k.tube([along(a, b, -0.015), along(a, b, 0.06)], 0.02, STEEL, 0.8, 8, false, part); k.tube([along(a, b, 0.05), along(a, b, 0.09)], 0.009, STEEL, 0.8, 8, false, part); k.tube([along(a, b, 0.085), along(a, b, 0.1), along(a, b, 0.26), along(a, b, 0.275)], t => t < 0.1 || t > 0.9 ? 0.012 : 0.018, BRONZE, 0.75, 10, false, part); k.tube([along(a, b, 0.27), along(a, b, 0.33)], 0.009, STEEL, 0.8, 8, false, part); return along(a, b, 0.31) }
  /** A pulley block: two dark cheeks, a steel strap and the pin of its wheel. `up` 1 hangs it below p, -1 stands it above. */
  const block = (p: V, up: number, part = 0, wide = 0.05) => { for (const z of [-1, 1]) k.box([p[0] - 0.045, p[1] - 0.05, p[2] + z * wide - 0.007], [p[0] + 0.045, p[1] + 0.05, p[2] + z * wide + 0.007], DARK, 0.35, 0.006); k.tube([[p[0], p[1], p[2] - wide + 0.004], [p[0], p[1], p[2] + wide - 0.004]], 0.034, METAL, 0.6, 14, false, part); k.tube([[p[0], p[1], p[2] - wide - 0.014], [p[0], p[1], p[2] + wide + 0.014]], 0.01, STEEL, 0.8, 8, false, part); k.tube([[p[0], p[1], p[2] - wide - 0.01], [p[0], p[1] + up * 0.065, p[2] - wide], [p[0], p[1] + up * 0.08, p[2]], [p[0], p[1] + up * 0.065, p[2] + wide], [p[0], p[1], p[2] + wide + 0.01]], 0.007, STEEL, 0.8, 6, false, part) }
  const cleat = (x: number, y: number, z: number) => { k.box([x - 0.025, y - 0.01, z - 0.015], [x + 0.025, y + 0.035, z + 0.015], STEEL, 0.7, 0.004); k.tube([[x - 0.09, y + 0.045, z], [x, y + 0.036, z], [x + 0.09, y + 0.045, z]], 0.012, STEEL, 0.7, 8) }

  k.what = 'Booms and sail covers'; 
  // ---- Booms. Each turns on a collar round the mast; at the far end an eye above for the lift and a strap below for the sheet.
  const DEEP = 1.6        // an oval pipe, deeper than wide, as the user drew it
  const boom = (x: number, y: number, x1: number, y1: number, r: number, mast: number, tall: number, reach: number, part: number) => {
    const at = (px: number) => lerp(y, y1, (px - x) / (x1 - x)), oval = (px0: number, px1: number, q: number, c: C, gloss: number) => { const first = k.pos.length; k.tube([[px0, at(px0), 0], [px1, at(px1), 0]], q, c, gloss, 18, false, part); for (let i = first; i < k.pos.length; i += 3) { const m = at(k.pos[i]), n = new THREE.Vector3(k.nor[i], k.nor[i + 1] / DEEP, k.nor[i + 2]).normalize(); k.pos[i + 1] = m + (k.pos[i + 1] - m) * DEEP; k.nor.splice(i, 3, n.x, n.y, n.z) } }
    oval(x - mast - 0.1, x1, r, WHITE, 0.4); oval(x - mast - 0.085, x - mast - 0.17, r + 0.006, STEEL, 0.75); oval(x1 + 0.05, x1 - 0.008, r + 0.006, STEEL, 0.75)
    moving(part, () => {
      band(x, y, mast + 0.008, 0.11); for (const h of [-0.04, 0.04]) k.box([x - mast - 0.125, y + h - 0.006, -0.028], [x - mast + 0.01, y + h + 0.006, 0.028], STEEL, 0.75); k.tube([[x - mast - 0.055, y - 0.07, 0], [x - mast - 0.055, y + 0.07, 0]], 0.013, STEEL, 0.8, 10)
      k.box([x - mast - 0.12, y - 0.028, -0.014], [x - mast - 0.035, y + 0.028, 0.014], STEEL, 0.75)
      const g = new THREE.TorusGeometry(0.022, 0.006, 6, 14); k.put(g, STEEL, 0.8, [x1 + 0.04, at(x1 + 0.04) + r * DEEP + 0.02, 0])
      for (let px = x - mast - 0.3; px > x1 + 0.2; px -= 0.45) k.box([px - 0.02, at(px) + r * DEEP - 0.01, -0.01], [px + 0.02, at(px) + r * DEEP + 0.045, 0.01], STEEL, 0.6)        // slides that hold the foot of the sail
     
    })
    // The cover: one piece of canvas round boom, sail and mast, hanging below the boom at the mast, gathered at the neck and tied at the end, which leaves the last of the boom bare. Shape from the photos.
    // It goes over the folded sail, not over a bare boom: fattest near the mast where most of the cloth lies, thinning aft, and nipped in at the ties (user; sizes by eye).
    const R = mast + 0.05, last = lerp(x, x1, 0.9), nose = 0.1
    const cover = (u: number, a: number): V => {
      const front = u < nose, f = front ? u / nose * Math.PI / 2 : Math.PI / 2, px = front ? x + R * Math.cos(f) : lerp(x, last, (u - nose) / (1 - nose)), d = Math.max(x - px, 0), t = Math.min(d / (x - last), 1), tied = step(0.93, 0.995, t), wing = Math.max(1 - Math.max(d - R, 0) / reach, 0) ** 1.35, big = r / 0.053, nip = Math.exp(-((((d / 0.62 + 0.45) % 1 - 0.5) / 0.09) ** 2)), heap = (1 - 0.5 * t) * (1 - 0.2 * nip + 0.1 * Math.sin(d * 4.3 + 0.6) + 0.07 * Math.sin(d * 8.9 + 2)) * step(0.02, 0.4, d) * big
      const high = lerp(0.2 - 0.05 * t + 0.16 * heap + tall * wing, r * DEEP + 0.014, tied), low = lerp(r * DEEP + 0.03 + 0.03 * heap + 0.17 * step(0.55, 0.1, d), r * DEEP + 0.014, tied), c = Math.cos(a), s = Math.sin(a), up = c > 0 ? c * high : c * low, h = c > 0 ? c * high : 0
      let w = lerp(lerp(R, r + 0.055 + 0.125 * heap, step(0.02, 0.32, d)), r + 0.012, tied); w = lerp(w, Math.max(R * step(R + 0.16, R, d), 0.05 + 0.075 * big * step(0, 0.3, d)), step(0.3, 0.75, h)) * (front ? Math.sin(f) : 1); w *= 1 - 0.1 * step(0.8, 1, h / (0.2 + tall))
      // Folds: slack cloth pulled up and forward to the neck, and small puckers along the boom.
      const loose = 1 - tied, fold = (0.013 * Math.sin((h * 0.85 + d) * 15 + 1.7 * Math.sin(d * 5 + s)) + 0.008 * Math.sin((h * 1.6 - d) * 27 + 2 * Math.sin(h * 7))) * step(0.05, 0.3, h) + (0.009 * Math.sin(d * 11 + 3.1 * Math.sin(d * 4.1 + c * 1.3) + c * 2.8) * (0.5 + 0.5 * Math.sin(d * 2.7 + 1)) + 0.005 * Math.sin(d * 31 + 4 * Math.sin(d * 3.3) + c * 4) * (0.5 + 0.5 * Math.sin(d * 3.9 + c * 2))) * step(0.1, 0.5, d)
      return [px, at(px) + up + loose * 0.012 * Math.sin(d * 9 + 1.3 * Math.sin(d * 23)), Math.sign(s) * Math.abs(s) ** 0.6 * Math.max(w + fold * loose * (front ? Math.sin(f) : 1), 0)]
    }
    k.skin((u, v) => cover(u, v * 2 * Math.PI), 150, 40, COVER, 0.05, p => [Math.min(p[0], x + 0.02), at(p[0]) + Math.min(Math.max(p[1] - at(p[0]), 0), tall * Math.max(1 - (x - p[0]) / reach, 0)), 0], part + 2)
    moving(part + 2, () => {
      k.tube(Array.from({ length: 19 }, (_, i) => { const a = i / 18 * 2 * Math.PI, px = last + 0.035; return [px, at(px) + Math.cos(a) * (r * DEEP + 0.02), Math.sin(a) * (r + 0.02)] as V }), 0.007, ROPE, 0, 5); k.tube(Array.from({ length: 19 }, (_, i) => { const a = i / 18 * 2 * Math.PI; return [x + Math.cos(a) * (mast + 0.052), y + tall + 0.02, Math.sin(a) * (mast + 0.052)] as V }), 0.008, ROPE, 0, 5)
      for (let h = -0.1; h < tall; h += 0.21) { const g = new THREE.CylinderGeometry(0.014, 0.014, 0.012, 10); g.rotateZ(Math.PI / 2); k.put(g, STEEL, 0.8, [x + R + 0.008, y + h, 0]) }        // turn buttons down the front of the mast
    })
  }
  boom(MAIN, 2.7, -3.72, 2.815, 0.053, 0.098, 1.35, 1.15, 4); boom(MIZZEN, 2.7, -6.82, 3.225, 0.042, 0.072, 0.92, 0.75, 5)
  k.what = 'Mainsheet'; 
  // The mainsheet: a block on the strap under the boom's end, another on a plate on the cabin top, and its tail made fast to a cleat.
  { const foot = top(-3.34, 0), low: V = [-3.34, foot + 0.12, 0], high: V = [-3.64, 2.65, 0]; k.tube([[-3.64, 2.74, -0.05], [-3.64, 2.72, -0.04], [-3.64, 2.715, 0], [-3.64, 2.72, 0.04], [-3.64, 2.74, 0.05]], 0.008, STEEL, 0.8, 6, false, 4); moving(4, () => block(high, 1, 4, 0.03)); block(low, -1, 0, 0.055); k.box([-3.42, foot - 0.02, -0.07], [-3.26, foot + 0.012, 0.07], STEEL, 0.7, 0.004); for (const x of [-3.4, -3.28]) for (const z of [-0.05, 0.05]) k.tube([[x, foot + 0.01, z], [x, foot + 0.02, z]], 0.009, STEEL, 0.8, 8)
    k.tube([[-3.34, foot + 0.01, 0], [-3.34, foot + 0.06, 0]], 0.014, STEEL, 0.8, 8); for (const z of [-1, 1]) k.wire([-3.64, 2.63, z * 0.02], [-3.34, foot + 0.14, z * 0.045], 0.007, ROPE, 0, 4, 0); cleat(-3.05, top(-3.05, -0.3), -0.3); k.wire([-3.3, foot + 0.1, -0.03], [-3.08, top(-3.05, -0.3) + 0.05, -0.3], 0.007, ROPE) }
  k.what = 'Rigging wires'; 
  // ---- Wires. Two sets of spreaders on the main, one on the mizzen; where each ends on deck is judged from the photos, some guessed. All end in sockets on plates, bands and rigging screws.
  const plate = (x: number, s: number): V => { const z = s * (breadth(x) - 0.06), y = sheer(x); k.box([x - 0.03, y - 0.05, z - 0.012], [x + 0.03, y + 0.13, z + 0.012], STEEL, 0.6, 0.004); k.tube([[x, y + 0.1, z - 0.026], [x, y + 0.1, z + 0.026]], 0.012, STEEL, 0.8, 8); return [x, y + 0.1, z] }
  const cup = (p: V, s: number, r: number) => { k.tube([[p[0], p[1] - 0.004, p[2] - s * 0.09], [p[0], p[1], p[2] + s * 0.012]], r + 0.006, STEEL, 0.75, 12); k.box([p[0] - 0.016, p[1] - 0.045, p[2] - s * 0.006 - 0.012], [p[0] + 0.016, p[1] + 0.045, p[2] - s * 0.006 + 0.012], STEEL, 0.75, 0.004) }        // the socket on a spreader's tip that holds the wire
  for (const y of [S1 - 0.1, S2 - 0.1, TOP - 0.2]) band(MAIN, y, around(y), 0.07); for (const y of [S1, S2]) k.tube([[MAIN, y, -0.17], [MAIN, y, 0.17]], 0.034, STEEL, 0.7, 12); for (const y of [S3 - 0.1, SMALL - 0.1]) band(MIZZEN, y, aroundSmall(y), 0.06); k.tube([[MIZZEN, S3, -0.14], [MIZZEN, S3, 0.14]], 0.027, STEEL, 0.7, 12)
  k.box([MAIN - 0.12, TOP - 0.01, -0.05], [MAIN + 0.13, TOP + 0.05, 0.05], METAL, 0.7, 0.01); k.box([MIZZEN - 0.1, SMALL - 0.01, -0.04], [MIZZEN + 0.08, SMALL + 0.035, 0.04], METAL, 0.7, 0.01); band(MAIN, topOf(MAIN) + 0.1, 0.1, 0.07); band(MIZZEN, topOf(MIZZEN) + 0.09, 0.075, 0.06)
  both(s => {
    const low = (x: number, to: V, r: number, part = 0) => { const a = plate(x, s); stay(screw(a, to, part), to, r, part) }, t1: V = [MAIN - 0.06, S1 + 0.05, s * 1.0], t2: V = [MAIN - 0.05, S2 + 0.05, s * 0.78], t3: V = [MIZZEN - 0.04, S3 + 0.04, s * 0.62]; cup(t1, s, 0.026); cup(t2, s, 0.022); cup(t3, s, 0.02)
    low(MAIN - 0.05, t1, 0.006); stay(t1, t2, 0.006); stay(t2, tang(MAIN, TOP - 0.2, around(TOP), s), 0.006); low(MAIN + 0.75, tang(MAIN, S1 - 0.1, around(S1), s, 0.03), 0.006); low(MAIN - 0.85, tang(MAIN, S1 - 0.1, around(S1), s, -0.03), 0.006); stay(t1, tang(MAIN, S2 - 0.1, around(S2), s), 0.005)
    { const to: V = [MAIN - around(TOP) - 0.02, TOP - 0.21, s * 0.03], part = s > 0 ? 9 : 10; stay(screw(plate(-2.75, s), to, part), to, 0.006, part, part, STEEL) }
    low(MIZZEN - 0.02, t3, 0.005); stay(t3, tang(MIZZEN, SMALL - 0.1, aroundSmall(SMALL), s), 0.005); low(MIZZEN + 0.7, tang(MIZZEN, S3 - 0.1, aroundSmall(S3), s, 0.02), 0.005)
    { const z = s * 0.64, x = STERN + 0.08, y = sheer(STERN), to: V = [MIZZEN - aroundSmall(SMALL) - 0.015, SMALL - 0.11, s * 0.025]; k.box([x - 0.03, y - 0.04, z - 0.012], [x + 0.03, y + 0.12, z + 0.012], STEEL, 0.6, 0.004); stay(screw([x, y + 0.09, z], to), to, 0.005) }
    { const y = top(MAIN - 0.35, 0.95); cleat(MAIN - 0.35, y, s * 0.95); k.wire([MAIN - 0.03, S1 + 0.02, s * 0.6], [MAIN - 0.35, y + 0.04, s * 0.95], 0.004); k.tube([[MAIN - 0.03, S1 + 0.035, s * 0.6], [MAIN - 0.03, S1, s * 0.6]], 0.016, STEEL, 0.8, 8) }        // flag line, from a small block under the spreader to a cleat
    k.wire([MAIN + 0.03, TOP - 0.02, s * 0.045], [MAIN + 0.02, 2.36, s * 0.165], 0.005); k.tube([[MAIN + 0.03, TOP - 0.015, s * 0.03], [MAIN + 0.03, TOP - 0.015, s * 0.06]], 0.03, STEEL, 0.7, 12)        // halyards, from the masthead wheels to the winches
  })
  band(MAIN, 14.7, around(14.7), 0.06); for (const [y, x] of [[14.7, MAIN + around(14.7)], [S2 - 0.1, MAIN + around(S2)]]) k.box([x - 0.02, y - 0.03, -0.012], [x + 0.05, y + 0.03, 0.012], STEEL, 0.8, 0.004)
  { const x = 4.24, y = deck(4.24), to: V = [MAIN + around(S2) + 0.03, S2 - 0.1, 0]; k.box([x - 0.07, y - 0.02, -0.05], [x + 0.07, y + 0.015, 0.05], STEEL, 0.6, 0.004); k.box([x - 0.03, y, -0.012], [x + 0.03, y + 0.1, 0.012], STEEL, 0.6, 0.004); stay(screw([x, y + 0.08, 0], to), to, 0.006) }
  stay([-3.68, 2.93, 0], [MAIN - around(TOP) - 0.01, TOP - 0.1, 0], 0.004, 4, 4); stay([-6.78, 3.31, 0], [MIZZEN - aroundSmall(SMALL) - 0.01, SMALL - 0.05, 0], 0.004, 5, 5)
  { const a: V = [SPRIT - 0.1, 1.76, 0], b: V = [MAIN + around(14.7) + 0.03, 14.7, 0], n = 60, R = (t: number) => (0.092 - 0.045 * t) * (1 + 0.06 * Math.sin(t * 190)), on = (t: number): V => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), 0]; stay(a, b, 0.006); k.box([SPRIT - 0.14, 1.66, -0.02], [SPRIT - 0.06, 1.79, 0.02], STEEL, 0.75, 0.005); k.tube([on(0.02), on(0.0205), on(0.024), on(0.0245), on(0.034), on(0.0345), on(0.038)], t => [0.1, 0.1, 0.1, 0.05, 0.05, 0.1, 0.1][Math.round(t * 6)], STEEL, 0.6, 18); k.tube([on(0.93), on(0.94), on(0.955)], 0.03, STEEL, 0.7, 12)
    k.tube(Array.from({ length: n + 1 }, (_, i) => on(lerp(0.045, 0.93, i / n))), R, COVER, 0.05, 12, false, 8)
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L; k.tube(Array.from({ length: 421 }, (_, i) => { const t = lerp(0.05, 0.925, i / 420), w = i / 420 * 42 * 2 * Math.PI + 1.5 * Math.sin(i * 0.05), q = R(t) + 0.004, p = on(t); return [p[0] + nx * q * Math.cos(w), p[1] + ny * q * Math.cos(w), q * Math.sin(w)] as V }), 0.006, ROPE, 0, 4, false, 8) }        // the blue sleeve on the rolled genoa, lashed round and round with white rope as in the lift photos
  { const x = SPRIT - 0.17, a: V = [x, sprit(x) - 0.09, 0], b: V = [stem(0.15) + 0.03, 0.15, 0]; k.box([x - 0.05, sprit(x) - 0.12, -0.012], [x + 0.05, sprit(x) + 0.02, 0.012], STEEL, 0.75, 0.004); stay(screw(a, b), b, 0.009) }        // the stay under the sprit
  k.what = 'Mainsheet'; 
  // Blocks that lead the headsail ropes in, one each side.
  both(s => { const z = s * (breadth(-3.9) - 0.1), y = sheer(-3.9); k.box([-3.97, y - 0.01, z - 0.03], [-3.83, y + 0.03, z + 0.03], STEEL, 0.6, 0.004); block([-3.9, y + 0.1, z], -1, 0, 0.02); const q = top(0.35, 1.05); k.box([0.29, q - 0.02, s * 1.05 - 0.03], [0.41, q + 0.012, s * 1.05 + 0.03], STEEL, 0.6, 0.004); block([0.35, q + 0.075, s * 1.05], -1, 0, 0.02) })
  k.what = 'Davits and solar panels'; 
  // ---- Stern: rail, two solar panels, the dinghy.
  { const y = sheer(-6.6), POLE = STEEL
    // Davits: two plain stainless arms at the back, joined by poles across her (user). The upper pole carries the solar panels, as in the photo from the cabin top.
    const Z = 0.71, foot = -6.42, high = y + 1.42, out = -7.1, pole = (a: V, b: V, r = 0.021) => k.tube([a, b], r, POLE, 0.7, 14), joint = (p: V, r = 0.03) => k.put(new THREE.SphereGeometry(r, 14, 10), POLE, 0.7, p)
    both(s => {
      k.tube([[foot, y - 0.24, s * Z], [foot - 0.01, y + 0.5, s * Z], [foot - 0.03, high - 0.12, s * Z], [foot - 0.07, high - 0.03, s * Z], [foot - 0.16, high, s * Z], [out - 0.05, high + 0.04, s * Z]], 0.027, POLE, 0.7, 16); k.tube([[foot, y - 0.02, s * Z], [foot, y + 0.02, s * Z]], 0.055, POLE, 0.6, 18)
      pole([foot - 0.025, high - 0.42, s * Z], [foot - 0.4, high + 0.012, s * Z], 0.014); k.tube([[-6.09, y + 0.5, s * (breadth(-6.09) - 0.07)], [foot, y + 0.5, s * Z]], 0.014, POLE, 0.6, 8); k.tube([[-6.09, y + 0.23, s * (breadth(-6.09) - 0.078)], [foot, y + 0.23, s * Z]], 0.012, POLE, 0.6, 8)
      // A plain tackle from each arm: two blocks and the rope between them.
      const top1: V = [out, high - 0.09, s * Z], low: V = [out, y + 0.86, s * Z]; block(top1, 1, 0, 0.022); block(low, -1, 0, 0.022); for (const d of [-0.022, 0, 0.022]) k.wire([out + d, top1[1] - 0.03, s * Z], [out + d, low[1] + 0.03, s * Z], 0.005, ROPE); k.wire([out + 0.03, top1[1], s * Z], [foot - 0.06, y + 0.62, s * (Z + 0.03)], 0.005, ROPE); cleat(foot - 0.05, y + 0.58, s * (Z + 0.03)); moving(20, () => k.wire([out, low[1] - 0.05, s * Z], [out, y + 0.33, s * (Z - 0.12)], 0.006, WIRE))
    })
    for (const [x, h, r] of [[foot - 0.02, y + 0.66, 0.019], [foot - 0.045, high - 0.075, 0.022], [out - 0.03, high + 0.036, 0.021]]) { pole([x, h, -Z - (h > high - 0.1 && x > -6.6 ? 0.22 : 0)], [x, h, Z + (h > high - 0.1 && x > -6.6 ? 0.22 : 0)], r); both(s => joint([x, h, s * Z], r + 0.011)) }
    both(s => { const m = (dy: number) => new THREE.Matrix4().makeRotationZ(0.42).setPosition(foot - 0.03, high + 0.17 + dy, s * 0.42); k.put(new RoundedBoxGeometry(0.46, 0.022, 0.66, 2, 0.005), METAL, 0.7, m(0)); k.put(new THREE.BoxGeometry(0.42, 0.024, 0.62), [0.01, 0.014, 0.03], 0.7, m(0.002)); for (const z of [-0.15, 0.15]) k.box([foot - 0.065, high - 0.08, s * 0.42 + z - 0.022], [foot - 0.025, high + 0.165, s * 0.42 + z + 0.022], STEEL, 0.4) })
    k.what = 'Tinny'; 
  // The tinny: a small pressed aluminium dinghy, painted white with a dark blue bottom as in the lift photos, bow to starboard. Her ribs, seats, rowlocks and oars are the usual ones: invented.
    const aboard = k.feel.length, L = 2.5, m = new THREE.Matrix4().makeRotationY(-Math.PI / 2).premultiply(new THREE.Matrix4().makeTranslation(-7.08, y + 0.2, 0)), v = new THREE.Vector3(), rail = (t: number) => 0.42 + 0.14 * Math.max(t, 0) ** 2, half = (t: number) => t > 0 ? Math.max(1 - t ** 2.6, 0.012) : 1 - 0.18 * t * t
    const at = (a: number, b: number, inset: number, press = 0): V => { const t = a * 2 - 1, q = Math.abs(b), g = press * (Math.exp(-(((q - 0.4) / 0.025) ** 2)) + Math.exp(-(((q - 0.58) / 0.025) ** 2)) + Math.exp(-(((q - 0.76) / 0.025) ** 2))) * half(t), w = (0.62 - inset + g) * half(t), h = rail(t), up = inset + (0.06 + 0.25 * Math.max(t, 0) ** 3) * (1 - q) + (h - inset) * q ** 2.2; v.set(t * L / 2, up - g * 0.5, Math.sign(b) * w * q ** 0.55).applyMatrix4(m); return v.toArray() as V }, inside = (g: THREE.BufferGeometry, x: number, h: number, z: number, c: C, gloss: number) => { g.applyMatrix4(new THREE.Matrix4().makeTranslation(x, h, z).premultiply(m)); k.put(g, c, gloss) }
    const stern = Math.sign(at(0, 0, 0)[2] - at(0.5, 0, 0)[2]), ALLOY: C = [0.42, 0.43, 0.43]
    for (const e of [0, 0.012]) k.skin((u, w) => { const q = at(e, w * 2 - 1, 0); return [q[0], lerp(q[1], at(e, 1, 0)[1], u), q[2]] }, 4, 28, e ? ALLOY : WHITE, 0.33 - 0.03, p => [p[0], p[1], p[2] + (e ? 1 : -1) * stern])        // its square stern
    k.skin((u, w) => at(u, w * 2 - 1, 0, 0.011), 32, 96, p => { const t = p[2] * -stern / (L / 2), gap = y + 0.2 + rail(t) - p[1]; return p[1] < y + 0.4 ? [0.02, 0.05, 0.14] : gap > 0.075 && gap < 0.105 ? [0.03, 0.1, 0.32] : WHITE }, 0.36, () => [-7.08, y + 0.9, 0]); k.skin((u, w) => at(u, w * 2 - 1, 0.012), 24, 28, ALLOY, 0.3, p => [p[0] + (p[0] + 7.08) * 9, p[1] - 2, p[2] * 9])
    for (const b of [-1, 1]) k.tube(Array.from({ length: 25 }, (_, i) => at(i / 24, b, 0)), 0.016, METAL, 0.7, 10); k.tube([at(0, -1, 0), at(0, 1, 0)], 0.016, METAL, 0.7, 10); k.tube(Array.from({ length: 13 }, (_, i) => { const a = at(1, i / 12, 0), b = at(1, -i / 12, 0); return [(a[0] + b[0]) / 2, a[1], a[2]] as V }), 0.013, METAL, 0.6, 10)        // its gunwale
    for (const [u, h] of [[0.16, 0.27], [0.5, 0.27], [0.78, 0.31]]) { const t = u * 2 - 1, w = 0.62 * half(t) * 0.82; inside(new RoundedBoxGeometry(0.24, 0.022, w * 2, 2, 0.006), t * L / 2, h, 0, ALLOY, 0.6); for (const e of [-0.11, 0.11]) inside(new THREE.BoxGeometry(0.008, h - 0.13, w * 1.05), t * L / 2 + e, h / 2 + 0.065, 0, ALLOY, 0.3) }        // three seats
    for (let i = 1; i < 9; i++) { const u = i / 9; k.tube(Array.from({ length: 21 }, (_, j) => at(u, (j / 20 * 2 - 1) * 0.94, 0.02)), 0.008, ALLOY, 0.4, 6) }        // ribs
    inside(new RoundedBoxGeometry(0.035, 0.2, 0.34, 2, 0.008), -L / 2 - 0.004, 0.36, 0, WOOD, 0.25)        // pad for an outboard
    for (const b of [-1, 1]) { const p = at(0.44, b, 0); k.tube([[p[0], p[1], p[2]], [p[0], p[1] + 0.05, p[2]]], 0.01, STEEL, 0.7, 8); const o = new THREE.TorusGeometry(0.026, 0.006, 6, 14, Math.PI * 1.5); o.rotateZ(Math.PI * 0.75); k.put(o, STEEL, 0.7, [p[0], p[1] + 0.075, p[2]])
      const oar: V[] = [[-1.1, 0.33, b * 0.13], [0.45, 0.35, b * 0.16]].map(q => v.set(q[0], q[1], q[2]).applyMatrix4(m).toArray() as V); k.tube(oar, 0.018, WOOD, 0.35, 10); inside(new RoundedBoxGeometry(0.42, 0.012, 0.11, 2, 0.005), 0.6, 0.352, b * 0.162, WOOD, 0.35) }
    // Fittings of the dinghy: the usual ones for a pressed tinny, invented.
    const put = (g: THREE.BufferGeometry, x: number, h: number, z: number, c: C, gloss: number) => inside(g, x, h, z, c, gloss), at3 = (q: V): V => v.set(...q).applyMatrix4(m).toArray() as V, back = m.clone().invert(), pipe = (pts: V[], r: number | ((t: number) => number), c: C, gloss: number, sides = 12) => k.tube(pts.map(at3), r, c, gloss, sides), BLACK: C = [0.014, 0.014, 0.015]
    /** A body through level outlines, each: height, front, back, half width, how square (2 round, 5 nearly a box), and how its top slopes forward. */
    const loft = (rows: number[][], c: C, gloss: number, fine = 4, round = 40, curved = false) => {
      const row = (u: number) => { const t = u * (rows.length - 1), i = Math.min(Math.floor(t), rows.length - 2), f = t - i; return rows[i].map((q, j) => { const n = rows[i + 1][j]; if (!curved) return lerp(q, n, f); const a = rows[Math.max(i - 1, 0)][j], b = rows[Math.min(i + 2, rows.length - 1)][j]; return q + 0.5 * f * (n - a + f * (2 * a - 5 * q + 4 * n - b + f * (3 * (q - n) + b - a))) }) }, bow = (q: number, e: number) => Math.sign(q) * Math.abs(q) ** (2 / e)
      k.skin((u, w) => { const [h, front, rear, wide, e, slope] = row(u), a = w * 2 * Math.PI, x = (front - rear) / 2 * bow(Math.cos(a), e); return at3([(front + rear) / 2 + x, h + x * (slope ?? 0), wide * bow(Math.sin(a), e)]) }, (rows.length - 1) * fine, round, c, gloss, q => { const l = v.set(...q).applyMatrix4(back), h = Math.min(Math.max(l.y, Math.min(rows[0][0], rows[rows.length - 1][0]) + 0.004), Math.max(rows[0][0], rows[rows.length - 1][0]) - 0.004), near = rows.reduce((n, r) => Math.abs(r[0] - h) < Math.abs(n[0] - h) ? r : n); return at3([(near[1] + near[2]) / 2, h, 0]) }) }
    const rivet = (q: V, r = 0.0042) => { const g = new THREE.SphereGeometry(r, 6, 4); g.scale(1, 0.55, 1); k.put(g, [0.36, 0.37, 0.37], 0.6, q) }
    for (let i = 1; i < 9; i++) for (const b of [-0.9, -0.72, -0.5, 0.5, 0.72, 0.9]) rivet(at(i / 9, b, 0.03))        // along the ribs
    for (const [b, r] of [[0, 0.011], [-0.36, 0.008], [0.36, 0.008]]) k.tube(Array.from({ length: 27 }, (_, i) => at(0.02 + i / 26 * 0.93, b, -0.004)), r, [0.02, 0.05, 0.14], 0.3, 8)        // keel and skids that take the sand
    for (const b of [-1, 1]) {
      const c0 = at(0.0, b, 0), q = v.set(...c0).applyMatrix4(back).toArray() as V, side = Math.sign(q[2])        // corner knees and lifting handles on the transom
      const tri = new THREE.Shape(); tri.moveTo(0, 0); tri.lineTo(0.17, 0); tri.quadraticCurveTo(0.05, 0.05, 0, 0.17); tri.closePath(); const g = new THREE.ExtrudeGeometry(tri, { depth: 0.006, bevelEnabled: false }); g.rotateX(Math.PI / 2); if (side > 0) { g.scale(1, 1, -1); const o = g.attributes.position; for (let t = 0; t < o.count; t += 3) for (const e of [0, 1, 2]) { const w = o.array as Float32Array, s1 = w[(t + 1) * 3 + e]; w[(t + 1) * 3 + e] = w[(t + 2) * 3 + e]; w[(t + 2) * 3 + e] = s1 } g.computeVertexNormals() }
      put(g, q[0] + 0.006, q[1] + 0.004, q[2] - side * 0.004, ALLOY, 0.55); pipe([[-L / 2 - 0.004, 0.31, side * 0.3], [-L / 2 - 0.036, 0.318, side * 0.3], [-L / 2 - 0.04, 0.318, side * 0.34], [-L / 2 - 0.04, 0.318, side * 0.39], [-L / 2 - 0.036, 0.318, side * 0.43], [-L / 2 - 0.004, 0.31, side * 0.43]], 0.007, METAL, 0.7, 8)
      pipe([[0.0, 0.341, side * 0.147], [0.12, 0.343, side * 0.15]], 0.021, [0.03, 0.022, 0.016], 0.15, 12)        // leathers where the oars rest
    }
    { const tip = v.set(...at(0.985, 0, 0)).applyMatrix4(back).toArray() as V, knee = new THREE.Shape(); knee.moveTo(0, 0); knee.lineTo(-0.2, 0.1); knee.quadraticCurveTo(-0.15, 0, -0.2, -0.1); knee.closePath(); const g = new THREE.ExtrudeGeometry(knee, { depth: 0.006, bevelEnabled: false }); g.rotateX(-Math.PI / 2); put(g, L / 2 - 0.03, rail(0.95) + 0.002, 0, ALLOY, 0.55)
      const eye = new THREE.TorusGeometry(0.024, 0.006, 8, 18); eye.rotateY(0.0); put(eye, L / 2 + 0.018, Math.max(tip[1], 0.36), 0, STEEL, 0.8) }        // breasthook, and the ring her painter is made fast to
    pipe([[-L / 2 - 0.006, 0.1, 0.2], [-L / 2 - 0.02, 0.1, 0.2]], 0.014, BRONZE, 0.5, 12); pipe([[-L / 2 + 0.012, 0.1, 0.2], [-L / 2 + 0.026, 0.1, 0.2]], 0.011, BRONZE, 0.5, 10)        // drain bung
    for (const z of [-0.2, -0.07, 0.07, 0.2]) for (const [x0, x1] of [[-0.68, -0.14], [0.14, 0.56]]) put(new RoundedBoxGeometry(x1 - x0, 0.012, 0.11, 2, 0.004), (x0 + x1) / 2, 0.118 + Math.max(z * z - 0.01, 0) * 0.35, z, [0.2, 0.105, 0.045], 0.12)        // floor boards
    { // The fuel tank under the after seat, its hose and squeeze bulb, and a bailer.
      const x = -0.55, RED2: C = [0.33, 0.018, 0.012]; loft([[0.13, x + 0.1, x - 0.1, 0.09, 4], [0.14, x + 0.125, x - 0.125, 0.115, 5], [0.27, x + 0.125, x - 0.125, 0.115, 5], [0.295, x + 0.105, x - 0.105, 0.095, 4], [0.302, x + 0.03, x - 0.03, 0.03, 4], [0.302, x + 0.002, x - 0.002, 0.002, 3]], RED2, 0.4, 3, 36)
      pipe([[x - 0.02, 0.298, 0.04], [x - 0.02, 0.325, 0.04]], 0.026, BLACK, 0.2, 16); pipe([[x + 0.07, 0.296, -0.04], [x + 0.07, 0.33, -0.04], [x + 0.07, 0.333, 0.0], [x + 0.07, 0.33, 0.04], [x + 0.07, 0.296, 0.04]], 0.007, BLACK, 0.2, 8);
      const hose: V[] = [[x - 0.08, 0.3, -0.03], [x - 0.1, 0.33, -0.04], [x - 0.2, 0.25, -0.1], [x - 0.34, 0.16, -0.17], [x - 0.5, 0.2, -0.17], [x - 0.62, 0.36, -0.13], [x - 0.69, 0.49, -0.1], [x - 0.75, 0.53, -0.07]]; pipe(Array.from({ length: 29 }, (_, i) => new THREE.CatmullRomCurve3(hose.map(q => new THREE.Vector3(...q))).getPoint(i / 28).toArray() as V), t => t > 0.32 && t < 0.5 ? 0.007 + 0.012 * Math.sin((t - 0.32) / 0.18 * Math.PI) ** 0.6 : 0.0058, BLACK, 0.25, 10)
      const cup = new THREE.CylinderGeometry(0.085, 0.065, 0.13, 20, 1, true), cup2 = cup.clone(); cup2.scale(-0.97, 1, 0.97); put(cup, 0.38, 0.195, 0.13, [0.5, 0.48, 0.4], 0.3); put(cup2, 0.38, 0.195, 0.13, [0.3, 0.29, 0.25], 0.2); const foot = new THREE.CircleGeometry(0.065, 20); foot.rotateX(-Math.PI / 2); put(foot, 0.38, 0.134, 0.13, [0.3, 0.29, 0.25], 0.2) }
    { const x = 0.86, h = 0.29; for (let i = 0; i < 5; i++) { const g = new THREE.TorusGeometry(0.085 - i * 0.006, 0.007, 6, 26); g.rotateX(Math.PI / 2 + 0.05 * (i % 2 ? 1 : -1)); put(g, x + 0.003 * i, h + 0.034 + i * 0.011, 0.004 * (i % 3), ROPE, 0) } }        // spare line coiled in the bow
    // The clamp that holds the motor: two hooks over the transom, each with its screw, and the pin she tilts on. These stay with the boat.
    for (const z of [-0.075, 0.075]) { const lug = (x0: number, h0: number, x1: number, h1: number, w = 0.011) => put(new RoundedBoxGeometry(x1 - x0, h1 - h0, w * 2, 2, 0.004), (x0 + x1) / 2, (h0 + h1) / 2, z, METAL, 0.55); lug(-1.305, 0.465, -1.185, 0.492); lug(-1.21, 0.372, -1.185, 0.48); lug(-1.305, 0.25, -1.279, 0.48); pipe([[-1.31, 0.5, z - 0.014], [-1.31, 0.5, z + 0.014]], 0.019, METAL, 0.55, 16)
      pipe([[-1.226, 0.4, z], [-1.115, 0.4, z]], 0.0062, STEEL, 0.75, 10); pipe([[-1.234, 0.4, z], [-1.226, 0.4, z]], 0.019, STEEL, 0.6, 16); const a = z < 0 ? 0.5 : -0.35; pipe([[-1.118, 0.4 - 0.036 * Math.cos(a), z - 0.036 * Math.sin(a)], [-1.118, 0.4 + 0.036 * Math.cos(a), z + 0.036 * Math.sin(a)]], 0.0058, STEEL, 0.75, 8); pipe([[-1.13, 0.4, z], [-1.108, 0.4, z]], 0.0105, STEEL, 0.6, 10); for (let i = 0; i < 4; i++) pipe([[-1.292, 0.27 + i * 0.026, z - 0.0125], [-1.292, 0.27 + i * 0.026, z + 0.0125]], 0.0045, BLACK, 0.06, 8) }
    pipe([[-1.31, 0.5, -0.1], [-1.31, 0.5, 0.1]], 0.0085, STEEL, 0.75, 12); for (const z of [-0.1, 0.1]) pipe([[-1.31, 0.5, z - 0.005], [-1.31, 0.5, z + 0.005]], 0.0145, STEEL, 0.7, 6); pipe([[-1.292, 0.296, -0.1], [-1.292, 0.296, 0.1], [-1.292, 0.282, 0.106]], 0.005, STEEL, 0.75, 8)
    for (let i = aboard + 2; i < k.feel.length; i += 3) k.feel[i] = 18
    k.what = 'Tinny outboard'; 
  // Her outboard: about 6 horsepower, dark blue and almost black like the user's own. A two-stroke of no make: the shapes common to small motors of the 1970s to 1990s, looked up in photos. No name on it.
    moving(19, () => { const NAVY: C = [0.008, 0.013, 0.034], GREY: C = [0.022, 0.026, 0.036], PALE: C = [0.5, 0.52, 0.55], X = -L / 2 - 0.1
      // Lower pan, rubber seal, cowl with its top falling away aft, and two lines round it.
      loft([[0.488, X + 0.05, X - 0.06, 0.044, 2.2], [0.512, X + 0.062, X - 0.085, 0.056, 2.4], [0.54, X + 0.108, X - 0.165, 0.094, 3], [0.57, X + 0.134, X - 0.218, 0.113, 3.6], [0.612, X + 0.138, X - 0.23, 0.118, 4]], GREY, 0.4, 5, 56, true); loft([[0.61, X + 0.134, X - 0.226, 0.114, 4], [0.611, X + 0.1415, X - 0.2335, 0.1215, 4], [0.62, X + 0.1415, X - 0.2335, 0.1215, 4], [0.621, X + 0.13, X - 0.222, 0.11, 4]], BLACK, 0.12, 1)
      const cowl = [[0.619, X + 0.134, X - 0.227, 0.1155, 4], [0.68, X + 0.131, X - 0.23, 0.1155, 4], ...Array.from({ length: 11 }, (_, i) => { const a = i / 10 * Math.PI / 2, d = 1 - Math.cos(a), u = Math.sin(a); return [0.72 + 0.086 * u, X + 0.127 - 0.07 * d, X - 0.229 + 0.075 * d, 0.1145 - 0.055 * d, 4 - 0.7 * d, 0.1 * u] }), [0.807, X - 0.04, X - 0.05, 0.003, 2, 0.1]]; loft(cowl, NAVY, 0.62, 2, 72)
      for (const [h, t] of [[0.655, 0.0095], [0.6695, 0.003]]) loft([[h, X + 0.1335, X - 0.2305, 0.1168, 4], [h + t, X + 0.133, X - 0.231, 0.1168, 4]], PALE, 0.5, 1, 56)
      loft([[0.797, X + 0.058, X - 0.03, 0.036, 3.4, 0.1], [0.813, X + 0.054, X - 0.03, 0.034, 3.4, 0.1], [0.818, X + 0.042, X - 0.022, 0.026, 3, 0.1], [0.8185, X + 0.012, X + 0.008, 0.002, 2, 0.1]], GREY, 0.45, 2, 28)        // the hump over the flywheel
      for (let i = 0; i < 5; i++) put(new RoundedBoxGeometry(0.012, 0.0065, 0.128 - i * 0.004, 2, 0.002), X - 0.2275 + i * 0.0006, 0.695 + i * 0.0135, 0, BLACK, 0.06)        // air slots at the back
      put(new RoundedBoxGeometry(0.014, 0.05, 0.034, 2, 0.004), X - 0.236, 0.612, 0, STEEL, 0.7); put(new RoundedBoxGeometry(0.014, 0.02, 0.026, 2, 0.004), X - 0.243, 0.596, 0, BLACK, 0.2); for (const z of [-1, 1]) put(new RoundedBoxGeometry(0.03, 0.036, 0.01, 2, 0.003), X + 0.02, 0.612, z * 0.1225, STEEL, 0.65)        // catches
      pipe([[X - 0.225, 0.556, -0.055], [X - 0.262, 0.553, -0.05], [X - 0.27, 0.553, -0.03], [X - 0.27, 0.553, 0.03], [X - 0.262, 0.553, 0.05], [X - 0.225, 0.556, 0.055]], 0.0085, GREY, 0.35, 10)        // carrying handle
      // Pull starter, stop button, choke, gear lever and the tell-tale water outlet.
      pipe([[X + 0.125, 0.69, 0], [X + 0.141, 0.69, 0]], 0.013, GREY, 0.3, 14); pipe([[X + 0.15, 0.69, -0.034], [X + 0.152, 0.69, -0.02], [X + 0.151, 0.69, 0], [X + 0.152, 0.69, 0.02], [X + 0.15, 0.69, 0.034]], t => 0.0095 - 0.002 * Math.abs(t * 2 - 1), BLACK, 0.2, 10); pipe([[X + 0.13, 0.58, -0.062], [X + 0.143, 0.58, -0.062]], 0.011, BLACK, 0.2, 12); pipe([[X + 0.143, 0.58, -0.062], [X + 0.149, 0.58, -0.062]], 0.0075, [0.45, 0.02, 0.015], 0.4, 12); pipe([[X + 0.13, 0.585, -0.02], [X + 0.158, 0.585, -0.02], [X + 0.166, 0.585, -0.02]], t => t < 0.6 ? 0.004 : 0.01, BLACK, 0.3, 10)
      pipe([[X + 0.02, 0.56, 0.1], [X + 0.02, 0.56, 0.128]], 0.011, STEEL, 0.6, 12); pipe([[X + 0.02, 0.56, 0.125], [X + 0.045, 0.6, 0.133], [X + 0.06, 0.632, 0.14]], 0.0055, STEEL, 0.7, 8); { const g = new THREE.SphereGeometry(0.0115, 14, 10); put(g, X + 0.062, 0.637, 0.141, BLACK, 0.3) } pipe([[X - 0.17, 0.548, 0.085], [X - 0.176, 0.544, 0.098]], 0.005, BLACK, 0.2, 8)
      // The leg: slim at the top, widening aft into the plate over the propeller.
      loft([[0.5, X + 0.044, X - 0.05, 0.037, 2.3], [0.4, X + 0.04, X - 0.05, 0.033, 2.3], [0.24, X + 0.04, X - 0.056, 0.0315, 2.3], [0.13, X + 0.044, X - 0.068, 0.031, 2.2], [0.06, X + 0.05, X - 0.092, 0.03, 2.1], [0.012, X + 0.056, X - 0.128, 0.03, 2]], NAVY, 0.5, 6, 32, true); for (const [h, q, w] of [[0.455, 0.052, 0.0365], [0.236, 0.0585, 0.0335]]) loft([[h - 0.002, X + 0.036, X - q + 0.005, w - 0.005, 2.3], [h, X + 0.0445, X - q, w, 2.3], [h + 0.012, X + 0.0445, X - q, w, 2.3], [h + 0.014, X + 0.036, X - q + 0.005, w - 0.005, 2.3]], GREY, 0.4, 1, 32)
      const slab = (h: number, t: number, front: number, rear: number, wide: number) => loft([[h - t, X + front, X - front * 0, 0.002, 2.4], [h - t, X + front, X - rear, wide, 2.6], [h, X + front, X - rear, wide, 2.6], [h, X + front, X - front * 0, 0.002, 2.4]], NAVY, 0.5, 1, 40); slab(0.014, 0.008, 0.058, 0.2, 0.082); slab(0.085, 0.006, 0.052, 0.11, 0.052)
      loft([[0.01, X + 0.056, X - 0.09, 0.021, 2], [-0.05, X + 0.05, X - 0.066, 0.018, 2], [-0.115, X + 0.052, X - 0.07, 0.018, 2]], NAVY, 0.5, 6, 28, true); for (const z of [-1, 1]) for (let i = 0; i < 3; i++) put(new RoundedBoxGeometry(0.024, 0.0035, 0.004, 1, 0.001), X + 0.014, -0.046 - i * 0.009, z * 0.0175, BLACK, 0.06)        // water intake
      pipe(Array.from({ length: 17 }, (_, i) => [X + 0.125 - i / 16 * 0.255, -0.13, 0] as V), t => 0.0335 * Math.min(Math.sqrt(Math.max(1 - (1 - Math.min(t / 0.42, 1)) ** 2, 0.004)), 1 - 0.28 * Math.max((t - 0.55) / 0.45, 0) ** 1.6), NAVY, 0.5, 22)
      loft([[-0.15, X + 0.04, X - 0.062, 0.0095, 2], [-0.2, X + 0.014, X - 0.068, 0.0065, 2], [-0.252, X - 0.022, X - 0.07, 0.0035, 2], [-0.262, X - 0.045, X - 0.062, 0.001, 2]], NAVY, 0.45, 6, 20, true); { const g = new RoundedBoxGeometry(0.052, 0.036, 0.007, 2, 0.003); g.rotateY(0.08); put(g, X - 0.142, -0.012, 0, [0.42, 0.42, 0.43], 0.15) }        // skeg, and the little zinc under the plate
      // Three twisted blades on their hub, with the nut and split pin.
      pipe([[X - 0.133, -0.13, 0], [X - 0.14, -0.13, 0], [X - 0.19, -0.13, 0], [X - 0.196, -0.13, 0]], t => [0.0215, 0.024, 0.0215, 0.017][Math.round(t * 3)], ALLOY, 0.5, 18); pipe([[X - 0.196, -0.13, 0], [X - 0.206, -0.13, 0], [X - 0.214, -0.13, 0]], t => 0.011 - 0.006 * t, STEEL, 0.7, 12); pipe([[X - 0.202, -0.13, -0.015], [X - 0.202, -0.13, 0.015]], 0.0016, STEEL, 0.7, 6)
      for (let i = 0; i < 3; i++) for (const e of [-1, 1]) k.skin((u, w) => { const r = 0.019 + 0.071 * u, chord = (0.034 + 0.05 * Math.sin(Math.min(u * 1.15, 1) * Math.PI * 0.62)) * Math.sqrt(Math.max(1 - Math.max((u - 0.55) / 0.45, 0) ** 2.4, 0.0004)), c = (w - 0.5) * chord, p = Math.atan(0.165 / (2 * Math.PI * r)), a = i * 2.0944 + c * Math.cos(p) / r + u * 0.16, thick = e * 0.0021 * (1 - 0.6 * u) * (1 - (2 * w - 1) ** 2); return at3([X - 0.165 + c * Math.sin(p) + thick - u * 0.008, -0.13 + r * Math.cos(a), r * Math.sin(a)]) }, 18, 10, ALLOY, 0.6, q => { const l = v.set(...q).applyMatrix4(back); return at3([l.x - e * 0.05, l.y, l.z]) })
      // Swivel: the tube she steers in, held to the leg above and below.
      pipe([[-1.31, 0.268, 0], [-1.31, 0.485, 0]], 0.0195, METAL, 0.5, 18); for (const h of [0.262, 0.468]) put(new RoundedBoxGeometry(0.055, 0.024, 0.046, 2, 0.006), -1.325, h, 0, METAL, 0.5); pipe([[-1.31, 0.5, -0.062], [-1.31, 0.5, 0.062]], 0.0155, METAL, 0.5, 16)
      // Tiller: hinged at the pan, with a ribbed twist grip and the throttle marks on its collar.
      const Z = 0.034; pipe([[X + 0.14, 0.592, Z - 0.026], [X + 0.14, 0.592, Z + 0.026]], 0.017, GREY, 0.4, 16); pipe([[X + 0.14, 0.592, Z - 0.031], [X + 0.14, 0.592, Z + 0.031]], 0.0075, STEEL, 0.7, 6); const arm = (t: number): V => [X + 0.14 + t * 0.42, 0.592 + 0.04 * t, Z + 0.055 * t]
      pipe(Array.from({ length: 9 }, (_, i) => arm(i / 8 * 0.68)), t => 0.0185 - 0.0045 * t, NAVY, 0.5, 16); pipe([arm(0.67), arm(0.675), arm(0.72), arm(0.725)], 0.0195, GREY, 0.35, 20); for (let i = 0; i < 4; i++) { const q = arm(0.697); put(new THREE.BoxGeometry(0.014 - i * 0.002, 0.0012, 0.002), q[0], q[1] + 0.0194, q[2] - 0.006 + i * 0.004, PALE, 0.3) }
      pipe(Array.from({ length: 34 }, (_, i) => arm(0.725 + i / 33 * 0.275)), t => t > 0.95 ? 0.0165 : 0.0158 + 0.0014 * Math.sin(t * Math.PI) + (Math.round(t * 33) % 2 ? 0.0012 : 0), BLACK, 0.08, 18) }) }
  k.what = 'Anchor'; 
  // ---- The anchor and what guides it, from the two photos of her on the slip: a tall white frame and a low one that the shank slides through, a roller with round white cheeks, and a fat white roller at the tip. It hangs on the port side, as the user drew it.
  { const y = sprit, P = PORT, a = Math.atan(RISE), tilt = (x: number, dy: number, z: number) => new THREE.Matrix4().makeRotationZ(a).setPosition(x, y(x) + dy, z), bar = (x: number, dy: number, z: number, w: number, h: number, d: number, c: C, gloss = 0.3) => k.put(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.3), c, gloss, tilt(x, dy, z))
    for (const [x, tall] of [[SPRIT - 1.42, 0.17], [SPRIT - 0.86, 0.36]]) { for (const s of [-1, 1]) { bar(x, tall / 2 - 0.02, P + s * 0.085, 0.05, tall + 0.04, 0.012, WHITE); bar(x - 0.055, tall / 2 - 0.02, P + s * 0.085, 0.012, tall * 0.9, 0.03, RUST, 0.1) } bar(x - 0.02, tall, P, 0.1, 0.012, 0.182, WHITE); bar(x - 0.02, -0.035, (P - 0.12) / 2 - 0.045, 0.1, 0.02, Math.abs(P) - 0.0, STEEL, 0.4) }
    { const x = SPRIT - 0.5; k.tube([[x, y(x) - 0.005, P - 0.1], [x, y(x) - 0.005, -0.12]], 0.014, STEEL, 0.7, 10); k.tube([[x, y(x) - 0.005, P - 0.066], [x, y(x) - 0.005, P], [x, y(x) - 0.005, P + 0.066]], t => 0.05 - 0.02 * Math.sin(t * Math.PI), DARK, 0.2, 18); for (const s of [-1, 1]) k.tube([[x, y(x) - 0.005, P + s * 0.07], [x, y(x) - 0.005, P + s * 0.082]], 0.078, WHITE, 0.33 - 0.02, 26); k.tube([[x, y(x) - 0.005, P - 0.083], [x, y(x) - 0.005, P - 0.1]], 0.02, RUST, 0.2, 10) }
    { const x = SPRIT - 0.09; k.tube([[x, y(x) + 0.0, P - 0.1], [x, y(x) + 0.0, P - 0.09], [x, y(x), P], [x, y(x), P + 0.09], [x, y(x), P + 0.1]], t => [0.03, 0.052, 0.036, 0.052, 0.03][Math.round(t * 4)], WHITE, 0.3, 18); bar(x - 0.03, 0, P + 0.13, 0.16, 0.05, 0.02, STEEL, 0.5); bar(x - 0.03, 0, P - 0.115, 0.16, 0.05, 0.014, STEEL, 0.5) }
    both(s => { k.put(new THREE.SphereGeometry(0.06, 16, 12), WHITE, 0.3, [5.35, y(5.35), s * 0.24]); k.tube([[SPRIT - 0.3, y(SPRIT - 0.3), s * 0.143], [SPRIT - 0.03, y(SPRIT - 0.03), s * 0.118]], 0.072, WHITE, 0.3, 18) })        // round ends where the pipes meet her deck, and thick sleeves at the tip
    moving(11, () => plough(k, new THREE.Matrix4().makeRotationZ(a).setPosition(SPRIT - 0.04, y(SPRIT) + 0.045, P)))
    moving(14, () => k.tube([[SPRIT - 1.08, y(SPRIT - 1.08) + 0.05, P], [SPRIT - 0.5, y(SPRIT - 0.5) + 0.05, P], [SPRIT - 0.09, y(SPRIT - 0.09) + 0.055, P], [SPRIT - 0.05, y(SPRIT) + 0.03, P]], 0.015, RUST, 0, 8, true))        // chain along the roller while the anchor is away
    k.tube(Array.from({ length: 9 }, (_, i) => { const x = lerp(SPRIT - 1.08, 6.35, i / 8); return [x, y(x) + 0.05 - 0.05 * Math.sin(i / 8 * Math.PI), P * (1 - 0.35 * step(0.4, 1, i / 8))] as V }), 0.015, RUST, 0, 8, true) }
  k.what = 'Fenders'; 
  // ---- Fenders, hung out on whichever side she lies alongside; parts 12 to port and 13 to starboard.
  both(s => moving(s < 0 ? 12 : 13, () => { for (const x of [2.7, 0.3, -2.1, -4.4]) { const z = s * (width(x, 0.7) + 0.135), y0 = 0.22; k.tube([[x, y0, z], [x, y0 + 0.02, z], [x, y0 + 0.07, z], [x, y0 + 0.14, z], [x, y0 + 0.5, z], [x, y0 + 0.57, z], [x, y0 + 0.62, z], [x, y0 + 0.64, z]], t => [0.025, 0.05, 0.095, 0.115, 0.115, 0.095, 0.05, 0.025][Math.round(t * 7)], [0.6, 0.61, 0.6], 0.3, 20); for (const h of [0.005, 0.6]) k.tube([[x, y0 + h, z], [x, y0 + h + 0.045, z]], 0.034, [0.02, 0.08, 0.3], 0.3, 14); k.tube([[x, y0 + 0.64, z], [x, sheer(x) + 0.03, s * (breadth(x) + 0.03)], [x, sheer(x) + 0.05, s * (breadth(x) - 0.08)]], 0.008, ROPE, 0, 6) } }))
  k.put(new THREE.SphereGeometry(0.035, 12, 8), WHITE, 0.93, [MAIN + 0.05, TOP + 0.13, 0], 0.035); k.tube([[MAIN + 0.05, TOP + 0.03, 0], [MAIN + 0.05, TOP + 0.1, 0]], 0.022, DARK, 0.3, 10)        // the anchor light, at the masthead
  k.what = 'Coiled rope'; 
  // ---- Rope hung in coils, as in the photos.
  for (const [x, s] of [[1.9, 1], [1.02, -1], [-2.2, 1]]) { const z = s * (breadth(x) - 0.12), y = sheer(x) + 0.3; for (let i = 0; i < 5; i++) { const g = new THREE.TorusGeometry(0.1 + i * 0.007, 0.011, 6, 18); g.scale(0.75, 1.5 + i * 0.05, 1); k.put(g, ROPE, 0, [x + i * 0.012, y - i * 0.01, z + (i - 2) * 0.018]) } } void CANVAS
  k.what = 'Navigation lights'; 
  // ---- Navigation lights: a black hood behind each lens, open the way the lamp must be seen. Their places are usual ones, not from the photos.
  { const lens = (at: V, c: C, r: number) => { const g = new THREE.CylinderGeometry(r, r, r * 1.7, 14); k.put(g, c, 0.7, at); for (const e of [-1, 1]) k.put(new THREE.CylinderGeometry(r * 1.25, r * 1.25, r * 0.5, 14), DARK, 0.3, [at[0], at[1] + e * r * 1.08, at[2]]) }, tint: Record<string, C> = { port: [0.35, 0.012, 0.01], starboard: [0.01, 0.22, 0.07] }
    for (const { lamp, at } of KETCH_LAMPS) { lens(at, tint[lamp] ?? WHITE, 0.034); const s = Math.sign(at[2])
      if (lamp === 'port' || lamp === 'starboard') { k.box([at[0] - 0.09, at[1] - 0.06, at[2] - s * 0.045 - 0.006], [at[0] + 0.07, at[1] + 0.06, at[2] - s * 0.045 + 0.006], DARK, 0.3, 0.003); k.box([at[0] - 0.09, at[1] - 0.06, Math.min(at[2] - s * 0.045, at[2] + s * 0.02)], [at[0] - 0.078, at[1] + 0.06, Math.max(at[2] - s * 0.045, at[2] + s * 0.02)], DARK, 0.3, 0.003); k.box([at[0] - 0.02, at[1] - 0.05, at[2] - s * 0.045 - 0.03], [at[0] + 0.02, at[1] + 0.05, at[2] - s * 0.045 + 0.03], STEEL, 0.6, 0.003) }
      else if (lamp === 'stern') k.tube([[at[0], at[1] - 0.05, 0], [at[0], at[1] - 0.1, 0], [at[0] + 0.12, at[1] - 0.12, 0]], 0.012, STEEL, 0.6, 10); else k.box([at[0] - 0.1, at[1] - 0.05, -0.02], [at[0] - 0.02, at[1] + 0.05, 0.02], DARK, 0.3, 0.004) }
    moving(18, () => { const own = new THREE.Matrix4().makeRotationY(-Math.PI / 2).premultiply(new THREE.Matrix4().makeTranslation(HUNG.x, HUNG.y, 0)), q = new THREE.Vector3(), at = (x: number, y: number, z: number): V => q.set(x, y, z).applyMatrix4(own).toArray() as V
      for (const { lamp, at: [x, y, z] } of TINNY_LAMPS) { lens(at(x, y, z), tint[lamp] ?? WHITE, 0.022); if (lamp === 'round') k.tube([at(x, 0.36, z), at(x, y - 0.03, z)], 0.009, METAL, 0.6, 10); else k.tube([at(x, 0.52, z * 0.5), at(x, y - 0.03, z)], 0.008, METAL, 0.6, 8) } }) }
  revise(k, glass, edits, out)
  const n = k.pos.length / 3, sky = shade(k), feel = new Float32Array(n * 4); for (let i = 0; i < n; i++) feel.set([k.feel[i * 3], k.feel[i * 3 + 1], k.feel[i * 3 + 2], sky[i]], i * 4)
  const g = new THREE.BufferGeometry(), set = (name: string, a: number[] | Float32Array, s: number) => g.setAttribute(name, new THREE.BufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), s)); /** How far each point of the rails stands off the gunwale, 0 to 1: they tremble with the engine. */ const rails = new Float32Array(k.pos.length / 3); for (let i = 0; i < rails.length; i++) { const x = k.pos[i * 3], up = k.pos[i * 3 + 1] - sheer(Math.min(Math.max(x, STERN), BOW)); if (x > -6.6 && x < 5.4 && up > 0.03 && up < 1 && Math.abs(k.pos[i * 3 + 2]) > breadth(x) - 0.17) rails[i] = Math.min(up / 0.7, 1) } set('rails', rails, 1); set('position', k.pos, 3); set('normal', k.nor, 3); set('paint', k.col, 3); set('feel', feel, 4)
  const gp: number[] = [], gn: number[] = []; for (const q of glass) { const f = q.index ? q.toNonIndexed() : q; gp.push(...f.attributes.position.array); gn.push(...f.attributes.normal.array) } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(gn, 3)); return { body: share(g), glass: G }
}

// Cockpit dimensions in metres from the sole. Bow is +x, starboard is +z.
function cockpit(k: Kit, floor: number, moving: (part: number, f: () => void) => void) {
  const teak: C = [0.46,0.22,0.067], seat = floor+0.55, step = floor+0.30
  function locker(a:number,b:number,left:number,right:number,h:number,count:number,parts:(z:number)=>number) {
    const pitch = (right-left)/count
    for(let i=0;i<count;i++){
      const z = left+i*pitch
      if(!i||parts(z)!==parts(z-pitch)){let n=i;while(n<count&&parts(left+n*pitch)===parts(z))n++;moving(parts(z),()=>{k.box([a,floor,z],[b,h-0.04,left+n*pitch],WHITE,0.25,0);k.box([a,h-0.04,z],[b,h-0.023,left+n*pitch],WOOD,0.25,0)})}
      moving(parts(z),()=>k.box([a,h-0.023,z+0.002],[b,h,z+pitch-0.002],h===step ? [0.23,0.105,0.024] : i%3===1 ? [0.4,0.18,0.05] : teak,0.4,0.004))
    }
  }
  locker(-2.825,-1.465,-0.985,-0.405,seat,7,z=>z<-0.65?16:17)
  locker(-2.825,-1.465,0.04,0.615,seat,7,()=>0)
  locker(-2.825,-2.39,-0.405,0.04,seat,5,()=>17)
  locker(-2.39,-1.965,-0.405,0.04,step,5,()=>0)

  // The way down. Its treads belong to the rooms below (rooms.ts).
  for(const z of [-0.15,0.59]){
    k.box([-0.54,1.45,z],[-0.06,1.6,z+0.03],WOOD)
    k.box([-0.56,1.6,z-0.01],[-0.06,1.65,z+0.04],teak)
  }
  k.box([-0.1,1.6,-0.15],[-0.06,1.65,0.62],teak)
  // Starboard hinge, door shown open into the well.
  const door = new THREE.BoxGeometry(0.705,0.88,0.035)
  door.rotateY(-0.34)
  k.put(door,WHITE,0.32,[-0.89,floor+0.46,0.46])
  k.put(new THREE.SphereGeometry(0.028),BRONZE,0.6,[-1.15,1.32,0.335])
  for(const y of [0.78,1.38]) k.tube([[-0.55,y,0.58],[-0.55,y+0.105,0.58]],0.019,BRONZE)
  // Port throttle
  moving(16, () => { k.box([-0.96,1.16,-0.99],[-0.69,1.36,-0.94],WHITE)
  k.tube([[-0.81,1.26,-0.94],[-0.81,1.26,-0.89]],0.052,STEEL)
  k.tube([[-0.81,1.26,-0.89],[-0.75,1.48,-0.89]],0.014,METAL)
  k.put(new THREE.SphereGeometry(0.036),DARK,0.4,[-0.75,1.48,-0.89]) })
}

// Faceted windscreen. Centre occupies half the span, with two swept wings.
function fitWindscreen(k:Kit,glass:THREE.BufferGeometry[],front:(u:number,w:number)=>V,breaks:number[],board:(a:V,b:V,n:V,wide:number,thick?:number)=>void) {
  for(let i=0;i<3;i++){
    const a=breaks[i], b=breaks[i+1], margin=i===1?0.046:0.094
    const inward:V=[-1,-0.44,(1-i)*0.4]
    wall(k,glass,[front(a,0),front(b,0),front(b,1),front(a,1)],0.05,[[margin,0.2,1-margin,0.88]],inward)
    board(front(a,0.095),front(b,0.095),inward,0.13,0.014)
    board(front(a,0.945),front(b,0.945),inward,0.075,0.014)
  }
  for(const u of [0.02,0.25,0.75,0.98])
    board(front(u,0.04),front(u,0.985),[-1,-0.44,0],0.085)
}
