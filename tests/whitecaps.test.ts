import { test } from 'node:test'
import assert from 'node:assert/strict'
import { beyond, breaksAt, whiteShare, YOUNG } from '../src/sim/whitecaps.ts'
test('white water follows the measured law: next to none in a light breeze, a few hundredths in a strong wind, much in a gale', () => { const w = [4, 7, 12, 20.6].map(whiteShare); console.log('white share at 8, 14, 23 and 40 kn', w.map(v => (v * 100).toFixed(2) + '%').join(' ')); assert.ok(w[0] < 0.001 && w[1] < 0.005 && w[2] > 0.01 && w[2] < 0.03 && w[3] > 0.08 && w[3] < 0.15) })
test('the breaking point leaves the asked share of a bell curve beyond it, and comes down as the wind gets up', () => { assert.ok(Math.abs(beyond(0.05) - 1.645) < 0.002 && Math.abs(beyond(0.001) - 3.09) < 0.002); assert.ok(breaksAt(20, 0.2) < breaksAt(10, 0.2)) })
test('at 25 knots the bay is full of white horses, at 10 knots there are next to none', () => { const share = (kn: number) => whiteShare(kn / 1.944) * YOUNG(kn / 1.944); assert.ok(share(25) > 0.08 && share(25) < 0.16, `${share(25)}`); assert.ok(share(10) < 0.002) })
