// The Redcliffe peninsula as built from open map data: whole, on dry land, and in the right places. Known places are from the map: see DATA.md.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Terrain } from '../src/sim/terrain.ts'
import { HOUSE, Town } from '../src/sim/town.ts'
import type { TownPlan } from '../src/sim/town.ts'
const u16 = (f: string) => { const b = readFileSync(f); return new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) }
const plan = JSON.parse(readFileSync('public/data/redcliffe.json', 'utf8')) as TownPlan, town = new Town(gunzipSync(readFileSync('public/data/redcliffe.dat')), plan.box), T = new Terrain(u16('public/data/heights.bin')); T.town = { box: plan.box, heights: town.heights }
const H = town.houses, share = (n: number, of: (i: number) => boolean) => { let k = 0; for (let i = 0; i < n; i++) k += +of(i); return k / n }
test('the ground is whole: no holes or spikes', () => { let top = -99, low = 99; for (const h of town.heights) { const y = h / 100 - 100; top = Math.max(top, y); low = Math.min(low, y) } assert.ok(top > 15 && top < 60 && low > -30, `${low} to ${top}`) })
test('houses are a likely size and stand on dry land', () => {
  const n = H.length / HOUSE; assert.ok(n > 15000, String(n)); assert.ok(share(n, i => H[i * HOUSE + 2] >= 2 && H[i * HOUSE + 2] < 80 && H[i * HOUSE + 6] > 1.5 && H[i * HOUSE + 6] < 20) > 0.995)
  assert.ok(share(n, i => T.survey(H[i * HOUSE], H[i * HOUSE + 1]) > 0.8) > 0.99); assert.ok(share(n, i => Math.abs(H[i * HOUSE + 5] - T.survey(H[i * HOUSE], H[i * HOUSE + 1])) < 3) > 0.97)
})
test('no tree grows through a roof', () => { const n = H.length / HOUSE; assert.ok(share(n, i => H[i * HOUSE + 2] < 9 || H[i * HOUSE + 3] < 9 || !town.free(H[i * HOUSE], H[i * HOUSE + 1])) > 0.97) })
test('street lamps stand on land, and say which are estimated', () => { const L = town.lamps, n = L.length / 3; assert.ok(n > 3000, String(n)); assert.ok(share(n, i => !town.inside(L[i * 3], L[i * 3 + 1]) || T.survey(L[i * 3], L[i * 3 + 1]) > 0.3) > 0.97); assert.ok(share(n, i => [0, 1, 2, 8].includes(L[i * 3 + 2])) === 1) })
test('Redcliffe Jetty reaches from the beach out over the water', () => {
  const l = plan.piers.filter(p => p.n === 'Redcliffe Jetty').flatMap(p => p.l); assert.ok(l.length); const xs = l.map(p => p[0]), out = Math.max(...xs), long = out - Math.min(...xs)
  assert.ok(long > 180 && long < 300, `${long} m`); const end = l.find(p => p[0] === out)!; assert.ok(T.survey(end[0], end[1]) < -0.5, 'water at its end')
})
test('every larger building has a shape, a height and its ground', () => { for (const b of plan.blocks) assert.ok(b.p.length >= 3 && b.h > 1.5 && b.h < 90 && Number.isFinite(b.g) && b.t >= b.g - 0.01, JSON.stringify(b).slice(0, 200)) })
test('the map makers are credited', () => { assert.match(plan.credit, /OpenStreetMap/) })
