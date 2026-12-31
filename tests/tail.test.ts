import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ACROSS, Tail, arms } from '../src/sim/tail.ts'
import { Tinny } from '../src/sim/tinny.ts'
import { Vessel } from '../src/sim/vessel.ts'
import { KETCH } from '../src/sim/ketch.ts'
const angle = (u: number) => Math.atan(arms(u, 2.5).out / u) * 57.3
test('the V closes in as she goes faster', () => { console.log('half angle at 2, 4, 6, 10 knots:', [2, 4, 6, 10].map(k => angle(k / 1.944).toFixed(1)).join(', ')); assert.ok(Math.abs(angle(1) - 19.5) < 0.6); assert.ok(angle(5.1) < 13 && angle(5.1) > 7); assert.ok(arms(3, 2.5).high > arms(5, 2.5).high) })
test('what she left stays where it was made when she turns, and drifts with the tide', () => {
  const t = new Tail(2.5, 1.24); let x = 0, z = 0, a = 0; for (let i = 0; i < 600; i++) { if (i > 300) a += 0.012; x += Math.cos(a) * 5 / 60; z += Math.sin(a) * 5 / 60; t.run(1 / 60, x, z, a, 5, 1, [0, 0]) }
  const n = t.lay(x, z, a, 0, 0), mid = (ACROSS - 1) / 2; assert.ok(n > 60); let old = 0; for (let r = 0; r < n; r++) { const px = t.at[(r * ACROSS + mid) * 2], pz = t.at[(r * ACROSS + mid) * 2 + 1]; assert.ok(Number.isFinite(px)); if (px < 20 && px > 0) { old++; assert.ok(Math.abs(pz) < 1e-3, `${pz}`) } } assert.ok(old > 20)
  for (let i = 0; i < 60; i++) t.run(1 / 60, x, z, a, 0, 0, [0, 1]); const m = t.lay(x, z, a, 0, 0); assert.ok(Math.abs(t.at[((m - 5) * ACROSS + mid) * 2 + 1] - 1) < 0.1)
})
test('left far off, she lies to her own anchor and can be taken again', () => {
  const t = new Tinny(), b = new Vessel(KETCH); b.put(0, 0, 0); t.place = 'manned'; t.x = -60; t.leave(b); assert.equal(t.place, 'left'); const x = t.x; for (let i = 0; i < 7200; i++) t.run(1 / 60, b, { water: [0, 0, 0, 0], bed: () => -5, flow: [0.4, 0.2], wind: [5, 3] }); console.log('swung', Math.hypot(t.x - x, t.z).toFixed(1), 'm'); assert.ok(Math.hypot(t.x - x, t.z) < 12); t.place = 'manned'; t.x = -9; t.z = 0; t.leave(b); assert.equal(t.place, 'tow')
})
