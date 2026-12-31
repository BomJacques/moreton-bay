// Rust, worked out once as the game starts: a square of plate 2.2 m across, repeating, at about 2 mm to a dot. No photographs: its pits, scale, runs and shells are invented shapes.
import * as THREE from 'three/webgpu'

export const TILE = 2.2
const N = 1024

/** Smooth noise that meets itself at the edges, p humps to the tile. About -0.7 to 0.7. */
function humps(p: number, q: number, seed: number) {
  const gx = new Float32Array(p * q), gy = new Float32Array(p * q); let s = seed * 7919 + 17
  for (let i = 0; i < p * q; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; const a = s / 4294967296 * 2 * Math.PI; gx[i] = Math.cos(a); gy[i] = Math.sin(a) }
  const f = (t: number) => t * t * t * (t * (t * 6 - 15) + 10), out = new Float32Array(N * N), I = new Int32Array(N), J = new Int32Array(N), X = new Float32Array(N), F = new Float32Array(N)
  for (let x = 0; x < N; x++) { const u = x / N * p; I[x] = Math.floor(u); J[x] = (I[x] + 1) % p; X[x] = u - I[x]; F[x] = f(X[x]) }
  for (let y = 0; y < N; y++) {
    const v = y / N * q, r = Math.floor(v), a = r * p, b = (r + 1) % q * p, Y = v - r, G = f(Y)
    for (let x = 0; x < N; x++) { const i = I[x], j = J[x], u = X[x], w = F[x], t = gx[a + i] * u + gy[a + i] * Y, t1 = gx[a + j] * (u - 1) + gy[a + j] * Y, c = gx[b + i] * u + gy[b + i] * (Y - 1), c1 = gx[b + j] * (u - 1) + gy[b + j] * (Y - 1), m = t + (t1 - t) * w; out[y * N + x] = m + (c + (c1 - c) * w - m) * G }
  }
  return out
}
/** Shells packed side by side, p to the tile: how high each stands here (0 at its rim), and its own chance number. */
function shells(p: number) {
  const px = new Float32Array(p * p), py = new Float32Array(p * p), own = new Float32Array(p * p), bend = humps(128, 128, 31), high = new Float32Array(N * N), id = new Float32Array(N * N); let s = 4242; const r = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < p * p; i++) { px[i] = r(); py[i] = r(); own[i] = r() }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x / N * p + bend[y * N + x] * 0.9 + p) % p, v = (y / N * p + bend[x * N + y] * 0.9 + p) % p, i = Math.floor(u), j = Math.floor(v); let a = 9, b = 9, k = 0
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const c = ((j + dj + p) % p) * p + (i + di + p) % p, dx = i + di + px[c] - u, dy = j + dj + py[c] - v, d = dx * dx + dy * dy; if (d < a) { b = a; a = d; k = c } else if (d < b) b = d }
    high[y * N + x] = Math.min((Math.sqrt(b) - Math.sqrt(a)) * (0.9 + own[k] * 1.3), 1); id[y * N + x] = own[k]
  }
  return { high, id }
}
const map = (d: Uint8Array) => { const t = new THREE.DataTexture(d as Uint8Array<ArrayBuffer>, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t }

/** look: blotches, scale that has lifted, runs down the plate, pits. form: the slope of the rust (r, g), then the shells' height and their own numbers. */
export function rustMaps() {
  const o = [4, 8, 16, 32, 64, 128, 256].map((p, i) => humps(p, p, i + 1)), run = [[24, 2], [64, 4], [160, 8]].map(([p, q], i) => humps(p, q, 20 + i)), { high, id } = shells(84), look = new Uint8Array(N * N * 4), form = new Uint8Array(N * N * 4), tall = new Float32Array(N * N)
  const step = (a: number, b: number, v: number) => { const t = Math.min(Math.max((v - a) / (b - a), 0), 1); return t * t * (3 - 2 * t) }, byte = (v: number) => Math.min(Math.max(v, 0), 1) * 255
  for (let i = 0; i < N * N; i++) {
    const broad = o[0][i] * 0.5 + o[1][i] * 0.5 + o[2][i] * 0.4 + o[3][i] * 0.3 + o[4][i] * 0.22 + o[5][i] * 0.15, scale = step(0.02, 0.1, o[2][i] * 0.6 + o[3][i] * 0.55 + o[4][i] * 0.4 + o[5][i] * 0.25 + o[6][i] * 0.12), pit = step(0.16, 0.42, o[5][i] * 0.8 + o[4][i] * 0.45 - o[1][i] * 0.3), grain = o[6][i], runs = run[0][i] * 0.6 + run[1][i] * 0.6 + run[2][i] * 0.4
    look[i * 4] = byte(0.5 + broad * 0.85); look[i * 4 + 1] = byte(scale * 0.8 + 0.1 + grain * 0.22); look[i * 4 + 2] = byte(0.5 + runs * 0.95); look[i * 4 + 3] = byte(pit + Math.max(-grain, 0) * 0.35)
    tall[i] = scale * 0.0009 - pit * 0.0011 + grain * 0.0012 + o[5][i] * 0.0016 + o[4][i] * 0.0022
  }
  const d = TILE / N * 2; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; form[i * 4] = byte(0.5 + (tall[y * N + (x + 1) % N] - tall[y * N + (x + N - 1) % N]) / d * 0.5); form[i * 4 + 1] = byte(0.5 + (tall[(y + 1) % N * N + x] - tall[(y + N - 1) % N * N + x]) / d * 0.5); form[i * 4 + 2] = high[i] * 255; form[i * 4 + 3] = id[i] * 255 }
  return { look: map(look), form: map(form) }
}
