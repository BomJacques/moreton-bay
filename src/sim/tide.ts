// Tide and tidal current. Heights are metres above mean sea level, times are milliseconds since 1970 (UTC). No graphics.
// The tide at Brisbane Bar is a sum of sun and moon parts fitted to the official predictions (tools/build_tide.py). How it differs across the bay, and the currents, come from our own model of the whole bay (tools/tide_model.mjs).
import { HALF, SIZE } from './terrain.ts'
/** Tidal planes, metres above LAT (Maritime Safety Queensland, 2026). Modelled from gauge records. */
export const PLANES = {
  redcliffe: { HAT: 2.67, MHWS: 2.13, MHWN: 1.76, MSL: 1.16, MLWN: 0.78, MLWS: 0.41, LAT: 0 },
  tangalooma: { HAT: 2.56, MHWS: 2.05, MHWN: 1.70, MSL: 1.20, MLWN: 0.78, MLWS: 0.43, LAT: 0 },
}
export type Plane = keyof typeof PLANES.redcliffe
/** A plane's height above mean sea level: Redcliffe's figures on the mainland side, Tangalooma's by the island, sliding from one to the other across the bay. */
export const planeLevel = (p: Plane, x = 13000) => { const k = Math.min(Math.max((x + 12000) / 24000, 0), 1), a = PLANES.redcliffe, b = PLANES.tangalooma; return (a[p] - a.MSL) * (1 - k) + (b[p] - b.MSL) * k }
type Part = [string, number, number, number, number, number, number, number]          // name, degrees an hour, metres, phase, and which 18.6-year changes it follows
export interface Parts { mean: number; parts: Part[] }
const R = Math.PI / 180, START = Date.parse('2026-01-01T00:00:00+10:00')
/** The tide at one moment, split by how often it comes: twice a day as a turning arrow (re, im), the rest as plain height; and the arrow that drives the current. */
export interface Moment { twice: [number, number]; rest: number; flow: [number, number]; strength: number }
export class Tide {
  private p: Parts; constructor(p: Parts) { this.p = p }
  moment(ms: number): Moment {
    const t = (ms - START) / 3600000, N = (125.04452 - 1934.136261 * ((t - 10) / 24 + 9496.5) / 36525) * R, c = Math.cos(N), s = Math.sin(N)
    const f = [1 - 0.037 * c, 1.009 + 0.187 * c, 1.006 + 0.115 * c, 1.024 + 0.286 * c], u = [-2.1 * R * s, 10.8 * R * s, -8.9 * R * s, -17.7 * R * s]
    const m: Moment = { twice: [0, 0], rest: 0, flow: [0, 0], strength: 0 }
    for (const [, speed, size, phase, ...e] of this.p.parts) {
      let a = speed * R * t - phase, h = size; for (let i = 0; i < 4; i++) if (e[i]) { a += e[i] * u[i]; h *= f[i] ** e[i] }
      const x = h * Math.cos(a), y = h * Math.sin(a), k = speed / 28.984
      if (speed > 25 && speed < 33) { m.twice[0] += x; m.twice[1] += y } else m.rest += x
      if (speed > 10) { m.flow[0] += x * k; m.flow[1] += y * k }                       // a slower tide of the same height moves less water
    }
    m.strength = Math.hypot(...m.flow); return m
  }
  /** Brisbane Bar, metres above mean sea level. Add `mean` for metres above the chart's zero. */
  bar(ms: number) { const m = this.moment(ms); return m.twice[0] + m.rest }
  get mean() { return this.p.mean }
}
export const TN = 256                                                         // 200 m cells
/** The bay's answer to the tide, per cell: height and flow east and south as (re, im) against the arrow at Brisbane Bar, then the steady part of the flow. */
export class Currents {
  data: Float32Array
  constructor(raw: Int16Array) { if (raw.length !== TN * TN * 8) throw new Error(`currents: ${raw.length}`); this.data = Float32Array.from(raw, v => v / 8000) }
  private read(x: number, z: number, k: number) {
    const g = Math.min(Math.max((x + HALF) / SIZE * TN - 0.5, 0), TN - 1.001), h = Math.min(Math.max((z + HALF) / SIZE * TN - 0.5, 0), TN - 1.001), i = Math.floor(g), j = Math.floor(h), u = g - i, v = h - j, o = (j * TN + i) * 8 + k, d = this.data
    return (d[o] * (1 - u) + d[o + 8] * u) * (1 - v) + (d[o + TN * 8] * (1 - u) + d[o + TN * 8 + 8] * u) * v
  }
  level(x: number, z: number, m: Moment) { return this.read(x, z, 0) * m.twice[0] - this.read(x, z, 1) * m.twice[1] + m.rest }
  /** Metres a second towards the east and towards the south. */
  flow(x: number, z: number, m: Moment): [number, number] {
    const [a, b] = m.flow, s = m.strength * m.strength
    return [this.read(x, z, 2) * a - this.read(x, z, 3) * b + this.read(x, z, 6) * s, this.read(x, z, 4) * a - this.read(x, z, 5) * b + this.read(x, z, 7) * s]
  }
}
/** Next high and low waters at Brisbane Bar after a moment. */
export function turns(t: Tide, from: number, count = 4): { ms: number; height: number; high: boolean }[] {
  const out = [], step = 360000; let a = t.bar(from), b = t.bar(from + step)
  for (let k = 2; out.length < count && k < 1000; k++) { const c = t.bar(from + k * step); if ((b - a) * (c - b) <= 0 && b !== a) { const d = 0.5 * (a - c) / (a - 2 * b + c); out.push({ ms: from + (k - 1 + d) * step, height: b - 0.25 * (a - c) * d, high: b > (a + c) / 2 }) } a = b; b = c }
  return out
}
