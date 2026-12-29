// The wave patches worked out on the processor: used by the tests, and in the picture when there are no compute shaders.
import { omega, waveIndex, type Band } from './spectrum.ts'
/** In-place inverse transform of n x n complex values (no scaling). */
export function inverse2D(re: Float32Array, im: Float32Array, n: number) {
  const line = (o: number, s: number) => {
    for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { const p = o + i * s, q = o + j * s; let t = re[p]; re[p] = re[q]; re[q] = t; t = im[p]; im[p] = im[q]; im[q] = t } }
    for (let len = 2; len <= n; len <<= 1) {
      const h = len >> 1, a = 2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a)
      let cr = 1, ci = 0
      for (let k = 0; k < h; k++) {
        for (let i = k; i < n; i += len) { const p = o + i * s, q = p + h * s, xr = re[q] * cr - im[q] * ci, xi = re[q] * ci + im[q] * cr; re[q] = re[p] - xr; im[q] = im[p] - xi; re[p] += xr; im[p] += xi }
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t
      }
    }
  }
  for (let j = 0; j < n; j++) line(j * n, 1)
  for (let i = 0; i < n; i++) line(i, n)
}
const work = new Map<number, Float32Array[]>()
/** Fills two RGBA patches: (move x, height, move z, move x by z) and (slope x, slope z, squeeze x, squeeze z). */
export function wavePatch(seeds: Float32Array, band: Band, index: number, n: number, depth: number, time: number, moves: Float32Array, slopes: Float32Array) {
  let w = work.get(n); if (!w) work.set(n, w = Array.from({ length: 8 }, () => new Float32Array(n * n)))
  const dk = 2 * Math.PI / band.L, o = index * n * n * 4
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const p = j * n + i, q = o + p * 4, kx = waveIndex(i, n) * dk, kz = waveIndex(j, n) * dk, k = Math.max(Math.hypot(kx, kz), 1e-6), a = omega(k, depth) * time, c = Math.cos(a), s = Math.sin(a)
    const x = seeds[q], y = seeds[q + 1], X = seeds[q + 2], Y = seeds[q + 3], hr = x * c + y * s + X * c - Y * s, hi = y * c - x * s + Y * c + X * s
    const ux = kx / k, uz = kz / k
    // Each pair packs two real fields as (A + iB). i*h = (-hi, hr).
    w[0][p] = hr - ux * hr; w[1][p] = hi - ux * hi                                        // height + i * (i ux h)
    const t = kx * kz / k; w[2][p] = -uz * hi + t * hi; w[3][p] = uz * hr - t * hr          // i uz h + i * (-t h)
    w[4][p] = -kx * hi - kz * hr; w[5][p] = kx * hr - kz * hi                              // i kx h + i * (i kz h)
    const a1 = kx * kx / k, b1 = kz * kz / k; w[6][p] = -a1 * hr + b1 * hi; w[7][p] = -a1 * hi - b1 * hr
  }
  for (let f = 0; f < 4; f++) inverse2D(w[f * 2], w[f * 2 + 1], n)
  for (let p = 0; p < n * n; p++) { const q = p * 4; moves[q] = w[1][p]; moves[q + 1] = w[0][p]; moves[q + 2] = w[2][p]; moves[q + 3] = w[3][p]; slopes[q] = w[4][p]; slopes[q + 1] = w[5][p]; slopes[q + 2] = w[6][p]; slopes[q + 3] = w[7][p] }
}
