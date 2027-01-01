// Wind waves as energy spread over size and direction. No graphics: the boat, the tests and the picture share it.
// Long waves: JONSWAP growth with fetch, reduced for depth (TMA). Directions: Ewans (1998), who measured that short waves run in two directions, either side of the wind.
// Ripples: the same steep tail, stopped where total slope matches Cox and Munk's measured sea slopes.
export const G = 9.81, SURFACE = 7.28e-5                                // surface tension / density, m3/s2
const PI2 = Math.PI * 2
export interface Sea {
  name: string; wind: number; from: number; fetch: number; depth: number    // m/s at 10 m, degrees it blows from, m, m
  swell: { height: number; period: number; from: number }
  /** Shares of the wind waves coming from each direction (degrees). In a bay they come along every stretch of open water, not just down the wind. */
  lobes?: { from: number; share: number }[]
  /** What is left of the sea an earlier wind raised from another side, running through the new one. */
  cross?: { height: number; period: number; from: number }
  chop?: { height: number; period: number }                                // when the wave maps say how big the wind waves are here
}
/** Presets. Winds, fetches and swell are estimated; the buoy tests check the waves they make. */
export const SEAS: Sea[] = [
  { name: 'Calm morning', wind: 2.5, from: 240, fetch: 9000, depth: 12, swell: { height: 0.08, period: 9, from: 10 } },
  { name: 'Afternoon sea breeze', wind: 6.5, from: 50, fetch: 15000, depth: 12, swell: { height: 0.1, period: 9, from: 10 } },
  { name: 'Strong south-easterly', wind: 12, from: 135, fetch: 17000, depth: 12, swell: { height: 0.15, period: 9, from: 10 } },
]
/** Short steep waves that ride on the big ones and make a mess of a young sea. JONSWAP's tail falls off as the fifth power of frequency; seas still being driven by the wind were measured to fall as the fourth (Toba 1973, Donelan 1985), which gives the waves of 1 to 6 m about twice the slope. This is how many times more energy they get, rising from none in a light breeze. */
export const messy = (ratio: number, wind: number) => Math.min(Math.max(ratio / 1.15, 1), 4.2) ** Math.min(Math.max((wind - 3.5) / 5, 0), 1)
export const omega = (k: number, depth: number) => Math.sqrt((G * k + SURFACE * k * k * k) * Math.tanh(Math.min(k * depth, 20)))
export function wavenumber(w: number, depth: number): number { let k = w * w / G; for (let i = 0; i < 40; i++) { const t = Math.tanh(Math.min(k * depth, 20)), f = G * k * t - w * w, d = G * t + G * k * depth * (1 - t * t); k = Math.max(k - f / d, 1e-6) } return k }
/** Measured sea slope from sun glitter (Cox and Munk 1954): upwind and crosswind mean square slope. */
export const coxMunk = (U: number): [number, number] => [0.00316 * U, 0.003 + 0.00192 * U]

const RATIOS = 24, TURNS = 72
/** Ewans (1998), waves over limited open water: how far each of the two directions leans from the wind and how wide it is, in degrees. */
export const ewans = (r: number): [number, number] => r < 1 ? [7.5, Math.min(11.38 + 5.357 * r ** -7.929, 45)] : [Math.exp(5.453 - 2.75 / r) / 2, 32.13 - 15.39 / (r * r)]
export class Spectrum {
  peak: number; alpha: number; kp: number; kEnd: number; private table = new Float32Array(RATIOS * TURNS)
  sea: Sea
  constructor(sea: Sea) {
    this.sea = sea
    const X = G * sea.fetch / sea.wind ** 2
    this.peak = Math.max(PI2 * 3.5 * G / sea.wind * X ** -0.33, 0.855 * G / sea.wind); this.alpha = 0.076 * X ** -0.22
    this.directions(sea.lobes ?? [{ from: sea.from, share: 1 }]); if (sea.chop) this.peak = PI2 / Math.max(sea.chop.period, 0.6)
    this.kp = wavenumber(this.peak, sea.depth); this.kEnd = 370
    // The usual alpha gives more energy than JONSWAP's own height law, Hs = 0.0016 sqrt(gF/U2) U2/g. Scale to that law.
    let e = 0; const dw = this.peak / 200
    for (let w = dw / 2; w < this.peak * 12; w += dw) { const s = w <= this.peak ? 0.07 : 0.09; e += G * G / w ** 5 * Math.exp(-1.25 * (this.peak / w) ** 4) * 3.3 ** Math.exp(-((w - this.peak) ** 2) / (2 * s * s * this.peak ** 2)) * dw }
    if (sea.chop) { this.alpha = 1; let m = 0; for (let w = dw / 2; w < this.peak * 12; w += dw) m += this.frequency(w) * dw; this.alpha = (sea.chop.height / 4) ** 2 / m; return }
    this.alpha = Math.min(this.alpha, (0.0004 * Math.sqrt(X) * sea.wind ** 2 / G) ** 2 / e)
  }
  private directions(lobes: { from: number; share: number }[]) {
    const all = lobes.reduce((t, l) => t + l.share, 0)
    for (let i = 0; i < RATIOS; i++) {
      const [off, wide] = ewans(0.4 + i * 0.2); let sum = 0
      for (let j = 0; j < TURNS; j++) { let v = 0; for (const l of lobes) for (const side of [-off, off]) { let a = j / TURNS * 360 - (l.from + 180) - side; a = ((a + 180) % 360 + 360) % 360 - 180; v += l.share / all * Math.exp(-0.5 * (a / wide) ** 2) } this.table[i * TURNS + j] = v; sum += v }
      for (let j = 0; j < TURNS; j++) this.table[i * TURNS + j] /= sum * PI2 / TURNS
    }
  }
  /** Share of the wind waves of this frequency (against the peak) going this way, per radian. */
  private share(ratio: number, kx: number, kz: number): number {
    const r = Math.min(Math.max((ratio - 0.4) / 0.2, 0), RATIOS - 1.001), t = ((Math.atan2(kx, -kz) / PI2 + 1) % 1) * TURNS, i = Math.floor(r), j = Math.floor(t) % TURNS, u = r - i, v = t - Math.floor(t), q = (j + 1) % TURNS, a = this.table, o = i * TURNS
    return (a[o + j] * (1 - v) + a[o + q] * v) * (1 - u) + (a[o + TURNS + j] * (1 - v) + a[o + TURNS + q] * v) * u
  }
  /** Energy per rad/s, m2 s. */
  frequency(w: number): number {
    if (w <= 0) return 0
    const p = this.peak, s = w <= p ? 0.07 : 0.09, r = Math.exp(-((w - p) ** 2) / (2 * s * s * p * p)), kd = wavenumber(w, this.sea.depth) * this.sea.depth, t = Math.tanh(kd)
    const phi = t * t / (1 + 2 * kd / Math.sinh(Math.min(2 * kd, 50)))                              // Kitaigorodskii depth limit
    return this.alpha * G * G / w ** 5 * Math.exp(-1.25 * (p / w) ** 4) * 3.3 ** r * phi * (this.sea.chop ? messy(w / p, this.sea.wind) : 1)
  }
  /** Energy per unit area of wavenumber space, m4. Directions are where waves go: x east, z south. */
  density(kx: number, kz: number): number {
    const k = Math.hypot(kx, kz); if (k < 1e-5) return 0
    const { sea } = this, d = sea.depth, w = Math.sqrt(G * k * Math.tanh(Math.min(k * d, 20))), dw = G * (Math.tanh(Math.min(k * d, 20)) + k * d / Math.cosh(Math.min(k * d, 20)) ** 2) / (2 * w)
    const to = (deg: number) => { const a = (deg + 180) * Math.PI / 180; return [Math.sin(a), -Math.cos(a)] }
    const spread = this.share(w / this.peak, kx, kz), cut = Math.exp(-((k / this.kEnd) ** 4))
    let e = this.frequency(w) * dw / k * spread * cut
    const s = sea.swell, ws = PI2 / s.period
    if (s.height > 0 && Math.abs(w - ws) < ws * 0.35) {
      const [sx, sz] = to(s.from), ts = Math.acos(Math.min(Math.max((kx * sx + kz * sz) / k, -1), 1)), sw = ws * 0.07, sa = 0.17
      e += (s.height / 4) ** 2 * Math.exp(-((w - ws) ** 2) / (2 * sw * sw)) / (sw * Math.sqrt(PI2)) * Math.exp(-(ts * ts) / (2 * sa * sa)) / (sa * Math.sqrt(PI2)) * dw / k
    }
    const c = sea.cross, wc = c ? PI2 / c.period : 0
    if (c && c.height > 0.01 && Math.abs(w - wc) < wc * 0.6) {
      const [cx, cz] = to(c.from), tc = Math.acos(Math.min(Math.max((kx * cx + kz * cz) / k, -1), 1)), cw = wc * 0.15, ca = 0.42
      e += (c.height / 4) ** 2 * Math.exp(-((w - wc) ** 2) / (2 * cw * cw)) / (cw * Math.sqrt(PI2)) * Math.exp(-(tc * tc) / (2 * ca * ca)) / (ca * Math.sqrt(PI2)) * dw / k
    }
    return e
  }
  /** Variance of height and of slope between two wavenumbers. */
  moments(k0 = 1e-3, k1 = 3000): { height: number; slopeX: number; slopeZ: number } {
    let height = 0, slopeX = 0, slopeZ = 0
    const n = 260, m = 72, q = Math.log(k1 / k0) / n
    for (let i = 0; i < n; i++) { const k = k0 * Math.exp((i + 0.5) * q); for (let j = 0; j < m; j++) { const a = (j + 0.5) / m * PI2, x = Math.cos(a) * k, z = Math.sin(a) * k, e = this.density(x, z) * k * k * q * PI2 / m; height += e; slopeX += e * x * x; slopeZ += e * z * z } }
    return { height, slopeX, slopeZ }
  }
}
export interface Band { L: number; k0: number; k1: number }
/** Ripples follow the wind of the moment, not the size of the chop. They are made once for this wind and scaled from place to place. */
export const rippleWind = (wind: number) => Math.max(wind, 3)
export const rippleSea = (wind: number, from: number): Sea => ({ name: '', wind: rippleWind(wind), from, fetch: 15000, depth: 12, swell: { height: 0, period: 9, from } })
/** Four patches of different sizes, each carrying its own range of wave sizes so none is counted twice. */
export const BANDS: Band[] = [{ L: 397, k0: 0, k1: 1.1 }, { L: 61, k0: 1.1, k1: 6.9 }, { L: 10.7, k0: 6.9, k1: 40 }, { L: 1.93, k0: 40, k1: 400 }]
/** For machines without compute shaders: coarser, smaller patches worked out on the processor. */
export const SMALL_BANDS: Band[] = [{ L: 157, k0: 0, k1: 0.8 }, { L: 29, k0: 0.8, k1: 4.4 }, { L: 5.3, k0: 4.4, k1: 24 }, { L: 1.1, k0: 24, k1: 110 }]

/** Each patch repeats, so the sea shows two far-apart pieces of it at once, cos(t) of one and sin(t) of the other. t wanders unevenly from place to place, so no two repeats look alike,
 * while the strength of the waves stays the same everywhere because the two shares, squared, add to one. The numbers were searched for: neighbouring repeats are alike by 5% or less, any within nine by 18% or less. */
export const MIX = { size: 2.849, ways: [[-1.4819, 1.0291], [-1.0659, -0.196], [-0.4902, -1.8904]], shift: [0.37, 0.61] }
export const mixAt = (x: number, z: number, L: number) => MIX.size * MIX.ways.reduce((s, [a, b], i) => s + Math.sin((a * x + b * z) / L + i * 2.1), 0)
export const waveIndex = (i: number, n: number) => (i < n / 2 ? i : i - n)
/** Random waves for each patch: 4 numbers per cell, the wave going one way and the mirror of its opposite. */
export function seedWaves(long: Spectrum, bands: Band[], n: number, seed = 1, short = long): Float32Array {
  const out = new Float32Array(bands.length * n * n * 4)
  bands.forEach((b, c) => {
    const spec = c < 2 ? long : short; let s = (seed * 7919 + c * 104729 + 1) >>> 0
    const rnd = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
    const dk = PI2 / b.L, o = c * n * n * 4
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const kx = waveIndex(i, n) * dk, kz = waveIndex(j, n) * dk, k = Math.hypot(kx, kz), g = Math.sqrt(-2 * Math.log(1 - rnd())), a = rnd() * PI2, p = o + (j * n + i) * 4
      if (k < b.k0 || k >= b.k1 || k === 0 || i === n / 2 || j === n / 2) continue
      const amp = Math.sqrt(spec.density(kx, kz) * dk * dk / 4) * g
      out[p] = amp * Math.cos(a); out[p + 1] = amp * Math.sin(a)
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const p = o + (j * n + i) * 4, q = o + (((n - j) % n) * n + (n - i) % n) * 4; out[p + 2] = out[q]; out[p + 3] = -out[q + 1] }
  })
  return out
}
/** Slope variance lost when a patch is averaged down, for each mip level: feeds surface roughness. [level][band] as x, z pairs. */
export function lostSlopes(long: Spectrum, bands: Band[], n: number, levels: number, short = long): Float32Array {
  const out = new Float32Array(levels * bands.length * 2), si = (x: number) => Math.abs(x) < 1e-4 ? 1 : Math.sin(x) / x
  bands.forEach((b, c) => {
    const spec = c < 2 ? long : short, dk = PI2 / b.L, step = n > 128 ? 2 : 1
    for (let j = 0; j < n; j += step) for (let i = 0; i < n; i += step) {
      const kx = waveIndex(i, n) * dk, kz = waveIndex(j, n) * dk, k = Math.hypot(kx, kz); if (k < b.k0 || k >= b.k1 || k === 0) continue
      const e = spec.density(kx, kz) * dk * dk * step * step
      for (let l = 0; l < levels; l++) { const s = b.L / n * 2 ** l / 2, keep = l === 0 ? 1 : l >= Math.log2(n) ? 0 : (si(kx * s) * si(kz * s)) ** 2; out[(l * bands.length + c) * 2] += e * kx * kx * (1 - keep); out[(l * bands.length + c) * 2 + 1] += e * kz * kz * (1 - keep) }
    }
  })
  return out
}
/** Slope smaller than the finest patch can carry, so the total agrees with the measured law. */
export function fineSlopes(spec: Spectrum, bands: Band[]): [number, number] {
  const [up, across] = coxMunk(spec.sea.wind), a = (spec.sea.from + 180) * Math.PI / 180, x = Math.sin(a) ** 2, z = Math.cos(a) ** 2, m = spec.moments(1e-3, bands[bands.length - 1].k1)
  return [Math.max(up * x + across * z - m.slopeX, 0.0004), Math.max(up * z + across * x - m.slopeZ, 0.0004)]
}
/** The biggest single waves in the two long patches, as kx, kz, speed, height, phase and direction: enough to know the surface at a point to about 2 cm. The energy is spread thinly, so it takes thousands. */
export function strongest(seeds: Float32Array, bands: Band[], n: number, depth: number, count = 6000): [number, number, number, number, number, number, number, number][] {
  const all: [number, number, number, number, number, number, number, number][] = []
  for (let c = 0; c < 2; c++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = (c * n * n + j * n + i) * 4, a = 2 * Math.hypot(seeds[o], seeds[o + 1]); if (!a) continue; const dk = PI2 / bands[c].L, kx = waveIndex(i, n) * dk, kz = waveIndex(j, n) * dk, k = Math.hypot(kx, kz); all.push([kx, kz, omega(k, depth), a, Math.atan2(seeds[o + 1], seeds[o]), kx / k, kz / k, c]) }
  return all.sort((a, b) => b[3] - a[3]).slice(0, count)
}
