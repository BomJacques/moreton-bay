// Works out the light below deck: node tools/bake_cabin.ts
// Rays go out from every 7 cm cell of the rooms. Those that leave by a port hole or the way down bring daylight, those that meet a surface bring what it throws back, three times over. Run again when rooms.ts changes.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { availableParallelism } from 'node:os'
import { buildRooms, LAMPS_BELOW, PORTS, portY, sheerLine } from '../src/render/rooms.ts'
import { STERN, belly, width } from '../src/sim/ketch.ts'
import { nearness } from '../src/render/ketch.ts'
import { GLOW, ROOM, mark } from '../src/render/cabinlight.ts'
const [X, Y, Z] = GLOW.size, CELLS = X * Y * Z, RAYS = 420, PASSES = 4
interface Job { pos: Float32Array; col: Float32Array; box: Float32Array; tree: Int32Array; order: Uint32Array; light: Float32Array; next: Float32Array; good: Uint8Array; /** How far one sees from a cell, on average, m. */ room: Float32Array }
/** A tree of boxes over the triangles. */
function grow(pos: Float32Array) {
  const n = pos.length / 9, mid = new Float32Array(n * 3), order = new Uint32Array(new SharedArrayBuffer(n * 4)), box: number[] = [], tree: number[] = []; for (let i = 0; i < n; i++) { order[i] = i; for (let k = 0; k < 3; k++) mid[i * 3 + k] = (pos[i * 9 + k] + pos[i * 9 + 3 + k] + pos[i * 9 + 6 + k]) / 3 }
  const make = (a: number, b: number): number => {
    const id = tree.length / 2, lo = [9, 9, 9], hi = [-9, -9, -9], ml = [9, 9, 9], mh = [-9, -9, -9]; tree.push(0, 0); for (let i = a; i < b; i++) { const t = order[i]; for (let k = 0; k < 3; k++) { for (let c = 0; c < 9; c += 3) { const v = pos[t * 9 + c + k]; lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v) } ml[k] = Math.min(ml[k], mid[t * 3 + k]); mh[k] = Math.max(mh[k], mid[t * 3 + k]) } } box.push(...lo, ...hi)
    if (b - a <= 4) { tree[id * 2] = -a - 1; tree[id * 2 + 1] = b - a; return id }
    const w = [0, 1, 2].sort((p, q) => (mh[q] - ml[q]) - (mh[p] - ml[p]))[0], part = order.subarray(a, b).slice().sort((p, q) => mid[p * 3 + w] - mid[q * 3 + w]); order.set(part, a); const m = (a + b) >> 1; tree[id * 2] = make(a, m); tree[id * 2 + 1] = make(m, b); return id }
  make(0, n); const B = new Float32Array(new SharedArrayBuffer(box.length * 4)), T = new Int32Array(new SharedArrayBuffer(tree.length * 4)); B.set(box); T.set(tree); return { order, box: B, tree: T }
}
/** Nearest triangle along a ray, or -1. */
let far = 0; const stack = new Int32Array(64)
function hit(j: Job, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, most: number): number {
  const { pos: P, box: B, tree: T, order: O } = j, ix = 1 / dx, iy = 1 / dy, iz = 1 / dz; let top = 0, best = -1; far = most; stack[top++] = 0
  while (top) {
    const n = stack[--top], b = n * 6, ax = (B[b] - ox) * ix, bx = (B[b + 3] - ox) * ix, ay = (B[b + 1] - oy) * iy, by = (B[b + 4] - oy) * iy, az = (B[b + 2] - oz) * iz, bz = (B[b + 5] - oz) * iz, t0 = Math.max(Math.min(ax, bx), Math.min(ay, by), Math.min(az, bz), 0), t1 = Math.min(Math.max(ax, bx), Math.max(ay, by), Math.max(az, bz), far); if (t0 > t1 * 1.000002) continue
    const l = T[n * 2]; if (l >= 0) { stack[top++] = l; stack[top++] = T[n * 2 + 1]; continue }
    for (let i = -l - 1, e = i + T[n * 2 + 1]; i < e; i++) {
      const t = O[i] * 9, ux = P[t + 3] - P[t], uy = P[t + 4] - P[t + 1], uz = P[t + 5] - P[t + 2], vx = P[t + 6] - P[t], vy = P[t + 7] - P[t + 1], vz = P[t + 8] - P[t + 2], px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, det = ux * px + uy * py + uz * pz; if (Math.abs(det) < 1e-12) continue
      const f = 1 / det, sx = ox - P[t], sy = oy - P[t + 1], sz = oz - P[t + 2], u = (sx * px + sy * py + sz * pz) * f; if (u < 0 || u > 1) continue; const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (dx * qx + dy * qy + dz * qz) * f; if (v < 0 || u + v > 1) continue; const d = (vx * qx + vy * qy + vz * qz) * f; if (d > 1e-4 && d < far) { far = d; best = O[i] }
    }
  } return best
}
const PANES = PORTS.map(([s, side]) => ({ x: s + STERN, y: portY(s), z: side * sheerLine(s), side }))
const SPACE = (i: number, axis: number) => GLOW.at[axis] + (i + 0.5) * GLOW.step
/** The light already known at a place, on a surface facing n. */
const got = [0, 0, 0, 0]
function read(j: Job, x: number, y: number, z: number, nx: number, ny: number, nz: number) {
  got.fill(0); const gx = (x - GLOW.at[0]) / GLOW.step - 0.5, gy = (y - GLOW.at[1]) / GLOW.step - 0.5, gz = (z - GLOW.at[2]) / GLOW.step - 0.5, x0 = Math.floor(gx), y0 = Math.floor(gy), z0 = Math.floor(gz), W = [nx * nx, ny * ny, nz * nz], D = [nx > 0 ? 0 : 1, ny > 0 ? 2 : 3, nz > 0 ? 4 : 5]; let sum = 0
  for (let k = 0; k < 8; k++) { const a = x0 + (k & 1), b = y0 + (k >> 1 & 1), c = z0 + (k >> 2); if (a < 0 || b < 0 || c < 0 || a >= X || b >= Y || c >= Z) continue; const i = (c * Y + b) * X + a; if (!j.good[i]) continue; const w = (k & 1 ? gx - x0 : 1 - gx + x0) * (k >> 1 & 1 ? gy - y0 : 1 - gy + y0) * (k >> 2 ? gz - z0 : 1 - gz + z0); sum += w; for (let q = 0; q < 3; q++) for (let s = 0; s < 4; s++) got[s] += w * W[q] * j.light[(i * 6 + D[q]) * 4 + s] } if (sum > 0) for (let s = 0; s < 4; s++) got[s] /= sum
}
function work(j: Job, from: number, to: number, pass: number) {
  let seed = from * 7919 + pass * 104729 + 1; const rnd = () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  for (let i = from; i < to; i++) {
    if (!j.good[i]) continue; const x = SPACE(i % X, 0), y = SPACE(Math.floor(i / X) % Y, 1), z = SPACE(Math.floor(i / X / Y), 2), out = new Float64Array(24)
    // Straight from the lamps, whose shades are 8 cm across.
    for (const [lx, ly, lz, k] of LAMPS_BELOW) for (let s = 0; s < 6; s++) { const dx = lx + STERN + (rnd() - 0.5) * 0.08 - x, dy = ly + (rnd() - 0.5) * 0.03 - y, dz = lz + (rnd() - 0.5) * 0.08 - z, r = Math.hypot(dx, dy, dz); if (r > 5 || r < 1e-3) continue; const a = dx / r, b = dy / r, c = dz / r; if (hit(j, x, y, z, a, b, c, r - 0.03) >= 0) continue; const e = k / Math.max(r * r, 0.03) / 6; out[(a > 0 ? 0 : 1) * 4] += e * Math.abs(a); out[(b > 0 ? 2 : 3) * 4] += e * Math.abs(b); out[(c > 0 ? 4 : 5) * 4] += e * Math.abs(c) }
    // Straight from the sky, through each port hole and down the front stairs: few of the rays below would find such small openings.
    const from = (px: number, py: number, pz: number, nx: number, ny: number, nz: number, area: number, g: number) => { const dx = px - x, dy = py - y, dz = pz - z, r = Math.hypot(dx, dy, dz), a = dx / r, b = dy / r, c = dz / r, cos = a * nx + b * ny + c * nz; if (cos <= 0 || r < 1e-3 || hit(j, x, y, z, a, b, c, r) >= 0) return; const e = area * cos / Math.max(r * r, 0.02); out[(a > 0 ? 0 : 1) * 4 + g] += e * Math.abs(a); out[(b > 0 ? 2 : 3) * 4 + g] += e * Math.abs(b); out[(c > 0 ? 4 : 5) * 4 + g] += e * Math.abs(c) }
    for (const p of PANES) if (Math.abs(p.x - x) < 6) for (let s = 0; s < 4; s++) from(p.x + ((s & 1) + rnd() - 1) * 0.125, p.y + ((s >> 1) + rnd() - 1) * 0.07, p.z + p.side * 0.055, 0, 0, p.side, 0.0088, p.side < 0 ? 1 : 2)
    for (let s = 0; s < 12; s++) { from(-0.54 + (s % 3 + rnd()) * 0.16, 1.52, -0.12 + ((s / 3 | 0) + rnd()) * 0.177, 0, 1, 0, 0.0283, 3); from(-0.56, 0.68 + (s % 3 + rnd()) * 0.28, -0.12 + ((s / 3 | 0) + rnd()) * 0.177, -1, 0, 0, 0.0497, 3) }
    let reach = 0, lost = 0; const spin = rnd() * 6.283; for (let s = 0; s < RAYS; s++) {
      const b = 1 - 2 * (s + rnd()) / RAYS, r = Math.sqrt(Math.max(1 - b * b, 0)), f = s * 2.399963 + spin, a = Math.cos(f) * r, c = Math.sin(f) * r, t = hit(j, x, y, z, a, b, c, 30), w = 4 * Math.PI / RAYS; let L: number[]; if (t < 0) lost++; else reach += Math.min(far, 3)
      {
        if (!pass || t < 0) continue; const P = j.pos, q = t * 9, ux = P[q + 3] - P[q], uy = P[q + 4] - P[q + 1], uz = P[q + 5] - P[q + 2], vx = P[q + 6] - P[q], vy = P[q + 7] - P[q + 1], vz = P[q + 8] - P[q + 2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) * (nx * a + ny * b + nz * c > 0 ? -1 : 1) || 1; nx /= l; ny /= l; nz /= l
        read(j, x + a * far + nx * 0.07, y + b * far + ny * 0.07, z + c * far + nz * 0.07, nx, ny, nz); const k = j.col[t] / Math.PI; L = [got[0] * k, got[1] * k, got[2] * k, got[3] * k] }
      for (let g = 0; g < 4; g++) if (L[g]) { const e = L[g] * w; out[(a > 0 ? 0 : 1) * 4 + g] += e * Math.abs(a); out[(b > 0 ? 2 : 3) * 4 + g] += e * Math.abs(b); out[(c > 0 ? 4 : 5) * 4 + g] += e * Math.abs(c) }
    } j.next.set(out, i * 24); if (!pass) j.room[i] = lost > RAYS * 0.3 && !(x > -0.6 && x < 0 && z > -0.2 && z < 0.65) ? 0 : reach / Math.max(RAYS - lost, 1)
  }
}
if (!isMainThread) { const j = workerData as Job; parentPort!.on('message', ([a, b, pass]: number[]) => { work(j, a, b, pass); parentPort!.postMessage(0) }) } else {
  const t0 = performance.now(), R = buildRooms(), g = R.geometry, P = g.attributes.position.array as Float32Array, F = g.attributes.feel.array, C = g.attributes.paint.array, I = g.index!.array, all = P.slice()
  for (let i = 0; i < all.length / 3; i++) { const k = F[i * 3 + 1]; if (!k) continue; const e = R.parts[k - 1].elements, [x, y, z] = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]; for (let r = 0; r < 3; r++) all[i * 3 + r] = e[r] * x + e[4 + r] * y + e[8 + r] * z + e[12 + r] }
  const share = (n: number) => new Float32Array(new SharedArrayBuffer(n * 4)), n = I.length / 3, pos = share(n * 9), col = share(n); for (let t = 0; t < n; t++) { for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) pos[t * 9 + c * 3 + k] = all[I[t * 3 + c] * 3 + k]; const o = I[t * 3] * 3; col[t] = Math.min(C[o] * 0.4 + C[o + 1] * 0.5 + C[o + 2] * 0.1, 0.85) }
  const near = nearness(all, new Float32Array(all.length / 3 * 4), I, ROOM), good = new Uint8Array(new SharedArrayBuffer(CELLS)); for (let i = 0; i < CELLS; i++) { const x = SPACE(i % X, 0), y = SPACE(Math.floor(i / X) % Y, 1), z = SPACE(Math.floor(i / X / Y), 2); good[i] = +(Math.abs(z) < width(x, y) - 0.02 && y > belly(x) && y < 1.6 && (y < 1.02 || Math.abs(z) < sheerLine(x - STERN))) }
  const tree = grow(pos), j: Job = { pos, col, ...tree, light: share(CELLS * 24), next: share(CELLS * 24), good, room: share(CELLS) }, count = Math.max(Math.min(availableParallelism() - 3, 10), 1), men = Array.from({ length: count }, () => new Worker(new URL(import.meta.url), { workerData: j })); console.log(`${n} triangles, ${good.reduce((a, b) => a + b, 0)} cells, ${count} workers`)
  for (let pass = 0; pass < PASSES; pass++) { let at = 0; const STEP = 700; await Promise.all(men.map(m => new Promise<void>(done => { const more = () => { if (at >= CELLS) { m.off('message', more); done(); return } const a = at; at += STEP; m.postMessage([a, Math.min(at, CELLS), pass]) }; m.on('message', more); more() }))); if (!pass) for (let i = 0; i < CELLS; i++) if (j.room[i] < 0.05) good[i] = 0        // behind a lining, or outside: no light to be had there
    j.light.set(j.next); console.log(`pass ${pass + 1}: ${((performance.now() - t0) / 1000).toFixed(0)} s`) } for (const m of men) void m.terminate()
  // Cells behind the linings take the light of their neighbours, so that none of the dark leaks through.
  const L = j.light, ok = good.slice()
  // So do cells inside benches and cupboards, whose dark would otherwise show as a black halo on what stands in front.
  { const all = new Float32Array(CELLS); for (let i = 0; i < CELLS; i++) if (good[i]) for (let k = 0; k < 24; k++) all[i] += L[i * 24 + k] * (k % 4 ? 3 : 1); let n = 0; for (let i = 0; i < CELLS; i++) { if (!good[i] || j.room[i] > 0.32) continue; const x = i % X, y = Math.floor(i / X) % Y, z = Math.floor(i / X / Y); let m = 0; for (let e = -1; e <= 1; e++) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const p = x + a, q = y + b, s = z + e; if (p >= 0 && q >= 0 && s >= 0 && p < X && q < Y && s < Z) m = Math.max(m, all[(s * Y + q) * X + p]) } if (all[i] < m * 0.14) { ok[i] = 0; n++ } } console.log(`${n} dark cells inside the joinery`) }
  for (let r = 0; r < 4; r++) { const was = ok.slice(); for (let i = 0; i < CELLS; i++) { if (was[i]) continue; const x = i % X, y = Math.floor(i / X) % Y, z = Math.floor(i / X / Y); let c = 0; const s = new Float64Array(24); for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const a = x + dx, b = y + dy, e = z + dz; if (a < 0 || b < 0 || e < 0 || a >= X || b >= Y || e >= Z) continue; const q = (e * Y + b) * X + a; if (!was[q]) continue; c++; for (let k = 0; k < 24; k++) s[k] += L[q * 24 + k] } if (c) { ok[i] = 1; for (let k = 0; k < 24; k++) L[i * 24 + k] = s[k] / c } } }
  // Evened out between cells that see each other, which takes the grain of the chance rays away and lets no light through a wall.
  { const jump = [1, X, X * Y], open = jump.map(() => new Uint8Array(CELLS)); for (let i = 0; i < CELLS; i++) if (ok[i]) { const x = SPACE(i % X, 0), y = SPACE(Math.floor(i / X) % Y, 1), z = SPACE(Math.floor(i / X / Y), 2), at = [i % X, Math.floor(i / X) % Y, Math.floor(i / X / Y)]; for (let k = 0; k < 3; k++) if (at[k] + 1 < GLOW.size[k] && ok[i + jump[k]] && hit(j, x, y, z, +(k === 0) || 1e-7, +(k === 1) || 1e-7, +(k === 2) || 1e-7, GLOW.step) < 0) open[k][i] = 1 }
    for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) { const was = L.slice(), d = jump[k]; for (let i = 0; i < CELLS; i++) { if (!ok[i]) continue; const a = open[k][i], b = i >= d ? open[k][i - d] : 0; if (a || b) for (let q = 0; q < 24; q++) { const v = was[i * 24 + q]; L[i * 24 + q] = v + (a ? (was[(i + d) * 24 + q] - v) * 0.25 : 0) + (b ? (was[(i - d) * 24 + q] - v) * 0.25 : 0) } } } }
  const most = [0, 1, 2, 3].map(s => { const v: number[] = []; for (let i = s; i < L.length; i += 4) if (L[i] > 0) v.push(L[i]); v.sort((a, b) => a - b); return v[Math.floor(v.length * 0.9995)] }), bytes = new Uint8Array(20 + CELLS * 24 + near.length), head = new DataView(bytes.buffer); head.setUint32(0, mark(P), true); most.forEach((v, i) => head.setFloat32(4 + i * 4, v, true))
  for (let z = 0; z < Z; z++) for (let d = 0; d < 6; d++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) for (let s = 0; s < 4; s++) bytes[20 + ((((z * 6 + d) * Y + y) * X) + x) * 4 + s] = Math.round(Math.sqrt(Math.min(L[(((z * Y + y) * X + x) * 6 + d) * 4 + s] / most[s], 1)) * 255)
  bytes.set(near, 20 + CELLS * 24); const zip = gzipSync(bytes, { level: 9 }); writeFileSync('public/data/cabin.dat', zip); console.log(`greatest ${most.map(v => v.toFixed(3)).join(', ')}; ${(zip.length / 1e6).toFixed(2)} MB; ${((performance.now() - t0) / 1000).toFixed(0)} s`)
}
