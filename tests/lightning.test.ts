import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// 0.5.8 drew a black sky and sea on any day without a storm: the lightning had no direction, and every sky read divided by its length.
const code = readFileSync('src/render/shared.ts', 'utf8')
test('the lightning has a direction before any storm has been seen', () => {
  const v = code.match(/flash: uniform\(new THREE\.Vector4\(([^)]*)\)\)/)![1].split(',').map(Number)
  assert.equal(v.length, 4); assert.ok(Math.hypot(v[0], v[1], v[2]) > 0.5); assert.equal(v[3], 0)
})
test('no sky read takes the direction of nothing', () => assert.ok(!/U\.flash\.xyz\.normalize\(\)/.test(code)))
