import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { SHIPS, TRIPS, Traffic, trainOf, waveAt } from '../src/sim/traffic.ts'
import { Terrain } from '../src/sim/terrain.ts'
import { Vessel, STEP } from '../src/sim/vessel.ts'
import { KETCH } from '../src/sim/ketch.ts'
import { toWorld } from '../src/sim/geo.ts'
const u16 = (f: string) => { const b = readFileSync(f); return new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) }
const T = new Terrain(u16('public/data/heights.bin')); T.patch = { box: JSON.parse(readFileSync('public/data/harbour.json', 'utf8')).box, heights: u16('public/data/harbour.bin') }
const marks = JSON.parse(readFileSync('public/data/marks.json', 'utf8')).marks as { x: number; z: number; kind: string; category?: string }[], noon = Date.parse('2026-12-29T12:00+10:00'), breeze = () => ({ wind: 5, from: 135 })
test('ships have deep water all the way, and pass red and green marks on the proper side', () => {
  let least = 99, where = [0, 0]; const seen = new Set<object>(); for (let s = 0; s < SHIPS.long; s += 25) { const [x, z, a] = SHIPS.place(s); if (z < -25500) continue; for (const side of [-75, 0, 75]) { const d = -T.survey(x - Math.sin(a) * side, z + Math.cos(a) * side); if (d < least) { least = d; where = [x, z] } }
    for (const m of marks) { const dx = m.x - x, dz = m.z - z, ahead = dx * Math.cos(a) + dz * Math.sin(a), right = dz * Math.cos(a) - dx * Math.sin(a); if (m.kind === 'lateral' && Math.abs(ahead) < 13 && Math.abs(right) < 420 && !seen.has(m)) { seen.add(m); assert.equal(m.category, right > 0 ? 'starboard' : 'port', `mark at ${m.x}, ${m.z}`) } } }
  console.log(`least water in the ships' way ${least.toFixed(1)} m at ${where.map(Math.round)}, ${seen.size} marks passed`); assert.ok(least > 9 && seen.size > 15)
})
test('small boats never cross land or water under a metre and a half deep at mean sea level', () => { for (const [i, q] of TRIPS.entries()) { let least = 99, at = [0, 0]; for (let s = 0; s < q.way.long; s += 10) { const [x, z] = q.way.place(s), d = -T.survey(x, z); if (d < least) { least = d; at = [x, z] } } assert.ok(least > 1.5, `trip ${i}: ${least.toFixed(1)} m at ${at.map(Math.round)}`) } })
test('everybody moves smoothly at the speed they say', () => {
  const T0 = new Traffic(), eye = { x: 0, z: 0 }; let was = new Map<string, { x: number; z: number; speed: number }>(), most = 0, count = 0, ships = 0; for (let k = 0; k < 24 * 360; k++) { T0.update(noon + k * 1e4, eye, breeze); for (const c of T0.list) { const p = was.get(c.id); if (p && !c.anchored && c.speed > 0) { const v = Math.hypot(c.x - p.x, c.z - p.z) / 10; assert.ok(v < Math.max(c.speed, p.speed) * 1.7 + 0.8, `${c.id} ${v} against ${c.speed}`) } } was = new Map(T0.list.map(c => [c.id, c])); most = Math.max(most, T0.list.length); count += T0.list.length; ships += T0.list.filter(c => c.long > 100).length }
  console.log(`on average ${(count / 8640).toFixed(1)} vessels out, ${(ships / 8640).toFixed(1)} of them ships, at most ${most}`); assert.ok(ships / 8640 > 0.5 && most < 24)
})
test('a gale keeps small boats at home', () => { const q = new Traffic(); q.update(noon, { x: 0, z: 0 }, () => ({ wind: 18, from: 135 })); assert.ok(q.list.every(c => c.long > 100)); q.update(noon, { x: 0, z: 0 }, breeze); assert.ok(q.list.some(c => c.long < 30)) })
test("a ship's waves spread at Kelvin's angle, stand still beside her, and die away", () => {
  const t = trainOf({ id: '', kind: 'box', x: 0, z: 0, aim: 0, speed: 7.2, long: 215, beam: 32, heel: 0, sail: 0, anchored: false, tone: 0 }); assert.ok(Math.abs(Math.atan(t.spread) * 57.3 - 19.5) < 0.1, `${t.spread}`)
  const high = (back: number) => { let m = 0; for (let y = 0; y < 900; y += 0.5) for (let x = -back; x < -back + 25; x += 2) m = Math.max(m, Math.abs(waveAt(t, x, y))); return m }, a = high(150), b = high(1500); console.log(`her waves: ${(2 * Math.PI / t.k).toFixed(0)} m long, ${(a * 2).toFixed(2)} m high beside her stern, ${(b * 2).toFixed(2)} m high 1.5 km astern`); assert.ok(a > b * 1.3 && b > 0.05 && waveAt(t, 200, 0) === 0)
})
test('live reports take the place of made-up ships and carry on along their course', () => { const q = new Traffic(); q.report({ id: '503000001', lon: 153.27, lat: -27.2, course: 90, speed: 6 }, noon); q.update(noon + 60000, { x: 0, z: 0 }, breeze); const s = q.list.filter(c => c.long > 100), p = toWorld(153.27, -27.2); assert.equal(s.length, 1); assert.ok(Math.abs(s[0].x - p.x - 360) < 1 && Math.abs(s[0].z - p.z) < 1); q.update(noon + 11 * 60000, { x: 0, z: 0 }, breeze); assert.ok(!q.list.some(c => c.live)) })
test('aircraft come in from the north over the bay, three degrees down, and not with a northerly', () => { const q = new Traffic(); let n = 0; for (let k = 0; k < 400; k++) { q.update(noon + k * 3e4, { x: 0, z: 0 }, breeze); for (const p of q.planes) { assert.ok(p.y < 6000 && Number.isFinite(p.x)); if (p.coming) { n++; assert.ok(p.vz > 0) } } } assert.ok(n > 50); q.update(noon, { x: 0, z: 0 }, () => ({ wind: 8, from: 20 })); assert.ok(q.planes.every(p => !p.coming)) })
test("a ship passing 150 m off rocks the ketch lying in a flat calm, and the water settles again", () => {
  const b = new Vessel(KETCH), ship = { id: '', kind: 'box' as const, x: -700, z: 150, aim: 0, speed: 7.2, long: 215, beam: 32, heel: 0, sail: 0, anchored: false, tone: 0 }; let t = trainOf(ship), before = 0, most = 0; b.put(0, 0, -0.615 + Math.PI / 2, 0)
  const w = { surface: (x: number, z: number) => waveAt(t, x, z), bed: () => -15, mud: () => 0.6, flow: [0, 0], wind: [0, 0] } as unknown as Parameters<Vessel['step']>[0]
  for (let i = 0; i < 260 / STEP; i++) { ship.x += 7.2 * STEP; t = trainOf(ship); b.step(w); const lean = Math.abs(b.roll) * 57.3; if (ship.x < -200) before = Math.max(before, lean); else most = Math.max(most, lean) }
  console.log(`she rolls ${most.toFixed(1)} degrees as the ship's waves arrive, ${before.toFixed(1)} before`); assert.ok(most > before + 1 && most < 25)
})
test('she cannot pass through another vessel', () => { const q = new Traffic(); q.report({ id: '1', lon: 153.27, lat: -27.2, course: 90, speed: 0 }, noon); q.update(noon, { x: 0, z: 0 }, breeze); const c = q.list.find(v => v.live)!, b = { x: c.x, z: c.z + 40, heading: -Math.PI / 2, u: 3, v: 0 }; let hit = 0; for (let i = 0; i < 1200; i++) { b.x += Math.cos(b.heading) * b.u / 60 - Math.sin(b.heading) * b.v / 60; b.z += Math.sin(b.heading) * b.u / 60 + Math.cos(b.heading) * b.v / 60; hit = Math.max(hit, q.fend(b, 14, 4)) } assert.ok(hit > 2 && b.z > c.z + 16, `${b.z - c.z}`) })
