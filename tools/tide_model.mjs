// Tidal currents for the whole of Moreton Bay: depth-averaged shallow water on the real sea floor, pushed by a twice-a-day tide at the ocean edge. Runs offline.
// node tools/tide_model.mjs [coarsen=1] [amplitude=0.7] [bed roughness=0.022]   writes data/work/tide_N.f32: for each cell level, east and south flow, each as cos and sin parts, then mean flow (8 numbers)
import { readFileSync, writeFileSync } from 'node:fs'
const [q = 1, A0 = 0.7, MAN = 0.022] = process.argv.slice(2).map(Number), g = 9.81, W = 2 * Math.PI / 44714.16, F = 2 * 7.2921e-5 * Math.sin(-27.35 * Math.PI / 180), CAP = 60, WET = 0.08
const J = JSON.parse(readFileSync('data/work/bay200.json', 'utf8')), b0 = readFileSync('data/work/bay200.f32'), full = new Float32Array(b0.buffer.slice(b0.byteOffset, b0.byteOffset + b0.length)), nx = Math.floor(J.nx / q), ny = Math.floor(J.ny / q), dx = J.s * q, n = nx * ny
const bed = new Float32Array(n); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let s = 0; for (let b = 0; b < q; b++) for (let a = 0; a < q; a++) s += Math.max(full[(j * q + b) * J.nx + i * q + a], -CAP); bed[j * nx + i] = s / q / q }
// Only water joined to the ocean takes part; the east and north edges are open sea, and the south edge where it is deep.
const open = new Uint8Array(n); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if ((i === nx - 1 || (j === 0 || j === ny - 1)) && bed[j * nx + i] < -12) open[j * nx + i] = 1
const land = new Uint8Array(n); for (let c = 0; c < n; c++) land[c] = bed[c] > 1.6 ? 1 : 0
const h = new Float32Array(n), u = new Float32Array(n), v = new Float32Array(n), u2 = new Float32Array(n), v2 = new Float32Array(n), fx = new Float32Array(n), fy = new Float32Array(n), acc = new Float64Array(n * 8)
for (let c = 0; c < n; c++) h[c] = Math.max(0, bed[c])
const dt = 0.62 * dx / Math.sqrt(g * (CAP + 2)) / Math.SQRT2 * 1.4, T = 2 * Math.PI / W, per = Math.ceil(T / dt), step = T / per, SPIN = 2.5, total = Math.ceil(per * (SPIN + 1)), M2 = MAN * MAN
console.log(`${nx} x ${ny}, step ${step.toFixed(2)} s, ${total} steps`); const t0 = Date.now()
for (let k = 0; k < total; k++) {
  const t = k * step, level = A0 * Math.cos(W * t) * Math.min(t / (T * 0.5), 1)
  for (let j = 1; j < ny - 1; j++) for (let c = j * nx + 1, e = j * nx + nx - 1; c < e; c++) {
    // East face, then south face. Depth at a face is measured from the higher bed to the higher water, so banks cover and dry.
    const r = c + 1, d = c + nx, hc = h[c]
    let dep = Math.max(hc, h[r]) - Math.max(bed[c], bed[r])
    if (dep > WET && !(land[c] | land[r])) { const U = u[c], V = 0.25 * (v[c] + v[r] + v[c - nx] + v[r - nx]), ax = U > 0 ? U - u[c - 1] : u[r] - U, ay = V > 0 ? U - u[c - nx] : u[c + nx] - U, s = Math.sqrt(U * U + V * V); u2[c] = (U + step * (-g * (h[r] - hc) / dx - F * V - (U * ax + V * ay) / dx)) / (1 + step * g * M2 * s / (dep * Math.cbrt(dep))) } else u2[c] = 0
    dep = Math.max(hc, h[d]) - Math.max(bed[c], bed[d])
    if (dep > WET && !(land[c] | land[d])) { const V = v[c], U = 0.25 * (u[c] + u[d] + u[c - 1] + u[d - 1]), ay = V > 0 ? V - v[c - nx] : v[d] - V, ax = U > 0 ? V - v[c - 1] : v[r] - V, s = Math.sqrt(U * U + V * V); v2[c] = (V + step * (-g * (h[d] - hc) / dx + F * U - (U * ax + V * ay) / dx)) / (1 + step * g * M2 * s / (dep * Math.cbrt(dep))) } else v2[c] = 0
  }
  u.set(u2); v.set(v2)
  for (let j = 0; j < ny - 1; j++) for (let c = j * nx, e = c + nx - 1; c < e; c++) { const r = c + 1, d = c + nx; fx[c] = u[c] ? u[c] * Math.max(Math.max(h[c], h[r]) - Math.max(bed[c], bed[r]), 0) : 0; fy[c] = v[c] ? v[c] * Math.max(Math.max(h[c], h[d]) - Math.max(bed[c], bed[d]), 0) : 0 }
  const m = step / dx
  for (let j = 1; j < ny - 1; j++) for (let c = j * nx + 1, e = j * nx + nx - 1; c < e; c++) if (open[c]) h[c] = level; else if (!land[c]) { h[c] -= m * (fx[c] - fx[c - 1] + fy[c] - fy[c - nx]); if (h[c] < bed[c]) h[c] = bed[c] }
  for (let c = 0; c < n; c++) if (open[c]) h[c] = level
  for (let i = 0; i < nx; i++) { if (open[i]) { v[i] = v[i + nx] } const s = (ny - 1) * nx + i; if (open[s]) v[s - nx] = v[s - 2 * nx] } for (let j = 0; j < ny; j++) { const s = j * nx + nx - 1; if (open[s]) u[s - 1] = u[s - 2] }
  if (t >= T * SPIN) { const w = 2 / per, c0 = Math.cos(W * t) * w, s0 = Math.sin(W * t) * w; for (let c = nx + 1; c < n; c++) { const U = 0.5 * (u[c] + u[c - 1]), V = 0.5 * (v[c] + v[c - nx]), o = c * 8; acc[o] += h[c] * c0; acc[o + 1] += h[c] * s0; acc[o + 2] += U * c0; acc[o + 3] += U * s0; acc[o + 4] += V * c0; acc[o + 5] += V * s0; acc[o + 6] += U / per; acc[o + 7] += V / per } }
  if (k % Math.ceil(total / 5) === 0) { let top = 0; for (let c = 0; c < n; c++) top = Math.max(top, Math.abs(u[c]), Math.abs(v[c])); console.log(`${(k / per).toFixed(2)} tides, fastest ${top.toFixed(2)} m/s, ${((Date.now() - t0) / 1000).toFixed(0)} s`); if (!(top < 20)) { console.log('unstable'); process.exit(1) } }
}
writeFileSync(`data/work/tide_${q}.f32`, Buffer.from(new Float32Array(acc).buffer)); writeFileSync(`data/work/tide_${q}.json`, JSON.stringify({ nx, ny, s: dx, e0: J.e0, n1: J.n1 }))
// Against the official tide tables: range and time compared with Brisbane Bar.
const { toWorld, ORIGIN } = await import('../src/sim/geo.ts'), cell = (lon, lat) => { const p = toWorld(lon, lat); return Math.floor((J.n1 - (ORIGIN.n - p.z)) / dx) * nx + Math.floor((p.x + ORIGIN.e - J.e0) / dx) }
const wet = c => { let best = c, d = 1e9; for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) { const e = c + b * nx + a; if (bed[e] < -3 && a * a + b * b < d) { d = a * a + b * b; best = e } } return best }
const at = (lon, lat) => { const o = wet(cell(lon, lat)) * 8; return { a: Math.hypot(acc[o], acc[o + 1]), p: Math.atan2(acc[o + 1], acc[o]) } }, bar = at(153.167, -27.367); console.log(`Brisbane Bar ${bar.a.toFixed(3)} m, ocean ${A0}`)
for (const [name, lon, lat, r, m] of [['Redcliffe', 153.125, -27.25, 0.956, 0], ['Tangalooma', 153.363, -27.18, 0.9, -25], ['East Channel', 153.33, -27.23, 0.95, -25], ['Dunwich', 153.39, -27.5, null, null]]) { const x = at(lon, lat); let d = x.p - bar.p; d = Math.atan2(Math.sin(d), Math.cos(d)); console.log(`${name}: range ${(x.a / bar.a).toFixed(3)} (tables ${r}), time ${(d / W / 60).toFixed(0)} min (tables ${m})`) }
const fast = (lon0, lon1, lat0, lat1) => { const s = []; for (let y = lat0; y < lat1; y += 0.002) for (let x = lon0; x < lon1; x += 0.002) { const c = cell(x, y), o = c * 8; if (bed[c] < -4) s.push(Math.hypot(Math.hypot(acc[o + 2], acc[o + 3]), Math.hypot(acc[o + 4], acc[o + 5])) * 0.9 / bar.a) } s.sort((a, b) => a - b); return `median ${s[s.length >> 1].toFixed(2)}, 95% ${s[Math.floor(s.length * 0.95)].toFixed(2)}` }
console.log('spring speed, m/s. East Channel and Middle Banks', fast(153.29, 153.36, -27.27, -27.19), '(measured 0.8-1.0 peak); northern banks', fast(153.2, 153.35, -27.12, -27.02), '(0.5-1.0)')
