// Sun direction from date, time and place (NOAA low-precision method, good to about 0.01 degrees before refraction).
const R = Math.PI / 180
/** time: milliseconds since 1970, or ISO text in Queensland time (UTC+10, no daylight saving), e.g. "2026-12-28T15:00". */
export function sunDirection(time: string | number, lon: number, lat: number) {
  const jd = (typeof time === 'number' ? time : Date.parse(time + ':00+10:00')) / 86400000 + 2440587.5, T = (jd - 2451545) / 36525
  const L = 280.46646 + T * (36000.76983 + T * 0.0003032), M = (357.52911 + T * (35999.05029 - 0.0001537 * T)) * R
  const C = (1.914602 - T * 0.004817) * Math.sin(M) + 0.019993 * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M)
  const om = (125.04 - 1934.136 * T) * R, lam = (L + C - 0.00569 - 0.00478 * Math.sin(om)) * R
  const eps = (23.439291 - 0.0130042 * T + 0.00256 * Math.cos(om)) * R
  const dec = Math.asin(Math.sin(eps) * Math.sin(lam)), ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam))
  return horizon(ra, dec, jd, lon, lat)
}
/** From a place among the stars (radians) to a direction over the horizon: x east, y up, z south. */
export function horizon(ra: number, dec: number, jd: number, lon: number, lat: number) {
  const gmst = 280.46061837 + 360.98564736629 * (jd - 2451545), H = (gmst + lon) * R - ra, p = lat * R
  const up = Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(H)
  const east = -Math.cos(dec) * Math.sin(H), north = Math.cos(p) * Math.sin(dec) - Math.sin(p) * Math.cos(dec) * Math.cos(H)
  return { x: east, y: up, z: -north, elevation: Math.asin(up) / R, azimuth: (Math.atan2(east, north) / R + 360) % 360 }
}
