import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Live, hourFrom, hazeFrom, dateOf } from '../src/live.ts'
import { weatherAt, hourOf } from '../src/sim/weather.ts'
const time = Array.from({ length: 72 }, (_, i) => `2026-12-${27 + Math.floor(i / 24)}T${String(i % 24).padStart(2, '0')}:00`), fill = (f: (i: number) => number) => time.map((_, i) => f(i))
const live = new Live({ time, wind_speed_10m: fill(i => 3 + i / 24), wind_direction_10m: fill(() => 11), wind_gusts_10m: fill(i => 6 + i / 12), cloud_cover_low: fill(() => 74), cloud_cover_mid: fill(() => 2), cloud_cover_high: fill(() => 10), precipitation: fill(i => i === 30 ? 2 : 0), weather_code: fill(() => 2), temperature_2m: fill(() => 25.4), dew_point_2m: fill(() => 21.4), visibility: fill(() => 24000) } as unknown as ConstructorParameters<typeof Live>[0], null)
test('live weather gives back the service\'s own wind and cloud at each hour', () => { const ms = Date.parse('2026-12-28T06:00:00+10:00'), w = weatherAt(live.day(ms), hourOf(ms)); assert.ok(Math.abs(w.wind - 4.25) < 1e-6); assert.equal(Math.round(w.from), 11); assert.ok(w.cloud.cover > 0.72 && w.cloud.cover < 0.77); assert.ok(w.cloud.shower > 0) })
test('the last hour of a day meets the first of the next', () => { const a = live.day(Date.parse('2026-12-27T12:00:00+10:00')), b = live.day(Date.parse('2026-12-28T12:00:00+10:00')); assert.deepEqual(a.hours[24].slice(1), b.hours[0].slice(1)) })
test('Queensland dates, and days outside the forecast fall back to its nearest', () => { assert.equal(dateOf(Date.parse('2026-12-27T14:30:00Z')), '2026-12-28'); assert.equal(live.day(Date.parse('2027-02-01T00:00:00Z')).name, 'Live 2026-12-29'); assert.equal(live.covers(Date.parse('2027-02-01T00:00:00Z')), false) })
test('gaps in the figures never reach the sea as nonsense', () => { const h = hourFrom(5, { wind_speed_10m: [null] }, 0); assert.ok(h.every(Number.isFinite)); assert.ok(hazeFrom(0) <= 3 && hazeFrom(1e6) === 1) })
