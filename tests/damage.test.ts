import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Damage } from '../src/sim/damage.ts'
import { Vessel, type Around } from '../src/sim/vessel.ts'
import { KETCH } from '../src/sim/ketch.ts'
const KN = 1.944, sea = (o: Partial<Around> = {}): Around => ({ flow: [0, 0], wind: [0, 0], bed: () => -12, mud: () => 0, surface: () => 0, ...o }) as Around
const run = (b: Vessel, d: Damage, w: Around, s: number, each?: (t: number) => void) => { for (let i = 0; i < s * 60; i++) { d.run(1 / 60, b, 0); b.run(1 / 60, w); each?.(i / 60) } }
const sail = (kn: number, crew: boolean, s: number) => { const b = new Vessel(KETCH), d = new Damage(); b.put(0, 0, 0); b.hoist = 1; b.crewReefs = crew; if (!crew) b.want = [1, 1, 1, 1]; let most = [0, 0]; const at: string[] = []; run(b, d, sea({ wind: [0, kn / KN] }), s, t => { most = [Math.max(most[0], b.load[0] + b.load[2] + b.load[3]), Math.max(most[1], b.load[1])]; while (d.news.length) at.push(`${t.toFixed(0)} s ${d.news.shift()}`) }); console.log(`${kn} kn, ${crew ? 'crew reefs' : 'all sail kept up'}: pulls ${(most[0] / 9810).toFixed(1)} and ${(most[1] / 9810).toFixed(1)} t, leans ${(b.roll * 57).toFixed(0)};`, at.join(' ')); return { b, d } }
test('nothing breaks at 20 knots with everything up, or at 45 when the crew shortens sail', () => { assert.ok(!sail(20, false, 300).d.hurt); assert.ok(!sail(45, true, 300).d.hurt) })
test('all sail kept up in a gale tears sails, and in a storm the mast goes', () => { sail(32, false, 300); assert.ok(sail(45, false, 300).d.rip.some(r => r > 0.3)); assert.ok(sail(65, false, 120).d.masts.some(m => m.broken)) })
test('holed, she fills and sinks to the bottom; without a hole the pump keeps her dry', () => {
  const b = new Vessel(KETCH), d = new Damage(); b.put(0, 0, 0); d.strike(4.5, b); const log: string[] = []; let when = 0; run(b, d, sea(), 1500, t => { if (Math.abs(t % 60) < 0.009) log.push(`${t.toFixed(0)}s ${b.flood.toFixed(0)}t ${b.sit[0].toFixed(2)}m p${(b.pitch * 57).toFixed(0)} r${(b.roll * 57).toFixed(0)}`); if (d.sunk && !when) when = t }); console.log(log.slice(0, 24).join(' | ')); console.log('sunk after', when, 'rests at', b.y.toFixed(1), 'roll', (b.roll * 57).toFixed(0)); assert.ok(d.sunk && b.y < -5)
  const c = new Vessel(KETCH), e = new Damage(); c.put(0, 0, 0); c.flood = 3; run(c, e, sea(), 400); assert.ok(c.flood < 0.3 && !e.sunk)
})
