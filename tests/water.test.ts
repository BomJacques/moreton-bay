import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { optics, waterFromRed, phase, waterTable, redOf } from '../src/sim/water.ts'
test('clearness against measured Secchi depths', () => {
  // Silt reflectance read from the satellite map at each place; Secchi from monitoring sites (west) and a published study (east).
  const rows: [string, number, number][] = JSON.parse(readFileSync(new URL('./water-sites.json', import.meta.url), 'utf8'))
  for (const [n, red, secchi] of rows) { const w = waterFromRed(red), o = optics(w); console.log(`${n}: silt ${w.silt.toFixed(1)} mg/L, Secchi ${o.secchi.toFixed(1)} m, measured ${secchi}, colour ${o.above.map(x => x.toFixed(3))}`); assert.ok(o.secchi > secchi / 1.6 && o.secchi < secchi * 1.6, n) }
})
test('energy: never more light out than in', () => {
  for (let v = 0; v <= 1; v += 0.1) { const o = optics(waterFromRed(redOf(v))); for (let i = 0; i < 3; i++) { assert.ok(o.above[i] > 0 && o.above[i] < 0.5); assert.ok(o.kd[i] >= o.a[i]); assert.ok(o.c[i] >= o.a[i] + o.bb[i]) } }
  let s = 0; const n = 200000; for (let i = 0; i < n; i++) s += phase(-1 + (i + 0.5) * 2 / n) * 2 * Math.PI * 2 / n
  assert.ok(Math.abs(s - 1) < 0.01, `${s}`); assert.ok(waterTable().every(Number.isFinite))
})
test('silty water is darker below and redder; clear water is bluer', () => {
  const w = optics({ silt: 6, algae: 2.5, stain: 0.35 }), e = optics({ silt: 0.15, algae: 0.25, stain: 0.02 })
  assert.ok(w.above[1] > w.above[2]); assert.ok(e.above[2] > e.above[1]); assert.ok(w.kd[1] > 4 * e.kd[1])
})
