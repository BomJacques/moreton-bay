import test from 'node:test'
import assert from 'node:assert/strict'
import { Vessel, STEP, type Around } from '../src/sim/vessel.ts'
import { KETCH } from '../src/sim/ketch.ts'
import { hang, newHang, onChain } from '../src/sim/chain.ts'
import { Pots } from '../src/sim/pots.ts'
const at = (o: Partial<Around> = {}): Around => ({ surface: () => 0, bed: () => -6, mud: () => 0, flow: [0, 0], wind: [0, 0], ...o }), go = (b: Vessel, w: Around, s: number, each?: () => void) => { for (let i = 0; i < s / STEP; i++) { b.step(w); each?.() } }, KN = 1.944
test('the chain hangs in its proper curve: ends where it should, as long as it is, and pulls harder the straighter it is', () => {
  const w = 31, h = newHang(), p: [number, number] = [0, 0]; let was = -1
  for (const far of [10, 24, 30, 35, 37.5, 38.8]) { hang(8, far, 40, w, h); assert.ok(h.pull >= was, `${far} ${h.pull}`); was = h.pull; let long = 0, x = 0, y = 0; if (h.pull > 0) { for (let i = 1; i <= 400; i++) { onChain(h, w, far, i / 10, p); long += Math.hypot(p[0] - x, p[1] - y); [x, y] = p } assert.ok(Math.abs(x - far) < 0.05 && Math.abs(y - 8) < 0.05, `${far}: ${x} ${y}`); assert.ok(Math.abs(long - 40) < 0.05) } }
  hang(8, 30, 40, w, h); assert.equal(h.foot, 0); hang(8, 39, 40, w, h); assert.ok(h.foot > 0)
})
test('at anchor in 25 knots over sand she lies head to wind and stays put', () => {
  const b = new Vessel(KETCH), w = at({ wind: [0, 25 / KN] }); b.anchor.want = 40; go(b, w, 400); const x = b.anchor.x, z = b.anchor.z; let far = 0; go(b, w, 200, () => { far = Math.max(far, Math.hypot(b.x - x, b.z - z)) })
  const off = Math.abs(Math.atan2(Math.sin(b.heading + Math.PI / 2), Math.cos(b.heading + Math.PI / 2))) * 57.3; console.log('at anchor: chain', b.anchor.out, 'm, bow', off.toFixed(0), 'deg off the wind, pull', (b.anchor.hang.pull / 9.81).toFixed(0), 'of', (b.anchor.hold / 9.81).toFixed(0), 'kg, set', b.anchor.set.toFixed(2), 'farthest', far.toFixed(0), 'm'); assert.ok(b.anchor.down && far < 50); assert.ok(Math.hypot(b.anchor.x - x, b.anchor.z - z) < 1); assert.ok(off < 45, `${off}`)
})
test('too little chain drags where plenty holds, and soft mud holds less than sand', () => {
  const run = (chain: number, mud: number, kn: number) => { const b = new Vessel(KETCH), w = at({ wind: [0, kn / KN], mud: () => mud }); b.anchor.want = chain; go(b, w, 240); const x = b.anchor.x, z = b.anchor.z; go(b, w, 180); return Math.hypot(b.anchor.x - x, b.anchor.z - z) }
  const short = run(11, 0, 40), long = run(45, 0, 40), soft = run(45, 1, 55), firm = run(45, 0, 55); console.log('dragged in 3 min: 11 m of chain', short.toFixed(1), '45 m', long.toFixed(1), 'm in 40 kn; 55 kn on mud', soft.toFixed(1), 'on sand', firm.toFixed(1)); assert.ok(short > 5 && long < 2 && soft > firm)
})
test('the anchor comes home again', () => { const b = new Vessel(KETCH), w = at(); b.anchor.want = 30; go(b, w, 60); assert.ok(b.anchor.down); b.anchor.want = 0; go(b, w, 160); assert.ok(!b.anchor.down && b.anchor.out === 0, `${b.anchor.out}`) })
test('crab pots lie in sensible depths; a turning propeller picks up the line, a still one does not, and it stops the engine', () => {
  const pots = new Pots(() => -6, () => true, [-2000, -2000, 2000, 2000], 40); assert.ok(pots.list.length > 60); const p = pots.list[3], run = (throttle: number) => { const b = new Vessel(KETCH), w = at(); b.put(p.x - 40, p.z, 0); b.u = 3; b.throttle = throttle; let hit = false; go(b, w, 25, () => { b.z = p.z; b.heading = 0; hit = pots.snag(b, 0, [0, 0]) || hit }); return [b, hit] as const }
  assert.equal(run(0)[1], false); const [b, hit] = run(0.6); assert.ok(hit && b.fouled); go(b, at(), 60); assert.ok(Math.abs(b.turns) < 0.01 && b.u < 1.3, `${b.turns} ${b.u}`); pots.free(b); b.throttle = 0.6; go(b, at(), 40); assert.ok(!b.fouled && b.u > 1.5 && p.gone)
})

test('raised in a breeze and a chop, the anchor is home within a minute or so from shallow water', () => { const b = new Vessel(KETCH); let t = 0; const w = at({ surface: x => 0.4 * Math.sin(0.25 * x + 1.55 * t), wind: [-9, 0] }); b.anchor.want = 39; go(b, w, 150, () => { t += STEP }); assert.ok(b.anchor.out === 39 && b.anchor.down); b.anchor.want = 0; let s = 0; while (b.anchor.out > 0 && s < 300) { go(b, w, 1, () => { t += STEP }); s++ } console.log(`39 m of chain up in ${s} s`); assert.ok(s < 90) })
