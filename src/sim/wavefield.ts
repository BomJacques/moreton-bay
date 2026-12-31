// How big the waves are everywhere in the bay for a given wind, swell, tide level and current. No graphics.
// Chop: open water and average depth are measured upwind from every spot along a fan of rays, then waves grow by the shallow-water law of Young and Verhagen (1996).
// Swell: comes in from the ocean along the same rays, loses height where land or banks shut it out and where the bottom rubs. Bending round corners is not worked out: an approximation.
// Current: waves meeting it bunch up and steepen, waves riding it stretch (conservation of wave action).
import { SIZE, HALF, N as CELLS } from './terrain.ts'
import { heading, RIPPLES_FROM, type Weather } from './weather.ts'
export const WN = 128                                                         // 400 m cells
const G = 9.81, STEP = SIZE / WN / 2
/** Significant height (m) and peak period (s) for wind U over open water of length X and average depth d. */
export function grow(U: number, X: number, d: number): [number, number] {
  if (X < 1 || d < 0.05) return [0, 0.6]
  const dl = G * d / U ** 2, x = G * X / U ** 2, A1 = Math.tanh(0.493 * dl ** 0.75), B1 = 3.13e-3 * x ** 0.57, A2 = Math.tanh(0.331 * dl ** 1.01), B2 = 5.215e-4 * x ** 0.73
  const energy = 3.64e-3 * (A1 * Math.tanh(B1 / A1)) ** 1.74 * U ** 4 / G ** 2, freq = 0.133 * (A2 * Math.tanh(B2 / A2)) ** -0.37 * G / U
  return [4 * Math.sqrt(energy), 1 / freq]
}
/** Strong wind grips the water harder than its speed says: the rougher the sea, the more it drags. The law above leaves this out and, in a strong wind over 15 km, gives 0.8 m where the older forecasting law of the Shore Protection Manual gives 1.05 m; in a breeze the two agree. This puts the bay between them (how far between is estimated). */
export const grip = (U: number) => U * Math.max(U / 8, 1) ** 0.23
/** Peak period that goes with a height in this bay: ten years of the Redcliffe buoy, 120,000 readings, within 0.1 s from 0.2 to 1.5 m. Shorter than open-water laws give, so the seas are steep. */
export const bayPeriod = (height: number) => 4.05 * Math.max(height, 0.01) ** 0.4
/** A current also changes the length: this is the period of a still-water wave as short as this one becomes. */
export const squeeze = (along: number, period: number) => Math.max((1 + Math.sqrt(Math.max(1 + 4 * along / (G * period / (2 * Math.PI)), 0))) / 2, 0.72)
/** Change in wave height for a current along the waves' way (negative meets them), for a deep-water wave of this period. Held to 1.6, because real waves break first. */
export function steepen(along: number, period: number): number {
  const q = 1 + 4 * along / (G * period / (2 * Math.PI)); if (q <= 0.02) return 1.6
  const r = Math.sqrt(q); return Math.min(Math.sqrt(4 / (r * (1 + r) ** 2)), 1.6)
}
export interface Local { chop: number; period: number; swell: number; swellFrom: number; lee: number; depth: number; lobes: { from: number; share: number }[] }
export const FAN = 5
export class WaveField {
  bed = new Float32Array(WN * WN); /** Of a square that is part land: how deep its water is on average, and the middle of that water. The land must not count, or the waves off a beach come out far too small. NaN where there is next to none. */ private shore = new Float32Array(WN * WN * 3).fill(NaN)
  constructor(raw: Uint16Array) { const s = (CELLS - 1) / WN; for (let j = 0; j < WN; j++) for (let i = 0; i < WN; i++) { let t = 0, n = 0, w = 0, k = 0, u = 0, v = 0; for (let b = 2; b < s; b += 4) for (let a = 2; a < s; a += 4) { const h = raw[(j * s + b) * CELLS + i * s + a] / 100 - 100; t += h; n++; if (h < -0.4) { w += h; k++; u += (a + 0.5) / s; v += (b + 0.5) / s } } this.bed[j * WN + i] = t / n; if (k > n * 0.06 && k < n * 0.97) this.shore.set([w / k, u / k, v / k], (j * WN + i) * 3) } }
  private at(x: number, z: number): number { const i = Math.floor((x + HALF) / SIZE * WN), j = Math.floor((z + HALF) / SIZE * WN); return i < 0 || j < 0 || i >= WN || j >= WN ? NaN : this.bed[j * WN + i] }
  /** Beyond the map: open ocean to the north and east, the rest of the bay (about 7 m deep, 20 km long) to the south, land to the west. */
  private beyond(x: number, z: number): 'ocean' | 'bay' | 'land' { return z < -HALF && x > -8000 || x > HALF ? 'ocean' : z > HALF && x > -9000 && x < 13500 ? 'bay' : 'land' }
  /** Waves at one place. depth: metres of water there, if known better than the 400 m cell. */
  local(w: Weather, tide: number, x0: number, z0: number, flow: [number, number] = [0, 0], depth = Math.max(tide - this.at(x0, z0), 0.1)): Local {
    let X = 0, D = 0, W = 0, lee = 0, sw = 0, sW = 0, sx = 0, sz = 0; const lobes: { from: number; share: number }[] = []
    for (let r = -FAN; r <= FAN; r++) {                                        // rays within 75 degrees of the wind, weighted as waves spread
      const a = r * 15, c = Math.cos(a * Math.PI / 180) ** 2, [hx, hz] = heading(w.from + a); let d = 0, sum = 0, len = 0
      for (let s = 0; s < 260; s++) {
        len += STEP; const x = x0 - hx * len, z = z0 - hz * len, b = this.at(x, z)
        if (b !== b) { const k = this.beyond(x, z); if (k !== 'land') { const more = k === 'ocean' ? 120000 : 20000, e = Math.min(more, d + 4000); sum += (k === 'ocean' ? 40 : 7) * e; d += e; len += more } break }
        const dep = tide - b; if (dep < 0.15) break; sum += Math.min(dep, 40) * STEP; d += STEP
      }
      lobes.push({ from: w.from + a, share: c * grow(grip(w.wind) * Math.sqrt(c), len, Math.min(d ? sum / d : 0, depth * 2.5))[0] ** 2 + 1e-9 }); X += len * c * c; D += (d ? sum / d : 0) * c * c; W += c * c; if (Math.abs(r) < 2) lee += Math.min(len / 1500, 1) / 3
    }
    const start = Math.min(Math.max((w.wind - RIPPLES_FROM + 0.7) / 2, 0), 1), h = grow(grip(w.wind), X / W, Math.min(Math.max(D / W, depth * 0.6), depth * 2.5))[0] * (0.12 + 0.88 * start * start * (3 - 2 * start)), period = bayPeriod(h)      // light airs barely raise a wave
    for (let r = -7; r <= 7; r++) {                                            // swell from a wide arc: long waves turn towards the shallows, so a little arrives from the sides
      const a = r * 12, c = Math.exp(-((a / 28) ** 2)), [hx, hz] = heading(w.swell.from + a); let keep = 1, len = 0, came = false
      for (let s = 0; s < 260 && keep > 0.02; s++) {
        len += STEP; const b = this.at(x0 - hx * len, z0 - hz * len); if (b !== b) { came = this.beyond(x0 - hx * len, z0 - hz * len) === 'ocean'; break }
        const dep = tide - b; if (dep < 0.5) { keep = 0; break }
        const kd = Math.sqrt(4 * Math.PI ** 2 / (G * w.swell.period ** 2) * dep), sh = Math.sinh(Math.min(kd, 10)); keep *= Math.exp(-STEP * 0.0000125 / Math.max(sh * sh, 0.004)); keep = Math.min(keep, 0.55 * dep / Math.max(w.swell.height, 0.1))
      }
      sW += c; if (came) { const e = c * keep * keep; sw += e; sx += hx * e; sz += hz * e }
    }
    const [wx, wz] = heading(w.from), along = flow[0] * wx + flow[1] * wz, up = steepen(along, period)
    return { lobes, chop: Math.min(h * up, 0.6 * depth), period: period * squeeze(along, period), swell: Math.min(w.swell.height * Math.sqrt(sw / sW), 0.6 * depth), swellFrom: sw > 1e-6 ? (Math.atan2(sx, -sz) * 180 / Math.PI + 180 + 360) % 360 : w.swell.from, lee, depth }
  }
  /** Four numbers per 400 m cell: height of chop and swell together, period, wind left in the lee (0 to 1), and how much the current steepens the chop. */
  map(w: Weather, tide: number, flow?: (x: number, z: number) => [number, number]): Float32Array {
    const out = new Float32Array(WN * WN * 4), cell = SIZE / WN, [wx, wz] = heading(w.from)
    for (let j = 0; j < WN; j++) for (let i = 0; i < WN; i++) {
      const o = j * WN + i, part = this.shore[o * 3] === this.shore[o * 3], x = (i + (part ? this.shore[o * 3 + 1] : 0.5)) * cell - HALF, z = (j + (part ? this.shore[o * 3 + 2] : 0.5)) * cell - HALF, wet = this.bed[o] < tide, f = flow ? flow(x, z) : [0, 0] as [number, number]
      const q = this.local(w, tide, x, z, f, part ? Math.max(tide - this.shore[o * 3], 0.4) : wet ? undefined : 1); out[o * 4] = Math.hypot(q.chop, q.swell); out[o * 4 + 1] = q.period; out[o * 4 + 2] = q.lee; out[o * 4 + 3] = steepen(f[0] * wx + f[1] * wz, q.period)
    }
    return out
  }
}
/** Wind left close behind land and trees. How much is estimated. */
export const shelter = (lee: number) => 0.35 + 0.65 * lee
