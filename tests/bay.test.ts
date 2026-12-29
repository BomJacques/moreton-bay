import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Tide, Currents, turns } from '../src/sim/tide.ts'
import { WaveField, grow, steepen, bayPeriod } from '../src/sim/wavefield.ts'
import { WEATHERS, gustTile } from '../src/sim/weather.ts'
import { toWorld } from '../src/sim/geo.ts'
import { Spectrum } from '../src/sim/spectrum.ts'
const T = new Tide(JSON.parse(readFileSync('src/sim/tideparts.json', 'utf8'))), b = readFileSync('public/data/heights.bin'), raw = new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))
test('tide at Brisbane Bar matches the official predictions', () => {
  // From the official 2026 file: the year's highest and lowest, and the last reading.
  for (const [when, h] of [['2026-06-16T22:50', 2.789], ['2026-11-25T03:20', 0.233], ['2026-12-31T23:50', 0.897], ['2026-01-01T00:00', 0.496]] as const) { const got = T.bar(Date.parse(when + ':00+10:00')) + T.mean; console.log(when, got.toFixed(3), 'official', h); assert.ok(Math.abs(got - h) < 0.09) }
  const k = turns(T, Date.parse('2026-12-28T00:00:00+10:00')); assert.equal(k.length, 4); for (let i = 1; i < 4; i++) { const gap = (k[i].ms - k[i - 1].ms) / 3600000; assert.ok(gap > 4.5 && gap < 8 && k[i].high !== k[i - 1].high) }
})
test('currents: speeds and times against measurements and tables', { skip: !existsSync('public/data/current.dat') }, () => {
  const z = gunzipSync(readFileSync('public/data/current.dat')), C = new Currents(new Int16Array(z.buffer.slice(z.byteOffset, z.byteOffset + z.length)))
  const day = Date.parse('2026-12-24T00:00:00+10:00'), a = toWorld(153.33, -27.23), t = toWorld(153.365, -27.185), r = toWorld(153.125, -27.235); let fast = 0, hiT = -9, loT = 9, hiR = -9, loR = 9, hiB = -9, loB = 9
  for (let k = 0; k < 14 * 144; k++) { const m = T.moment(day + k * 600000), f = C.flow(a.x, a.z, m); fast = Math.max(fast, Math.hypot(...f)); const x = C.level(t.x, t.z, m), y = C.level(r.x, r.z, m), q = m.twice[0] + m.rest; hiT = Math.max(hiT, x); loT = Math.min(loT, x); hiR = Math.max(hiR, y); loR = Math.min(loR, y); hiB = Math.max(hiB, q); loB = Math.min(loB, q) }
  console.log(`fastest in East Channel ${fast.toFixed(2)} m/s; range against the Bar: Tangalooma ${((hiT - loT) / (hiB - loB)).toFixed(3)}, Redcliffe ${((hiR - loR) / (hiB - loB)).toFixed(3)}`)
  assert.ok(fast > 0.5 && fast < 1.4); assert.ok(Math.abs((hiT - loT) / (hiB - loB) - 0.9) < 0.06); assert.ok(Math.abs((hiR - loR) / (hiB - loB) - 0.956) < 0.06)
})
test('wave growth law: known limits', () => { const [h] = grow(20, 1e7, 1000); assert.ok(Math.abs(h - 0.24 * 400 / 9.81) < 0.8, `${h}`); assert.ok(grow(10, 5000, 10)[0] < grow(10, 20000, 10)[0]); assert.ok(grow(12, 20000, 3)[0] < grow(12, 20000, 15)[0]) })
test('waves across the bay: buoy sizes in the west, shelter behind the island', () => {
  const F = new WaveField(raw), at = (w: typeof WEATHERS[0], lon: number, lat: number) => { const p = toWorld(lon, lat); return F.local(w, 0, p.x, p.z) }, buoy = [153.1992, -27.2508] as const
  const rows = [3, 4, 6, 8, 10].map(wind => { const q = at({ ...WEATHERS[1], wind }, ...buoy); return [wind, q.chop, q.period, q.swell] })
  for (const r of rows) console.log(`north-easterly ${r[0]} m/s at the buoy: ${r[1].toFixed(2)} m, ${r[2].toFixed(1)} s, swell ${r[3].toFixed(2)}`)
  // Middle readings of the buoy by height, 2000 to 2010.
  for (const [h, t] of [[0.25, 2.36], [0.35, 2.64], [0.45, 2.91], [0.65, 3.42], [0.85, 3.8], [1.1, 4.18]]) assert.ok(Math.abs(bayPeriod(h) - t) < 0.12, `${h} m: ${bayPeriod(h).toFixed(2)} s, buoy ${t}`)
  const se = WEATHERS[2], lee = at(se, 153.355, -27.19), west = at(se, 153.15, -27.18), ocean = at(WEATHERS[1], 153.48, -27.1), mid = at(WEATHERS[1], 153.26, -27.2), north = at(WEATHERS[1], 153.2, -27.0)
  console.log(`strong south-easterly: beside the island ${lee.chop.toFixed(2)} m, Redcliffe side ${west.chop.toFixed(2)} m; swell off the ocean beach ${ocean.swell.toFixed(2)}, northern banks ${north.swell.toFixed(2)}, mid-bay ${mid.swell.toFixed(2)} from ${mid.swellFrom.toFixed(0)} degrees`)
  assert.ok(lee.chop < 0.7 * west.chop); assert.ok(ocean.swell > 0.7 && mid.swell < 0.25 && rows[2][3] < 0.2)
  const t0 = performance.now(); F.map(se, 0); console.log(`${(performance.now() - t0).toFixed(0)} ms for the whole map`)
})
test('waves against a current steepen, with it they flatten', () => { assert.equal(steepen(0, 3), 1); assert.ok(steepen(-0.4, 3) > 1.15 && steepen(-0.4, 3) < 1.6); assert.ok(steepen(0.6, 3) < 0.9); console.log('0.5 m/s against 3 s waves', steepen(-0.5, 3).toFixed(2)) })
test('a sea with a stated height has that height', () => { for (const [height, period] of [[0.3, 2.8], [0.9, 4.2], [0.02, 1]]) { const s = new Spectrum({ name: '', wind: 6, from: 50, fetch: 1, depth: 12, swell: { height: 0, period: 9, from: 0 }, chop: { height, period } }); const h = 4 * Math.sqrt(s.moments().height); assert.ok(Math.abs(h / height - 1) < 0.06, `${h} ${height}`) } })
test('short waves come from two sides of the wind, as Ewans measured', () => {
  const s = new Spectrum({ name: '', wind: 9, from: 0, fetch: 15000, depth: 12, swell: { height: 0, period: 9, from: 0 }, chop: { height: 0.8, period: 3.7 } }), k = (3 * s.peak) ** 2 / 9.81, e = (deg: number) => { const a = (deg + 180) * Math.PI / 180; return s.density(Math.sin(a) * k, -Math.cos(a) * k) }
  assert.ok(e(45) > 1.3 * e(0) && Math.abs(e(45) / e(-45) - 1) < 0.05, `${e(0)} ${e(45)}`)
})
test('gusts: average nothing, spread one', () => { const g = gustTile(); let m = 0, v = 0; for (const x of g) { m += x; v += x * x } assert.ok(Math.abs(m / g.length) < 1e-3 && Math.abs(v / g.length - 1) < 1e-2) })
