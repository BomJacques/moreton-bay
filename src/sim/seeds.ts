// The random waves for the patches and everything derived from them, made in one go. No graphics; runs in a worker while the picture carries on.
import { Spectrum, seedWaves, lostSlopes, fineSlopes, strongest, rippleSea, type Band, type Sea } from './spectrum.ts'
export const LEVELS = 9
export interface Seeds { sea: Sea; seeds: Float32Array; lost: Float32Array; fine: [number, number]; height: number; /** Spread of the slope of the waves that can be seen to break. */ steep: number; strong: Float32Array }
export function makeSeeds(sea: Sea, bands: Band[], n: number, seed = 1): Seeds {
  const long = new Spectrum(sea), short = new Spectrum(rippleSea(sea.wind, sea.from)), seeds = seedWaves(long, bands, n, seed, short)
  return { sea, seeds, lost: lostSlopes(long, bands, n, LEVELS, short), fine: fineSlopes(short, bands), height: 4 * Math.sqrt(long.moments().height), steep: (m => Math.sqrt(m.slopeX + m.slopeZ))(long.moments(1e-3, Math.min(bands[1].k1, 6))), strong: Float32Array.from(strongest(seeds, bands, n, sea.depth).flat()) }
}
