import test from 'node:test'
import assert from 'node:assert/strict'
import { crossing } from '../src/sim/weather.ts'
import { messy, Spectrum, SEAS, BANDS, SMALL_BANDS, seedWaves, omega, wavenumber, coxMunk, fineSlopes, lostSlopes, strongest, mixAt, type Sea } from '../src/sim/spectrum.ts'
import { wavePatch } from '../src/sim/fft.ts'
import { fresnel, roughTable, RF_W, RF_H } from '../src/sim/surface.ts'
const still = { height: 0, period: 9, from: 0 }, make = (wind: number, fetch = 15000): Sea => ({ name: '', wind, from: 50, fetch, depth: 12, swell: still })
const height = (s: Sea) => 4 * Math.sqrt(new Spectrum(s).moments().height), period = (s: Sea) => 2 * Math.PI / new Spectrum(s).peak
test('waves against the Redcliffe buoy, 2000 to 2010', () => {
  // Buoy median 0.33 m at 2.9 s; heights of 0.75 to 1.0 m come with 3.8 s.
  const rows = [4, 6, 8, 10, 12, 14].map(u => ({ u, h: height(make(u)), t: period(make(u)) }))
  for (const r of rows) console.log(`wind ${r.u} m/s: ${r.h.toFixed(2)} m, ${r.t.toFixed(1)} s`)
  const near = (h: number) => rows.reduce((a, b) => Math.abs(b.h - h) < Math.abs(a.h - h) ? b : a)
  assert.ok(Math.abs(near(0.33).t - 2.9) < 0.45); assert.ok(Math.abs(near(0.87).t - 3.8) < 0.6)
})
test('dispersion: deep, shallow and ripple limits', () => {
  assert.ok(Math.abs(omega(1, 1000) ** 2 / 9.81 - 1) < 1e-4); assert.ok(Math.abs(omega(0.01, 2) / 0.01 - Math.sqrt(9.81 * 2)) < 0.01)
  let slow = 9; for (let k = 50; k < 1500; k += 5) slow = Math.min(slow, omega(k, 10) / k); assert.ok(Math.abs(slow - 0.231) < 0.003, `${slow}`)
  assert.ok(Math.abs(omega(wavenumber(2, 5), 5) - 2) < 0.002)
})
test('total slope follows Cox and Munk', () => {
  for (const s of SEAS) { const sp = new Spectrum(s), m = sp.moments(1e-3, 400), f = fineSlopes(sp, BANDS), want = coxMunk(s.wind), total = m.slopeX + m.slopeZ + f[0] + f[1]; console.log(s.name, `Hs ${height(s).toFixed(2)} Tp ${period(s).toFixed(1)} slopes ${(m.slopeX + m.slopeZ).toFixed(4)} + ${(f[0] + f[1]).toFixed(4)} measured law ${(want[0] + want[1]).toFixed(4)}`); assert.ok(Math.abs(total / (want[0] + want[1]) - 1) < 0.2, `${s.name} ${total}`) }
})
test('moving patches carry the intended height and slope', () => {
  for (const [bands, n] of [[BANDS, 256], [SMALL_BANDS, 64]] as const) {
    const sp = new Spectrum(SEAS[1]), seeds = seedWaves(sp, bands, n), a = new Float32Array(n * n * 4), b = a.slice(); let h = 0, s = 0
    bands.forEach((band, c) => { wavePatch(seeds, band, c, n, 12, 3, a, b); for (let p = 0; p < n * n; p++) { h += a[p * 4 + 1] ** 2 / n / n; s += (b[p * 4] ** 2 + b[p * 4 + 1] ** 2) / n / n } })
    const m = sp.moments(1e-3, bands[3].k1); console.log(n, `Hs ${(4 * Math.sqrt(h)).toFixed(3)} want ${(4 * Math.sqrt(m.height)).toFixed(3)}, slope ${s.toFixed(4)} want ${(m.slopeX + m.slopeZ).toFixed(4)}`)
    assert.ok(Math.abs(Math.sqrt(h / m.height) - 1) < 0.15 && Math.abs(s / (m.slopeX + m.slopeZ) - 1) < 0.12)
  }
})
test('one wave: slope, squeeze and direction of travel are right', () => {
  const n = 64, L = 64, seeds = new Float32Array(n * n * 4), i = 4, k = 2 * Math.PI / L * i; seeds[i * 4] = 0.25; const m = (n - i) * 4; seeds[m + 2] = 0.25
  const run = (t: number) => { const a = new Float32Array(n * n * 4), b = a.slice(); wavePatch(seeds, { L, k0: 0, k1: 9 }, 0, n, 100, t, a, b); return [a, b] }
  const t = 0.7, [a, b] = run(t), w = omega(k, 100)
  for (const x of [0, 3, 10]) { const ph = k * x - w * t; for (const [got, want] of [[a[x * 4 + 1], 0.5 * Math.cos(ph)], [a[x * 4], -0.5 * Math.sin(ph)], [b[x * 4], -0.5 * k * Math.sin(ph)], [b[x * 4 + 2], -0.5 * k * Math.cos(ph)], [b[x * 4 + 1], 0]]) assert.ok(Math.abs(got - want) < 1e-5, `${x} ${got} ${want}`) }
})
test('averaging down loses all slope in the end and none at first', () => { const sp = new Spectrum(SEAS[1]), l = lostSlopes(sp, BANDS, 256, 9); assert.equal(l[0], 0); let t = 0; for (let c = 0; c < 8; c++) t += l[8 * 8 + c]; const m = sp.moments(1e-3, 400); assert.ok(Math.abs(t / (m.slopeX + m.slopeZ) - 1) < 0.12, `${t}`) })
test('reflection: exact at straight down, full at the edge, softened by roughness', () => {
  assert.ok(Math.abs(fresnel(1) - (0.34 / 2.34) ** 2) < 1e-9); assert.ok(fresnel(0) > 0.999); assert.equal(fresnel(0.5, true), 1)
  const t = roughTable(), at = (i: number, j: number) => t[(j * RF_W + i) * 4]; assert.ok(Math.abs(at(RF_W - 1, 0) - fresnel(1)) < 1e-4); assert.ok(at(8, RF_H - 1) < at(8, 0) * 0.6)
})

test('the strongest single waves give the surface at a point', () => {
  // Each patch is compared on its own grid, so nothing is rounded to a neighbouring point.
  const s = new Spectrum(SEAS[1]), n = 256, seeds = seedWaves(s, BANDS, n, 1), top = strongest(seeds, BANDS, n, 12), t = 7
  let e = 0, v = 0, ex = 0, vx = 0
  for (const c of [0, 1]) {
    const a = new Float32Array(n * n * 4), b = a.slice(), L = BANDS[c].L, own = top.filter(w => (Math.hypot(w[0], w[1]) < BANDS[0].k1) === (c === 0)); wavePatch(seeds, BANDS[c], c, n, 12, t, a, b); let m = 0, E = 0, V = 0, EX = 0, VX = 0
    for (let i = 0; i < n; i += 7) for (let j = 0; j < n; j += 7) {
      let h = 0, dx = 0; for (const [kx, kz, w, amp, f, ux] of own) { const p = (kx * i + kz * j) * L / n - w * t + f; h += amp * Math.cos(p); dx -= ux * amp * Math.sin(p) }
      const o = (j * n + i) * 4; E += (h - a[o + 1]) ** 2; V += a[o + 1] ** 2; EX += (dx - a[o]) ** 2; VX += a[o] ** 2; m++
    }
    console.log(`patch ${L} m: ${own.length} waves, typical error ${(Math.sqrt(E / m) * 100).toFixed(1)} cm in ${(Math.sqrt(V / m) * 100).toFixed(1)} cm`); e += E / m; v += V / m; ex += EX / m; vx += VX / m
  }
  assert.ok(e / v < 0.05, `${e / v}`); assert.ok(ex / vx < 0.05, `${ex / vx}`)
})

test('the sea does not repeat: neighbouring copies of a wave patch are unlike each other', () => {
  const L = BANDS[0].L; let worst = 0
  for (let i = -4; i <= 4; i++) for (let j = 0; j <= 4; j++) { if (!i && !j) continue; let s = 0; const n = 6000; for (let q = 0; q < n; q++) { const x = (q * 0.7548776662 % 1) * 51200, z = (q * 0.5698402909 % 1) * 51200; s += Math.cos(mixAt(x, z, L) - mixAt(x + i * L, z + j * L, L)) } worst = Math.max(worst, Math.abs(s / n)) }
  console.log(`likeness of repeats: ${(worst * 100).toFixed(0)}% at most, was 100%`); assert.ok(worst < 0.2)
})
test('a hard wind makes a mess: short waves twice as steep, the same height; a light air changes nothing', () => {
  const at = (wind: number, chop?: { height: number; period: number }): Sea => ({ ...make(wind), chop }), s = new Spectrum(at(12.9, { height: 1.15, period: 4.28 })), m = s.moments(1.1, 6.9), slope = m.slopeX + m.slopeZ
  assert.ok(slope > 0.025 && slope < 0.04, `${slope}`); assert.ok(Math.abs(4 * Math.sqrt(s.moments().height) - 1.15) < 0.06); assert.equal(messy(3, 3), 1); assert.ok(messy(3, 12) > 2)
})
test('the sea of an earlier wind runs on across the new one and dies away', () => {
  const turned = (h: number) => h < 12 ? { wind: 9, from: 40 } : { wind: 11, from: 180 }, a = crossing(turned, 13, 180)!, b = crossing(turned, 17, 180)!; assert.ok(a.from === 40 && a.left > 0.4 && b.left < a.left); assert.equal(crossing(() => ({ wind: 9, from: 180 }), 13, 180), null)
  const sea: Sea = { ...make(11), from: 180, chop: { height: 0.8, period: 3.7 } }, h = (s: Sea) => 4 * Math.sqrt(new Spectrum(s).moments().height); assert.ok(Math.abs(h({ ...sea, cross: { height: 0.5, period: 3.5, from: 40 } }) - Math.hypot(0.8, 0.5)) < 0.06)
})
