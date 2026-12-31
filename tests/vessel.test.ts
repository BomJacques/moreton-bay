import test from 'node:test'
import assert from 'node:assert/strict'
import { gustTile, lullAt, puff } from '../src/sim/weather.ts'
import { Vessel, STEP, type Around } from '../src/sim/vessel.ts'
import { KETCH, volume, sheer, width, belly } from '../src/sim/ketch.ts'
const calm = (o: Partial<Around> = {}): Around => ({ surface: () => 0, bed: () => -10, mud: () => 0, flow: [0, 0], wind: [0, 0], ...o })
const go = (b: Vessel, w: Around, s: number, each?: (t: number) => void) => { for (let i = 0; i < s / STEP; i++) { b.step(w); each?.(i * STEP) } }
const KN = 1.944
test('she floats level at her drawn waterline', () => { const b = new Vessel(KETCH); b.y = 0.3; go(b, calm(), 30); assert.ok(Math.abs(b.y) < 0.01, `${b.y}`); assert.ok(Math.abs(b.pitch) < 0.005 && Math.abs(b.roll) < 1e-3, `${b.pitch} ${b.roll}`) })
test('she rolls and settles with the period of a heavy 42 ft boat', () => { const b = new Vessel(KETCH), z: number[] = []; b.roll = 0.2; let was = 0.2; go(b, calm(), 40, t => { if (was < 0 && b.roll >= 0) z.push(t); was = b.roll }); const T = z[1] - z[0]; console.log('roll period', T.toFixed(2), 's'); assert.ok(T > 2.5 && T < 5.5, `${T}`); assert.ok(Math.abs(b.roll) < 0.02) })
test('full throttle brings her near hull speed, half less, and she coasts', () => {
  const b = new Vessel(KETCH); b.throttle = 1; go(b, calm(), 120); const full = b.u * KN; b.throttle = 0.5; go(b, calm(), 120); const half = b.u * KN; b.throttle = 0; const x = b.x; go(b, calm(), 120)
  console.log('full', full.toFixed(1), 'kn, half', half.toFixed(1), 'kn, coasts', (b.x - x).toFixed(0), 'm in 2 min'); assert.ok(full > 6.5 && full < 8.4, `${full}`); assert.ok(half > 3 && half < full * 0.75, `${half}`); assert.ok(b.u > 0 && b.u < 1.6, `${b.u}`)        // 48 tons carries her way a long time
})
test('helm to starboard turns her to starboard, inside a sensible circle, skidding outwards', () => {
  const b = new Vessel(KETCH); b.throttle = 0.7; go(b, calm(), 60); b.helm = 1; const h = b.heading; let lo = 1e9, hi = -1e9; go(b, calm(), 90, t => { if (t > 25) { lo = Math.min(lo, b.x); hi = Math.max(hi, b.x) } })
  console.log('circle', ((hi - lo) / 12.9).toFixed(1), 'lengths, skid', (Math.atan2(-b.v, b.u) * 57.3).toFixed(0), 'deg, rate', (b.r * 57.3).toFixed(1), 'deg/s'); assert.ok(b.heading - h > 3, `${b.heading - h}`); assert.ok((hi - lo) / 12.9 > 1.5 && (hi - lo) / 12.9 < 7, `${(hi - lo) / 12.9}`); assert.ok(b.v < 0, 'the hull slides away from the turn')
})
test('left alone she holds her course', () => { const b = new Vessel(KETCH); b.throttle = 0.7; go(b, calm(), 40); const h = b.heading; go(b, calm(), 30); console.log('wanders', ((b.heading - h) * 57.3).toFixed(1), 'deg in 30 s'); assert.ok(Math.abs(b.heading - h) < 0.7, `${b.heading - h}`) })
test('going astern from rest swings the stern to port', () => { const b = new Vessel(KETCH); b.throttle = -1; go(b, calm(), 15); console.log('astern', (b.u * KN).toFixed(1), 'kn, bow swings', (b.heading * 57.3).toFixed(0), 'deg'); assert.ok(b.u < -0.5); assert.ok(b.heading > 0.03) })
test('the tide carries her and wind drifts her side-on', () => { const b = new Vessel(KETCH); go(b, calm({ flow: [0, 0.8] }), 900); assert.ok(Math.abs(b.v * Math.cos(b.heading) + b.u * Math.sin(b.heading) - 0.8) < 0.1); const c = new Vessel(KETCH); go(c, calm({ wind: [0, 10] }), 120); const drift = Math.hypot(c.u, c.v) * KN; console.log('drift in 10 m/s of wind', drift.toFixed(2), 'kn'); assert.ok(drift > 0.3 && drift < 2.5, `${drift}`) })
test('she stops on sand, is held, and floats off on the rising tide', () => {
  let tide = 0; const b = new Vessel(KETCH), w = calm({ surface: () => tide, bed: x => Math.max(-6, -6 + x * 0.05) }); b.throttle = 0.6; go(b, w, 70); const at = b.x; assert.ok(Math.abs(b.u) < 0.1, `${b.u}`); assert.ok(b.aground > 0.02, `${b.aground}`); b.throttle = 0; go(b, w, 20); assert.ok(b.aground > 0.01)
  tide = 0.6; b.throttle = -0.6; go(b, w, 40); console.log('grounded at', at.toFixed(0), 'm, share of weight on the ground now', b.aground.toFixed(2)); assert.equal(b.aground, 0); assert.ok(b.x < at - 5)
})
test('left dry she stands on the ground and nothing runs away', () => { const b = new Vessel(KETCH), w = calm({ surface: () => -1.2, bed: () => -1.9, mud: () => 0.5 }); go(b, w, 60); assert.ok(b.aground > 0.35, `${b.aground}`); for (const v of [b.u, b.v, b.vy, b.p, b.q, b.r]) assert.ok(Math.abs(v) < 0.05, `${v}`) })
// One even train of waves close to her own roll period: about the worst there is.
test('she rides a short steep sea without running away, the same every time', () => {
  const run = () => { const b = new Vessel(KETCH); let t = 0, most = 0; b.throttle = 0.6; const w = calm({ surface: (x, z) => 0.5 * Math.cos(0.35 * (x * 0.8 + z * 0.6) + 1.85 * t) }); go(b, w, 90, s => { t = s; most = Math.max(most, Math.abs(b.pitch), Math.abs(b.roll)) }); return [b.x, b.z, b.y, most] }
  const a = run(); console.log('most lean', (a[3] * 57.3).toFixed(0), 'deg'); assert.deepEqual(a, run()); assert.ok(a[3] > 0.03 && a[3] < 0.65, `${a[3]}`)
})
test('her drawn shape floats a believable weight, under the 35 t of the lift that carried her', () => { console.log('she holds aside', volume.toFixed(1), 'cubic metres,', (KETCH.mass / 1000).toFixed(1), 't'); assert.ok(volume > 14 && volume < 30, `${volume}`); for (let x = -6.6; x < 6.1; x += 0.1) { assert.ok(sheer(x) > belly(x)); assert.ok(width(x, sheer(x)) >= width(x, 0) - 1e-9) } })
// Under sail. The wind comes over the starboard bow at `deg` off it; a plain helmsman holds her heading.
const sailed = (wind: number, deg: number, throttle = 0, s = 120) => {
  const b = new Vessel(KETCH), a = deg / 57.3, w = calm({ wind: [-wind * Math.cos(a), wind * Math.sin(a)] }); b.hoist = 1; b.throttle = throttle; b.u = 1.5; let sum = 0
  go(b, w, s, () => { sum = Math.max(-1, Math.min(1, sum - b.heading * 0.3 * STEP)); b.helm = Math.max(-1, Math.min(1, -b.heading * 3 - b.r * 4 + sum)) }); return b
}
test('she sails: fastest across the wind, slower close to it and before it, and not at all straight into it', () => {
  const v = [50, 90, 180].map(d => sailed(7, d)), k = v.map(b => b.u * KN); console.log('sails only in 14 kn of wind: close', k[0].toFixed(1), 'across', k[1].toFixed(1), 'before it', k[2].toFixed(1), 'kn, leans', (Math.abs(v[0].roll) * 57.3).toFixed(0), 'deg')
  assert.ok(k[1] > k[0] && k[0] > 3 && k[2] > 2.5 && k[1] > k[2] && k[1] < 8, `${k}`); const into = sailed(7, 0); assert.ok(into.u * Math.cos(into.heading) < 2, `${into.u}`)
  v.forEach((b, i) => assert.ok(Math.abs(b.heading) < (i < 2 ? 0.1 : 0.5), `${b.heading}`))        // running before the wind she yaws about: the user remembers her as very hard to steer, with a small rudder set too far forward
})
test('she leans away from the wind and slides to leeward, the same on either tack', () => { const b = sailed(8, 60); const c = sailed(8, -60); assert.ok(Math.abs(b.u - c.u) < 0.05 && Math.abs(b.roll + c.roll) < 0.01 && Math.abs(b.v + c.v) < 0.03, `${b.u} ${c.u} ${b.roll} ${c.roll}`); assert.ok(Math.sign(b.v) === Math.sign(b.press), 'she slides the way the sails push') })
test('sails and engine together are faster than either, short of the 10 knots remembered', () => { const both = sailed(12, 100, 1).u * KN, sail = sailed(12, 100).u * KN, engine = sailed(0, 100, 1).u * KN; console.log('engine', engine.toFixed(1), 'sails', sail.toFixed(1), 'both', both.toFixed(1), 'kn in 23 kn of wind'); assert.ok(both > sail && both > engine && both < 10.5) })
test('in a gale the crew shortens sail and she is not laid flat', () => { let most = 0; for (const d of [40, 90, 130]) { const b = sailed(22, d); most = Math.max(most, Math.abs(b.roll)); assert.ok(b.reef < 0.5, `${b.reef}`) } assert.ok(most < 0.7, `${most}`) })
test('trimmed by hand: hauled in too hard is slower, let right out the sails shake and she slows', () => {
  const run = (sheet: number | null) => { const b = new Vessel(KETCH), a = 90 / 57.3, w = calm({ wind: [-7 * Math.cos(a), 7 * Math.sin(a)] }); b.hoist = 1; b.u = 3; if (sheet !== null) { b.crewTrims = false; b.sheet.fill(sheet) } go(b, w, 90, () => { b.helm = Math.max(-1, Math.min(1, -b.heading * 4 - b.r * 4)) }); return b }
  const crew = run(null), tight = run(0), loose = run(1); console.log('across 14 kn of wind: crew', (crew.u * KN).toFixed(1), 'hauled in', (tight.u * KN).toFixed(1), 'let right out', (loose.u * KN).toFixed(1), 'kn'); assert.ok(crew.u > tight.u + 0.3 && crew.u > loose.u + 0.3); assert.ok(Math.min(...loose.bite) < 0.15 && Math.min(...tight.bite) > 0.6)
})
test('sails set from a standstill: the crew gets her moving whichever way the wind blows, even head to wind', () => {
  const v = [0, 45, 90, 135, 180, -90].map(deg => { const b = new Vessel(KETCH), a = deg / 57.3, w = calm({ wind: [-8 * Math.cos(a), -8 * Math.sin(a)] }); b.hoist = 1; let best = 0, back = 0; go(b, w, 120, () => { b.helm = Math.max(-1, Math.min(1, -b.heading * 4 - b.r * 6)); best = Math.max(best, b.u * KN); back = Math.min(back, b.u * KN) }); return [best, back] })
  console.log('from rest in 16 kn, best speed within two minutes and most sternway:', v.map(([a, b]) => `${a.toFixed(1)}/${b.toFixed(1)}`).join('  ')); for (const [best, back] of v) assert.ok(best > 2 && back > -0.8, `${v}`)
})
test('sails can be lowered one by one, and take time to come down', () => { const b = new Vessel(KETCH), w = calm({ wind: [0, 7] }); b.hoist = 1; go(b, w, 1); b.crewReefs = false; b.want = [0, 1, 1, 0.5]; go(b, w, 2); assert.ok(b.up[0] > 0.5); go(b, w, 12); assert.ok(b.up[0] < 0.01 && Math.abs(b.up[3] - 0.5) < 0.01 && b.up[1] > 0.9, `${b.up}`) })
test('with no way on and the engine out of gear the wheel does nothing, in still water, a tide or small waves; the engine changes that', () => {
  const turned = (helm: number, o: Partial<Around>, throttle = 0) => { let t = 0; const b = new Vessel(KETCH), w = calm(o), s = w.surface; b.put(0, 0, 0, 0, w.flow); w.surface = o.surface ? (x, z) => 0.07 * Math.cos(0.4 * (x * 0.6 + z * 0.8) - 2 * t) : s; b.helm = helm; b.throttle = throttle; go(b, w, 60, k => { t = k }); return [b.heading * 57.3, Math.hypot(b.u - w.flow[0] * Math.cos(b.heading) - w.flow[1] * Math.sin(b.heading), 0) * KN] }
  for (const o of [{}, { flow: [0.4, 0.2] as [number, number] }, { surface: () => 0 }]) { const a = turned(1, o), b = turned(-1, o); console.log('wheel hard over for a minute at rest: turns', a[0].toFixed(1), b[0].toFixed(1), 'deg, way', a[1].toFixed(2), 'kn'); assert.ok(Math.abs(a[0] - b[0]) < (o.surface ? 3 : 1), `${a} ${b}`); assert.ok(Math.abs(a[0]) < (o.surface ? 10 : 1) && a[1] < (o.surface ? 0.4 : 0.05), `${a}`) }        // waves may nudge her round a little by themselves; the wheel must not
  assert.ok(turned(1, {}, 0.2)[0] > 30)
})
// How her weight behaves, as the user remembers her: 48 tons, a heavy keel.
test('full sail with the wind side on brings her gunwale close to the water; too much of it overpowers her small rudder and she swings up into the wind', () => {
  const run = (kn: number) => { const b = new Vessel(KETCH), w = calm({ wind: [0, kn / KN] }); b.hoist = 1; b.crewReefs = false; b.u = 3; let dry = 9; go(b, w, 60, () => { b.helm = Math.max(-1, Math.min(1, -b.heading * 4 - b.r * 4)); dry = Math.min(dry, b.world(0, 1.05, 2.05)[1], b.world(0, 1.05, -2.05)[1]) }); return [dry, b.heading] }
  const fair = run(20), hard = run(30); console.log('full sail side on: in 20 kn gunwale', fair[0].toFixed(2), 'm above the water, held within', Math.abs(fair[1] * 57.3).toFixed(0), 'deg; in 30 kn', hard[0].toFixed(2), 'm, then she swings', Math.abs(hard[1] * 57.3).toFixed(0), 'deg into the wind')
  assert.ok(Math.abs(fair[1]) < 0.5, `${fair}`); assert.ok(hard[0] > 0 && hard[0] < 0.4 && hard[1] < -0.8, `${hard}`)
})
const swell = (H: number, T: number, way: 1 | -1) => { let t = 0; const w = 2 * Math.PI / T, k = w * w / 9.81, b = new Vessel(KETCH), a = calm({ surface: x => H / 2 * Math.cos(k * x * way - w * t) }); b.throttle = 1; b.u = 3.8; let sum = 0, n = 0, most = 0; go(b, a, 90, s => { t = s; if (s > 40) { sum += b.u; n++; most = Math.max(most, b.u) } }); return [sum / n * KN, most * KN] }
test('swell ahead takes speed off her, more the bigger it is; swell behind lets her surf', () => {
  const flat = swell(0, 5, -1), one = swell(1, 4.5, -1), two = swell(2, 5.3, -1), after = swell(1.5, 5, 1); console.log('engine: flat', flat[0].toFixed(1), 'kn; into 1 m', one[0].toFixed(1), 'and 2 m', two[0].toFixed(1), '; before 1.5 m', after[0].toFixed(1), 'and up to', after[1].toFixed(1)); assert.ok(one[0] < flat[0] - 0.2 && two[0] < one[0] - 0.3 && two[0] > 2); assert.ok(after[0] > two[0] && after[1] > flat[0] + 0.8)
})
test('she rights herself from lying flat, and stays over once she is upside down in calm water', () => { const lay = (deg: number) => { const b = new Vessel(KETCH); b.put(0, 0, 0); b.roll = deg / 57.3; go(b, calm(), 60); return Math.abs(b.roll * 57.3) }; assert.ok(lay(90) < 5, `${lay(90)}`); assert.ok(lay(115) < 5); assert.ok(lay(160) > 150, `${lay(160)}`) })

test('ropes hold her against the engine, and casting off frees her', () => {
  const b = new Vessel(KETCH), w = calm(); b.ropes = [{ x: 4.6, y: 1.2, z: 1.2, to: [6.2, 3, 0.5], long: 2.5 }, { x: -5, y: 1, z: 1.4, to: [-6.6, 3, 0.5], long: 2.4 }, { x: 0.7, y: 1, z: 1.9, to: [-3.5, 3, 0.5], long: 4.5 }]; b.throttle = 0.5; go(b, w, 60); assert.ok(Math.hypot(b.x, b.z) < 3, `${b.x} ${b.z}`); assert.ok(Math.abs(b.u) < 0.15, `${b.u}`)
  b.ropes = []; go(b, w, 40); assert.ok(Math.hypot(b.x, b.z) > 30, `${b.x} ${b.z}`)
})
test('aground on a falling tide she falls over on her side, and stands up again when it returns', () => {
  let tide = 0; const b = new Vessel(KETCH), w = calm({ surface: () => tide, bed: () => -1.75, mud: () => 0.2 }); b.roll = 0.03; const most = () => Math.abs(b.roll) * 57.3; for (let i = 0; i < 60; i++) { tide = -1.3 * i / 59; go(b, w, 2) } go(b, w, 30); const over = most(); console.log('lean when left by the tide', over.toFixed(0), 'degrees, weight on the ground', b.aground.toFixed(2)); assert.ok(over > 12 && over < 60, `${over}`); assert.ok(Math.abs(b.p) < 0.05)
  for (let i = 0; i < 30; i++) { tide = -1.3 - 0.9 * i / 29; go(b, w, 2) } go(b, w, 30); console.log('lean with no water left', most().toFixed(0), 'degrees, weight on the ground', b.aground.toFixed(2)); assert.ok(most() > 32 && most() < 42 && b.aground > 0.95, `${most()} ${b.aground}`)
  for (let i = 0; i < 40; i++) { tide = -2.2 + 0.9 * i / 39; go(b, w, 2) }
  for (let i = 0; i < 60; i++) { tide = -1.3 + 1.5 * i / 59; go(b, w, 2) } go(b, w, 60); assert.ok(most() < 3, `${most()}`)
})
test('gusts reach the sails: she leans to them and surges, and stays upright and in hand', () => {
  const noise = gustTile(), T = 330 * 12, go2 = (kn: number, gust: number) => { const b = new Vessel(KETCH), W = kn / KN, way = [0, W] as [number, number], w = calm({ wind: way }); b.hoist = 1; b.u = 3; let t = 0, lo = 9, hi = 0, most = 0, off = 0, least = 9, best = 0, sum = 0
    for (let i = 0; i < 400 * 60; i++) { t += 1 / 60; const p = puff(noise, T, gust, lullAt(W), b.x, b.z, 0, W * t, W * t * 0.72, 0); way[1] = W * p; lo = Math.min(lo, p); hi = Math.max(hi, p); b.helm = Math.max(-1, Math.min(1, -b.heading * 4 - b.r * 4)); b.run(1 / 60, w); if (t > 60) { most = Math.max(most, Math.abs(b.roll)); off = Math.max(off, Math.abs(b.heading)); least = Math.min(least, b.u); best = Math.max(best, b.u); sum += b.u / 340 / 60 } } return { lo, hi, most: most * 57.3, off: off * 57.3, least: least * KN, best: best * KN, sum: sum * KN } }
  const still = go2(15, 0), puffy = go2(15, 0.43), hard = go2(25, 0.4); for (const [n, q] of [['steady 15 kn', still], ['gusty 15 kn', puffy], ['gusty 25 kn', hard]] as const) console.log(n, Object.entries(q).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', '))
  assert.ok(puffy.hi > 1.5 && puffy.lo < 0.9); assert.ok(puffy.most > still.most + 1 && puffy.best - puffy.least > 0.5); assert.ok(hard.most < 45 && puffy.off < 25 && hard.off < 45 && Math.abs(puffy.sum - still.sum) < 1.5)
})
