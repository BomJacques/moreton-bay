// How much of the sea breaks in a given wind. No graphics.
/** Share of the sea covered by white water: Monahan and O'Muircheartaigh 1980, W = 3.84e-6 U^3.41, wind at 10 m in m/s. Held to a half, beyond which nobody has good numbers. */
export const whiteShare = (U: number) => Math.min(3.84e-6 * Math.max(U, 0) ** 3.41, 0.5)
/** Share of the white water that is a crest falling over now; the rest is foam it left behind (estimated: a crest breaks for about a second, its foam shows for three or four). */
export const BREAKING = 0.32
/** How much more white the bay shows than that open-ocean law in a strong wind: its waves are young, short and steep, so more of them are breaking at any moment. Estimated, and set against one report: about 25 knots from the south on 1 January 2027, with the bay "full of white caps". */
export const YOUNG = (U: number) => 1 + 4.5 * Math.min(Math.max((U - 5) / 6, 0), 1)
/** How many spreads above the average a bell curve must be for only this share of it to lie beyond (Abramowitz and Stegun 26.2.23, good to 0.0005). */
export function beyond(share: number): number { const p = Math.min(Math.max(share, 1e-9), 0.5), t = Math.sqrt(-2 * Math.log(p)); return t - (2.515517 + 0.802853 * t + 0.010328 * t * t) / (1 + 1.432788 * t + 0.189269 * t * t + 0.001308 * t ** 3) }
/** How hard the surface must be squeezed together before it breaks, for waves whose slope has this spread, so that the measured share of the sea is white. */
export const breaksAt = (U: number, spread: number) => spread * beyond(Math.min(whiteShare(U) * YOUNG(U), 0.5) * BREAKING)
/** How far one can see through the spray the wind lifts off the sea, km. Estimated so as to agree with the Beaufort scale's words: "may affect visibility" at 21 m/s (9 km here), "affected" at 26 (4 km), "very seriously affected" at 33 and over (1.6 km and less). */
export const spraySight = (U: number) => 9 * (21 / Math.max(U, 1)) ** 3.8
/** Height over which that spray thins to about a third, m (estimated). */
export const sprayTop = (U: number) => Math.max(U * 0.6, 5)
