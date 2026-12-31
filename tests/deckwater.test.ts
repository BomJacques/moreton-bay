import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DeckWater, NX, NZ, X0, DX } from '../src/sim/deckwater.ts'
const flat = { pitch: 0, roll: 0, u: 0, v: 0, sit: [0, 0, 0], plunge: 0, struck: 0 }
const middle = (w: DeckWater) => { let a = 0, m = 0; for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) { const d = w.deep[i * NZ + j]; m += d; a += d * (X0 + (i + 0.5) * DX) } return a / m }
test('water on deck runs aft when her bow lifts, and forward when it drops', () => {
  const at = [0.1, -0.1].map(pitch => { const w = new DeckWater(); w.pour(0, 1.6, 0.9, 0.05); for (let i = 0; i < 90; i++) w.step({ ...flat, pitch }, 1 / 60); return middle(w) }); console.log('after 1.5 s, bow up', at[0].toFixed(1), 'bow down', at[1].toFixed(1)); assert.ok(at[0] < -0.8 && at[1] > 0.2 && at[1] - at[0] > 1.2)        // her deck is lowest well aft, so forward it has a hill to climb
})
test('it leaves by the holes, on the low side most, and none appears from nowhere', () => {
  const w = new DeckWater(); w.pour(4.4, 0, 1, 0.2); w.step(flat, 1 / 60); const start = w.volume; let out = 0, port = 0, last = start; const roll = 0.15
  for (let i = 0; i < 60 * 40; i++) { w.step({ ...flat, roll }, 1 / 60); assert.ok(w.volume <= last + 1e-6); last = w.volume; for (const h of w.holes) { out += h.flow / 1000 / 60; if (h.side < 0) port += h.flow / 1000 / 60 } }
  console.log(`of ${(start * 1000).toFixed(0)} litres, ${(w.volume * 1000).toFixed(1)} left after 40 s; ${(out * 1000).toFixed(0)} by the holes, ${(port * 1000).toFixed(0)} of it to port`); assert.ok(w.volume < start * 0.12 && Math.abs(out + w.volume - start) < start * 0.08 && port < out * 0.3)
})
test('a sea over the gunwale comes aboard on that side', () => { const w = new DeckWater(); for (let i = 0; i < 30; i++) w.step({ ...flat, sit: [0.3, 0, 0.55] }, 1 / 60); assert.ok(w.volume > 0.03, `${w.volume}`) })
