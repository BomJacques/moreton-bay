import test from 'node:test'
import assert from 'node:assert/strict'
import { Dolphins, type Bay } from '../src/sim/dolphins.ts'
const make = (seed: number) => { let s = seed; const out = { blows: 0, splashes: 0 }, d = new Dolphins(() => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }, { splash: () => { out.splashes++ }, blow: () => { out.blows++ } }); return { d, out } }
const bay = (o: Partial<Bay> = {}): Bay => ({ x: 0, z: 0, depth: x => x < -300 ? -2 : 8, boat: null, ...o }), run = (d: Dolphins, s: Bay, seconds: number, each?: () => void) => { for (let i = 0; i < seconds * 30; i++) { d.update(1 / 30, s); each?.() } }
test('pods come now and then, breathe, sometimes leap, and stay in the water', () => {
  let seen = 0, pods = 0, airs = 0, had = false, most = 0; const sizes: number[] = []
  for (let k = 1; k < 7; k++) { const { d, out } = make(k * 31), s = bay(); run(d, s, 2400, () => { if (d.pod && !had) { pods++; sizes.push(d.all.length) } had = !!d.pod; if (d.pod) seen++; for (const q of d.all) { assert.ok(Number.isFinite(q.x + q.y + q.z + q.aim + q.pitch)); assert.ok(q.y > -3.2 && q.y < 2 && s.depth(q.x, q.z) > 0.3, `${q.x} ${q.y}`); most = Math.max(most, q.y); if (q.doing === 'air') airs++ } }); assert.ok(out.blows > 20, `${out.blows}`) }
  const mean = sizes.reduce((a, b) => a + b, 0) / sizes.length; console.log(`${pods} pods in 4 hours, ${mean.toFixed(1)} in each, about for ${(seen / 30 / 14400 * 100).toFixed(0)}% of the time, highest ${most.toFixed(1)} m`); assert.ok(pods > 5 && mean > 2 && mean < 6.5 && airs > 0 && seen / 30 / 14400 < 0.5)
})
test('before the bow they keep pace and keep clear of the hull', () => {
  let rides = 0, close = 9, far = 0, t = 0; for (let k = 1; k < 9; k++) { const { d } = make(k * 77), boat = { x: 0, z: 0, speed: 3.6, aim: 0 }, s: Bay = { x: 0, z: 0, depth: () => 12, boat }; d.come(s, 90, 5); t = 0; run(d, s, 90, () => { boat.x += 3.6 / 30; s.x = boat.x; if (!d.pod?.riding) { t = 0; return } if ((t += 1 / 30) < 25) return; rides++; for (const q of d.all) { const on = q.x - boat.x, out = Math.abs(q.z - boat.z); if (on < 6.4 && on > -6.5) close = Math.min(close, out); far = Math.max(far, Math.hypot(on, out)) } }) }
  console.log(`rode for ${(rides / 30).toFixed(0)} s, nearest the hull's middle line ${close.toFixed(1)} m, farthest ${far.toFixed(1)} m`); assert.ok(rides > 300 && close > 2 && far < 16)
})
