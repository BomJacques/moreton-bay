import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Terrain, HALF } from '../src/sim/terrain.ts'
import { Forest, PLOT, STRIDE, SPREAD } from '../src/sim/trees.ts'
import { toWorld } from '../src/sim/geo.ts'
import { optics, waterFromRed } from '../src/sim/water.ts'
const b = readFileSync('public/data/heights.bin'), T = new Terrain(new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))), F = new Forest(new Uint8Array(gunzipSync(readFileSync('public/data/trees.dat'))), T)
const plot = (lon: number, lat: number) => { const p = toWorld(lon, lat); return [Math.floor((p.x + HALF) / PLOT), Math.floor((p.z + HALF) / PLOT)] as const }
test('trees are the same every time, stand on land and have believable heights', () => {
  const [i, j] = plot(153.385, -27.173), a = F.grow(i, j), c = F.grow(i, j); assert.deepEqual(a, c); const n = a.length / STRIDE; assert.ok(n > 500, `${n}`)
  let top = 0, sum = 0; for (let k = 0; k < n; k++) { const h = a[k * STRIDE + 3]; top = Math.max(top, h); sum += h; assert.ok(a[k * STRIDE + 1] > -0.8); assert.ok(h > 1.3 && h < 32) } console.log(`${n} trees in 16 ha, mean ${(sum / n).toFixed(1)} m, tallest ${top.toFixed(1)} m`)
})
test('crowns cover about as much ground as the map says', () => {
  let ours = 0, map = 0
  for (const [lon, lat] of [[153.385, -27.173], [153.40, -27.10], [153.42, -27.25], [153.39, -27.30], [153.43, -27.06]]) {
    const [i, j] = plot(lon, lat), a = F.grow(i, j), hit = new Uint8Array(160000); let cover = 0
    for (let k = 0; k < a.length; k += STRIDE) { const r = SPREAD[a[k + 5]] * a[k + 3], x = a[k], z = a[k + 2]; for (let q = Math.max(Math.ceil(z - r), 0); q < Math.min(z + r, PLOT); q++) for (let p = Math.max(Math.ceil(x - r), 0); p < Math.min(x + r, PLOT); p++) if ((p - x) ** 2 + (q - z) ** 2 < r * r) hit[q * PLOT + p] = 1 }
    for (let q = 0; q < 16; q++) for (let p = 0; p < 16; p++) cover += F.cover[(j * 16 + q) * 2048 + i * 16 + p] / 255 / 256; ours += hit.reduce((s, v) => s + v, 0) / 160000; map += cover
  }
  console.log(`cover ${(ours / 5).toFixed(2)}, map ${(map / 5).toFixed(2)}`); assert.ok(Math.abs(ours - map) / map < 0.25)
})
test('the channel beside the wrecks is 45 ft deep, and its floor cannot be seen', () => {
  let deep = 0; for (let k = 0; k <= 40; k++) for (let q = 0; q <= 30; q++) { const p = toWorld(153.3682 + q * 0.00005, -27.1650 + k * 0.0001); deep = Math.min(deep, T.survey(p.x, p.z)) }
  assert.ok(Math.abs(deep + 13.7) < 0.6, `${deep}`)
  const o = optics(waterFromRed(0.0014)); console.log(`Secchi in the channel ${o.secchi.toFixed(1)} m, deepest ${(-deep).toFixed(1)} m`); assert.ok(o.secchi < -deep)
})
test('colour turns from green in the west to blue beside Moreton Island', () => { const gb = (red: number) => { const a = optics(waterFromRed(red)).above; return a[1] / a[2] }; assert.ok(gb(0.0055) > 1.4 && gb(0.0012) < 1) })
