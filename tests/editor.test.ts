import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildKetch } from '../src/render/ketch.ts'
import { buildRooms } from '../src/render/rooms.ts'
import { change, EDITS, middle, type Edits, type Piece } from '../src/render/edits.ts'
import { AREAS, areaOf, objectOf } from '../src/editor-objects.ts'
import { SIZE, SIZES } from '../src/sim/sizes.ts'
const out: Piece[] = [], plainKetch = buildKetch({}, out).body, plainRooms = buildRooms({}, out).geometry, by = new Map(out.map(p => [p.id, p]))
const size = (p: number[]) => { const c = middle(p); return [0, 1, 2].map(i => Math.max(...p.filter((_, j) => j % 3 === i).map(v => Math.abs(v - c[i]) * 2))) as [number, number, number] }
test('every piece has a name of its own, and every change belongs to a piece that is there', () => {
  assert.equal(by.size, out.length); for (const [id, e] of Object.entries(EDITS as Edits)) if (!id.startsWith('#')) assert.ok(by.has(e.of ?? id), id)
})
test('every piece belongs to an object, and every object to an area', () => {
  const all = new Set(out.map(p => objectOf(p, middle(p.pos), size(p.pos), +p.id.split('/')[1]))); assert.ok(all.size > 100 && all.size < 200, `${all.size} objects`); for (const o of all) assert.ok(AREAS.includes(areaOf(o)), o); assert.ok(['Stove', 'Sink', 'Main mast', 'Port hole 1, port'].every(o => all.has(o)))
})
test('moving, sizing and turning do what they say, about the middle of the piece', () => {
  const p = [0, 0, 0, 2, 0, 0, 2, 1, 0, 0, 1, 0], n = [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]; change(p, n, { move: [1, 0, 0], size: [2, 1, 1], turn: [0, 90, 0] })
  assert.deepEqual(middle(p).map(v => +v.toFixed(6)), [2, 0.5, 0]); assert.deepEqual(size(p).map(v => +v.toFixed(6)), [0, 1, 4]); assert.ok(Math.abs(n[0] - 1) < 1e-9)
})
test('a pulled corner takes the others at its place along, and the light on its faces follows', () => {
  const p = [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0], n = Array.from({ length: 18 }, (_, i) => i % 3 === 2 ? 1 : 0); change(p, n, { points: { 0: [0, 0, 0.5] } })
  assert.equal(p[2], 0.5); assert.equal(p[11], 0.5); assert.ok(n[0] > 0.1 && Math.abs(Math.hypot(n[0], n[1], n[2]) - 1) < 1e-9)
})
test('changes reach the boat outside and the rooms below: moved, removed and copied', () => {
  const wheel = by.get('Steering wheel/1')!, sink = by.get('Sink/9')!, k = buildKetch({ 'Steering wheel/1': { hide: true }, a: { of: 'Steering wheel/2', move: [0, 0.5, 0] } }).body, r = buildRooms({ 'Sink/9': { hide: true }, b: { of: 'Sink/10' }, 'Sink/3': { points: { 0: [0, 0.1, 0] } } }).geometry
  assert.equal(k.index!.count - plainKetch.index!.count, by.get('Steering wheel/2')!.pos.length / 3 - wheel.pos.length / 3); assert.equal(r.attributes.position.count - plainRooms.attributes.position.count, (by.get('Sink/10')!.pos.length - sink.pos.length) / 3); for (const g of [k, r]) assert.ok(g.attributes.position.array.every(v => isFinite(v)) && g.attributes.normal.array.every(v => isFinite(v)))
})
test('every main size lies within what the editor allows', () => { for (const [k, , , , lo, hi] of SIZES) assert.ok(SIZE[k] >= lo && SIZE[k] <= hi, k); assert.equal(Object.keys(JSON.parse(readFileSync('src/sim/sizes.json', 'utf8'))).length, SIZES.length) })
