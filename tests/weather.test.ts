import test from 'node:test'
import assert from 'node:assert/strict'
import { DAYS, WEATHERS, weatherAt, local, felt, carried, cloudTile, stormAt, shapeAt, hourOf } from '../src/sim/weather.ts'
const [fine, change, storms] = DAYS, turn = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180)
test('hours are Queensland time', () => assert.equal(hourOf(Date.parse('2026-12-28T15:30+10:00')), 15.5))
test('days run smoothly, never jump, and end where they began', () => {
  for (const d of DAYS) { let was = weatherAt(d, 0); for (let h = 0.02; h <= 24; h += 0.02) { const w = weatherAt(d, h); assert.ok(Math.abs(w.wind - was.wind) < 0.8 && Math.abs(w.cloud.cover - was.cloud.cover) < 0.05 && turn(w.from, was.from) < 15, `${d.name} at ${h}`); assert.ok(w.cloud.top > w.cloud.base && w.wind > 0); was = w } }
  assert.ok(turn(weatherAt(fine, 0).from, weatherAt(fine, 24).from) < 1)
})
test('sea breeze fills in by afternoon; the change swings the wind to the south', () => {
  assert.ok(weatherAt(fine, 6).wind < 2 && weatherAt(fine, 15).wind > 6 && turn(weatherAt(fine, 15).from, 45) < 15)
  assert.ok(turn(weatherAt(change, 14).from, 345) < 10 && turn(weatherAt(change, 16).from, 170) < 15 && weatherAt(change, 16).wind > 11)
})
test('a storm brings its squall before its heaviest rain, then leaves', () => {
  const at = (h: number) => local(weatherAt(storms, h), storms.storms, h, 1000, -3000); let gust = 0, when = 0, wet = 0, rain = 0
  for (let h = 12; h < 20; h += 0.02) { const q = at(h); if (q.wind > gust) { gust = q.wind; when = h } if (q.rain > rain) { rain = q.rain; wet = h } }
  console.log(`squall ${gust.toFixed(1)} m/s at ${when.toFixed(2)} h, heaviest rain ${rain.toFixed(0)} mm/h at ${wet.toFixed(2)} h`)
  assert.ok(gust > 15 && gust < 27 && when < wet && at(12).rain < 0.1 && at(19).rain < 0.1); assert.ok(stormAt(storms.storms[0], 16.25).strength > 0.99)
})
test('waves lag the wind', () => {
  const w = (h: number) => weatherAt(change, h), f = felt(w, 15.9); assert.ok(f.wind < w(15.9).wind - 2, 'just after the change the sea has not caught up'); assert.ok(Math.abs(felt(w, 20).wind - w(20).wind) < 0.6)
  const still = felt(() => WEATHERS[2], 12); assert.ok(Math.abs(still.wind - 12) < 1e-6 && turn(still.from, 135) < 1e-6)
})
test('clouds are carried downwind', () => { const [x, z] = carried(() => WEATHERS[2], 1); assert.ok(x < 0 && z < 0 && Math.abs(Math.hypot(x, z) - 54000) < 100) })
test('cloud tile covers exactly what is asked and repeats without a seam', () => {
  const t = cloudTile(), n = Math.sqrt(t.length); for (const c of [0.1, 0.3, 0.6]) assert.ok(Math.abs(t.filter(v => v > 1 - c).length / t.length - c) < 1e-3)
  let edge = 0, inside = 0; for (let j = 0; j < n; j++) { edge += Math.abs(t[j * n] - t[j * n + n - 1]) / n; inside += Math.abs(t[j * n + 200] - t[j * n + 201]) / n } assert.ok(edge < inside * 1.6)
})

test('no two storms are built alike, towers rise before their ice spreads, and all are gone by night', () => {
  const list = storms.storms, at = (h: number) => list.map(s => shapeAt(s, h)), mid = at(16.4), tops = mid.map(f => Math.max(...f.towers.map(t => t.radius ? t.top : 0)))
  tops.forEach((a, i) => tops.forEach((b, j) => { if (i < j) assert.ok(Math.abs(a - b) > 200, `storms ${i} and ${j}: ${a} and ${b} m`) }))
  assert.ok(mid.some(f => f.anvil.thick === 0) && mid.some(f => f.anvil.thick > 0.5)); assert.ok(new Set(list.map(s => s.towers)).size >= 3)
  for (const s of list) for (let h = 0; h <= 24; h += 0.1) { const f = shapeAt(s, h); if (f.anvil.thick > 0.3) assert.ok(f.towers[0].top > s.top * 0.6, `ice before height at ${h}`); for (const t of f.towers) assert.ok(t.top <= s.top && Number.isFinite(t.x + t.z + t.radius)) }
  assert.ok(at(23.5).every(f => f.anvil.thick < 0.01 && f.towers.every(t => t.radius === 0)))
})
