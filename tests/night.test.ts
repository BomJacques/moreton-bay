import test from 'node:test'
import assert from 'node:assert/strict'

import { moon, moonPlace, nextMoon, dusk, readStars, skyTurn, SUN_LUX } from '../src/sim/moon.ts'
import { readFileSync } from 'node:fs'
import { STARS } from './stars-by-hand.ts'
const R = Math.PI / 180, LON = 153.2, LAT = -27.2
test('moon place matches the worked example in Meeus (12 April 1992)', () => { const p = moonPlace(Date.UTC(1992, 3, 12)); assert.ok(Math.abs(p.lon - 133.163) < 0.08, `${p.lon}`); assert.ok(Math.abs(p.lat + 3.229) < 0.05, `${p.lat}`); assert.ok(Math.abs(p.km - 368410) < 300, `${p.km}`) })
test('full on 24 December 2026, new at the eclipse of 12 August 2026', () => {
  assert.ok(moon(Date.UTC(2026, 11, 24, 1, 28), LON, LAT).lit > 0.997); assert.ok(moon(Date.UTC(2026, 7, 12, 17, 46), LON, LAT).lit < 0.001)
  const f = nextMoon(Date.UTC(2026, 11, 28), true), n = nextMoon(Date.UTC(2026, 11, 28), false); console.log('next full', new Date(f).toISOString(), 'next new', new Date(n).toISOString()); assert.ok(moon(f, LON, LAT).lit > 0.98 && moon(n, LON, LAT).lit < 0.02)
})
test('full moonlight is about a quarter of a lux, a quarter moon about a tenth of that', () => { const l = moon(Date.UTC(2026, 11, 24, 1, 28), LON, LAT).light * SUN_LUX, q = moon(Date.UTC(2026, 11, 30, 19), LON, LAT); console.log('full', l.toFixed(3), 'lux; lit', q.lit.toFixed(2), (q.light * SUN_LUX).toFixed(4), 'lux'); assert.ok(l > 0.22 && l < 0.4); assert.ok(q.light * SUN_LUX < l * 0.2) })
test('a full moon rises as the sun sets', () => { let t = Date.UTC(2026, 11, 24, 7); while (moon(t, LON, LAT).elevation < 0) t += 60000; const h = (t + 36e6) / 3600000 % 24; console.log('moonrise', h.toFixed(2)); assert.ok(h > 18 && h < 19.8) })
const file = readFileSync('public/data/stars.dat'), sky = readStars(file.buffer.slice(file.byteOffset, file.byteOffset + file.length) as ArrayBuffer)
/** The catalogue star nearest a place among the stars, of about the right brightness: how far off in degrees, and which. */
const nearest = (h: number, d: number, m: number) => { const y = 27 / 3600 * R, a0 = h * 15 * R, e0 = d * R, a = a0 + y * (46.1 + 20.04 * Math.sin(a0) * Math.tan(e0)), e = e0 + y * 20.04 * Math.cos(a0), w = [Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e)]; let best = 9, at = -1; for (let i = 0; i < sky.n; i++) { if (Math.abs(sky.mag[i] - m) > 0.8) continue; const c = Math.hypot(w[0] - sky.way[i * 3], w[1] - sky.way[i * 3 + 1], w[2] - sky.way[i * 3 + 2]) / R; if (c < best) { best = c; at = i } } return [best, at] }
test('star catalogue: about nine thousand, brightest first, and the 73 written by hand are where they should be', () => { assert.equal(sky.n, 9096); assert.ok(Math.abs(sky.mag[0] + 1.46) < 0.01); for (const [name, h, d, m] of STARS) { const [off] = nearest(h, d, m); assert.ok(off < 0.04, `${name} ${off}`) } })
test('stars over the bay: Orion is high on summer evenings, Vega is down, the turned sky keeps its shape', () => {
  const t = skyTurn(Date.UTC(2026, 11, 28, 12), LON, LAT), up = (n: string) => { const s = STARS.find(q => q[0] === n)!, i = nearest(s[1], s[2], s[3])[1]; return Math.asin(t[0].y * sky.way[i * 3] + t[1].y * sky.way[i * 3 + 1] + t[2].y * sky.way[i * 3 + 2]) / R }
  assert.ok(up('Alnilam') > 50, `${up('Alnilam')}`); assert.ok(up('Canopus') > 40); assert.ok(up('Vega') < 0); assert.ok(Math.abs(t[2].elevation - LAT) < 1e-6, 'the north pole is as far below the horizon as we are south')
  assert.ok(Math.abs(t[0].x * t[1].x + t[0].y * t[1].y + t[0].z * t[1].z) < 1e-9)
})
test('Walker: a city of two million glows about four times a dark sky from mid-bay', () => { const v = 0.01 * 2e6 * Math.hypot(21.5, 29.7) ** -2.5; assert.ok(v > 1.5 && v < 5, `${v}`) })
test('light falls through dusk without a step', () => { for (let e = 0; e > -19.5; e -= 0.1) { const r = dusk(e) / dusk(e - 0.1); assert.ok(r >= 1 && r < 1.6, `${e} ${r}`) } })
