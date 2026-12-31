import { test } from 'node:test'
import assert from 'node:assert/strict'
import { shows, KETCH_LAMPS, TINNY_LAMPS, type Lamp } from '../src/sim/navlights.ts'
const seen = (off: number) => (['port', 'starboard', 'stern', 'steaming'] as Lamp[]).filter(l => shows(l, off)).join(' ')
test('each lamp shows only over its own sector', () => { assert.equal(seen(45), 'starboard steaming'); assert.equal(seen(-45), 'port steaming'); assert.equal(seen(180), 'stern'); assert.equal(seen(-120), 'stern'); assert.equal(seen(112), 'starboard steaming'); assert.equal(seen(0), 'port starboard steaming'); assert.equal(seen(360 - 45), 'port steaming') })
test('red is carried to port and green to starboard, on both boats', () => { for (const set of [KETCH_LAMPS, TINNY_LAMPS]) for (const l of set) if (l.lamp === 'port') assert.ok(l.at[2] < 0); else if (l.lamp === 'starboard') assert.ok(l.at[2] > 0) })
