// Where trees stand. No graphics. Height, cover and kind come from maps; the exact place of each tree is grown from them, so it is invented.
import { HALF, SIZE, type Terrain } from './terrain.ts'
export const KINDS = ['eucalypt', 'paperbark', 'sheoak', 'banksia', 'mangrove', 'pine', 'broadleaf'] as const
/** Crown radius as a share of the tree's height. Estimated for each kind. */
export const SPREAD = [0.27, 0.24, 0.24, 0.42, 0.42, 0.2, 0.38]
export const PLOT = 400, PLOTS = SIZE / PLOT, STRIDE = 8                  // a plot is 400 m square; numbers for each tree: x, y, z, height, turn, kind, chance, spare
const M = 2048, F = 8192, X0 = 5760, FW = F - X0, S = SIZE / F
const mixUp = (a: number, b: number, c: number) => { let h = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 2147483647 ^ 0x5bd1e995) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 16), 1911520717); return ((h ^ (h >>> 14)) >>> 0) / 4294967296 }
export class Forest {
  tall: Uint8Array; cover: Uint8Array; kind: Uint8Array; private fine: Uint8Array; private any = new Uint8Array(PLOTS * PLOTS); private terrain: Terrain
  constructor(raw: Uint8Array, terrain: Terrain) {
    const q = M * M; if (raw.length !== 3 * q + F * FW) throw new Error(`trees: ${raw.length} bytes`)
    this.tall = raw.subarray(0, q); this.cover = raw.subarray(q, 2 * q); this.kind = raw.subarray(2 * q, 3 * q); this.fine = raw.subarray(3 * q); this.terrain = terrain
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) if (this.tall[j * M + i]) this.any[(j >> 4) * PLOTS + (i >> 4)] = 1
  }
  has(i: number, j: number) { return i >= 0 && j >= 0 && i < PLOTS && j < PLOTS && this.any[j * PLOTS + i] === 1 }
  /** Every tree of one plot, x and z from the plot's north-west corner, in shuffled order so that a share of the list is a fair sample. */
  grow(pi: number, pj: number): Float32Array {
    const out: number[] = [], n = PLOT / S, i0 = pi * n, j0 = pj * n
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
      const i = i0 + a, j = j0 + b, c = (j >> 2) * M + (i >> 2); if (!this.tall[c]) continue
      const h = (i >= X0 ? this.fine[j * FW + i - X0] : mixUp(i, j, 1) * 255 < this.cover[c] ? this.tall[c] : 0) / 8; if (h < 2) continue
      const k = this.kind[c] - 1, r = Math.max(SPREAD[k] * h * 0.9, 0.7), want = Math.min(2.3 * S * S / (Math.PI * r * r), 9), count = Math.floor(want + mixUp(i, j, 2))
      for (let t = 0; t < count; t++) {
        const x = (a + mixUp(i, j, 10 + t * 5)) * S, z = (b + mixUp(i, j, 11 + t * 5)) * S, y = this.terrain.survey(pi * PLOT + x - HALF, pj * PLOT + z - HALF)
        if (y < (k === 4 ? -0.6 : 0.9)) continue
        out.push(x, y - 0.1, z, h * (0.72 + 0.3 * mixUp(i, j, 12 + t * 5)), mixUp(i, j, 13 + t * 5) * 6.2832, k, mixUp(i, j, 14 + t * 5), 0)
      }
    }
    const f = new Float32Array(out), m = out.length / STRIDE, tmp = new Float32Array(STRIDE)
    for (let i = m - 1; i > 0; i--) { const j = Math.floor(mixUp(i, pi, pj) * (i + 1)); tmp.set(f.subarray(i * STRIDE, i * STRIDE + STRIDE)); f.copyWithin(i * STRIDE, j * STRIDE, j * STRIDE + STRIDE); f.set(tmp, j * STRIDE) }
    return f
  }
}
