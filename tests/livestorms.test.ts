import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Live, NET, stormsFrom, type Net } from '../src/live.ts'
import { nearest, stormAt, local, weatherAt } from '../src/sim/weather.ts'
import { toWorld } from '../src/sim/geo.ts'
// A line of thunder that crosses the net from west to east, one column an hour from 18:00.
const time = Array.from({ length: 72 }, (_, i) => `2026-12-${30 + Math.floor(i / 24)}T${String(i % 24).padStart(2, '0')}:00`.replace('12-32', '01-01').replace('2026-01', '2027-01'))
const col = (n: number, i: number) => i - 24 - 18 === n % 6, net: Net = { time, at: NET.map((_, n) => ({ precipitation: time.map((_, i) => col(n, i) ? 5 : 0), weather_code: time.map((_, i) => col(n, i) ? 95 : 3), cape: time.map(() => 1500), wind_speed_700hPa: time.map(() => 10), wind_direction_700hPa: time.map(() => 270) })) }
const storms = stormsFrom(net, '2026-12-31')
test('thunder in the forecast becomes storms at the right hour and place, moving with the wind aloft', () => {
  assert.ok(storms.length >= 12 && storms.length <= 36, `${storms.length}`)
  for (const s of storms) { const c = Math.round(s.passes - 18); assert.ok(c >= -1 && c <= 6); assert.equal(Math.round(s.to), 90); const near = NET.some(([lat, lon]) => { const p = toWorld(lon, lat); return Math.hypot(p.x - s.x, p.z - s.z) < 16000 }); assert.ok(near) }
  const mean = (h: number) => { const l = nearest(storms, h, 0, 0, 5).filter(s => stormAt(s, h).strength > 0.5); return l.reduce((a, s) => a + stormAt(s, h).x, 0) / l.length }; assert.ok(mean(22) > mean(19) + 60000)
})
test('no thunder, or no answer, gives no storms', () => { assert.equal(stormsFrom({ time, at: net.at.map(r => ({ ...r, weather_code: time.map(() => 61) })) }, '2026-12-31').length, 0); assert.equal(stormsFrom(net, '2030-01-01').length, 0) })
test('one storm is always standing while its hour is marked, and it is gone two hours later', () => { for (let h = 18.2; h < 22.8; h += 0.1) assert.ok(storms.some(s => stormAt(s, h).strength > 0.4), `${h}`); assert.ok(storms.every(s => stormAt(s, 25.6).strength < 0.01)) })
test('the same forecast always gives the same storms, and never more than five to draw', () => { assert.deepEqual(stormsFrom(net, '2026-12-31'), storms); for (let h = 0; h < 24; h += 0.5) assert.ok(nearest(storms, h, 0, 0, 5).length <= 5) })
test('the day carries them, and rain falls under one', () => {
  const rows = { time, wind_speed_10m: time.map(() => 6), wind_direction_10m: time.map(() => 300), precipitation: time.map(() => 0) }, day = new Live(rows as never, null, net).day(Date.parse('2026-12-31T12:00:00+10:00')); assert.equal(day.storms.length, storms.length)
  const s = day.storms[5], k = stormAt(s, s.passes); assert.ok(local(weatherAt(day, s.passes), day.storms, s.passes, k.x, k.z).rain > 10)
})
