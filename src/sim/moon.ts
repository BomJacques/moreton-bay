// The moon and the brightest stars from date, time and place. Moon: the main terms of the lunar theory in Meeus, Astronomical Algorithms, ch. 47 (from memory, checked in tests against his worked example), good to a few hundredths of a degree.
import { horizon, sunDirection } from './sun.ts'
const R = Math.PI / 180
/** Daylight outside the atmosphere, lux: the unit of light everywhere else. */
export const SUN_LUX = 128000
/** Geocentric longitude and latitude in degrees, distance in km, and the tilt of the Earth's axis. */
export function moonPlace(ms: number) {
  const jd = ms / 86400000 + 2440587.5, T = (jd - 2451545) / 36525, a = (p: number, q: number) => (p + q * T) * R
  const D = a(297.8501921, 445267.1114034), M = a(357.5291092, 35999.0502909), m = a(134.9633964, 477198.8675055), F = a(93.272095, 483202.0175233), s = Math.sin, c = Math.cos
  const lon = 218.3164477 + 481267.88123421 * T + 6.288774 * s(m) + 1.274027 * s(2 * D - m) + 0.658314 * s(2 * D) + 0.213618 * s(2 * m) - 0.185116 * s(M) - 0.114332 * s(2 * F) + 0.058793 * s(2 * D - 2 * m) + 0.057066 * s(2 * D - M - m) + 0.053322 * s(2 * D + m) + 0.045758 * s(2 * D - M) - 0.040923 * s(M - m) - 0.03472 * s(D) - 0.030383 * s(M + m)
  const lat = 5.128122 * s(F) + 0.280602 * s(m + F) + 0.277693 * s(m - F) + 0.173237 * s(2 * D - F) + 0.055413 * s(2 * D - m + F) + 0.046271 * s(2 * D - m - F) + 0.032573 * s(2 * D + F)
  const km = 385000.56 - 20905.355 * c(m) - 3699.111 * c(2 * D - m) - 2955.968 * c(2 * D) - 569.925 * c(2 * m) + 246.158 * c(2 * D - 2 * m) - 204.586 * c(2 * D - M) - 170.733 * c(2 * D + m) - 152.138 * c(2 * D - M - m)
  return { lon: ((lon % 360) + 360) % 360, lat, km, eps: (23.439291 - 0.0130042 * T) * R, jd }
}
/** Where the moon stands (x east, y up, z south), the share of its face that is lit, and its light outside the atmosphere with the sun's as 1. */
export function moon(ms: number, lon: number, lat: number) {
  const p = moonPlace(ms), l = p.lon * R, b = p.lat * R, dec = Math.asin(Math.sin(b) * Math.cos(p.eps) + Math.cos(b) * Math.sin(p.eps) * Math.sin(l)), ra = Math.atan2(Math.sin(l) * Math.cos(p.eps) - Math.tan(b) * Math.sin(p.eps), Math.cos(l))
  const h = horizon(ra, dec, p.jd, lon, lat), drop = Math.asin(6371 / p.km * Math.cos(h.elevation * R)), el = h.elevation * R - drop, k = Math.cos(el) / Math.max(Math.cos(h.elevation * R), 1e-6)       // seen from the ground it stands up to a degree lower than from the Earth's centre
  const s = sunDirection(ms, lon, lat), apart = Math.acos(Math.min(Math.max(h.x * s.x + h.y * s.y + h.z * s.z, -1), 1)), phase = Math.atan2(149.6e6 * Math.sin(apart), p.km - 149.6e6 * Math.cos(apart))      // 0 at full moon
  // Brightness against phase: Allen's fit, V = -12.73 + 0.026 |angle| + 4e-9 angle^4 at the mean distance (from memory).
  const deg = Math.abs(phase) / R, V = -12.73 + 0.026 * deg + 4e-9 * deg ** 4, light = 10 ** (-0.4 * (V + 26.74)) * (384400 / p.km) ** 2
  return { x: h.x * k, y: Math.sin(el), z: h.z * k, elevation: el / R, azimuth: h.azimuth, lit: (1 + Math.cos(phase)) / 2, light, km: p.km }
}
/** The night within the next 30 whose moon at 9 pm is fullest, or darkest. */
export function nextMoon(ms: number, full: boolean): number {
  const day = 86400000, first = Math.floor((ms + 36e6) / day) * day - 36e6 + 21 * 3600000; let best = 0, at = first
  for (let i = 0; i < 30; i++) { const t = first + i * day; if (t < ms) continue; const v = moon(t, 153.2, -27.2).lit * (full ? 1 : -1) + 2; if (v > best) { best = v; at = t } } return at
}
/** Reads the packed star catalogue (`tools/build_stars.py`): a direction for each star, fixed among the stars, with its magnitude and warmth (B-V). The slow swing of the Earth's axis is taken for 2027. */
export function readStars(b: ArrayBuffer) {
  const v = new DataView(b), n = b.byteLength / 8, way = new Float32Array(n * 3), mag = new Float32Array(n), warm = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const a0 = v.getUint16(i * 8, true) / 65536 * 360 * R, e0 = v.getInt16(i * 8 + 2, true) / 32767 * 90 * R, y = 27 / 3600 * R, a = a0 + y * (46.1 + 20.04 * Math.sin(a0) * Math.tan(e0)), e = e0 + y * 20.04 * Math.cos(a0)
    way[i * 3] = Math.cos(e) * Math.cos(a); way[i * 3 + 1] = Math.cos(e) * Math.sin(a); way[i * 3 + 2] = Math.sin(e); mag[i] = v.getInt16(i * 8 + 4, true) / 100; warm[i] = v.getInt16(i * 8 + 6, true) / 100
  }
  return { n, way, mag, warm }
}
/** How the whole sky of stars is turned now: where its three axes point, each x east, y up, z south. */
export function skyTurn(ms: number, lon: number, lat: number) {
  const jd = ms / 86400000 + 2440587.5; return [horizon(0, 0, jd, lon, lat), horizon(Math.PI / 2, 0, jd, lon, lat), horizon(0, Math.PI / 2, jd, lon, lat)]
}
/** Light from the sky on level ground with the sun this far below the horizon, clear and moonless, lux. Standard twilight tables, from memory. */
const DUSK: [number, number][] = [[0, 400], [-2, 120], [-4, 24], [-6, 3.4], [-8, 0.45], [-10, 0.055], [-12, 0.0075], [-15, 0.0006], [-18, 0.00003], [-20, 0.000001]]
export function dusk(el: number): number { if (el <= -20) return 0; if (el >= 0) return DUSK[0][1]; const i = DUSK.findIndex(d => d[0] <= el), [a, x] = DUSK[i - 1] ?? DUSK[0], [b, y] = DUSK[i], t = (el - a) / (b - a); return Math.exp(Math.log(x) * (1 - t) + Math.log(y) * t) }
