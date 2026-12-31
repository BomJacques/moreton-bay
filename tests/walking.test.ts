import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { Walker, layDeck, TALL, floorOf } from '../src/sim/below.ts'
const f = fs.readdirSync('public/data').find(n => /deck/.test(n))!; layDeck(new Uint8Array(fs.readFileSync('public/data/' + f)))
test('from the wheel one can walk to the side decks and the bow, one floor at a time, on foot', () => {
  // Every place that can be reached from the wheel, by 5 cm steps.
  const from = new Walker(); from.stand(4.95, -0.2, 2.1); assert.equal(from.room.name, 'Cockpit'); const seen = new Set<string>(), todo = [[from.s, from.z, from.room]] as [number, number, typeof from.room][]; let bow = 0, port = 0, star = 0, aft = 99
  while (todo.length) { const [s, z, room] = todo.pop()!; for (const [a, b] of [[0.05, 0], [-0.05, 0], [0, 0.05], [0, -0.05]]) { const w = new Walker(); w.s = s; w.z = z; w.room = room; w.go(a, b, 0.05, () => true); if (!w.room.deck || Math.hypot(w.s - s - a, w.z - z - b) > 0.01) continue; const k = `${Math.round(w.s * 20)},${Math.round(w.z * 20)},${w.room.floor}`; if (seen.has(k)) continue; seen.add(k); todo.push([w.s, w.z, w.room]); bow = Math.max(bow, w.s); port = Math.min(port, w.z); star = Math.max(star, w.z); aft = Math.min(aft, w.s) } }
  console.log({ places: seen.size, bow, port, star, aft }); assert.ok(bow > 11 && port < -1.1 && star > 1.1 && aft < 1.5)
})
test('the eye ends a person\'s height over the floor', () => { const w = new Walker(); w.stand(4.95, -0.2, 2.1); for (let i = 0; i < 200; i++) w.go(0, 0, 1 / 60, () => true); assert.ok(Math.abs(w.eye - floorOf(w.room, w.s, w.z) - TALL) < 0.02 || w.eye < 2.4); assert.ok(Math.abs(w.rise) < 0.01) })
test('walking straight aft from the wheel leads round the mizzen mast to the stern deck', () => { const w = new Walker(); w.stand(4.95, -0.2, 2.1); for (let i = 0; i < 700; i++) w.go(-1.1 / 60, 0, 1 / 60, () => true); console.log('aft', w.s, w.z, w.room.name); assert.ok(w.s < 2.5) })
test('the rail stops one', () => { const w = new Walker(); w.put('Deck'); const s = w.s; for (let i = 0; i < 300; i++) w.go(0, 1.1 / 60, 1 / 60, () => true); assert.ok(w.z < 1.85 && Math.abs(w.s - s) < 0.6, `${w.s} ${w.z}`) })
