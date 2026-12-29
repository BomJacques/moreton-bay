// Clear sky from first principles: Rayleigh, aerosol and ozone, with multiple scattering (Hillaire 2020 method).
// Runs on the processor into small tables, so tests check exactly what the picture uses. Lengths in km.
// Light outside the atmosphere is 1 in each of red, green and blue, so all radiances here are relative to that.
type V3 = [number, number, number]
const RG = 6360, RT = 6460, PI = Math.PI
export const AIR = {
  rayleigh: [5.802e-3, 13.558e-3, 33.1e-3] as V3, rayleighH: 8,       // published clear-air values per km
  ozone: [0.65e-3, 1.881e-3, 0.085e-3] as V3,                         // published, tent profile centred at 25 km
  mieScatter: 0.047, mieExtinct: 0.05, mieH: 1.2, g: 0.76,            // aerosol depth 0.06, a clear maritime day: estimated
  ground: 0.06,                                                       // mean reflectance of sea and land below: estimated
}
const dens = (h: number) => { const r = Math.exp(-h / AIR.rayleighH), m = Math.exp(-h / AIR.mieH), o = Math.max(0, 1 - Math.abs(h - 25) / 15); return [r, m, o] as V3 }
const extinct = (d: V3, i: number) => AIR.rayleigh[i] * d[0] + AIR.mieExtinct * d[1] + AIR.ozone[i] * d[2]
/** Distance to the ground (if hit) or the top of the air. */
function reach(r: number, mu: number): { d: number; ground: boolean } {
  const g = r * r * (mu * mu - 1) + RG * RG
  if (mu < 0 && g >= 0) return { d: Math.max(-r * mu - Math.sqrt(g), 0), ground: true }
  return { d: Math.max(-r * mu + Math.sqrt(Math.max(r * r * (mu * mu - 1) + RT * RT, 0)), 0), ground: false }
}
const rayleighPhase = (c: number) => 3 / (16 * PI) * (1 + c * c)
export const miePhase = (c: number, g = AIR.g) => 3 / (8 * PI) * ((1 - g * g) * (1 + c * c)) / ((2 + g * g) * Math.pow(1 + g * g - 2 * g * c, 1.5))

const TW = 256, TH = 64, MS = 32
export const SKY_W = 96, SKY_H = 128, AIR_A = 24, AIR_E = 96, AIR_D = 32, AIR_FAR = 300
export class Atmosphere {
  private trans = new Float32Array(TW * TH * 3)
  private multi = new Float32Array(MS * MS * 3)
  constructor() { this.fillTransmittance(); this.fillMulti() }

  private fillTransmittance() {
    const H = Math.sqrt(RT * RT - RG * RG)
    for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) {
      const rho = H * j / (TH - 1), r = Math.sqrt(rho * rho + RG * RG), lo = RT - r, hi = rho + H, d = lo + (hi - lo) * i / (TW - 1)
      const mu = d === 0 ? 1 : Math.min(Math.max((H * H - rho * rho - d * d) / (2 * r * d), -1), 1), n = 60, od: V3 = [0, 0, 0]
      for (let s = 0; s < n; s++) { const t = d * (s + 0.5) / n, h = Math.max(Math.sqrt(r * r + t * t + 2 * r * mu * t) - RG, 0), k = dens(h); for (let c = 0; c < 3; c++) od[c] += extinct(k, c) * d / n }
      for (let c = 0; c < 3; c++) this.trans[(j * TW + i) * 3 + c] = Math.exp(-od[c])
    }
  }
  /** Share of light that survives from height h (km) to space, along a direction with zenith cosine mu. */
  transmittance(h: number, mu: number, out: V3 = [0, 0, 0]): V3 {
    const r = RG + Math.max(h, 0), H = Math.sqrt(RT * RT - RG * RG), rho = Math.sqrt(Math.max(r * r - RG * RG, 0))
    if (mu < 0 && r * r * (mu * mu - 1) + RG * RG >= 0 && h >= 0 && mu < -Math.sqrt(Math.max(1 - (RG / r) ** 2, 0)) - 1e-6) { out[0] = out[1] = out[2] = 0; return out }
    const d = -r * mu + Math.sqrt(Math.max(r * r * (mu * mu - 1) + RT * RT, 0)), lo = RT - r, hi = rho + H
    const x = Math.min(Math.max((d - lo) / Math.max(hi - lo, 1e-6), 0), 1) * (TW - 1), y = Math.min(rho / H, 1) * (TH - 1)
    return this.fetch(this.trans, TW, TH, x, y, out)
  }
  private fetch(a: Float32Array, w: number, h: number, x: number, y: number, out: V3): V3 {
    const i = Math.min(Math.floor(x), w - 2), j = Math.min(Math.floor(y), h - 2), u = x - i, v = y - j, o = (j * w + i) * 3, q = o + w * 3
    for (let c = 0; c < 3; c++) out[c] = (a[o + c] * (1 - u) + a[o + 3 + c] * u) * (1 - v) + (a[q + c] * (1 - u) + a[q + 3 + c] * u) * v
    return out
  }
  private fillMulti() {
    const T: V3 = [0, 0, 0], DIRS = 48, n = 20
    for (let j = 0; j < MS; j++) for (let i = 0; i < MS; i++) {
      const muS = i / (MS - 1) * 2 - 1, r = RG + 0.001 + (RT - RG - 0.002) * j / (MS - 1), L: V3 = [0, 0, 0], F: V3 = [0, 0, 0], sinS = Math.sqrt(1 - muS * muS)
      for (let k = 0; k < DIRS; k++) {
        const mu = 1 - 2 * (k + 0.5) / DIRS, phi = k * 2.399963, sn = Math.sqrt(1 - mu * mu), cs = mu * muS + sn * Math.cos(phi) * sinS, { d, ground } = reach(r, mu), tr: V3 = [1, 1, 1]
        for (let s = 0; s < n; s++) {
          const t = d * (s + 0.3) / n, dt = d / n, rr = Math.sqrt(r * r + t * t + 2 * r * mu * t), h = Math.max(rr - RG, 0), de = dens(h)
          this.transmittance(h, (r * muS + t * cs) / rr, T)
          for (let c = 0; c < 3; c++) {
            const e = Math.max(extinct(de, c), 1e-9), sc = AIR.rayleigh[c] * de[0] + AIR.mieScatter * de[1], st = Math.exp(-e * dt), w = tr[c] * (1 - st) / e
            L[c] += w * sc * T[c] / (4 * PI); F[c] += w * sc; tr[c] *= st
          }
        }
        if (ground) { const muG = (r * muS + d * cs) / RG; this.transmittance(0, muG, T); for (let c = 0; c < 3; c++) L[c] += tr[c] * T[c] * Math.max(muG, 0) * AIR.ground / PI }
      }
      for (let c = 0; c < 3; c++) this.multi[(j * MS + i) * 3 + c] = L[c] / DIRS / (1 - F[c] / DIRS)
    }
  }
  /** Marches one ray and calls back with the light gathered so far at each step. height km, mu ray zenith cosine, cosine between ray and sun. */
  march(height: number, mu: number, muS: number, cosSun: number, far: number, n: number, step?: (i: number, L: V3) => void): V3 {
    const r = RG + Math.max(height, 0.0005), end = step ? far : Math.min(reach(r, mu).d, far), L: V3 = [0, 0, 0], tr: V3 = [1, 1, 1], T: V3 = [0, 0, 0], M: V3 = [0, 0, 0]
    const pr = rayleighPhase(cosSun), pm = miePhase(cosSun)
    let a = 0
    for (let s = 0; s < n; s++) {
      const b = Math.min(step ? far * ((s + 1) / n) ** 2 : end * ((s + 1) / n) ** 2, end), t = (a + b) / 2, dt = b - a; a = b
      if (dt > 0) {
        const rr = Math.sqrt(r * r + t * t + 2 * r * mu * t), h = Math.max(rr - RG, 0), de = dens(h), ms = (r * muS + t * cosSun) / rr
        this.transmittance(h, ms, T); this.fetch(this.multi, MS, MS, (ms + 1) / 2 * (MS - 1), Math.min(h / (RT - RG), 1) * (MS - 1), M)
        for (let c = 0; c < 3; c++) {
          const e = Math.max(extinct(de, c), 1e-9), ray = AIR.rayleigh[c] * de[0], mie = AIR.mieScatter * de[1], st = Math.exp(-e * dt)
          L[c] += tr[c] * (1 - st) / e * (T[c] * (ray * pr + mie * pm) + M[c] * (ray + mie)); tr[c] *= st
        }
      }
      step?.(s, L)
    }
    return L
  }
  /** Sky brightness, without the sun's disc. elevation in radians, azimuth measured from the sun. */
  radiance(height: number, sunEl: number, el: number, az: number, n = 40): V3 {
    return this.march(height, Math.sin(el), Math.sin(sunEl), Math.sin(el) * Math.sin(sunEl) + Math.cos(el) * Math.cos(sunEl) * Math.cos(az), 1e9, n)
  }
  /** Table over azimuth from the sun (0 to half a turn) and elevation, packed tightly around the horizon. RGBA. */
  skyTable(height: number, sunEl: number, out = new Float32Array(SKY_W * SKY_H * 4)): Float32Array {
    for (let j = 0; j < SKY_H; j++) { const el = tableElevation((j + 0.5) / SKY_H); for (let i = 0; i < SKY_W; i++) { const L = this.radiance(height, sunEl, el, i / (SKY_W - 1) * PI, 28), o = (j * SKY_W + i) * 4; out[o] = L[0]; out[o + 1] = L[1]; out[o + 2] = L[2]; out[o + 3] = 1 } }
    return out
  }
  /** Light the air adds in front of things: azimuth, elevation, then distance (squared spacing out to AIR_FAR km). Stored per share of AIR_FAR, which varies smoothly. RGBA. */
  airTable(height: number, sunEl: number, out = new Float32Array(AIR_A * AIR_E * AIR_D * 4)): Float32Array {
    for (let j = 0; j < AIR_E; j++) { const el = tableElevation((j + 0.5) / AIR_E); for (let i = 0; i < AIR_A; i++) {
      const c = Math.sin(el) * Math.sin(sunEl) + Math.cos(el) * Math.cos(sunEl) * Math.cos(i / (AIR_A - 1) * PI)
      this.march(height, Math.sin(el), Math.sin(sunEl), c, AIR_FAR, AIR_D, (s, L) => { const o = ((s * AIR_E + j) * AIR_A + i) * 4, d = ((s + 1) / AIR_D) ** 2; out[o] = L[0] / d; out[o + 1] = L[1] / d; out[o + 2] = L[2] / d; out[o + 3] = 1 })
    } }
    return out
  }
  /** Direct sunlight on a surface facing the sun, and light from the whole sky on level ground. */
  irradiance(height: number, sunEl: number): { sun: V3; sky: V3 } {
    const sky: V3 = [0, 0, 0], NE = 16, NA = 16
    for (let j = 0; j < NE; j++) { const s = Math.sqrt((j + 0.5) / NE), el = Math.asin(s); for (let i = 0; i < NA; i++) { const L = this.radiance(height, sunEl, el, (i + 0.5) / NA * PI, 24); for (let c = 0; c < 3; c++) sky[c] += L[c] * PI / (NE * NA) } }
    return { sun: this.transmittance(height, Math.sin(sunEl)), sky }
  }
}
/** Table row (0 to 1) to elevation in radians and back: half the rows for each side, squared so most sit near the horizon. */
export const tableElevation = (v: number) => { const a = v * 2 - 1; return Math.sign(a) * a * a * PI / 2 }
export const tableRow = (el: number) => 0.5 + 0.5 * Math.sign(el) * Math.sqrt(Math.abs(el) / (PI / 2))
/** Apparent radius of the sun, radians. */
export const SUN_RADIUS = 0.00465
