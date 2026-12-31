// Changes made to single pieces of the boat in the boat editor (editor.html), kept in edits.json and laid over what ketch.ts and rooms.ts build. The pictures, the drawings, the checks and the light below all use them.
import raw from './edits.json' with { type: 'json' }
import { bevel, type Bevel } from './bevel.ts'
type V3 = [number, number, number]
/** move: metres forward, up, to starboard. size: times its own size along each. turn: degrees about each. of: this is a copy of that piece. note: words for whoever works on her next. */
export interface Edit { move?: V3; size?: V3; turn?: V3; hide?: boolean; colour?: string; of?: string; note?: string; /** Corners pulled out of place, by their number in the piece as built, in metres before it is sized and turned; every corner at the same place goes along. */ points?: Record<string, V3>; /** Its edges bevelled, in metres as it stands once sized. */ bevel?: Bevel; /** The object it belongs to in the editor, if not the usual one. */ object?: string }
export type Edits = Record<string, Edit>
/** One piece as built, for the editor, in her own axes: x forward from amidships, y up from the water, z to starboard. */
export interface Piece { id: string; what: string; kind: string; shell: 'inside' | 'outside' | 'glass'; pos: number[]; nor: number[]; col: number[]; index?: number[]; moves: number }
export const EDITS = raw as unknown as Edits, isCopy = (e: Edit) => !!e.of
/** Middle of the box round some corners. */
export const middle = (p: ArrayLike<number>, from = 0, to = p.length): V3 => { const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = from; i < to; i++) { a[i % 3] = Math.min(a[i % 3], p[i]); b[i % 3] = Math.max(b[i % 3], p[i]) } return [0, 1, 2].map(i => (a[i] + b[i]) / 2) as V3 }
const spotOf = (p: ArrayLike<number>, i: number) => `${Math.round(p[i * 3] * 1e5)},${Math.round(p[i * 3 + 1] * 1e5)},${Math.round(p[i * 3 + 2] * 1e5)}`
/** For every corner, the first one that lies at the same place. */
export function firsts(pos: ArrayLike<number>): number[] { const m = new Map<string, number>(), out: number[] = []; for (let i = 0; i < pos.length / 3; i++) { const k = spotOf(pos, i), f = m.get(k); if (f === undefined) m.set(k, i); out.push(f ?? i) } return out }
/** Pulls single corners, in place, and works out again which way the faces beside them look. */
export function pull(pos: number[], nor: number[], points: Record<string, V3>, index?: ArrayLike<number>) {
  const first = firsts(pos), was = pos.slice(), n = index ? index.length : pos.length / 3, at = (i: number) => index ? index[i] : i, touched = new Set<string>(), sum = new Map<string, V3>()
  first.forEach((f, i) => { const d = points[f]; if (d) for (let j = 0; j < 3; j++) pos[i * 3 + j] += d[j] })
  const face = (p: number[], a: number, b: number, c: number): V3 => { const u = [0, 1, 2].map(j => p[b * 3 + j] - p[a * 3 + j]), v = [0, 1, 2].map(j => p[c * 3 + j] - p[a * 3 + j]); return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]] }
  const key = (i: number) => `${first[i]}|${nor[i * 3].toFixed(1)}|${nor[i * 3 + 1].toFixed(1)}|${nor[i * 3 + 2].toFixed(1)}`
  for (let t = 0; t < n; t += 3) { const q = [at(t), at(t + 1), at(t + 2)], o = face(was, q[0], q[1], q[2]), f = face(pos, q[0], q[1], q[2]), moved = q.some(i => points[first[i]]); for (const i of q) { const k = key(i), s = o[0] * nor[i * 3] + o[1] * nor[i * 3 + 1] + o[2] * nor[i * 3 + 2] < 0 ? -1 : 1, a = sum.get(k) ?? [0, 0, 0]; for (let j = 0; j < 3; j++) a[j] += s * f[j]; sum.set(k, a); if (moved) touched.add(k) } }
  const keys = first.map((_, i) => key(i)); keys.forEach((k, i) => { if (!touched.has(k)) return; const a = sum.get(k)!, l = Math.hypot(...a); if (l > 1e-12) for (let j = 0; j < 3; j++) nor[i * 3 + j] = a[j] / l })
}
/** Changes corners and the way they face, in place: sized and turned about the middle of the piece, then moved. The turns are about x, then y, then z of the piece, as three.js does them. A bevel gives a piece other corners than it had: then what comes back holds them, one triangle after another, and what came in is left half done. */
export function change(pos: number[], nor: number[], e: Edit, index?: ArrayLike<number>): { pos: number[]; nor: number[]; from: number[] } | null {
  const c = middle(pos), first = e.bevel ? firsts(pos) : null; if (e.points) pull(pos, nor, e.points, index)
  const s = e.size ?? [1, 1, 1], m = e.move ?? [0, 0, 0], [a, b, g] = (e.turn ?? [0, 0, 0]).map(d => d * Math.PI / 180), A = Math.cos(a), B = Math.sin(a), C = Math.cos(b), D = Math.sin(b), E = Math.cos(g), F = Math.sin(g)
  const R = [C * E, -C * F, D, A * F + B * D * E, A * E - B * D * F, -B * C, B * F - A * D * E, B * E + A * D * F, A * C]
  for (let i = 0; i < pos.length; i++) { pos[i] = (pos[i] - c[i % 3]) * s[i % 3]; nor[i] /= s[i % 3] }
  const cut = first && bevel(pos, nor, e.bevel!, first, index); if (cut) { pos = cut.pos; nor = cut.nor }
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i], y = pos[i + 1], z = pos[i + 2], u = nor[i], v = nor[i + 1], w = nor[i + 2]
    for (let j = 0; j < 3; j++) { pos[i + j] = R[j * 3] * x + R[j * 3 + 1] * y + R[j * 3 + 2] * z + c[j] + m[j]; nor[i + j] = R[j * 3] * u + R[j * 3 + 1] * v + R[j * 3 + 2] * w }
    const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1; nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l
  }
  return cut
}
