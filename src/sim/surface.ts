// How a rough water surface reflects on average. Tables are worked out from the exact Fresnel law over a spread of slopes.
export const IOR = 1.34
/** Exact unpolarised Fresnel reflection from air (n = 1.34) or, with inside = true, from water. */
export function fresnel(cos: number, inside = false): number {
  const n = inside ? 1 / IOR : IOR, c = Math.min(Math.max(cos, 0), 1), s2 = (1 - c * c) / (n * n); if (s2 >= 1) return 1
  const t = Math.sqrt(1 - s2), a = (c - n * t) / (c + n * t), b = (n * c - t) / (n * c + t); return (a * a + b * b) / 2
}
export const RF_W = 64, RF_H = 32, RF_MAX = 0.32
/** Column = square root of view cosine, row = slope spread. Red: mean reflection. Green: how far reflected light is lifted above the mirror angle (sine). */
export function roughTable(): Float32Array {
  const out = new Float32Array(RF_W * RF_H * 4), M = 25
  for (let j = 0; j < RF_H; j++) for (let i = 0; i < RF_W; i++) {
    const s = RF_MAX * j / (RF_H - 1), c = Math.max((i / (RF_W - 1)) ** 2, 1e-3), vx = Math.sqrt(1 - c * c); let W = 0, F = 0, up = 0
    for (let a = 0; a < M; a++) for (let b = 0; b < M; b++) {
      const p = (a / (M - 1) - 0.5) * 7, q = (b / (M - 1) - 0.5) * 7, x = -p * s, z = -q * s, l = 1 / Math.sqrt(1 + x * x + z * z), d = (vx * x + c) * l
      if (d <= 0) continue
      const w = Math.exp(-(p * p + q * q) / 2) * d / l, f = fresnel(d), y = 2 * d * l - c; W += w; F += w * f; up += w * f * Math.max(y, 0)
    }
    const o = (j * RF_W + i) * 4; out[o] = F / W; out[o + 1] = up / F - c; out[o + 3] = 1
  }
  return out
}
