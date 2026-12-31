// The tinny: a 2.5 m aluminium dinghy with a 6 horsepower outboard, on the davits, towed astern or under way by herself. No graphics.
// Weight, thrust and drag are estimated so that one person in her does about 11 knots on flat water, as such boats do; lengths come from the model.
import { sheer } from './ketch.ts'
/** Where she hangs: middle of her bottom, half her length and width. Her bow points to starboard. */ export const TINNY = { x: -7.08, y: sheer(-6.6) + 0.2, half: 1.25, wide: 0.62 }
/** Hanging on the davits, going down or up, on her painter astern, left lying to her own small anchor, or with somebody in her. */ export type Place = 'hung' | 'down' | 'up' | 'tow' | 'left' | 'manned'
export interface Mother { x: number; z: number; y: number; heading: number; roll: number; pitch: number; world: (x: number, y: number, z: number) => [number, number, number] }
export interface Sea { /** Height of the water, moving surface and all: ahead, astern, to port and to starboard of her. */ water: readonly [number, number, number, number]; bed: (x: number, z: number) => number; flow: readonly [number, number]; wind: readonly [number, number] }
/** How near the ketch one must be to climb across or to hoist her, m. */ export const REACH = 9
const G = 9.81, DRAFT = 0.12, PAINTER = 5, clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b), wrap = (a: number) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI))
export class Tinny {
  place: Place = 'hung'; /** Share of the way down to the water. */ low = 0; x = 0; z = 0; /** Height of the bottom of her middle. */ y = 0; heading = 0; roll = 0; pitch = 0; u = 0; v = 0; r = 0; throttle = 0; helm = 0; /** Angle of the motor, radians. */ rudder = 0
  /** On the bottom, or up a beach. */ aground = false; /** How hard her bow is hitting the water, m/s. */ slam = 0; /** Where her own anchor lies. */ private ax = 0; private az = 0; private vy = 0; private p = 0; private q = 0
  get out() { return this.place === 'tow' || this.place === 'left' || this.place === 'manned' }
  world(bx: number, by: number, bz: number): [number, number, number] {
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), cr = Math.cos(this.roll), sr = Math.sin(this.roll), c = Math.cos(this.heading), s = Math.sin(this.heading)
    const y1 = by * cr - bz * sr, z1 = by * sr + bz * cr, x2 = bx * cp - y1 * sp, y2 = bx * sp + y1 * cp; return [this.x + c * x2 - s * z1, this.y + y2, this.z + s * x2 + c * z1]
  }
  /** Starts her down to the water. */ lower() { if (this.place === 'hung') { this.place = 'down'; this.low = 0 } }
  /** Nobody in her any more: on her painter if the ketch is near, or else lying to her own anchor where she is. */
  leave(m: Mother) { if (this.place !== 'manned') return; this.throttle = this.helm = 0; if (this.away(m) <= REACH) this.place = 'tow'; else { this.place = 'left'; this.ax = this.x + Math.cos(this.heading) * 3; this.az = this.z + Math.sin(this.heading) * 3 } }
  /** Where the rope from her bow goes down to her anchor. */ get rope(): [number, number] { return [this.ax, this.az] }
  /** Back up, if she is close under the stern. */ hoist(m: Mother) { if (this.place !== 'tow' && this.place !== 'left') return; this.place = 'up'; this.low = 1; this.throttle = 0; void m }
  stow() { this.place = 'hung'; this.low = 0; this.throttle = this.helm = this.u = this.v = this.r = this.roll = this.pitch = 0 }
  /** Metres from her middle to the ketch's stern. */ away(m: Mother) { const [x, , z] = m.world(-6.9, 0, 0); return Math.hypot(this.x - x, this.z - z) }
  /** Lets go of the davits, or carries on along them. Returns true when she reaches the water. */
  private lift(m: Mother, dt: number, water: number): boolean {
    this.low = clamp(this.low + (this.place === 'down' ? dt : -dt) / 5, 0, 1); const [x, y, z] = m.world(TINNY.x, TINNY.y, 0); this.x = x; this.z = z; this.heading = m.heading + Math.PI / 2; this.y = y + (water - DRAFT - y) * this.low; this.pitch = -m.roll * (1 - this.low); this.roll = m.pitch * (1 - this.low); this.u = this.v = this.r = this.vy = 0
    if (this.place === 'up' && this.low <= 0) this.place = 'hung'; return this.place === 'down' && this.low >= 1
  }
  run(dt: number, m: Mother, w: Sea, into: 'tow' | 'manned' = 'manned') {
    if (this.place === 'hung') return; const mean = (w.water[0] + w.water[1] + w.water[2] + w.water[3]) / 4; if (this.place === 'down' || this.place === 'up') { if (this.lift(m, dt, mean)) this.place = into; return }
    const n = Math.max(Math.ceil(dt * 120), 1), h = dt / n, crew = this.place === 'manned', mass = crew ? 215 : 125
    for (let i = 0; i < n; i++) {
      const c = Math.cos(this.heading), s = Math.sin(this.heading), fu = w.flow[0] * c + w.flow[1] * s, fv = w.flow[1] * c - w.flow[0] * s, u = this.u - fu, v = this.v - fv, bed = w.bed(this.x, this.z), nose = w.bed(this.x + c, this.z + s), deep = mean - bed
      this.rudder += clamp(-this.helm * 0.6 - this.rudder, -3 * h, 3 * h); const wet = deep > 0.2 ? 1 : 0, T = crew ? this.throttle * (this.throttle < 0 ? 210 : 520) * wet : 0, thrust = T * clamp(1 - Math.max(u, 0) / 11, 0, 1)
      // Below planing speed she drags a hill of water; past it she rides over and drag grows more slowly.
      const slow = 34 * u * Math.abs(u), hump = slow / (1 + (Math.abs(u) / 2.7) ** 3) + 2.6 * u * Math.abs(u) + 6 * u, air = 1.1, wu = w.wind[0] * c + w.wind[1] * s - this.u, wv = w.wind[1] * c - w.wind[0] * s - this.v
      // The motor steers by pushing her stern aside, its leg by the water running past it.
      const push = thrust * Math.sin(this.rudder) + 30 * u * Math.abs(u) * clamp(this.rudder, -0.6, 0.6); let X = thrust * Math.cos(this.rudder) - hump + air * 0.5 * wu * Math.abs(wu), Y = push - 190 * v * Math.abs(v) - 160 * v + air * 1.1 * wv * Math.abs(wv), N = -1.2 * push - 260 * this.r - 180 * this.r * Math.abs(this.r) - 60 * Math.abs(u) * this.r
      if (!crew) { // On her painter, or to her anchor: it pulls only when it is tight.
        const [sx, , sz] = this.place === 'left' ? [this.ax, 0, this.az] : m.world(-6.8, 0.6, 0.5), bx = this.x + c * 1.2, bz = this.z + s * 1.2, dx = sx - bx, dz = sz - bz, far = Math.hypot(dx, dz) || 1, over = far - PAINTER; if (over > 0) { const F = Math.min(over * 420, 2500), px = dx / far, pz = dz / far, a = px * c + pz * s, b = pz * c - px * s; X += F * a; Y += F * b; N += F * b * 1.2 } }
      // The bottom: sand holds her once she sits on it.
      const lift = DRAFT * (crew ? 1 : 0.6), hold = Math.max(lift - deep, lift - (mean - nose), 0); this.aground = hold > 0.005; if (this.aground) { const f = clamp(hold * 9000, 0, 1400), q = Math.hypot(this.u, this.v); if (q > 0.02) { X -= f * this.u / Math.max(q, 0.15); Y -= f * this.v / Math.max(q, 0.15) } N -= f * this.r * 1.5; if (mean - nose < lift) X -= clamp((lift - (mean - nose)) * 2600, 0, 900) * (this.u > -0.3 ? 1 : 0) }
      this.u += (X / mass + this.v * this.r) * h; this.v += (Y / (mass * 1.6) - this.u * this.r) * h; this.r = clamp(this.r + N / (mass * 0.75) * h, -1.7, 1.7); this.heading = wrap(this.heading + this.r * h); this.x += (this.u * c - this.v * s) * h; this.z += (this.u * s + this.v * c) * h
      // She rides the water's own height and slope, quickly and with a bounce; under power the bow comes up, most just before she planes.
      const plane = clamp(Math.abs(u) / 3.4, 0, 1.6), rise = plane > 1 ? 0.05 : 0.02 * plane, floor = Math.max(bed, (nose + bed) / 2), want = Math.max(mean - lift + rise, floor), up = (thrust / 520) * (plane < 1 ? 0.05 + 0.13 * plane : 0.18 - 0.17 * (plane - 1)), tiltP = Math.atan2(w.water[0] - w.water[1], 2) + up + (this.aground ? clamp(Math.atan2(nose - bed, 1), -0.2, 0.25) * 0.8 : 0), tiltR = Math.atan2(w.water[2] - w.water[3], 1.1) * 0.8 + this.r * u * 0.05
      const was = this.vy; this.vy += ((want - this.y) * 90 - this.vy * 11) * h; if (this.y > want + 0.1) this.vy = Math.max(this.vy, was - G * h); this.y += this.vy * h; this.p += ((tiltP - this.pitch) * 70 - this.p * 9) * h; this.pitch += this.p * h; this.q += ((tiltR - this.roll) * 60 - this.q * 8) * h; this.roll += this.q * h
      const drive = Math.max(-this.vy - this.p * 1.1 * 0.8, 0) + Math.max(u, 0) * 0.12; this.slam += (drive - this.slam) * Math.min(h * 12, 1)
    }
  }
  /** Keeps her out of the ketch's side, whose half width at a place along her is given. */
  fend(m: Mother & { u: number; v: number }, half: (x: number) => number) {
    if (!this.out) return; const c = Math.cos(m.heading), s = Math.sin(m.heading); for (const e of [-1, 0, 1]) { const px = this.x + Math.cos(this.heading) * e, pz = this.z + Math.sin(this.heading) * e, dx = px - m.x, dz = pz - m.z, a = dx * c + dz * s, b = dz * c - dx * s; if (a < -7.4 || a > 6.3) continue; const wide = half(clamp(a, -6.7, 6.2)) + 0.6; if (Math.abs(b) >= wide) continue
      const aft = a + 7.4, side = b < 0 ? -1 : 1, out = wide - Math.abs(b), byStern = aft < out; const nx = byStern ? -c : -s * side, nz = byStern ? -s : c * side, push = Math.min(byStern ? aft : out, 0.12); this.x += nx * push; this.z += nz * push
      const C = Math.cos(this.heading), S = Math.sin(this.heading), vx = this.u * C - this.v * S - (m.u * c - m.v * s), vz = this.u * S + this.v * C - (m.u * s + m.v * c), into = vx * nx + vz * nz; if (into < 0) { const ax = -nx * into * 1.1, az = -nz * into * 1.1; this.u += ax * C + az * S; this.v += az * C - ax * S; this.r *= 0.9 } }
  }
}
