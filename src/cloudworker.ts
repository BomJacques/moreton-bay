// Makes the lumpy 3D pattern that clouds are carved from, and the tile that says where clouds sit. Once, at the start.
import { cloudTile } from './sim/weather.ts'
export const VN = 96
const n = VN, out = new Uint8Array(n ** 3 * 4), rnd = (i: number, j: number, k: number, s: number) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 2147483647 - 1640531527) + Math.imul(s, 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
/** Bubbles: 1 at scattered middles, falling to 0 between them. Repeats after c cells. */
function bubbles(c: number, s: number): Float32Array {
  const P = new Float32Array(c ** 3 * 3), a = new Float32Array(n ** 3); for (let k = 0, o = 0; k < c; k++) for (let j = 0; j < c; j++) for (let i = 0; i < c; i++) for (let q = 0; q < 3; q++) P[o++] = rnd(i, j, k, s + q * 7)
  for (let k = 0, o = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++, o++) {
    const x = (i + 0.5) / n * c, y = (j + 0.5) / n * c, z = (k + 0.5) / n * c, I = Math.floor(x), J = Math.floor(y), K = Math.floor(z); let m = 9
    for (let r = -1; r < 2; r++) for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const e = (((K + r + c) % c * c + (J + q + c) % c) * c + (I + p + c) % c) * 3, dx = I + p + P[e] - x, dy = J + q + P[e + 1] - y, dz = K + r + P[e + 2] - z, d = dx * dx + dy * dy + dz * dz; if (d < m) m = d }
    a[o] = 1 - Math.min(Math.sqrt(m), 1)
  } return a
}
const A = bubbles(4, 1), B = bubbles(8, 2), C = bubbles(16, 3), D = bubbles(28, 4)
for (let i = 0; i < n ** 3; i++) { out[i * 4] = Math.min(A[i] * 0.62 + B[i] * 0.27 + C[i] * 0.13, 1) * 255; out[i * 4 + 1] = Math.min(B[i] * 0.55 + C[i] * 0.3 + D[i] * 0.18, 1) * 255; out[i * 4 + 2] = C[i] * 255; out[i * 4 + 3] = 255 }
const tile = cloudTile(); (postMessage as (d: unknown, t: Transferable[]) => void)({ bubbles: out, tile }, [out.buffer, tile.buffer])
