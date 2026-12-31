import test from 'node:test'
import assert from 'node:assert/strict'
import { doing } from '../src/sailpanel.ts'
import { Vessel, STEP } from '../src/sim/vessel.ts'
import { KETCH } from '../src/sim/ketch.ts'
test('with the crew on the ropes no sail is ever called too tight, on any course', () => {
  for (const knots of [10, 18]) for (let deg = 45; deg <= 180; deg += 15) {
    const b = new Vessel(KETCH), a = deg * Math.PI / 180, v = knots / 1.944, eased = [0.34, 0.34, 0.34, 0.34], bad: string[] = []; b.hoist = 1; b.u = 2
    for (let i = 0; i < 60 / STEP; i++) { b.heading = 0; b.r = 0; b.step({ surface: () => 0, bed: () => -10, mud: () => 0, flow: [0, 0], wind: [-v * Math.cos(a), v * Math.sin(a)] }); if (i % 6 === 0 && i > 20 / STEP) for (let k = 0; k < 4; k++) { eased[k] += (b.bite[k] - eased[k]) * 0.07; const w = doing(b.up[k], eased[k], b.sheet[k]); if (w === 'too tight') bad.push(`${k} bite ${eased[k].toFixed(2)} sheet ${b.sheet[k].toFixed(2)}`) } }
    assert.equal(bad.length, 0, `${deg} deg, ${knots} kn: ${bad.at(-1)}`)
  }
})
test('hauled in hard with the wind on the beam, it is called too tight', () => { assert.equal(doing(1, 1.2, 0), 'too tight'); assert.equal(doing(1, 0.4, 0.3), 'pulling'); assert.equal(doing(1, 0.05, 1), 'shaking') })
