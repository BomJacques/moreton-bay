// The real seabed and land. No graphics here: the boat and the tests use the same heights as the picture.
export const SIZE = 51200, HALF = SIZE / 2, N = 2049, CELL = SIZE / (N - 1)

function hash(i: number, j: number): number {
  let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}
function noise(x: number, z: number): number {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j
  const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v)
  const p = hash(i, j), q = hash(i + 1, j), r = hash(i, j + 1), s = hash(i + 1, j + 1)
  return (p + (q - p) * a + (r - p) * b + (p - q - r + s) * a * b) * 2 - 1
}
export interface Patch { box: number[]; heights: Uint16Array }
const over = (q: Patch | undefined, x: number, z: number) => q !== undefined && x > q.box[0] && z > q.box[1] && x < q.box[2] && z < q.box[3]
export class Terrain {
  /** Invented small sand waves between the 30 m survey cells. Estimated, never measured. */
  invented = true
  /** Finer ground laid over the survey in one place: Scarborough harbour. box: west, north, east, south, points across, points down. */
  patch?: Patch
  /** The Redcliffe peninsula, every 3 m, round that. */
  town?: Patch
  private raw: Uint16Array
  constructor(raw: Uint16Array) {
    if (raw.length !== N * N) throw new Error(`heights: expected ${N * N} values, got ${raw.length}`)
    this.raw = raw
  }
  /** Surveyed height in metres above mean sea level, smoothly joined (Catmull-Rom). */
  survey(x: number, z: number): number {
    const q = over(this.patch, x, z) ? this.patch : over(this.town, x, z) ? this.town : undefined
    if (q) {
      const [x0, z0, x1, z1, nx, nz] = q.box, u = (x - x0) / (x1 - x0) * (nx - 1), v = (z - z0) / (z1 - z0) * (nz - 1), i = Math.min(Math.floor(u), nx - 2), j = Math.min(Math.floor(v), nz - 2), a = u - i, b = v - j, k = j * nx + i, d = q.heights
      return ((d[k] * (1 - a) + d[k + 1] * a) * (1 - b) + (d[k + nx] * (1 - a) + d[k + nx + 1] * a) * b) / 100 - 100
    }
    const gx = Math.min(Math.max((x + HALF) / CELL, 0), N - 1.0001), gz = Math.min(Math.max((z + HALF) / CELL, 0), N - 1.0001)
    const i = Math.floor(gx), j = Math.floor(gz), u = gx - i, v = gz - j
    const a0 = 0.5 * u * (-1 + u * (2 - u)), a1 = 0.5 * (2 + u * u * (3 * u - 5)), a2 = 0.5 * u * (1 + u * (4 - 3 * u)), a3 = 0.5 * u * u * (u - 1)
    const b0 = 0.5 * v * (-1 + v * (2 - v)), b1 = 0.5 * (2 + v * v * (3 * v - 5)), b2 = 0.5 * v * (1 + v * (4 - 3 * v)), b3 = 0.5 * v * v * (v - 1)
    const i0 = i > 0 ? i - 1 : 0, i2 = i + 1, i3 = i + 2 < N ? i + 2 : N - 1, r = this.raw
    const row = (k: number) => { const o = k * N; return a0 * r[o + i0] + a1 * r[o + i] + a2 * r[o + i2] + a3 * r[o + i3] }
    return (b0 * row(j > 0 ? j - 1 : 0) + b1 * row(j) + b2 * row(j + 1) + b3 * row(j + 2 < N ? j + 2 : N - 1)) / 100 - 100
  }
  height(x: number, z: number): number {
    const h = this.survey(x, z)
    if (!this.invented || h > -0.8) return h
    const k = Math.min((-0.8 - h) / 1.5, 1)
    return h + k * (0.16 * noise(x / 23, z / 9) + 0.07 * noise(x / 7 + 40, z / 3.1))
  }
}
