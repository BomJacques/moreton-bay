import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Terrain, SIZE, N } from '../src/sim/terrain.ts'
import { toWorld } from '../src/sim/geo.ts'
import { sunDirection } from '../src/sim/sun.ts'
import { planeLevel } from '../src/sim/tide.ts'
const b = readFileSync('public/data/heights.bin'), raw = new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))
const T = new Terrain(raw), at = (lon: number, lat: number) => { const p = toWorld(lon, lat); return T.survey(p.x, p.z) }

test('real scale: the crossing is 26 km', () => {
  const a = toWorld(153.115, -27.228), c = toWorld(153.372, -27.178)
  assert.ok(Math.abs(Math.hypot(a.x - c.x, a.z - c.z) - 26048) < 5)
})
test('known places have sensible heights', () => {
  assert.ok(Math.abs(at(153.352, -27.137) + 45) < 3, 'hole beside Moreton Island')
  let top = -99; for (let i = 0; i < raw.length; i++) top = Math.max(top, raw[i] / 100 - 100)
  assert.ok(top > 260 && top < 285, `Mount Tempest ${top}`)
  assert.ok(at(153.05, -27.23) > 0 && at(153.43, -27.1) > 0, 'Redcliffe peninsula and the island are land')
})
test('the crossing is open water from shore to shore', () => {
  const a = toWorld(153.121, -27.2268), c = toWorld(153.3685, -27.1787), low = planeLevel('LAT')
  for (let i = 0; i <= 2000; i++) { const h = T.survey(a.x + (c.x - a.x) * i / 2000, a.z + (c.z - a.z) * i / 2000); assert.ok(h < low, `dry at ${i}: ${h}`) }
})
test('survey passes through its own data points', () => {
  for (const [i, j] of [[5, 9], [1024, 1024], [1900, 300]]) assert.ok(Math.abs(T.survey(i * 25 - SIZE / 2, j * 25 - SIZE / 2) - (raw[j * N + i] / 100 - 100)) < 1e-9)
})
test('invented detail stays small and never touches the beach', () => {
  let m = 0
  for (let i = 0; i < 20000; i++) { const x = (i * 7919) % 50000 - 25000, z = (i * 104729) % 50000 - 25000, s = T.survey(x, z), d = Math.abs(T.height(x, z) - s); m = Math.max(m, d); if (s > -0.8) assert.equal(d, 0) }
  assert.ok(m < 0.24, `${m}`)
})
test('sun: noon is near overhead at the December solstice, north in winter', () => {
  const s = sunDirection('2026-12-21T11:46', 153.24, -27.2); assert.ok(Math.abs(s.elevation - 86.24) < 0.2, `${s.elevation}`)
  const w = sunDirection('2026-06-21T11:49', 153.24, -27.2); assert.ok(Math.abs(w.elevation - 39.36) < 0.2 && w.z < 0, `${w.elevation}`)
  const e = sunDirection('2026-12-28T17:45', 153.24, -27.2); assert.ok(e.x < -0.8 && e.elevation > 5 && e.elevation < 18, `${e.elevation}`)
})
test('no jitter: with the origin within 500 m, 32-bit positions are good to a tenth of a millimetre', () => {
  const p = toWorld(153.3689, -27.1652), eye = { x: p.x + 0.1234, z: p.z + 0.5678 }, o = { x: Math.round(p.x - 400), z: Math.round(p.z - 280) }
  for (const k of ['x', 'z'] as const) assert.ok(Math.abs(Math.fround(eye[k] - o[k]) - (eye[k] - o[k])) < 1e-4)
  assert.ok(Math.abs(Math.fround(eye.x) - eye.x) < 0.002)
})
