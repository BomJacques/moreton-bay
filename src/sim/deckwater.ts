// Water on her decks. A coarse grid of the deck holds how deep it lies; gravity in her own tilted, accelerating frame moves it between cells through short pipes (a known way to run shallow water cheaply), the bulwark holds it in, and it leaves by the slots and ovals cut through the bulwark, or over the top.
// Simulated: where it runs and how fast it drains. Estimated: how much comes aboard, the drag of the deck, how well a slot flows (0.6 of the ideal).
import { BACK, BOW, BULWARK, DRAIN, DRAINS, FRONT, STERN, breadth, cabinHalf, deckAt, edge, sheer } from './ketch.ts'
export const DX = 0.17, DZ = 0.13, NX = 78, NZ = 32, X0 = STERN, Z0 = -NZ * DZ / 2
const G = 9.81
export class DeckWater {
  /** Metres of water on each cell, froth 0 to 1, height of the deck there (NaN off the deck). */
  deep = new Float32Array(NX * NZ); froth = new Float32Array(NX * NZ); floor = new Float32Array(NX * NZ).fill(NaN); private fx = new Float32Array(NX * NZ); private fz = new Float32Array(NX * NZ); private give = new Float32Array(NX * NZ); private rim: { i: number; x: number; side: number; long: number }[] = []
  /** Each hole: its place, and litres a second leaving by it now. */ holes: { x: number; side: number; area: number; cell: number; flow: number }[] = []
  /** Cubic metres aboard. */ volume = 0; private u = 0; private v = 0; private ax = 0; private az = 0
  /** Which way the water runs on the whole, metres moved so far, for the froth's pattern. */ run = [0, 0]
  constructor() {
    for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) { const x = X0 + (i + 0.5) * DX, z = Z0 + (j + 0.5) * DZ; if (x > BOW - 0.35 || Math.abs(z) > edge(x) - 0.02 || x < FRONT + 0.25 && x > BACK && Math.abs(z) < cabinHalf(Math.min(x, FRONT))) continue; this.floor[i * NZ + j] = deckAt(x, z) }
    for (let i = 0; i < NX; i++) for (const side of [-1, 1]) for (let j = side < 0 ? 0 : NZ - 1; j >= 0 && j < NZ; j -= side) if (this.floor[i * NZ + j] === this.floor[i * NZ + j]) { this.rim.push({ i: i * NZ + j, x: X0 + (i + 0.5) * DX, side, long: DX }); break }
    for (const [a, b, oval] of DRAINS) for (const side of [-1, 1]) { const x = (a + b) / 2, r = this.rim.reduce((m, q) => q.side === side && Math.abs(q.x - x) < Math.abs(m.x - x) || m.side !== side ? q : m); this.holes.push({ x, side, area: (b - a) * DRAIN * (oval ? 0.785 : 1), cell: r.i, flow: 0 }) }
  }
  clear() { this.deep.fill(0); this.froth.fill(0); this.fx.fill(0); this.fz.fill(0); this.volume = 0; for (const h of this.holes) h.flow = 0 }
  /** Tips cubic metres of water on to the deck about x, z over a round patch. */
  pour(x: number, z: number, r: number, much: number, froth = 1) { let n = 0; const all: number[] = []; for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) { const k = i * NZ + j; if (this.floor[k] === this.floor[k] && Math.hypot(X0 + (i + 0.5) * DX - x, Z0 + (j + 0.5) * DZ - z) < r) { n++; all.push(k) } } for (const k of all) { this.deep[k] += much / n / (DX * DZ); this.froth[k] = Math.max(this.froth[k], froth) } }
  /** One frame. b: how she lies and moves. rain: mm an hour. */
  step(b: { pitch: number; roll: number; u: number; v: number; sit: number[]; plunge: number; struck: number }, dt: number, rain = 0) {
    if (dt <= 0) return; const q = Math.min(dt / 0.15, 1), sway = (v: number) => Math.min(Math.max(v, -3), 3); this.ax += (sway((b.u - this.u) / dt) - this.ax) * q; this.az += (sway((b.v - this.v) / dt) - this.az) * q; this.u = b.u; this.v = b.v
    // What comes aboard: the sea standing above her gunwale, a crest that breaks on her side, and a little of what her bow throws up as she drives in.
    for (const r of this.rim) { const over = b.sit[0] + b.sit[1] * r.x + b.sit[2] * r.side * breadth(r.x) - sheer(r.x) - 0.02, crest = b.struck > 0.02 && r.side === (Math.sign(b.sit[2]) || 1) && Math.abs(r.x) < 4 ? b.struck * 0.05 : 0; if (over > 0 || crest) { const m = (Math.min(1.7 * Math.max(over, 0) ** 1.5, 0.6) + crest) * r.long * dt; this.deep[r.i] += m / (DX * DZ); this.froth[r.i] = 1 } }
    if (b.plunge > 0.55) this.pour(4.6, 0, 1.1, Math.min((b.plunge - 0.55) ** 2 * 0.09, 0.12) * dt)
    if (rain > 0.2) for (let k = 0; k < this.deep.length; k++) this.deep[k] += rain / 3.6e6 * dt
    let all = 0; for (let k = 0; k < this.deep.length; k++) all += this.deep[k]; this.volume = all * DX * DZ; if (this.volume < 1e-5 && rain < 0.2) { if (all) this.clear(); return }
    const n = Math.max(Math.ceil(dt / 0.012), 1), h = dt / n; for (let s = 0; s < n; s++) this.move(b, h)
  }
  private move(b: { pitch: number; roll: number }, h: number) {
    // Gravity in her frame. Pitch up at the bow sends it aft; a roll to starboard sends it there.
    const gx = -Math.sin(b.pitch) * G - this.ax, gz = Math.sin(b.roll) * G - this.az, gy = G * Math.max(Math.cos(b.pitch) * Math.cos(b.roll), 0.2), { deep: d, floor: f, fx, fz, give, froth } = this; let mx = 0, mz = 0, m = 0
    const pipe = (flow: Float32Array, k: number, o: number, l: number, pull: number, wide: number) => {
      if (f[o] !== f[o]) { flow[k] = 0; return } const head = gy * (f[k] + d[k] - f[o] - d[o]) + pull * l, thick = Math.max(head > 0 ? d[k] : d[o], 0); if (thick < 2e-4) { flow[k] = 0; return }
      let v = flow[k] + h * head / l; v /= 1 + h * (0.35 + 0.012 / thick * (0.3 + Math.abs(v))); flow[k] = Math.min(Math.max(v, -4), 4); const q = flow[k] * thick * wide * h / (DX * DZ); if (q > 0) give[k] += q; else give[o] -= q }
    give.fill(0); for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) { const k = i * NZ + j; if (f[k] !== f[k]) continue; if (i < NX - 1) pipe(fx, k, k + NZ, DX, gx, DZ); if (j < NZ - 1) pipe(fz, k, k + 1, DZ, gz, DX) }
    // No cell gives more than it has.
    const pass = (k: number, o: number, v: number, wide: number) => { if (!v) return; const from = v > 0 ? k : o, to = v > 0 ? o : k, share = give[from] > d[from] ? d[from] / give[from] : 1, q = Math.abs(v) * Math.max(d[from], 0) * wide * h / (DX * DZ) * share; moved[from] -= q; moved[to] += q; if (q > 1e-6) { const mix = Math.min(q / (d[to] + 1e-4), 1); froth[to] += (froth[from] - froth[to]) * mix } }
    moved.fill(0); for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) { const k = i * NZ + j; if (f[k] !== f[k]) continue; if (i < NX - 1) pass(k, k + NZ, fx[k], DZ); if (j < NZ - 1) pass(k, k + 1, fz[k], DX); mx += fx[k] * d[k]; mz += fz[k] * d[k]; m += d[k] }
    for (let k = 0; k < d.length; k++) { d[k] = Math.max(d[k] + moved[k], 0); const fast = Math.min(Math.hypot(fx[k], fz[k]) * 0.5, 1); froth[k] = d[k] < 3e-4 ? 0 : Math.max(froth[k] - h * 0.3, fast * smooth(d[k] / 0.02)) } if (m > 1e-4) { this.run[0] += mx / m * h; this.run[1] += mz / m * h }
    // Out by the holes, and over the top.
    for (const o of this.holes) { const s = Math.max(d[o.cell] + gz * o.side * 0.02 / gy, 0), open = Math.min(d[o.cell] / DRAIN, 1), q = d[o.cell] > 5e-4 ? Math.min(0.6 * o.area * open * Math.sqrt(2 * gy * Math.max(s, 0.001)) * h, d[o.cell] * DX * DZ * 0.8) : 0; d[o.cell] -= q / (DX * DZ); o.flow += (q * 1000 / h - o.flow) * Math.min(h / 0.1, 1) }
    for (const r of this.rim) { const over = d[r.i] - BULWARK; if (over > 0) d[r.i] -= Math.min(1.7 * over ** 1.5 * r.long * h / (DX * DZ), over) }
    // The last thin film dries off.
    for (let k = 0; k < d.length; k++) if (d[k] > 0 && d[k] < 0.0012) d[k] = Math.max(d[k] - h * 4e-5, 0)
  }
}
const moved = new Float32Array(NX * NZ), smooth = (t: number) => { t = Math.min(Math.max(t, 0), 1); return t * t * (3 - 2 * t) }
