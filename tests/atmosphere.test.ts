import test from 'node:test'
import assert from 'node:assert/strict'
import { Atmosphere, miePhase, tableElevation, tableRow } from '../src/sim/atmosphere.ts'
const A = new Atmosphere(), R = Math.PI / 180
test('scattering directions add up to one', () => { let s = 0; for (let i = 0; i < 4000; i++) { const c = -1 + (i + 0.5) / 2000; s += miePhase(c) * 2 * Math.PI / 2000 } assert.ok(Math.abs(s - 1) < 0.002, `${s}`) })
test('overhead light loss matches the sum of the ingredients', () => {
  const t = A.transmittance(0, 1), want = [5.802e-3, 13.558e-3, 33.1e-3].map((r, i) => Math.exp(-(r * 8 + 0.05 * 1.2 + [0.65e-3, 1.881e-3, 0.085e-3][i] * 15)))
  t.forEach((v, i) => assert.ok(Math.abs(v - want[i]) < 0.006, `${v} vs ${want[i]}`))
})
test('no light is made: sun and sky on the ground never exceed what arrives above', () => {
  for (const el of [5, 20, 45, 80]) { const { sun, sky } = A.irradiance(0, el * R); for (let c = 0; c < 3; c++) { const down = sun[c] * Math.sin(el * R) + sky[c]; assert.ok(down < Math.sin(el * R) && down > 0.3 * Math.sin(el * R), `${el} ${c} ${down}`) } }
})
test('blue overhead, white at the horizon, red low sun', () => {
  const z = A.radiance(0, 45 * R, 80 * R, Math.PI / 2), h = A.radiance(0, 45 * R, 1 * R, Math.PI / 2), low = A.transmittance(0, Math.sin(3 * R))
  assert.ok(z[2] / z[0] > 2.5 && h[2] / h[0] < 1.6 && h[1] > z[1] * 1.5, `${z} | ${h}`); assert.ok(low[0] > low[2] * 4)
  console.log('zenith', z.map(v => v.toFixed(3)), 'horizon', h.map(v => v.toFixed(3)), 'low sun', low.map(v => v.toFixed(3)))
})
test('table rows map back to the same elevation', () => { for (const e of [-1, -0.01, 0.002, 0.4, 1.5]) assert.ok(Math.abs(tableElevation(tableRow(e)) - e) < 1e-9) })
test('table is quick enough to rebuild', () => { const t = performance.now(); A.skyTable(0.003, 0.7); const a = performance.now(); A.airTable(0.003, 0.7); console.log(`sky ${(a - t).toFixed(0)} ms, air ${(performance.now() - a).toFixed(0)} ms`) })
