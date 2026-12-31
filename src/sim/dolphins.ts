// Dolphins, alone or in pods, passing now and then. No graphics. Two kinds live in the bay all year: Indo-Pacific bottlenose and Australian humpback dolphins (Queensland Parks).
// Bottlenose groups counted in the bay averaged about 3 to 6. How long they stay under, how fast they swim and how often they leap are estimated (see DATA.md).
export type DolphinKind = 'bottlenose' | 'humpback'
/** y: middle of the body over the water. bend: how far the body is arched, nose and tail down. long: metres. */
export interface Dolphin { kind: DolphinKind; x: number; y: number; z: number; aim: number; pitch: number; bank: number; bend: number; beat: number; speed: number; long: number; slot: number; doing: 'under' | 'roll' | 'air'; left: number; breaths: number; vy: number; blown: boolean; deep: number }
export interface Pod { x: number; z: number; aim: number; turn: number; left: number; lively: number; riding: boolean; tired: number }
export interface Bay { x: number; z: number; depth: (x: number, z: number) => number; boat: { x: number; z: number; speed: number; aim?: number } | null }
export interface Stir { splash: (x: number, z: number, size: number, hard: number, vx?: number, vz?: number) => void; blow: (x: number, y: number, z: number, vx: number, vz: number) => void }
const TAU = Math.PI * 2, clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b), wrap = (a: number) => a - TAU * Math.round(a / TAU), G = 9.81
/** Seconds one breath takes, from nose to fin going under. */
const ROLL = 2.5
export class Dolphins {
  all: Dolphin[] = []; pod: Pod | null = null; wait: number; private r: () => number; private stir: Stir
  constructor(r: () => number, stir: Stir) { this.r = r; this.stir = stir; this.wait = 40 + 110 * r() }
  private between(a: number, b: number) { return a + (b - a) * this.r() }
  clear() { this.all.length = 0; this.pod = null; this.wait = this.between(40, 150) }
  /** A pod comes in from far enough off not to be seen arriving, on a line that passes near the eye. */
  come(s: Bay, far = 260, many = 0): boolean {
    for (let k = 0; k < 14; k++) {
      const a = this.r() * TAU, x = s.x + Math.cos(a) * far, z = s.z + Math.sin(a) * far, deep = s.depth(x, z); if (deep < 2.6) continue
      const side = this.between(18, 70) * (this.r() < 0.5 ? -1 : 1), aim = Math.atan2(s.z + Math.cos(a) * side - z, s.x - Math.sin(a) * side - x); let clear = true; for (let d = 30; d < far; d += 30) if (s.depth(x + Math.cos(aim) * d, z + Math.sin(aim) * d) < 1.8) clear = false; if (!clear) continue
      const kind: DolphinKind = deep < 9 && this.r() < 0.3 ? 'humpback' : 'bottlenose', n = many || clamp(1 + Math.floor(-Math.log(1 - this.r() * 0.98) * (kind === 'humpback' ? 1.8 : 3.4)), 1, kind === 'humpback' ? 5 : 11); this.pod = { x, z, aim, turn: 0, left: this.between(150, 330), lively: this.r() ** 2, riding: false, tired: 0 }; this.all.length = 0
      for (let i = 0; i < n; i++) { const calf = n > 2 && i === 2 && this.r() < 0.6; this.all.push({ kind, x: x + this.between(-6, 6), y: -1.6, z: z + this.between(-6, 6), aim, pitch: 0, bank: 0, bend: 0, beat: this.r() * TAU, speed: 2, long: calf ? this.between(1.3, 1.6) : this.between(2.2, 2.65), slot: i, doing: 'under', left: this.between(1, 9), breaths: 2, vy: 0, blown: false, deep: this.between(1.1, 2) }) } return true
    } return false
  }
  /** Where one belongs: loosely side by side; before the bow, two a side; a calf at its mother's flank. */
  private place(p: Pod, d: Dolphin, s: Bay): [number, number] {
    if (p.riding && s.boat) { const a = s.boat.aim ?? 0, c = Math.cos(a), q = Math.sin(a), side = d.slot % 2 ? 1 : -1, row = Math.floor(d.slot / 2), on = 8.4 - row * 3.4 + Math.sin(d.beat * 0.05 + d.slot * 2) * 0.8, out = side * (row ? 3.6 + row * 0.5 : 1.35 + 0.4 * Math.sin(d.beat * 0.07 + d.slot)); return [s.boat.x + c * on - q * out, s.boat.z + q * on + c * out] }
    const c = Math.cos(p.aim), q = Math.sin(p.aim), calf = d.long < 1.8, k = calf ? 0 : d.slot, out = calf ? 1.1 : (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 2.1, on = calf ? -0.4 : -((k * 7) % 5) * 1.1; return [p.x + c * on - q * out, p.z + q * on + c * out]
  }
  update(dt: number, s: Bay) {
    const p = this.pod; if (!p) { if ((this.wait -= dt) <= 0 && !this.come(s)) this.wait = 20; return }
    p.left -= dt; p.tired -= dt; const b = s.boat, near = b ? Math.hypot(p.x - b.x, p.z - b.z) : 1e9, gone = Math.hypot(p.x - s.x, p.z - s.z)
    // Some come over to swim before the bow while she has way on, and leave again when they have had enough.
    if (!p.riding && p.tired <= 0 && b && b.speed > 2 && b.speed < 9 && near < 110) { p.riding = this.r() < 0.6; p.tired = p.riding ? this.between(35, 90) : 60; if (p.riding) p.left = Math.max(p.left, 100) } else if (p.riding && (p.tired <= 0 || !b || b.speed < 1.5 || s.depth(b.x, b.z) < 2.6)) { p.riding = false; p.tired = 90; p.aim = (b?.aim ?? p.aim) + this.between(0.5, 1) * (this.r() < 0.5 ? -1 : 1) }
    if (p.riding && b) { p.x = b.x; p.z = b.z; p.aim = b.aim ?? p.aim } else {
      p.turn += (this.between(-0.12, 0.12) - p.turn) * dt * 0.3; if (gone > 90 && p.left > 0) p.turn += clamp(wrap(Math.atan2(s.z - p.z, s.x - p.x) - p.aim), -1, 1) * 0.05 * dt
      const c = Math.cos(p.aim), q = Math.sin(p.aim); if (s.depth(p.x + c * 28, p.z + q * 28) < 2.2) p.aim += (s.depth(p.x + c * 20 - q * 20, p.z + q * 20 + c * 20) > s.depth(p.x + c * 20 + q * 20, p.z + q * 20 - c * 20) ? 1 : -1) * 0.5 * dt; else p.aim += p.turn * dt
      p.x += c * 1.9 * dt; p.z += q * 1.9 * dt
    }
    for (const d of this.all) this.swim(d, p, dt, s)
    if ((p.left <= 0 && gone > 150 && this.all.every(d => d.doing === 'under')) || gone > 420) { this.pod = null; this.all.length = 0; this.wait = this.between(420, 1300) }
  }
  private swim(d: Dolphin, p: Pod, dt: number, s: Bay) {
    const [tx, tz] = this.place(p, d, s), dx = tx - d.x, dz = tz - d.z, off = Math.hypot(dx, dz), c0 = Math.cos(d.aim), q0 = Math.sin(d.aim), on = dx * c0 + dz * q0, base = p.riding && s.boat ? s.boat.speed : 1.9, want = clamp(base + on * 0.7, 0.8, 8)
    d.left -= dt
    if (d.doing !== 'air') {
      // Far from its place it heads there; close to it, it swims as the others do and only edges across.
      const go = off > 6 ? Math.atan2(dz, dx) : p.aim + clamp((-dx * Math.sin(p.aim) + dz * Math.cos(p.aim)) * 0.35, -0.6, 0.6), rate = clamp(wrap(go - d.aim) * 1.6, -1.1, 1.1); d.aim += rate * dt; d.bank += (clamp(rate * 0.5, -0.5, 0.5) - d.bank) * Math.min(dt * 3, 1); d.speed += clamp(want - d.speed, -2.5 * dt, 2.2 * dt)
    }
    d.x += Math.cos(d.aim) * d.speed * dt; d.z += Math.sin(d.aim) * d.speed * dt; d.beat += dt * (3 + d.speed * 1.9) * (d.doing === 'under' ? 1 : 0.5); const room = s.depth(d.x, d.z)
    if (d.doing === 'under') {
      const low = -clamp(Math.min(p.riding ? 0.85 : d.deep, room - 0.7), 0.45, 3), vy = clamp((low - d.y) * 0.8, -0.8, 0.8); d.y += vy * dt; d.pitch += (Math.atan2(vy, Math.max(d.speed, 1)) - d.pitch) * Math.min(dt * 3, 1); d.bend += (0 - d.bend) * Math.min(dt * 3, 1)
      if (d.left <= 0) { if (d.long > 1.8 && room > 2.6 && d.speed > 1.5 && this.r() < p.lively * (p.riding ? 0.22 : 0.3)) { d.doing = 'air'; d.vy = Math.sqrt(2 * G * this.between(0.75, 1.7)); d.y = -0.35; d.speed = Math.max(d.speed, 3.4); this.stir.splash(d.x, d.z, 0.55, 0.5, Math.cos(d.aim) * d.speed, Math.sin(d.aim) * d.speed) } else { d.doing = 'roll'; d.left = ROLL; d.deep = -d.y; d.blown = false } }
    } else if (d.doing === 'roll') {
      const u = 1 - clamp(d.left / ROLL, 0, 1), top = -0.03 * d.long, y = -d.deep + (top + d.deep) * Math.sin(Math.PI * u) ** 1.3, vy = (y - d.y) / Math.max(dt, 1e-3); d.y = y; d.pitch += (clamp(Math.atan2(vy, d.speed + 0.8), -0.6, 0.5) - d.pitch) * Math.min(dt * 8, 1); d.bend = 0.34 * Math.sin(Math.PI * clamp(u * 1.25 - 0.15, 0, 1)) ** 2
      if (!d.blown && u > 0.4) { d.blown = true; const c = Math.cos(d.aim) * d.long * 0.3, q = Math.sin(d.aim) * d.long * 0.3; this.stir.blow(d.x + c, 0.1, d.z + q, Math.cos(d.aim) * d.speed, Math.sin(d.aim) * d.speed); this.stir.splash(d.x + c, d.z + q, 0.3, 0.1) }
      if (d.left <= 0) { d.doing = 'under'; this.rest(d, p) }
    } else {
      d.y += d.vy * dt; d.vy -= G * dt; d.pitch += (Math.atan2(d.vy, d.speed) - d.pitch) * Math.min(dt * 7, 1); d.bend += (0.26 - d.bend) * Math.min(dt * 4, 1)
      if (d.y < -0.25 && d.vy < 0) { this.stir.splash(d.x, d.z, 0.8, 0.9, Math.cos(d.aim) * d.speed, Math.sin(d.aim) * d.speed); d.doing = 'under'; d.vy = 0; this.rest(d, p) }
    }
  }
  /** A few breaths close together, then a longer time under. */
  private rest(d: Dolphin, p: Pod) { d.deep = this.between(1, 2.2); if (--d.breaths > 0 || p.riding) d.left = this.between(3, 7); else { d.breaths = 2 + Math.floor(this.r() * 3); d.left = this.between(14, 34) } }
}
