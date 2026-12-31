// The hand-made Redcliffe foreshore: sound outlines, on dry land, clear of each other and of the mapped buildings they replace.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { FLATS, HALLS, LAGOON, ROWS, clearFront, inside, type P2 } from '../src/sim/foreshore.ts'
import { Terrain } from '../src/sim/terrain.ts'
import { Town, type TownPlan } from '../src/sim/town.ts'
const u16 = (f: string) => { const b = readFileSync(f); return new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) }
const plan = JSON.parse(readFileSync('public/data/redcliffe.json', 'utf8')) as TownPlan, town = new Town(gunzipSync(readFileSync('public/data/redcliffe.dat')), plan.box), T = new Terrain(u16('public/data/heights.bin')); T.town = { box: plan.box, heights: town.heights }
const area = (p: P2[]) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0) / 2), middle = (p: P2[]): P2 => p.reduce((c, a) => [c[0] + a[0] / p.length, c[1] + a[1] / p.length] as P2, [0, 0])
test('flats and halls are of likely size and on dry land', () => { for (const b of [...FLATS, ...HALLS]) { const a = area(b.p); assert.ok(a > 200 && a < 14000, `${b.name}: ${a.toFixed(0)} m2`); for (const q of b.p) assert.ok(T.survey(...q) > 1, `${b.name} stands at ${T.survey(...q).toFixed(1)} m`) } })
test('no block of flats stands in another', () => { for (const a of FLATS) for (const b of FLATS) if (a !== b) assert.ok(!inside(b.p, ...middle(a.p)), `${a.name} in ${b.name}`) })
test('the Parade is one line of shops facing the sea', () => { const sea = ROWS.filter(r => r.sea); assert.equal(sea.length, 4); for (const r of sea) for (const q of r.line) assert.ok(T.survey(...q) > 1.5 && T.survey(q[0] + 110, q[1]) < T.survey(...q), r.name) })
test('the lagoon holds its water inside its sand', () => { assert.ok(area(LAGOON.water) < area(LAGOON.sand)) })
test('nothing from the map is left standing where a hand-made building is', () => { const gone = clearFront(town, plan); assert.ok(gone.blocks > 5 && gone.houses > 20, JSON.stringify(gone)); for (const b of plan.blocks) for (const f of FLATS) assert.ok(!inside(f.p, ...middle(b.p)), `a mapped block is left in ${f.name}`); const H = town.houses; for (let i = 0; i < H.length; i += 9) for (const f of FLATS) assert.ok(!inside(f.p, H[i], H[i + 1]), `a mapped house is left in ${f.name}`) })
