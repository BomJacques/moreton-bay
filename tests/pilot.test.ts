import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Pilot } from '../src/sim/pilot.ts'
import { Vessel, type Around } from '../src/sim/vessel.ts'
import { KETCH } from '../src/sim/ketch.ts'
const sea = (o: Partial<Around> = {}): Around => ({ flow: [0, 0], wind: [0, 0], bed: () => -20, mud: () => 0, surface: () => 0, ...o }) as Around
test('holds a heading in a breeze, and settles without hunting', () => {
  const b = new Vessel(KETCH), p = new Pilot(), w = sea({ wind: [3, 6] }); b.put(0, 0, 0.5); b.throttle = 0.7; p.hold(b); p.course = 1.1; let worst = 0
  for (let i = 0; i < 60 * 240; i++) { p.steer(b, 1 / 60); b.run(1 / 60, w); if (i > 60 * 150) worst = Math.max(worst, Math.abs(b.heading - 1.1)) }
  console.log('off course at most', (worst * 57.3).toFixed(1), 'deg'); assert.ok(worst < 0.07)
})
test('gets to a place across a tide', () => {
  const b = new Vessel(KETCH), p = new Pilot(), w = sea({ flow: [0, 0.6] }); b.put(0, 0, 2.5); b.throttle = 0.7; p.go(b, 900, 0); let there = false, off = 0, t = 0
  for (; t < 60 * 900 && !there; t++) { there = p.steer(b, 1 / 60); b.run(1 / 60, w); if (b.x > 300) off = Math.max(off, Math.abs(b.z)) }
  console.log('there after', (t / 60).toFixed(0), 's, most to one side', off.toFixed(0), 'm'); assert.ok(there && off < 90)
})
