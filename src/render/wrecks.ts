// The Tangalooma Wrecks: fifteen old dredges, barges and small ships of the Queensland Government, scuttled from 1963 to 1984.
// Measured: the line they lie on, from satellite (Sentinel-2, 10 m). Published: names, kinds, which lies next to which, which are wholly under water, and the size of Uki and Bermagui. The rest is estimated: other sizes from ships of their kind,
// and what stands above the water from the outlines in an old photo of the user's, taken from the anchorage. See DATA.md.
import * as THREE from 'three/webgpu'
import { attribute, mx_noise_float, positionWorld, vec2, vec3, vec4, mix, normalWorld, normalize, float, smoothstep, varying, max, dot, cross, cameraPosition, reflect, texture, fract, floor, fwidth, select, dFdx, dFdy, sign } from 'three/tsl'
import { rustMaps, TILE } from './rust.ts'
import { ORIGIN } from '../sim/geo.ts'
import type { Solid } from './close.ts'
import type { Terrain } from '../sim/terrain.ts'
import { U, curved, trueHeight, finish, behindWater, litBy, sunHere } from './shared.ts'

const LINE: [number, number][] = [[180, 140], [180, 168], [190, 192], [199, 215], [195, 238], [199, 266], [207, 293]]
  .map(([px, py]) => [536656.4 + (px - 256) * 2.734 - ORIGIN.e, ORIGIN.n - (6995346 + (256 - py) * 2.734)])
export const WRECKS_AT = LINE[3]
type V = [number, number, number]
type Kind = 'bucket' | 'suction' | 'hopper' | 'ship' | 'launch' | 'flat'
interface Wreck { name: string; kind: Kind; /** Metres. */ long: number; beam: number; /** Side of the hull above the water's middle level, m; below 0 for those under water. */ top: number; /** Leaning over, and by the head, degrees. */ list: number; trim: number; /** Turned off the line, degrees, and moved off it, m. */ turn: number; off: number; /** How much has rusted away, 0 to 1. */ gone: number; extra?: 'boiler' | 'tower' | 'bow' | 'funnel' | 'split' }
/** From north to south. */
export const WRECKS: Wreck[] = [
  { name: 'Kookaburra', kind: 'launch', long: 18, beam: 4.4, top: -0.6, list: 8, trim: 2, turn: 14, off: 2, gone: 0.35 },
  { name: 'Uki', kind: 'ship', long: 47, beam: 10.5, top: 1.5, list: -7, trim: -1.5, turn: -6, off: -2, gone: 0.55 },
  { name: 'Iceberg', kind: 'flat', long: 30, beam: 8, top: 1.2, list: 4, trim: 1, turn: 9, off: 4, gone: 0.4 },
  { name: 'Groper', kind: 'hopper', long: 48.8, beam: 8.6, top: 1.9, list: 6, trim: 1.5, turn: -4, off: -1, gone: 0.4, extra: 'funnel' },
  { name: 'Dolphin', kind: 'hopper', long: 38, beam: 7.6, top: 1.4, list: -3, trim: -4.5, turn: 5, off: 3, gone: 0.45, extra: 'bow' },
  { name: 'Pelican', kind: 'hopper', long: 36, beam: 7.6, top: -1.6, list: 5, trim: 0, turn: -8, off: -9, gone: 0.5 },
  { name: 'Bermagui', kind: 'ship', long: 44, beam: 9.8, top: -1.4, list: -9, trim: 1, turn: 4, off: 6, gone: 0.6 },
  { name: 'Remora', kind: 'suction', long: 52, beam: 9.6, top: 2.1, list: 5, trim: 0, turn: -3, off: 0, gone: 0.5, extra: 'split' },
  { name: 'Morwong', kind: 'suction', long: 44, beam: 9, top: 1.6, list: 13, trim: 2, turn: 8, off: 5, gone: 0.4 },
  { name: 'Bream', kind: 'hopper', long: 42, beam: 8, top: 1.7, list: -4, trim: 3.5, turn: -5, off: -8, gone: 0.4, extra: 'bow' },
  { name: 'Maryborough', kind: 'bucket', long: 46, beam: 9.6, top: 2.6, list: 2, trim: -1, turn: 3, off: -1, gone: 0.35, extra: 'tower' },
  { name: 'Stingaree', kind: 'flat', long: 28, beam: 7.6, top: 0.4, list: -5, trim: 1.5, turn: -12, off: 9, gone: 0.5 },
  { name: 'Platypus II', kind: 'suction', long: 50, beam: 10, top: 2.4, list: -3, trim: 1.5, turn: 5, off: -3, gone: 0.35, extra: 'boiler' },
  { name: 'Seal', kind: 'hopper', long: 36, beam: 7.4, top: 0.5, list: 9, trim: -2, turn: -7, off: 8, gone: 0.5 },
  { name: 'Echeneis', kind: 'suction', long: 54, beam: 11, top: 2.7, list: -2, trim: 0.5, turn: 2, off: 0, gone: 0.2 },
]
/** Lumpy chance numbers from 0 to 1, the same every time. */
const chance = (a: number, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v) }
const soft = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v); return (chance(i, j) * (1 - s) + chance(i + 1, j) * s) * (1 - t) + (chance(i, j + 1) * (1 - s) + chance(i + 1, j + 1) * s) * t }
const WHOLE = [1, 1, 1, 1], EDGE = 0.12
/** Plates and bars, gathered in a wreck's own axes: x ahead, y up from her deck edge, z to starboard. bare: 1 for plate that shows its rust freshest. left: how much metal is left at each corner; it is eaten through below 0. plate: 1 where riveted plates show their joints. */
class Scrap {
  pos: number[] = []; bare: number[] = []; left: number[] = []; plate: number[] = []; private s: number; constructor(s: number) { this.s = s }
  r = () => chance(this.s += 1.37, 7.1)
  quad(a: V, b: V, c: V, d: V, bare = 0.5, left = WHOLE, plate = 0) { const p = [a, b, c, d]; for (const i of [0, 1, 2, 0, 2, 3]) { this.pos.push(...p[i]); this.bare.push(bare); this.left.push(left[i]); this.plate.push(plate) } }
  /** The same, unless it is eaten away altogether. */
  torn(p: [V, V, V, V], left: number[], bare: number, plate = 0) { if (Math.max(...left) > -EDGE) this.quad(...p, bare, left, plate) }
  bar(a: V, b: V, w: number, bare = 0.3, h = w) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = new THREE.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0); u.addScaledVector(d, -u.dot(d)).normalize(); const v = new THREE.Vector3().crossVectors(d, u), at = (p: V, i: number): V => { const q = i === 0 || i === 3 ? -1 : 1, t = i < 2 ? -1 : 1; return [p[0] + u.x * t * h / 2 + v.x * q * w / 2, p[1] + u.y * t * h / 2 + v.y * q * w / 2, p[2] + u.z * t * h / 2 + v.z * q * w / 2] }
    for (let i = 0; i < 4; i++) this.quad(at(a, i), at(b, i), at(b, (i + 1) % 4), at(a, (i + 1) % 4), bare); this.quad(at(a, 0), at(a, 1), at(a, 2), at(a, 3), bare); this.quad(at(b, 0), at(b, 1), at(b, 2), at(b, 3), bare)
  }
  /** A pipe, funnel or boiler. ragged: how torn its far end is, m. */
  pipe(a: V, b: V, r: number, ragged = 0, bare = 0.5, caps = false) {
    const N = 22, d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(); d.normalize(); const u = new THREE.Vector3(Math.abs(d.x) > 0.8 ? 0 : 1, Math.abs(d.x) > 0.8 ? 1 : 0, 0); u.addScaledVector(d, -u.dot(d)).normalize(); const v = new THREE.Vector3().crossVectors(d, u), at = (t: number, i: number, k = 1): V => { const A = i / N * 2 * Math.PI, c = Math.cos(A) * r * k, s = Math.sin(A) * r * k; return [a[0] + d.x * t + u.x * c + v.x * s, a[1] + d.y * t + u.y * c + v.y * s, a[2] + d.z * t + u.z * c + v.z * s] }, end = (i: number) => l - ragged * soft((i % N) * 0.7, l)
    for (let i = 0; i < N; i++) for (let j = 0; j < 5; j++) this.quad(at(end(i) * j / 5, i), at(end(i + 1) * j / 5, i + 1), at(end(i + 1) * (j + 1) / 5, i + 1), at(end(i) * (j + 1) / 5, i), bare); if (caps) for (const t of [0, l]) for (let i = 0; i < N; i++) this.quad(at(t, i), at(t, i + 1), at(t, i, 0), at(t, i, 0), bare)
    for (const t of [0.04, 0.5]) for (let i = 0; i < N; i++) this.quad(at(l * t, i, 1.05), at(l * t, i + 1, 1.05), at(l * t + 0.12, i + 1, 1.05), at(l * t + 0.12, i, 1.05), 0.3)        // the straps round it
  }
  /** An upright wall of plate from a to b, h high, with window holes, eaten away from the top. */
  wall(a: V, b: V, h: number, gone: number, windows = true) {
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(Math.round(l / 0.45), 2), m = Math.max(Math.round(h / 0.45), 2), k = this.r() * 90, at = (i: number, j: number): V => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n + h * j / m, a[2] + (b[2] - a[2]) * i / n + 0.05 * Math.sin(i * 1.7 + j)], left = (i: number, j: number) => soft((i - 0.5) * 0.33 + k, (j - 0.5) * 0.4) * 0.8 + soft((i - 0.5) * 1.1 + k, (j - 0.5) * 1.3) * 0.2 - gone * (0.12 + (j / m) ** 2 * 1.05)
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const t = (j + 0.5) / m, y = h * t, w = windows && (y % 2.5) > 1.0 && (y % 2.5) < 1.9 && t < 0.85 && (i % 5) > 2 && chance(Math.floor(i / 5) + k, j > m / 2 ? 1 : 0) > 0.3; if (!w) this.torn([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], [left(i, j), left(i + 1, j), left(i + 1, j + 1), left(i, j + 1)], 0.6, 1) }
    for (let i = 0; i <= n; i += 4) this.bar(at(i, 0), at(i, m), 0.09); this.bar(at(0, m), at(n, m), 0.1); this.bar(at(0, Math.round(m / 2)), at(n, Math.round(m / 2)), 0.08)        // its posts and rails stay longest
  }
  /** A deckhouse, storeys and all. */
  house(x0: number, x1: number, half: number, y: number, h: number, gone: number) {
    const c: V[] = [[x0, y, -half], [x1, y, -half], [x1, y, half], [x0, y, half]]; for (let i = 0; i < 4; i++) this.wall(c[i], c[(i + 1) % 4], h, gone); const n = Math.round((x1 - x0) / 0.8), k = this.r() * 50
    for (let f = 2.5; f <= h + 0.3; f += 2.5) for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) { const e = (a: number, b: number) => soft((a - 0.5) * 0.4 + k, (b - 0.5) * 0.5 + f) - gone * 0.95, p = (a: number, b: number): V => [x0 + (x1 - x0) * a / n, y + f - 0.15 * Math.sin(a + b), -half + 2 * half * b / 5]; this.torn([p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)], [e(i, j), e(i + 1, j), e(i + 1, j + 1), e(i, j + 1)], 0.8) }
  }
  /** Bare posts and beams where a deckhouse stood: as beside the boiler in the photo. */
  frame(x0: number, x1: number, half: number, y: number, h: number) { const n = Math.max(Math.round((x1 - x0) / 1.25), 2); for (const s of [-1, 1]) { for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; this.bar([x, y - 0.4, s * half], [x + 0.06 * (this.r() - 0.5), y + h, s * half], 0.13) } for (const t of [0.42, 0.97]) this.bar([x0, y + h * t, s * half], [x1, y + h * t - 0.12, s * half], 0.16) } for (let i = 0; i <= n; i += 2) this.bar([x0 + (x1 - x0) * i / n, y + h, -half], [x0 + (x1 - x0) * i / n, y + h, half], 0.12); this.quad([x0, y + h + 0.08, -half - 0.3], [x0 + (x1 - x0) * 0.8, y + h, -half - 0.3], [x0 + (x1 - x0) * 0.7, y + h - 0.05, half], [x0, y + h + 0.08, half], 0.7) }
  /** The hull: open topped, plates gone here and there, ribs showing through the holes. blunt: 1 for a barge's square ends. */
  hull(l: number, beam: number, deep: number, gone: number, blunt: number, split = 0) {
    const NX = Math.round(l / 0.75), NY = 12, k = this.r() * 100, half = (x: number, h: number) => { const t = x / l * 2, p = blunt > 0.5 ? 9 : t > 0 ? 2.6 : 4.5; return Math.max(beam / 2 * (1 - Math.abs(t) ** p) * (0.78 + 0.22 * Math.sqrt(h)), 0.05) * (h < 0.12 ? 0.8 + h * 1.6 : 1) }, sheer = (x: number) => { const t = x / l * 2; return (t > 0 ? 1.5 : 0.7) * t * t * (blunt > 0.5 ? 0.35 : 1) }
    const at = (i: number, j: number, s: number): V => { const h = j / NY, x = (i / NX - 0.5) * l, rake = Math.max(x / l * 2, 0) ** 6 * h * (blunt > 0.5 ? 0.5 : 1.6); return [x + rake, -deep + (deep + sheer(x)) * h, s * half(x, h)] }
    const left = (i: number, j: number, s: number) => { const h = j / NY, x = Math.abs(i / NX - 0.5); return soft((i - 0.5) * 0.24 + k, (j - 0.5) * 0.55 + s * 9) - gone * (h - 0.15) * 0.95 + Math.max(0.36 - h, 0) * 6 + Math.max(x - 0.42, 0) * 20 }
    for (const s of [-1, 1]) { for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) { const x = (i / NX - 0.5) * l, h = (j + 0.5) / NY; if (split && Math.abs(x - split) < 1.4 + h * 1.6 * soft(j * 0.8, 3)) continue; this.torn([at(i, j, s), at(i + 1, j, s), at(i + 1, j + 1, s), at(i, j + 1, s)], [left(i, j, s), left(i + 1, j, s), left(i + 1, j + 1, s), left(i, j + 1, s)], 0.4, 1) }
      for (let i = 1; i < NX; i += 2) { const x = (i / NX - 0.5) * l; if (split && Math.abs(x - split) < 2) continue; for (let j = 4; j < NY; j++) { const a = at(i, j, s), b = at(i, j + 1, s); if (j > NY - 3 && this.r() < gone * 0.4) break; this.bar([a[0], a[1], a[2] - s * 0.08], [b[0], b[1], b[2] - s * 0.08], 0.07, 0.3, 0.16) } }
      let on: V | null = null; for (let i = 0; i <= NX; i++) { const p = at(i, NY, s), x = (i / NX - 0.5) * l; if (on && !(split && Math.abs(x - split) < 3) && soft(i * 0.15 + k, s * 4) > gone * 0.55) this.bar(on, p, 0.2, 0.5, 0.12); on = p } }
    // What is left of the deck, and the beams that held it.
    const W = 6; for (let i = 0; i < NX; i++) { const x = (i / NX - 0.5) * l; if (split && Math.abs(x - split) < 3) continue; for (let j = 0; j < W; j++) { const p = (a: number, b: number): V => { const X = (a / NX - 0.5) * l; return [X, sheer(X) - 0.35 - 0.12 * Math.sin(a * 0.9 + b), (b / W * 2 - 1) * half(X, 1) * 0.97] }; const e = (a: number, b: number) => soft((a - 0.5) * 0.2 + k + 30, (b - 0.5) * 0.45) - 0.3 - gone * 0.5; this.torn([p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)], [e(i, j), e(i + 1, j), e(i + 1, j + 1), e(i, j + 1)], 0.9) } if (i % 3 === 0 && this.r() > gone * 0.4) this.bar([x, sheer(x) - 0.5, -half(x, 1)], [x, sheer(x) - 0.5 - 0.4 * this.r() * gone, half(x, 1)], 0.14) }
    return { sheer, half: (x: number) => half(x, 1) }
  }
}
/** Puts one wreck together. */
function build(w: Wreck, k: number): Scrap {
  const s = new Scrap(k * 17 + 5), L = w.long, B = w.beam, deep = w.kind === 'launch' ? 2 : w.kind === 'flat' ? 2.6 : 4.2, H = s.hull(L, B, deep, w.gone, w.kind === 'flat' ? 1 : w.kind === 'bucket' ? 0.8 : 0, w.extra === 'split' ? -L * 0.04 : 0), low = w.top < 0
  if (w.kind === 'launch') { s.house(-3.5, 0.5, 1.3, 0, 1.6, 0.8); s.pipe([-1.5, -1.2, 0], [1.2, -1.2, 0], 0.7, 0, 0.4, true); return s }
  if (w.kind === 'flat') { for (const x of [-L * 0.25, L * 0.25]) s.bar([x, -0.3, -B / 2], [x, -0.3, B / 2], 0.3); if (!low) { s.frame(-L * 0.42, -L * 0.24, B * 0.26, 0, 2.2); for (const z of [-1, 1]) s.pipe([L * 0.42, -0.3, z * B * 0.3], [L * 0.42, 0.9, z * B * 0.3], 0.16) } return s }
  if (w.kind === 'hopper' || w.kind === 'suction') { for (const z of [-1, 1]) s.wall([-L * 0.1, -0.4, z * B * 0.3], [L * 0.27, -0.4, z * B * 0.3], 1.6, w.gone * 0.8, false); for (let i = 0; i < 5; i++) { const x = -L * 0.08 + i * L * 0.08; s.bar([x, 1, -B * 0.3], [x, 1 - 0.4 * s.r(), B * 0.3], 0.2) } }        // the coaming of her hold
  s.pipe([-L * 0.3, -1.9, 0], [-L * 0.16, -1.9, 0], 1.35, 0, 0.5, true)                                    // boiler, down in the hull
  if (low) { s.house(-L * 0.3, -L * 0.16, B * 0.3, 0, 2, 0.75); s.bar([L * 0.3, 0, 0], [L * 0.12, 1.4, B * 0.4], 0.35); return s }
  if (w.extra === 'boiler') { s.pipe([-L * 0.2, -1, 0], [-L * 0.2 + 0.15, 6.6, 0.1], 1.35, 0.35, 0.6); s.frame(-L * 0.17, L * 0.02, B * 0.32, 1.4, 2.6); s.wall([-L * 0.17, 0, B * 0.32], [L * 0.02, 0, B * 0.32], 1.5, 0.4, false); s.wall([-L * 0.17, 0, -B * 0.32], [L * 0.02, 0, -B * 0.32], 1.5, 0.5, false); s.house(-L * 0.42, -L * 0.28, B * 0.33, 0, 2.6, 0.55) }
  else if (w.extra === 'tower') {
    // The bucket dredge: houses either side of the tower, and the ladder that carried the chain of buckets slanting up to its top.
    s.house(-L * 0.2, L * 0.04, B * 0.42, 0, 5.2, 0.35); s.house(L * 0.05, L * 0.2, B * 0.4, 0, 3, 0.5); s.house(-L * 0.38, -L * 0.22, B * 0.36, 0, 2.6, 0.6); const y = 7.6, x = -L * 0.06; for (const z of [-1, 1]) { s.bar([x - 2.4, 0, z * 1.7], [x - 0.4, y, z * 1.1], 0.34); s.bar([x + 2.4, 0, z * 1.7], [x + 0.4, y, z * 1.1], 0.34); s.bar([x - 1.4, 3.8, z * 1.4], [x + 1.4, 3.8, z * 1.4], 0.24); s.bar([x + 0.2, y - 0.4, z * 0.75], [L * 0.44, -1.6, z * 0.75], 0.24, 0.4, 0.75) } for (let i = 0; i < 9; i++) { const t = i / 9; s.bar([x + 0.2 + (L * 0.44 - x) * t, y - 0.4 - (y + 1.2) * t, -0.75], [x + 0.2 + (L * 0.44 - x) * t, y - 0.4 - (y + 1.2) * t, 0.75], 0.16) } s.pipe([x, y, -1.3], [x, y, 1.3], 0.75, 0, 0.6, true)
    for (let i = 0; i < 8; i++) { const t = 0.02 + i * 0.075, X = x + 0.4 + (L * 0.44 - x) * t, Y = y + 0.25 - (y + 1.2) * t; if (i !== 3 && i !== 6) { s.pipe([X - 0.35, Y, 0], [X + 0.4, Y + 0.45, 0], 0.5, 0.2, 0.7) } } s.pipe([-L * 0.3, 2, 0], [-L * 0.32, 6.2, 0.4], 0.62, 0.7, 0.6)
  } else if (w.extra === 'funnel') { s.house(-L * 0.4, -L * 0.2, B * 0.34, 0, 2.6, 0.6); s.pipe([-L * 0.3, 0.5, 0], [-L * 0.3 + 2.6, 6, 0.9], 0.75, 0.5, 0.6); s.bar([L * 0.3, 0, 0], [L * 0.29, 4.6, 0.3], 0.26); s.bar([L * 0.3, 1.3, 0], [L * 0.12, 3.4, 1.4], 0.2) }
  else if (w.extra === 'bow') { s.house(-L * 0.38, -L * 0.24, B * 0.32, 0, 2.3, 0.75); s.pipe([L * 0.36, 0.2, -B * 0.16], [L * 0.36, 0.9, B * 0.16], 0.4, 0, 0.5, true); s.bar([L * 0.27, 0, 0], [L * 0.25, 2.8, 0.4], 0.24) }
  else if (w.kind === 'ship') { s.house(-L * 0.08, L * 0.12, B * 0.34, 0, 4.2, 0.65); s.pipe([-L * 0.14, 0, 0], [-L * 0.17, 3.4, 0.6], 0.9, 1.4, 0.6); s.bar([L * 0.26, 0, 0], [L * 0.22, 5.5, 0.9], 0.28) }
  else { s.house(-L * 0.4, -L * 0.18, B * 0.38, 0, 4.4, w.gone + 0.22); s.pipe([-L * 0.27, 3, 0], [-L * 0.28, 6.4, 0.2], 0.7, 0.8, 0.6); for (const x of [L * 0.02, L * 0.3]) { for (const z of [-1, 1]) s.bar([x, 0, z * B * 0.44], [x, 3.9, z * B * 0.3], 0.28); s.bar([x, 3.9, -B * 0.32], [x, 3.8, B * 0.32], 0.3); } s.pipe([L * 0.3, 1.5, B * 0.42], [-L * 0.04, -0.6, B * 0.54], 0.42, 0.2, 0.5); s.bar([-L * 0.12, 0, 0], [-L * 0.1, 6.8, 0.1], 0.18); s.bar([-L * 0.1, 6.2, -1.3], [-L * 0.1, 6.2, 1.5], 0.1) }
  for (const x of [L * 0.4, -L * 0.42]) for (const z of [-1, 1]) if (s.r() > 0.35) { const y = H.sheer(x); s.pipe([x, y - 0.3, z * H.half(x) * 0.7], [x, y + 0.5, z * H.half(x) * 0.7], 0.15) }        // bollards
  return s
}
export function makeWrecks(terrain: Terrain): { mesh: THREE.Mesh; x: number; z: number; solids: Solid[]; hulls: { x: number; z: number; aim: number; long: number; beam: number; speed: number; top: number; name: string }[] } {
  const solids: Solid[] = [], hulls: ReturnType<typeof makeWrecks>['hulls'] = [], pos: number[] = [], bare: number[] = [], skin: number[] = [], [ox, oz] = WRECKS_AT, M = new THREE.Matrix4(), v = new THREE.Vector3(), D = Math.PI / 180, all = WRECKS.reduce((s, w) => s + w.long, 0); let gone = 0
  WRECKS.forEach((w, k) => {
    const t = Math.min((gone + w.long / 2) / all, 0.9999) * (LINE.length - 1), i = Math.floor(t), u = t - i, a = LINE[i], b = LINE[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ex = (b[0] - a[0]) / l, ez = (b[1] - a[1]) / l; gone += w.long
    const x = a[0] + (b[0] - a[0]) * u - ez * w.off, z = a[1] + (b[1] - a[1]) * u + ex * w.off, yaw = Math.atan2(-ez, ex) + w.turn * D, bed = terrain.height(x, z), s = build(w, k), deep = w.kind === 'launch' ? 2 : w.kind === 'flat' ? 2.6 : 4.2
    M.makeRotationFromEuler(new THREE.Euler(w.list * D, yaw, w.trim * D, 'YZX')).setPosition(x - ox, w.top, z - oz); 
    // Each face carries its place on her in metres, from her own side, front or top, so the rust runs down her own plates.
    for (let n = 0; n < s.pos.length; n += 9) { const q = s.pos, X = q[n + 3] - q[n], Y = q[n + 4] - q[n + 1], Z = q[n + 5] - q[n + 2], x1 = q[n + 6] - q[n], y1 = q[n + 7] - q[n + 1], z1 = q[n + 8] - q[n + 2], nx = Math.abs(Y * z1 - Z * y1), ny = Math.abs(Z * x1 - X * z1), nz = Math.abs(X * y1 - Y * x1), top = ny > Math.max(nx, nz) * 1.3; for (let j = n; j < n + 9; j += 3) skin.push((!top && nx > nz ? q[j + 2] : q[j]) + k * 3.7, top ? q[j + 2] : q[j + 1], s.plate[j / 3], chance(k, 3.3)) }
    for (let n = 0; n < s.pos.length; n += 3) { v.fromArray(s.pos, n); if (v.y < -deep * 0.92) v.y = Math.min(v.y, bed - w.top - 0.5); v.applyMatrix4(M); pos.push(v.x, v.y, v.z) } for (let n = 0; n < s.bare.length; n++) bare.push(s.bare[n], s.left[n])       // the hull runs down into the sand
    hulls.push({ x, z, aim: -yaw, long: w.long, beam: w.beam, speed: 0, top: w.top, name: w.name }); if (w.top > 0) solids.push({ x, z, size: w.beam * 0.9, long: w.long, turn: -yaw, top: w.top })
  })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('bare', new THREE.Float32BufferAttribute(bare, 2)); g.setAttribute('skin', new THREE.Float32BufferAttribute(skin, 4)); g.computeVertexNormals()
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), h: any = trueHeight(), w: any = positionWorld.add(vec3(U.origin.x, 0, U.origin.y)), view: any = normalize(positionWorld.sub(cameraPosition)), n0: any = normalize(normalWorld), n1: any = dot(view, n0).greaterThan(0).select(n0.negate(), n0), worn: any = varying(attribute('bare', 'vec2')), fresh: any = worn.x, face: any = varying(attribute('skin', 'vec4')), maps = rustMaps()
  // Rust read twice from its maps, close and broad, the second turned so that the repeat does not show. A dull dark skin, red-brown, orange where it is fresh, ochre in the runs. Colours are estimated by eye.
  const at: any = face.xy, near: any = texture(maps.look, at.div(TILE)), crumb: any = texture(maps.look, at.yx.mul(5.3).div(TILE)), crumbs: any = texture(maps.form, at.mul(5.3).div(TILE)), far: any = texture(maps.look, vec2(at.x.mul(0.94).add(at.y.mul(0.34)), at.y.mul(0.94).sub(at.x.mul(0.34))).div(TILE * 4.7).add(0.37)), form: any = texture(maps.form, at.div(TILE)), weep: any = texture(maps.look, at.div(vec2(TILE * 3.1, TILE * 2.3)).add(0.71)).z
  const big: any = mx_noise_float(w.mul(vec3(0.33, 0.45, 0.33))), age: any = far.x.sub(0.5).mul(1.5).add(near.x.sub(0.5).mul(0.7)).add(big.mul(0.55)).add(fresh.mul(0.3)).add(face.w.mul(0.35)).add(0.08), runs: any = near.z.mul(0.5).add(weep.mul(0.5))
  // Riveted plates, 1.3 m deep and 4.6 m long: a lap you can see from a way off, its rivets only from near. Water sits in the lap and weeps rust below it.
  const row: any = at.y.div(1.3), col: any = at.x.div(4.6).add(fract(floor(row).mul(0.5))), fine: any = max(fwidth(at.x), fwidth(at.y)), line = (d: any, wide: number): any => smoothstep(fine.mul(0.75).add(wide), fine.mul(0.25).add(wide * 0.5), d.abs()).mul(float(wide * 2).div(fine.add(wide * 2))), up: any = fract(row).mul(1.3), along: any = fract(col).mul(4.6)
  const dot2 = (a: any, b: any): any => smoothstep(0.013, 0.008, vec2(fract(a.div(0.085)).sub(0.5).mul(0.085), b).length()).mul(smoothstep(0.012, 0.004, fine)), seam: any = max(line(up.sub(0.012), 0.007), line(along.sub(0.012), 0.007)).mul(face.z), rivet: any = max(dot2(at.x, up.sub(0.05)), dot2(at.y, along.sub(0.05))).mul(face.z), under: any = smoothstep(0.7, 1.3, up).mul(face.z)
  // Near the water: soaked and splashed at every tide, the rust is dark brown to black, with a ragged top to it that follows the runs.
  const soak: any = smoothstep(3.0, 1.25, h.add(big.mul(0.7)).add(far.x.sub(0.5).mul(1.9)).add(runs.sub(0.5).mul(1.8))), v3 = (r: number, g: number, b: number): any => vec3(r, g, b)
  const warm: any = mix(mix(v3(0.026, 0.017, 0.014), v3(0.085, 0.034, 0.02), smoothstep(0.05, 0.4, age)), mix(v3(0.125, 0.047, 0.024), v3(0.2, 0.082, 0.036), smoothstep(0.65, 1.15, age)), smoothstep(0.35, 0.7, age)), lifted: any = near.y.sub(0.5).mul(0.75).add(crumb.y.sub(0.5).mul(0.45)).add(crumb.x.sub(0.5).mul(0.5))
  const dry: any = mix(warm.mul(lifted.mul(0.7).add(1)), v3(0.24, 0.128, 0.062), smoothstep(0.58, 0.85, runs.add(under.mul(0.12))).mul(near.y.mul(0.5).add(0.25))), sodden: any = mix(v3(0.0045, 0.004, 0.0039), v3(0.024, 0.0105, 0.007), near.x.mul(0.9).add(runs.mul(0.7)).sub(0.42).clamp(0, 1)).mul(lifted.mul(0.6).add(1))
  const flakes: any = mix(dry, sodden, soak.mul(0.97)).mul(near.w.mul(0.6).oneMinus()), birds: any = smoothstep(0.75, 0.95, n1.y).mul(smoothstep(0.1, 0.4, mx_noise_float(w.mul(1.7)).add(lifted.mul(0.3)))).mul(smoothstep(2.5, 4, h)).mul(0.55), torn: any = worn.y.add(far.x.sub(0.5).mul(0.2)).add(near.x.sub(0.5).mul(0.13)).add(near.y.sub(0.5).mul(0.02))
  const rust: any = mix(flakes.mul(seam.mul(0.75).oneMinus()).mul(rivet.mul(0.35).add(1)), v3(0.035, 0.018, 0.012), smoothstep(0.05, 0.0, torn).mul(0.7)), edge: any = big.mul(0.3).add(near.x.sub(0.5).mul(0.7)).add(lifted.mul(0.12))
  // Between the tides, oysters packed side by side with their pale rims and dark gaps, and weed; below that a brown-green fur.
  const oyster: any = mix(v3(0.03, 0.026, 0.02), mix(v3(0.13, 0.115, 0.085), v3(0.34, 0.325, 0.27), form.w.mul(form.w)), smoothstep(0.0, 0.55, form.z.add(near.y.sub(0.5).mul(0.35)))).mul(near.x.mul(1.1).add(0.3)).mul(near.w.mul(0.6).oneMinus()), shells: any = smoothstep(0.72, 0.42, h.add(edge).add(form.w.sub(0.5).mul(0.25))), fur: any = mix(v3(0.028, 0.034, 0.014), v3(0.1, 0.085, 0.045), near.x.mul(0.7).add(near.w.mul(0.3))), paint: any = mix(mix(mix(rust, v3(0.42, 0.42, 0.38), birds), oyster, shells), fur, smoothstep(0.05, -0.5, h.add(edge)))
  // Its roughness, leaning the light: the maps' slope laid along the plate.
  const px: any = dFdx(positionWorld), py: any = dFdy(positionWorld), ux: any = dFdx(at), uy: any = dFdy(at), a1: any = cross(py, n1), a2: any = cross(n1, px), det: any = dot(px, a1), slope: any = form.xy.sub(0.5).add(crumbs.xy.sub(0.5).mul(0.7)).mul(2).mul(mix(0.85, 0.55, shells)), lean: any = a1.mul(dot(slope, ux)).add(a2.mul(dot(slope, uy))).mul(sign(det))
  const wet: any = smoothstep(0.45, 0.02, h.sub(U.tide).add(runs.sub(0.5).mul(0.5))), rough: any = normalize(n1.mul(det.abs().max(1e-12)).sub(lean)), shine: any = max(dot(reflect(view, rough), U.sun), 0).pow(wet.mul(50).add(10)).mul(wet.mul(0.25).add(0.005))
  m.maskNode = torn.greaterThan(0)
  m.positionNode = curved(); m.vertexNode = behindWater(); const drawn: any = finish(h)(vec4(litBy(paint.mul(wet.mul(0.45).oneMinus()), rough, float(1)).add((sunHere as any).mul(shine)), 1).xyz) as any
  // From close by, a wave against her side shows the side through it, also above the still water: her foot is marked as wet, as finish() marks things under water.
  m.outputNode = vec4(drawn.rgb, select(U.flip.greaterThan(0.5), drawn.a, drawn.a.sub(smoothstep(1.1, 0.8, h.sub(U.tide)).mul(smoothstep(40, 22, positionWorld.sub(cameraPosition).length())).mul(0.01)).max(0.99))) as any
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false
  return { mesh, x: ox, z: oz, solids, hulls }
}
