import { test } from 'node:test'
import assert from 'node:assert/strict'
import { belly, sheer, width, breadth, STERN } from '../src/sim/ketch.ts'
import { buildRooms, deck, LAMPS_BELOW, PORTS, sheerLine } from '../src/render/rooms.ts'
const R = buildRooms(), P = R.geometry.attributes.position, F = R.geometry.attributes.feel
/** Outside of the cabin top and sides, as ketch.ts draws them. */
const edge = (x: number) => Math.min(width(x, sheer(x) - 0.19), breadth(x)), SIDE = edge(0) - 1.28, cabin = (x: number) => Math.min(0.45 + 0.83 * (1 - (1 - Math.min((3.62 - x) / 3.4, 1)) ** 1.5), edge(x) - SIDE), topOf = (x: number) => { const t = Math.max((-1.5 - x) / 3.78, 0); return 1.565 + 0.006 * Math.max(x + 1.5, 0) - 0.085 * t * (1.3 - 0.3 * t) }
test('nothing fixed below deck shows through her plating', () => {
  let bad = 0, worst = 0, where = ''; for (let i = 0; i < P.count; i++) {
    if (F.getY(i) > 0) continue; const x = P.getX(i), y = P.getY(i), z = Math.abs(P.getZ(i)); if (x > -3.5 && x < -2.35 && P.getZ(i) > 0 && P.getZ(i) < 0.65) continue       // the after hatch stands on her cabin top
    const low = belly(x), out = y <= sheer(x) - 0.19 ? Math.max(z - width(x, y), low - y - 0.02) : Math.max(z - cabin(x) - 0.005, y - topOf(x) - 0.06 * (1 - Math.min((z / cabin(x)) ** 2, 1)))
    if (out > 0.004) { bad++; if (out > worst) { worst = out; where = `${(x - STERN).toFixed(2)} m from the stern, ${y.toFixed(2)} up, ${P.getZ(i).toFixed(2)} across` } } }
  assert.equal(bad, 0, `${bad} points outside, worst ${(worst * 1000).toFixed(0)} mm at ${where}`)
})
test('the rooms are not too heavy to draw, and every corner is a number', () => { const t = R.geometry.index!.count / 3; assert.ok(t > 30000 && t < 260000, `${t} triangles`); for (const a of Object.values(R.geometry.attributes)) for (const v of a.array) assert.ok(Number.isFinite(v)) })
test('everything that opens moves its part, and shuts again', () => { const was = R.parts.map(m => m.clone()); for (const u of R.uses) { u.set(1); R.refresh(); assert.ok(R.parts.some((m, i) => !m.equals(was[i])), u.name); u.set(0) } R.refresh(); R.parts.forEach((m, i) => m.elements.forEach((v, k) => assert.ok(Math.abs(v - was[i].elements[k]) < 1e-9))) })
test('the lamps hang inside', () => { for (const [x, y, z] of LAMPS_BELOW) assert.ok(Math.abs(z) < width(x + STERN, Math.min(y, deck(x))) && y < 1.6 && sheerLine(x) > 0) })
import { ROOMS, Walker, floorOf } from '../src/sim/below.ts'
test('every place to walk is inside her, and there is room to stoop there', () => { for (const r of ROOMS) for (const s of [r.s0, r.s1]) for (const z of [r.z0, r.z1]) { const x = s + STERN, f = floorOf(r, s); if (!r.deck && r.end === undefined) assert.ok(Math.abs(z) < width(x, f + 0.6), `${r.name} ${s} ${z}`); assert.ok((r.roof ?? 9) - f > (r.name === 'Engine hatch' ? 0.5 : 0.85), r.name) } })
test('one can walk from the wheel down to the forward berths, the galley and the after cabin, but not through a shut door', () => {
  const to = (w: Walker, path: [number, number][], open = true) => { for (const [s, z] of path) for (let i = 0; i < 400 && Math.hypot(s - w.s, z - w.z) > 0.03; i++) { const l = Math.hypot(s - w.s, z - w.z), v = Math.min(0.02, l); w.go((s - w.s) / l * v, (z - w.z) / l * v, 1 / 60, () => open) } return w.room.name }
  const w = new Walker(); w.put('Cockpit'); assert.equal(to(w, [[5.35, 0.2], [6.2, 0.25], [6.8, 0.25], [9, 0.05], [9.7, 0], [10.6, 0.05]]), 'Forward berths'); assert.equal(to(w, [[9.7, 0], [9, 0.05], [6.8, 0], [6.8, -0.86], [5, -0.86]]), 'Galley')
  assert.equal(to(w, [[6.8, -0.86], [6.8, 0.25], [6.1, 0.25], [5.35, 0.2], [5.2, 0.3], [4, 0.3], [3.3, 0.3], [2.4, 0]]), 'After berth'); assert.equal(to(w, [[3.3, 0.3], [3.3, -0.5], [3.9, -0.5]]), 'Wet room')
  const q = new Walker(); q.put('Cockpit'); to(q, [[5.35, 0.2], [5.2, 0.3], [4, 0.3], [3.3, 0.3]], false); assert.ok(!q.below)
})
import { readFileSync } from 'node:fs'
import { DECK, OPEN, layDeck } from '../src/sim/below.ts'
test('one can walk right round her decks, over the cabin top and down into the cockpit, and never through her masts or over the side', () => {
  const d = new Uint8Array(readFileSync(new URL('../public/data/deck.dat', import.meta.url))); assert.equal(d.length, DECK.NS * DECK.NZ); layDeck(d)
  const seen = new Set<string>(), w = new Walker(); w.put('Deck'); assert.equal(w.room, OPEN); let hop = 0, m = [0, 0, 0, 0]; const todo: [number, number, typeof w.room][] = [[w.s, w.z, w.room]]
  while (todo.length) { const [s, z, r] = todo.pop()!, k = `${Math.round(s * 10)},${Math.round(z * 10)},${r.name}`; if (seen.has(k) || r.name !== 'Deck' && r.name !== 'Cockpit') continue; seen.add(k); hop++; const x = s + STERN; if (r === OPEN) { assert.ok(Math.abs(z) < edge(x) + 0.01, `over the side at ${s} ${z}`); for (const mast of [1.47, -4.45]) assert.ok(Math.hypot(x - mast, z) > 0.12, 'through a mast') } if (s < 1.5) m[0]++; if (s > 10.6) m[1]++; if (z < -1.3 && s > 4 && s < 6) m[2]++; if (z > 1.3 && s > 4 && s < 6) m[3]++
    for (const [a, b] of [[0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]]) { w.s = s; w.z = z; w.room = r; w.go(a, b, 1, () => true); if (Math.hypot(w.s - s, w.z - z) > 0.05) todo.push([w.s, w.z, w.room]) } }
  console.log(hop, 'places on deck and in the cockpit; aft, forward, port, starboard:', m.join(' ')); assert.ok(m.every(n => n > 5)); assert.ok([...seen].some(k => k.endsWith('Cockpit')))
})
test('every port hole in the rooms has a window that opens into the room, with two star knobs, and glass that swings with it', () => {
  const out: { id: string }[] = [], r = buildRooms({}, out as never), ports = r.uses.filter(u => u.name === 'the port hole'); assert.equal(ports.length, PORTS.filter(p => p[0] > 2.2).length)
  const P = r.panes.attributes.position, K = r.panes.attributes.part, reach = () => { r.refresh(); let least = 9, low = 9; for (let i = 0; i < P.count; i++) { const e = r.parts[K.getX(i) - 1].elements, [x, y, z] = [P.getX(i), P.getY(i), P.getZ(i)], X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14]; least = Math.min(least, sheerLine(X - STERN) - Math.abs(Z)); low = Math.min(low, Y) } return [least, low] }
  const shut = reach(); ports.forEach(u => u.set(1)); const open = reach(); assert.ok(shut[0] > 0.02 && open[0] > 0.02, `${shut} ${open}`); assert.ok(open[1] > shut[1] + 0.1, 'the glass swings up')
})
