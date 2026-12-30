// Leaving Scarborough harbour: she draws 1.6 m, so at low tide she must keep between the beacons, and cannot cut across by the rock wall. The rule is the user's, who sailed from there.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Vessel, STEP } from '../src/sim/vessel.ts'
import { KETCH } from '../src/sim/ketch.ts'
import { Terrain } from '../src/sim/terrain.ts'
import { Town } from '../src/sim/town.ts'
import { planeLevel } from '../src/sim/tide.ts'
const u16 = (f: string) => { const b = readFileSync(f); return new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) }
const T = new Terrain(u16('public/data/heights.bin')), box = JSON.parse(readFileSync('public/data/harbour.json', 'utf8')).box; T.patch = { box, heights: u16('public/data/harbour.bin') }
{ const plan = JSON.parse(readFileSync('public/data/redcliffe.json', 'utf8')); T.town = { box: plan.box, heights: new Town(gunzipSync(readFileSync('public/data/redcliffe.dat')), plan.box).heights } }
const low = planeLevel('LAT', -13700), springs = planeLevel('MLWS', -13700)
type P = [number, number]
/** Motors along a line of points. Says how far she got, where she ended and the least water under her keel. */
function motor(way: P[], level: number, throttle = 0.45) {
  const b = new Vessel(KETCH), w = { surface: () => level, bed: (x: number, z: number) => T.height(x, z), mud: () => 0.6, flow: [0, 0], wind: [0, 0] } as unknown as Parameters<Vessel['step']>[0]
  b.put(way[0][0], way[0][1], Math.atan2(way[1][1] - way[0][1], way[1][0] - way[0][0]), level); b.throttle = throttle; let n = 1, least = 9, stuck = 0
  for (let i = 0; i < 700 / STEP && n < way.length && stuck < 20; i++) {
    const [ax, az] = way[n - 1], [bx, bz] = way[n], l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l, s = Math.min((b.x - ax) * ux + (b.z - az) * uz + 22, l), want = Math.atan2(az + uz * s - b.z, ax + ux * s - b.x)
    const e = Math.atan2(Math.sin(want - b.heading), Math.cos(want - b.heading)); b.helm = Math.max(-1, Math.min(1, e * 3 - b.r * 6)); b.step(w); least = Math.min(least, b.under); stuck = i * STEP > 15 && Math.abs(b.u) < 0.15 ? stuck + STEP : 0
    if (Math.hypot(b.x - bx, b.z - bz) < 14) n++
  }
  return { out: n === way.length, x: Math.round(b.x), z: Math.round(b.z), least: +least.toFixed(2) }
}
const OUT: P[] = [[-13640, -930], [-13694, -928], [-13805, -941], [-13874, -1010], [-13851, -1540], [-13826, -2107]]
test('she gets out between the beacons at the lowest tide, with little to spare', () => { const r = motor(OUT, low); assert.ok(r.out && r.least > 0 && r.least < 0.4, JSON.stringify(r)) })
for (const [name, level] of [['lowest tide', low], ['low springs', springs]] as [string, number][]) {
  const cuts: [string, P[]][] = [['from the last beacons straight north-east', [[-13800, -942], [-13500, -1500]]], ['along the wall, 60 m off', [[-13860, -1090], [-13660, -1180], [-13470, -1262], [-13100, -1190]]], ['in from the north', [[-13300, -1900], [-13400, -1230]]], ['in from the east', [[-11700, -1150], [-12900, -1300]]]]
  for (const [what, way] of cuts) test(`${name}: she grounds cutting across, ${what}`, () => { const r = motor(way, level); assert.ok(!r.out, JSON.stringify(r)) })
}
test('the ground by the wall is shallower the further east, and dries there', () => { const at = (x: number, z: number) => T.survey(x, z), w = at(-13620, -1190), m = at(-13460, -1240), e = at(-13180, -1200); assert.ok(w < m && m < e && e > low, `${w} ${m} ${e}`) })
test('the basin keeps her afloat at low springs', () => { for (const [x, z] of [[-13500, -950], [-13300, -1000], [-13400, -850]]) assert.ok(springs - T.survey(x, z) > 1.9) })
