import { test } from 'node:test'
import assert from 'node:assert/strict'
import { NEAR, buildKetch, nearness } from '../src/render/ketch.ts'

// A sloping flat plate: its distances must be true, or flat walls show streaks.
test('distances to the nearest surface are true to a centimetre', () => {
  const P = [-3, 0.5, -1, 0, 0.8, -1, 0, 1.2, 1, -3, 0.9, 1], a = nearness(P, new Float32Array(16), [0, 1, 2, 0, 2, 3]), { step: S, at, size: [X, Y] } = NEAR
  const u = [3, 0.3, 0], v = [3, 0.7, 2], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); let worst = 0, seen = 0
  for (let x = -2.2; x < -0.8; x += 0.13) for (let z = -0.5; z < 0.5; z += 0.11) for (let h = -0.4; h <= 0.4; h += 0.07) {
    const p = [x, 0.5 + (x + 3) * 0.1 + (z + 1) * 0.2 + h, z], g = p.map((q, i) => Math.floor((q - at[i]) / S)), c = g.map((q, i) => at[i] + (q + 0.5) * S), real = Math.abs((c[0] + 3) * n[0] + (c[1] - 0.5) * n[1] + (c[2] + 1) * n[2]) / l
    worst = Math.max(worst, Math.abs(a[(g[2] * Y + g[1]) * X + g[0]] / 255 * NEAR.reach - real)); seen++
  }
  assert.ok(seen > 500); assert.ok(worst < 0.01, `worst ${worst.toFixed(3)} m`)
})
test('things that move are left out', () => { assert.ok(nearness([0, 1, 0, 1, 1, 0, 0, 1, 1], [0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0], [0, 1, 2]).every(v => v === 255)) })
// Corners are shared between triangles: read without their index they once made false plates right across the cockpit.
test('the middle of the cockpit is open air and its floor is not', () => {
  const b = buildKetch().body, a = nearness(b.attributes.position.array, b.attributes.feel.array, b.index!.array), { step: S, at, size: [X, Y] } = NEAR
  const free = (x: number, y: number, z: number) => { const g = [x, y, z].map((q, i) => Math.floor((q - at[i]) / S)); return a[(g[2] * Y + g[1]) * X + g[0]] / 255 * NEAR.reach }
  assert.ok(free(-2.1, 1.78, 0.2) > 0.35, `open: ${free(-2.1, 1.78, 0.2)}`); assert.ok(free(-1.2, 0.67, 0.1) < 0.06, `floor: ${free(-1.2, 0.67, 0.1)}`)
})
