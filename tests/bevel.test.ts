import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { bevel, edgesAmong, type Bevel, type Shape } from '../src/render/bevel.ts'
import { buildKetch } from '../src/render/ketch.ts'
import { buildRooms } from '../src/render/rooms.ts'
import { change, firsts, type Piece } from '../src/render/edits.ts'
const read = (g: T.BufferGeometry) => ({ pos: Array.from(g.attributes.position.array), nor: Array.from(g.attributes.normal.array), index: g.index ? Array.from(g.index.array) : undefined })
const cut = (g: T.BufferGeometry, b: Bevel) => { const q = read(g); return bevel(q.pos, q.nor, b, firsts(q.pos), q.index)! }
/** How much room it takes up, and how many edges have only one side to them. */
function solid(s: { pos: number[] }) {
  const at = firsts(s.pos.map(v => Math.round(v * 2e4) / 2e4)), seen = new Map<string, number>(); let vol = 0; const p = s.pos
  for (let t = 0; t < p.length; t += 9) { const [a, b, c, d, e, f, g, h, i] = p.slice(t, t + 9); vol += (a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g)) / 6; const q = [0, 1, 2].map(k => at[t / 3 + k]); for (let k = 0; k < 3; k++) { const u = q[k], w = q[(k + 1) % 3]; if (u !== w) { const n = u < w ? `${u}-${w}` : `${w}-${u}`; seen.set(n, (seen.get(n) ?? 0) + (u < w ? 1 : -1)) } } }
  return { vol, open: [...seen.values()].filter(v => v).length }
}
const good = (s: Shape) => { assert.equal(solid(s).open, 0); assert.ok(s.pos.every(isFinite) && s.nor.every(isFinite)); assert.equal(s.from.length * 3, s.pos.length) }
test('a box bevelled all round is closed, keeps its size, and loses what a bevel takes', () => {
  for (const g of [new T.BoxGeometry(0.6, 0.4, 0.3), new RoundedBoxGeometry(0.6, 0.4, 0.3, 1, 0.005), new RoundedBoxGeometry(0.6, 0.4, 0.3, 2, 0.008)]) {
    const f = cut(g, { steps: 1, all: 0.03 }), r = cut(g, { steps: 6, all: 0.03 }); good(f); good(r); assert.equal(f.fit, 1)
    const L = 4 * (0.6 + 0.4 + 0.3), v0 = 0.072, e = 0.03, flat = v0 - e * e / 2 * (L - 24 * e) - 8 * (e ** 3 - e ** 3 / 6), round = v0 - (1 - Math.PI / 4) * e * e * (L - 24 * e) - 8 * (1 - Math.PI / 6) * e ** 3
    assert.ok(Math.abs(solid(f).vol - flat) < 2e-6 * 10, `${solid(f).vol} for ${flat}`); assert.ok(Math.abs(solid(r).vol - round) < 6e-5, `${solid(r).vol} for ${round}`)
    for (const [k, h] of [0.3, 0.2, 0.15].entries()) assert.ok(Math.abs(Math.max(...r.pos.filter((_, i) => i % 3 === k)) - h) < 1e-5)
  }
})
test('single edges, two that meet and a whole face are bevelled alone, and stay closed', () => {
  for (const g of [new T.BoxGeometry(0.6, 0.4, 0.3), new RoundedBoxGeometry(0.6, 0.4, 0.3, 1, 0.005)]) {
    const q = read(g), first = firsts(q.pos), top = first.filter((_, i) => q.pos[i * 3 + 1] > 0.19), all = edgesAmong(q.pos, q.nor, first, top, q.index); assert.equal(all.length, 4)
    for (const n of [1, 2, 3, 4]) for (const steps of [1, 4]) { const s = cut(g, { steps, edges: Object.fromEntries(all.slice(0, n).map(e => [e, 0.04])) }); good(s); assert.ok(solid(s).vol < 0.0719 && solid(s).vol > 0.0695, `${n} edges: ${solid(s).vol}`) }
    assert.equal(edgesAmong(q.pos, q.nor, first, first, q.index).length, 12)
  }
})
test('a round post is bevelled round its ends only, and too wide a bevel is brought down to fit', () => {
  const g = new T.CylinderGeometry(0.1, 0.1, 0.5, 24), s = cut(g, { steps: 4, all: 0.02 }); good(s); assert.equal(s.fit, 1); assert.ok(Math.abs(Math.max(...s.pos.filter((_, i) => i % 3 === 0)) - 0.1) < 1e-3)
  const w = cut(new T.BoxGeometry(0.6, 0.4, 0.02), { steps: 3, all: 0.05 }); good(w); assert.ok(w.fit < 0.21 && w.fit > 0.15, `${w.fit}`)
})
test('every piece of the boat takes a bevel or is left as it is, and stays within its bounds', () => {
  const out: Piece[] = []; buildKetch({}, out); buildRooms({}, out); let done = 0, boxes = 0, shut = 0
  for (const p of out) {
    if (p.shell === 'glass' || p.pos.length > 60000) continue; const pos = p.pos.slice(), nor = p.nor.slice(), s = change(pos, nor, { bevel: { steps: 2, all: 0.01 } }, p.index); if (!s) continue; done++; assert.ok(s.pos.every(isFinite) && s.nor.every(isFinite), p.id)
    for (let k = 0; k < 3; k++) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = k; i < p.pos.length; i += 3) { a = Math.min(a, p.pos[i]); b = Math.max(b, p.pos[i]) } for (let i = k; i < s.pos.length; i += 3) { c = Math.min(c, s.pos[i]); d = Math.max(d, s.pos[i]) } assert.ok(c > a - 0.004 && d < b + 0.004, `${p.id}: ${[a, c, b, d]}`) }
    if (p.shell === 'inside' && p.pos.length === 972) { boxes++; if (!solid(s).open) shut++ }
  }
  console.log(`${done} of ${out.length} pieces bevelled; ${shut} of ${boxes} boxes closed`); assert.ok(done > 500 && shut === boxes)
})
