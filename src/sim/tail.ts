// What a small planing boat leaves on the water, laid along the way she really went, so that it bends when she turns and stays where it was made. No graphics: render/traffic.ts draws it.
// The angle and the length of the waves follow Kelvin, and Rabaud and Moisy (2013): the V is about 19 degrees a side when she goes slowly and closes in as she planes, because a short hull cannot make long waves.
// Heights, widths and how long the froth lasts are read by eye off photos of small dinghies under way, so they are estimated.
export const ROWS = 210, ACROSS = 33, UNDER = 6
const G = 9.81, STEP = 0.5, KEEP = ROWS - UNDER - 2
const smooth = (a: number, b: number, v: number) => { const t = Math.min(Math.max((v - a) / (b - a), 0), 1); return t * t * (3 - 2 * t) }
/** Waves of a hull so many metres long at u m/s: wave number, share of her speed the crests move at, how fast each arm spreads sideways (m/s), and half the height of its waves, m. */
export function arms(u: number, long: number): { k: number; ahead: number; out: number; high: number } {
  u = Math.max(u, 0.3); const e = Math.min(u, Math.sqrt(G * long / (2 * Math.PI)) * 1.25), k = G / (e * e * 0.6667), run = Math.sqrt(G / k), ahead = Math.min(run / u, 0.8165), side = Math.sqrt(1 - ahead * ahead)
  return { k, ahead, out: run * 0.5 * side * u / (u - run * 0.5 * ahead), high: 0.05 * long * smooth(0.6, 3.1, u) * (1 - 0.25 * smooth(3.2, 4.8, u)) }
}
export class Tail {
  readonly long: number; readonly beam: number
  /** One for each place she has been, newest first in a ring: x, z, the way she faced (cos, sin), speed through the water, seconds since, metres along her way, push of the motor. */
  private ring = new Float32Array(KEEP * 8); private head = 0; count = 0; private gone = 0; private u = 0; private push = 0; private lx = 0; private lz = 0; private began = false
  /** For drawing: place, across her way (2), then metres off the middle, seconds since her bow passed, metres behind the transom, speed; then which way she faced, push, strength. */
  readonly at = new Float32Array(ROWS * ACROSS * 2); readonly a = new Float32Array(ROWS * ACROSS * 4); readonly b = new Float32Array(ROWS * ACROSS * 4)
  constructor(long: number, beam: number) { this.long = long; this.beam = beam }
  clear() { this.count = 0; this.began = false; this.u = this.push = 0 }
  /** x, z: the middle of her; u: speed through the water; push: 0 to 1; flow: the tide, which carries what she left. */
  run(dt: number, x: number, z: number, heading: number, u: number, push: number, flow: readonly [number, number]) {
    const c = Math.cos(heading), s = Math.sin(heading), tx = x - c * this.long / 2, tz = z - s * this.long / 2; this.u += (Math.max(u, 0) - this.u) * Math.min(dt * 5, 1); this.push += (push - this.push) * Math.min(dt * 4, 1)
    if (this.began && Math.hypot(tx - this.lx, tz - this.lz) > 20) this.clear(); if (!this.began) { this.began = true; this.lx = tx; this.lz = tz; this.gone = 0 }
    const r = this.ring; for (let i = 0; i < this.count; i++) { const o = (this.head + i) % KEEP * 8; r[o] += flow[0] * dt; r[o + 1] += flow[1] * dt; r[o + 5] += dt } this.lx += flow[0] * dt; this.lz += flow[1] * dt
    this.gone = Math.hypot(tx - this.lx, tz - this.lz); if (this.gone < STEP && this.count) return
    this.head = (this.head + KEEP - 1) % KEEP; this.count = Math.min(this.count + 1, KEEP); const o = this.head * 8, along = this.count > 1 ? r[(this.head + 1) % KEEP * 8 + 6] + this.gone : 0
    r[o] = tx; r[o + 1] = tz; r[o + 2] = c; r[o + 3] = s; r[o + 4] = this.u; r[o + 5] = 0; r[o + 6] = along; r[o + 7] = this.push; this.lx = tx; this.lz = tz; this.gone = 0
  }
  /** Lays the strip out round the eye. Returns how many rows it has. */
  lay(x: number, z: number, heading: number, ex: number, ez: number): number {
    if (!this.began || !this.count) return 0; const r = this.ring, c = Math.cos(heading), s = Math.sin(heading), tx = x - c * this.long / 2, tz = z - s * this.long / 2, L = this.long, u = Math.max(this.u, 0.3), total = r[this.head * 8 + 6] + this.gone; let row = 0
    for (let i = 0; i <= UNDER; i++) { const a = -L * (1.1 - 1.1 * i / UNDER); this.row(row++, tx - c * a - ex, tz - s * a - ez, c, s, this.u, Math.max(a + L, 0) / u, a, this.push, 1) }
    for (let i = 0; i < this.count && row < ROWS; i++) { const o = (this.head + i) % KEEP * 8, a = total - r[o + 6]; if (a < 0.15) continue; this.row(row++, r[o] - ex, r[o + 1] - ez, r[o + 2], r[o + 3], r[o + 4], r[o + 5] + L / Math.max(r[o + 4], 0.3), a, r[o + 7], Math.min((this.count - 1 - i) / 24, 1) * smooth(45, 25, r[o + 5])) }
    return row
  }
  private row(n: number, x: number, z: number, c: number, s: number, u: number, t: number, a: number, push: number, on: number) {
    const w = Math.min(this.beam + arms(u, this.long).out * t + 2.6 + t * 0.12, 26); for (let j = 0; j < ACROSS; j++) { const q = j / (ACROSS - 1) * 2 - 1, y = Math.sign(q) * Math.abs(q) ** 1.35 * w, i = n * ACROSS + j; this.at[i * 2] = x - s * y; this.at[i * 2 + 1] = z + c * y; const p = i * 4; this.a[p] = y; this.a[p + 1] = t; this.a[p + 2] = a; this.a[p + 3] = u; this.b[p] = c; this.b[p + 1] = s; this.b[p + 2] = push; this.b[p + 3] = on }
  }
}
