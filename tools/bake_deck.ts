// Works out where one can stand on her decks from the model itself, so that nobody walks through a mast or a post: node tools/bake_deck.ts writes public/data/deck.dat. Run it again whenever the deck in ketch.ts changes.
import { writeFileSync } from 'node:fs'
import { buildKetch } from '../src/render/ketch.ts'
import { STERN, FRONT, BACK, cabinHalf, deckAt, edge } from '../src/sim/ketch.ts'
import { CLIMB, DECK, ROOMS, topAt } from '../src/sim/below.ts'
const { S, NS, NZ, S0, Z0 } = DECK, F = 0.025, X = NS * 2 + 40, Z = NZ * 2 + 40, Y = 64, OY = 0.6, X0 = S0 - 0.5, W0 = Z0 - 0.5, full = new Uint8Array(X * Y * Z), flat = new Uint8Array(X * Y * Z)
const g = buildKetch().body, P = g.attributes.position.array, H = g.attributes.feel.array, I = g.index!.array
for (let t = 0; t < I.length; t += 3) {
  const f = I[t] * 4; if (H[f + 1] > 0 || H[f + 2] > 0.5 && (H[f + 2] < 14.5 || H[f + 2] > 17.5)) continue        // wires, and what moves
  const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], v = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], up = Math.abs(n[1]) / (Math.hypot(...n) || 1) > 0.8
  const m = Math.min(Math.ceil(Math.max(Math.hypot(...u), Math.hypot(...v), Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2])) / 0.016), 900)
  for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) { const p = i / m, q = j / m, x = Math.floor((P[a] - STERN + u[0] * p + v[0] * q - X0) / F), y = Math.floor((P[a + 1] + u[1] * p + v[1] * q - OY) / 0.05), z = Math.floor((P[a + 2] + u[2] * p + v[2] * q - W0) / F); if (x < 0 || y < 0 || z < 0 || x >= X || y >= Y || z >= Z) continue; const k = (y * Z + z) * X + x; full[k] = 1; if (up) flat[k] = 1 }
}
const out = new Uint8Array(NS * NZ), R = 5
for (let i = 0; i < NS; i++) for (let j = 0; j < NZ; j++) {
  const s = S0 + (i + 0.5) * S, z = Z0 + (j + 0.5) * S, x = s + STERN, long = x < FRONT && x > BACK, wall = long ? cabinHalf(x) : 0, on = long && Math.abs(z) < wall, h = on ? topAt(x, z) : deckAt(x, z)
  if (Math.abs(z) > edge(x) - 0.13 || x < STERN + 0.12) continue
  const cx = Math.floor((s - X0) / F), cz = Math.floor((z - W0) / F), y0 = Math.floor((h - OY) / 0.05); let foot = false; for (let y = y0 - 2; y <= y0 + 2; y++) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (y >= 0 && flat[(y * Z + cz + b) * X + cx + a]) foot = true
  // Beside the cabin's wall one is stepping up or down it, so only what stands taller than the cabin is in the way there.
  const step = long && Math.abs(Math.abs(z) - wall) < 0.24 || x > FRONT - 0.1 && x < FRONT + 0.75 && Math.abs(z) < 0.5 || x > BACK - 0.3 && x < BACK + 0.1; if (!foot && !step) continue
  const r = step ? 3 : R, y1 = step ? Math.floor((topAt(Math.max(Math.min(x, FRONT), BACK), 0) - OY) / 0.05) + 5 : y0 + 7; let hit = false; for (let y = y1; y < y0 + (step && !on ? 38 : 25) && !hit; y++) for (let a = -r; a <= r && !hit; a++) for (let b = -r; b <= r; b++) if (a * a + b * b <= r * r && full[(y * Z + cz + b) * X + cx + a]) { hit = true; break }
  if (!hit) out[i * NZ + j] = Math.round((h - 0.6) / 0.005)
}
// Gaps of a hand's width, left by the squares being so small, are closed; then what cannot be reached from the cockpit is left out.
for (let n = 0; n < 2; n++) { const was = out.slice(); for (let i = 2; i < NS - 2; i++) for (let j = 2; j < NZ - 2; j++) { const k = i * NZ + j; if (was[k]) continue; for (const d of [NZ, 1]) for (const [a, b] of [[-1, 1], [-1, 2], [-2, 1]]) { const p = was[k + a * d], q = was[k + b * d]; if (p && q && Math.abs(p - q) < 14) out[k] = (p + q) >> 1 } } }
{ const seen = new Uint8Array(NS * NZ), todo: number[] = [], at = (k: number) => 0.6 + out[k] * 0.005; for (const r of ROOMS) if (r.deck) for (let i = 0; i < NS; i++) for (let j = 0; j < NZ; j++) { const s = S0 + (i + 0.5) * S, z = Z0 + (j + 0.5) * S, k = i * NZ + j; if (out[k] && s > r.s0 - 0.05 && s < r.s1 + 0.05 && z > r.z0 - 0.05 && z < r.z1 + 0.05 && Math.abs(at(k) - r.floor) < CLIMB && !seen[k]) { seen[k] = 1; todo.push(k) } }
  while (todo.length) { const k = todo.pop()!; for (const d of [1, -1, NZ, -NZ]) { const q = k + d; if (out[q] && !seen[q] && Math.abs(at(q) - at(k)) < CLIMB) { seen[q] = 1; todo.push(q) } } } let lost = 0, left = 0; for (let k = 0; k < out.length; k++) if (out[k]) if (seen[k]) left++; else { out[k] = 0; lost++ } console.log((left * S * S).toFixed(1), 'square metres to stand on;', (lost * S * S).toFixed(1), 'out of reach') }
writeFileSync(new URL('../public/data/deck.dat', import.meta.url), out)
for (let j = 0; j < NZ; j += 1) { let l = ''; for (let i = 0; i < NS; i += 2) { const v = out[i * NZ + j]; l += !v ? '.' : v > 130 ? '#' : 'o' } console.log((Z0 + (j + 0.5) * S).toFixed(2).padStart(6), l) }
