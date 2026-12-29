// Longitude/latitude to world metres: x east, z south, y up from mean sea level. MGA zone 56, GRS80.
// Same formulas as tools/area.py. The origin is the middle of the project area.
const f = 1 / 298.257222101, n = f / (2 - f), e = Math.sqrt(f * (2 - f))
const A = (0.9996 * 6378137 / (1 + n)) * (1 + n * n / 4 + n ** 4 / 64)
const al = [n / 2 - 2 * n * n / 3 + 5 * n ** 3 / 16, 13 * n * n / 48 - 3 * n ** 3 / 5, 61 * n ** 3 / 240]
export const ORIGIN = { e: 524000, n: 6991200 }
export function toWorld(lon: number, lat: number): { x: number; z: number } {
  const p = lat * Math.PI / 180, l = (lon - 153) * Math.PI / 180
  const t = Math.sinh(Math.atanh(Math.sin(p)) - e * Math.atanh(e * Math.sin(p)))
  const u = Math.atan2(t, Math.cos(l)), v = Math.atanh(Math.sin(l) / Math.sqrt(1 + t * t))
  let N = u, E = v
  al.forEach((a, i) => {
    const j = 2 * (i + 1)
    N += a * Math.sin(j * u) * Math.cosh(j * v); E += a * Math.cos(j * u) * Math.sinh(j * v)
  })
  return { x: 500000 + A * E - ORIGIN.e, z: ORIGIN.n - (1e7 + A * N) }
}
/** The way back, by a few steps of correction. */
export function toLonLat(x: number, z: number): { lon: number; lat: number } {
  let lon = 153.2427, lat = -27.2; for (let i = 0; i < 4; i++) { const p = toWorld(lon, lat); lon += (x - p.x) / 99100; lat -= (z - p.z) / 110800 } return { lon, lat }
}
/** Earth radius for line of sight, with ordinary bending of light by the air (7/6). */
export const SIGHT_RADIUS = 6371000 * 7 / 6
