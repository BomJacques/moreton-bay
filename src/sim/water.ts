// What sea water does to light. No graphics. Three colours: red 615 nm, green 540 nm, blue 460 nm.
// Water, dissolved plant stain, algae and silt each absorb and scatter by published laws; their amounts come from measurements where there are any.
type V3 = [number, number, number]
const NM: V3 = [615, 540, 460]
const PURE: V3 = [0.264, 0.0474, 0.0098], PURE_BACK: V3 = [0.0004, 0.0007, 0.0014]     // absorption (Pope and Fry 1997), backscatter, per metre
const ALGAE: V3 = [0.2, 0.25, 0.9]                                                   // algae absorption against its 440 nm peak
export interface Water { silt: number; algae: number; stain: number }                 // mg/L, ug/L, absorption at 440 nm per metre
export interface Optics { a: V3; b: V3; bb: V3; c: V3; kd: V3; rrs: V3; above: V3; secchi: number }
const BACK = 0.009                                                                     // share of particle scattering that goes backwards: estimated, halved from 0.018 because the water in the photos, and in the satellite picture, sends back far less light
export function optics(w: Water): Optics {
  const f = (g: (i: number) => number) => [g(0), g(1), g(2)] as V3
  const a = f(i => PURE[i] + w.stain * Math.exp(-0.015 * (NM[i] - 440)) + 0.06 * w.algae ** 0.65 * ALGAE[i] + 0.018 * w.silt * Math.exp(-0.0123 * (NM[i] - 440)))
  const b = f(i => 0.6 * w.silt * (550 / NM[i]) ** 0.5 + 0.12 * w.algae ** 0.6), bb = f(i => PURE_BACK[i] + BACK * b[i])
  const kd = f(i => 1.1 * a[i] + 4.18 * (1 - 0.52 * Math.exp(-10.8 * a[i])) * bb[i])                                     // Lee and others 2005
  const rrs = f(i => { const u = bb[i] / (a[i] + bb[i]); return (0.089 + 0.125 * u) * u })                                // radiance sent up / light arriving, under the surface
  const above = rrs.map(r => Math.PI * 0.52 * r / (1 - 1.7 * r)) as V3                                                  // the same seen from the air, as a reflectance
  const k = Math.min(...kd), i = kd.indexOf(k)
  return { a, b, bb, c: f(j => a[j] + b[j]), kd, rrs, above, secchi: Math.log(Math.abs(0.14 - above[i] / Math.PI) / 0.013) / (2.5 * k) }     // Lee and others 2015
}
const ALGAE_FALL = 2.2, STAIN_FALL = 4, STAIN_WEST = 0.15      // the last two, and silt's own absorption of 0.018, are estimated: fitted to the colour of the water in five of the user's photos
/** Algae and stain rise with silt, from clear ocean water to the medians measured off Redcliffe (2.1 ug/L). Stain comes from rivers and follows salinity, not silt (Oubelkheir 2014), so it falls away faster than silt towards the ocean side. How fast is estimated, to fit the user's memory of deep blue water near Moreton Island. */
export const waterOf = (silt: number): Water => { const t = Math.min(Math.max(Math.log(Math.max(silt, 0.01) / 0.15) / Math.log(5 / 0.15), 0), 1.15); return { silt, algae: 0.25 * (2.1 / 0.25) ** t ** ALGAE_FALL, stain: 0.02 * (STAIN_WEST / 0.02) ** t ** STAIN_FALL } }
const siltFor = (secchi: number) => { let lo = 0.01, hi = 80; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; optics(waterOf(m)).secchi > secchi ? lo = m : hi = m } return (lo + hi) / 2 }
/** Two tie points join the satellite's pattern to measured clearness: off Redcliffe (site E00916) and inside Moreton Island (published). */
export const TIES = [{ red: 0.0065, secchi: 1.4 }, { red: 0.0024, secchi: 5.5 }]
const S = TIES.map(t => siltFor(t.secchi)), P = Math.log(S[0] / S[1]) / Math.log(TIES[0].red / TIES[1].red)
const seen = (red: number) => { let lo = 0.01, hi = 60; for (let i = 0; i < 40; i++) { const m = Math.sqrt(lo * hi); optics(waterOf(m)).above[0] < red ? lo = m : hi = m } return lo }
/** clear = 0: typical water. clear = 1: silt exactly as the satellite saw it on one clear day. Between: between. */
/** In the clearest water, near Moreton Island, there is no reading to tie to, so the satellite's own value counts for more. How much, and that it starts near Pearl Channel, are estimated: fitted to the user's memory and to the dark teal water in the user's photos. */
const trust = (red: number) => { const t = Math.min(Math.max(Math.log(0.0042 / red) / Math.log(0.0042 / 0.0021), 0), 1); return 0.5 * t * t * (3 - 2 * t) }
export const waterFromRed = (red: number, day = 0, clear = Math.max(day, trust(red))): Water => waterOf(Math.min(S[0] * (red / TIES[0].red) ** P, 60) ** (1 - clear) * seen(red) ** clear)
export const redOf = (v: number) => 0.0005 * 100 ** v
/** One row per kind of number, one column per map value: light loss going down, loss along a line of sight, light sent back up, absorption, scattering. */
export const ROWS = 5, COLS = 64, SILT_LOW = 0.05, SILT_HIGH = 80
export function waterTable(clear = 0): Float32Array {
  const t = new Float32Array(ROWS * COLS * 4)
  for (let i = 0; i < COLS; i++) { const o = optics(waterFromRed(redOf(i / (COLS - 1)), clear)); [o.kd, o.c, o.above, o.a, o.b].forEach((v, r) => v.forEach((x, k) => { t[(r * COLS + i) * 4 + k] = x })) }
  // Fourth numbers: how much silt each column stands for (as a logarithm), and the way back from silt to column.
  const silt = Array.from({ length: COLS }, (_, i) => waterFromRed(redOf(i / (COLS - 1)), clear).silt)
  for (let i = 0; i < COLS; i++) { t[i * 4 + 3] = Math.log(silt[i]); const s = SILT_LOW * (SILT_HIGH / SILT_LOW) ** (i / (COLS - 1)); let k = 0; while (k < COLS - 2 && silt[k + 1] < s) k++; t[(COLS + i) * 4 + 3] = Math.min(Math.max((k + (Math.log(s) - Math.log(silt[k])) / Math.max(Math.log(silt[k + 1]) - Math.log(silt[k]), 1e-6)) / (COLS - 1), 0), 1) }
  return t
}
/** Share of scattered light turned through this angle, per steradian: a sharp forward peak with a weak even part. */
export const phase = (cos: number) => { const h = (g: number) => (1 - g * g) / (4 * Math.PI * (1 + g * g - 2 * g * cos) ** 1.5); return 0.965 * h(0.92) + 0.035 * h(-0.2) }
