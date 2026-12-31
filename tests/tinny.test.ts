import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Tinny, type Sea } from '../src/sim/tinny.ts'
import { Vessel } from '../src/sim/vessel.ts'
import { KETCH, breadth } from '../src/sim/ketch.ts'
const flat = (o: Partial<Sea> = {}): Sea => ({ water: [0, 0, 0, 0], bed: () => -8, flow: [0, 0], wind: [0, 0], ...o }), m = () => { const b = new Vessel(KETCH); b.put(0, 0, 0); return b }
const go = (t: Tinny, b: Vessel, w: Sea, s: number, each?: () => void) => { for (let i = 0; i < s * 60; i++) { t.run(1 / 60, b, w); t.fend(b, breadth); each?.() } }
test('comes down off the davits, does about 11 knots, turns the way she is steered, and stops', () => {
  const t = new Tinny(), b = m(); t.lower(); go(t, b, flat(), 6); assert.equal(t.place, 'manned'); assert.ok(Math.abs(t.y + 0.12) < 0.03, `${t.y}`); assert.ok(t.x < -6.5)
  t.throttle = 1; go(t, b, flat(), 15); const kn = t.u * 1.944; console.log('flat out', kn.toFixed(1), 'kn, bow up', (t.pitch * 57.3).toFixed(1), 'deg'); assert.ok(kn > 9.5 && kn < 12.5, `${kn}`)
  const was = t.heading; t.helm = 1; go(t, b, flat(), 1); assert.ok(t.r > 0.2 && t.heading !== was, `turn ${t.r}`); let most = 0; go(t, b, flat(), 6, () => { most = Math.max(most, Math.abs(t.roll)) }); console.log('turning', t.r.toFixed(2), 'rad/s at', (t.u * 1.944).toFixed(1), 'kn, leans', (most * 57.3).toFixed(0)); assert.ok(most < 0.6 && t.r < 1.6)
  t.throttle = 0; t.helm = 0; go(t, b, flat(), 12); assert.ok(Math.abs(t.u) < 0.4, `${t.u}`)
})
test('slides up a beach and stays there', () => { const t = new Tinny(), b = m(); t.place = 'manned'; t.x = -40; t.heading = Math.PI; t.throttle = 0.5; go(t, b, flat({ bed: x => -1.5 + (-60 - x) * 0.08 }), 40); console.log('beached at', t.x.toFixed(1), 'height', t.y.toFixed(2)); assert.ok(t.aground && Math.abs(t.u) < 0.1); t.throttle = -1; go(t, b, flat({ bed: x => -1.5 + (-60 - x) * 0.08 }), 20); assert.ok(!t.aground, 'comes off astern') })
test('follows on her painter without running up the stern', () => { const t = new Tinny(), b = m(); t.place = 'tow'; t.x = -11; let near = 99, far = 0; go(t, b, flat(), 60, () => { b.x += 2.5 / 60; b.u = 2.5; near = Math.min(near, t.away(b)); far = Math.max(far, t.away(b)) }); console.log('towed between', near.toFixed(1), 'and', far.toFixed(1)); assert.ok(near > 1 && far < 9 && Math.abs(t.heading) < 0.3) })
test('goes up again', () => { const t = new Tinny(), b = m(); t.place = 'tow'; t.x = -9; t.hoist(b); go(t, b, flat(), 6); assert.equal(t.place, 'hung') })
