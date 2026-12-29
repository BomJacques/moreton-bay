// The user's ketch as a shape. Proportions are measured off two side-on photos, scaled to a 12.9 m hull; what lies under water and her widths are estimated, except her draft of 1.6 m, which the user remembers.
// Metres. x forward from the middle of the waterline, y up from the water, z to starboard.
import type { Sail, VesselDefinition } from './vessel.ts'
export const STERN = -6.7, BOW = 6.2, SPRIT = 7.6, HALF_LINE = 5.35, BEAM = 3.75, DRAFT = 1.6
const clamp = (v: number, a = 0, b = 1) => Math.min(Math.max(v, a), b), part = (x: number) => clamp((x - STERN) / (BOW - STERN))
/** Height of the top of her side: lowest about two thirds of the way back. */
export const sheer = (x: number) => { const u = part(x); return u > 0.35 ? 1.05 + 0.6 * ((u - 0.35) / 0.65) ** 2 : 1.05 + 0.17 * ((0.35 - u) / 0.35) ** 2 }
/** Half her width there. Ahead of the middle it eases in, then runs dead straight for the last 2.8 m, so her plates meet at the stem in a sharp edge, about 21 degrees each side of the middle line (user; angle by eye from the lift photos). */
export const breadth = (x: number) => { const u = part(x); const t = (u - 0.45) / 0.55; return Math.max(BEAM / 2 * (t > 0.6 ? (1 - t) * 1.2 / 0.84 : t > 0 ? 1 - t * t / 0.84 : 1 - 0.6 * ((0.45 - u) / 0.45) ** 3), 0.004) }
/** The bottom of her body, keel apart: a raked straight stem ahead, a counter that lifts clear of the water astern. */
const round = (x: number) => { const t = x / HALF_LINE; return x > HALF_LINE ? (x - HALF_LINE) / (BOW - HALF_LINE) * 1.65 : x < -HALF_LINE ? (-HALF_LINE - x) / (-HALF_LINE - STERN) * 0.25 : -1.15 * (t > 0 ? 1 - t ** 2.2 : 1 - (-t) ** 1.7) }
/** The line of stem and keel under water, fitted to seven points off the photos of her in the lift: a long sweep that reaches full depth only near amidships. */
const deep = (x: number) => -DRAFT * (1 - (1 - clamp((HALF_LINE - x) / 5.2)) ** 1.5) ** 0.55
/** A smooth line between two points, with its slope at each. */
const bend = (x: number, x0: number, y0: number, m0: number, x1: number, y1: number, m1: number) => { const d = x1 - x0, t = (x - x0) / d, a = t * t * (3 - 2 * t); return y0 + (y1 - y0) * a + d * (m0 * t * (1 - t) ** 2 - m1 * t * t * (1 - t)) }
/** Near the bow it follows the line the user drew: straight on from the stem and easing back, with no bulge. */
const sweep = (x: number) => x > HALF_LINE ? 0 : x > 4.38 ? bend(x, HALF_LINE, 0, 1.25, 4.38, -0.68, 0.56) : x > 3.6 ? bend(x, 4.38, -0.68, 0.56, 3.6, deep(3.6), 0.33) : deep(x)
/** Bottom of the body: forward it runs down into the stem as one V, aft it is a round bilge above the keel. */
export const belly = (x: number) => { const a = round(x); if (x < 1.2 || x > HALF_LINE) return a; const k = clamp((x - 1.2) / 3), s = k * k * (3 - 2 * k); return a + (Math.min(sweep(x), a) - a) * s }
/** The bottom of the long keel. */
export const KEEL_END = -4.05, keel = (x: number) => x > HALF_LINE || x < KEEL_END ? belly(x) : Math.min(sweep(x), belly(x))
/** Half her width at a height. Flat steel plates, as the user remembers her and the lift photos show: nearly straight sides, one firm turn below the water, a flat run to the keel; at the bow it all closes to a V. */
/** `aft` runs from 0 to 1 over the last 3 m: there the turn rises into a knuckle at each lower corner of the stern face, with a V below it, as the user drew it. */
/** Amidships, drawn by the user on the front view: a straight side down to a corner just under the water, a nearly flat shelf inside it, then a straight V to the keel. */
const plates = (q: number, f: number, aft: number) => {
  const g = Math.min(f * 1.25, 1), k = g * (1 - aft), t = 0.3 - 0.06 * f + 0.1 * aft + 0.12 * k, side = 0.3 + (0.6 + 0.04 * aft) * g + 0.02 * k, low = 0.07 - 0.05 * k, foot = 0.07 + 0.19 * g * aft + 0.03 * k, shelf = t - 0.065, flat = foot + (side - foot) * (shelf - low) / (t - low), inner = flat + (0.64 - flat) * k; q = clamp(q)
  return q > t ? side + (1 - side) * (q - t) / (1 - t) : q > shelf ? inner + (side - inner) * (q - shelf) / (t - shelf) : q > low ? foot + (inner - foot) * (q - low) / (shelf - low) : foot * q / low
}
export const width = (x: number, y: number) => {
  const low = belly(x), q = clamp((y - low) / Math.max(sheer(x) - low, 1e-4)), f = x > 0 ? 1 - (x / BOW) ** 1.5 : 1 - 0.08 * (x / STERN) ** 2, a = clamp((-3.4 - x) / 2.6), aft = a * a * (3 - 2 * a), r = Math.min(0.045 - 0.032 * Math.min(f * 1.25, 1) - 0.005 * aft, q, 1 - q)
  return breadth(x) * (plates(q - r, f, aft) + 2 * plates(q, f, aft) + plates(q + r, f, aft)) / 4
}
/** Masts, and the corners of her four sails in her side view, x forward and y above the water: main, mizzen, staysail, and the genoa, whose back corner reaches past the mast and is held outside the shrouds. Swing in radians from the middle line. */
export const MAIN = 1.47, MIZZEN = -4.45
export const RIG: Sail[] = [
  { foot: [MAIN - 0.13, 2.83], head: [MAIN - 0.08, 14.75], clew: [-3.55, 2.93], least: 0.12, most: 1.2, share: 1 },
  { foot: [MIZZEN - 0.1, 2.83], head: [MIZZEN - 0.06, 8.55], clew: [-6.62, 3.28], least: 0.1, most: 1.2, share: 0.75 },
  { foot: [4.22, 1.78], head: [MAIN + 0.24, 10.3], clew: [1.72, 2.35], least: 0.2, most: 1, share: 0.75 },
  { foot: [SPRIT - 0.36, 2.3], head: [MAIN + 0.52, 13.9], clew: [-0.55, 2.72], least: 0.28, most: 1.1, share: 1 },
]
/** Water she holds aside, cubic metres, keel included (taken as 0.2 m thick). */
export const volume = (() => { let v = 0; const dx = 0.05, dy = 0.02; for (let x = -HALF_LINE; x < HALF_LINE; x += dx) { for (let y = belly(x); y < 0; y += dy) v += 2 * width(x, y + dy / 2) * dx * dy; v += (belly(x) - keel(x)) * 0.2 * dx } return v })()
export const KETCH: VesselDefinition = {
  name: 'The ketch, 42 ft', length: BOW - STERN, waterline: HALF_LINE * 2, beam: BEAM, draft: DRAFT, mass: 48000, shown: volume * 1025, weightAt: -0.3, radius: { roll: 1.6, pitch: 3.1, yaw: 3.2 }, righting: [0.34, 0.224, -0.08],        // 48 tons and a heavy keel: the user. Righting: set so that full sail, wind side on, brings her gunwale to the water, as the user remembers; past about 130 degrees she would stay over (estimated)
  plan: t => width(t * HALF_LINE, 0) / (BEAM / 2 * 0.95), keel: t => clamp(-keel(t * HALF_LINE) / DRAFT), sheer: t => sheer(t * HALF_LINE),
  propeller: { x: -4.25, depth: 0.95, diameter: 0.76, turns: 14, hand: 1 }, rudder: { x: -4.8, area: 0.7, aspect: 1.7, most: 0.56 }, wind: { side: 30, front: 11, height: 2.4, x: 0.2 }, rough: 1.4, sails: RIG, tackle: { x: SPRIT - 0.09, y: 1.77, z: -0.33, anchor: 35, chain: 3.6, long: 80 },        // a 35 kg plough on 13 mm chain: usual for her weight, not known (estimated)
  counter: { x: STERN, half: breadth(STERN) * 0.95, rise: 0.25 },
}
