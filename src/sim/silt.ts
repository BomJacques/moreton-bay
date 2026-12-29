// Mud lifted off the bottom by waves and current, in mg/L. No graphics.
// Push on the bottom: Soulsby's current drag, and wave friction from the speed of the water swinging over the bed. Lifted mud balances sinking mud.
import { SIZE, HALF, N as CELLS } from './terrain.ts'
import { WN } from './wavefield.ts'
import { wavenumber } from './spectrum.ts'
export const MN = 512                                                         // 100 m cells
export const MUD = { hold: 0.16, lift: 1.3e-6, sink: 3e-4, most: 60 }          // Pa before mud moves, kg/m2/s at twice that, m/s sinking, mg/L at most. Usual lab ranges; not measured here
/** Push on the bottom in Pa from waves this high and long over this depth, with this current. */
export function push(height: number, period: number, depth: number, speed: number): number {
  const kh = Math.min(wavenumber(2 * Math.PI / period, depth) * depth, 12), swing = Math.PI * height / (period * Math.sinh(kh)); return 1025 * (0.0025 * speed * speed + 0.5 * 0.014 * swing * swing)
}
export const lifted = (tau: number) => Math.min(Math.max(tau / MUD.hold - 1, 0) * MUD.lift / MUD.sink * 1000, MUD.most)
/** mud: share of mud in the bed, 0 to 1. before: what hung in the water `seconds` ago, or nothing for a settled state. The tide carries the mud back and forth, so it is spread over about its reach: an approximation. */
export function stir(raw: Uint16Array, waves: Float32Array, tide: number, mud: (x: number, z: number) => number, flow: (x: number, z: number) => [number, number], before?: Float32Array, seconds = 0): Float32Array {
  const out = new Float32Array(MN * MN), deep = new Float32Array(MN * MN), cell = SIZE / MN, s = (CELLS - 1) / MN
  for (let j = 0; j < MN; j++) for (let i = 0; i < MN; i++) {
    const o = j * MN + i, x = (i + 0.5) * cell - HALF, z = (j + 0.5) * cell - HALF, d = deep[o] = tide - (raw[(j * s + s / 2) * CELLS + i * s + s / 2] / 100 - 100), m = d < 0.05 || d > 14 ? 0 : mud(x, z); if (m < 0.02) continue
    const w = (Math.floor(z / SIZE * WN + WN / 2) * WN + Math.floor(x / SIZE * WN + WN / 2)) * 4, f = flow(x, z); out[o] = m * lifted(push(Math.min(waves[w], 0.55 * d), waves[w + 1], Math.max(d, 0.3), Math.hypot(...f)))
  }
  spread(out, deep, 5, 3)
  if (before) for (let o = 0; o < out.length; o++) out[o] += (before[o] - out[o]) * Math.exp(-seconds * MUD.sink / Math.max(deep[o], 0.5))
  return out
}
/** Averages over neighbours that are under water; dry cells take their neighbours' value so shores have no edge. */
function spread(a: Float32Array, deep: Float32Array, r: number, times: number) {
  const line = new Float32Array(MN), wet = new Float32Array(MN)
  for (let t = 0; t < times; t++) for (const [step, next] of [[1, MN], [MN, 1]]) for (let k = 0; k < MN; k++) {
    const o = k * next; for (let i = 0; i < MN; i++) { line[i] = a[o + i * step]; wet[i] = deep[o + i * step] > 0.05 ? 1 : 0.02 }
    let v = 0, w = 0; for (let i = -r; i < MN; i++) { const q = i + r, p = i - r - 1; if (q < MN) { v += line[q] * wet[q]; w += wet[q] } if (p >= 0) { v -= line[p] * wet[p]; w -= wet[p] } if (i >= 0) a[o + i * step] = Math.max(v / w, 0) }
  }
}
