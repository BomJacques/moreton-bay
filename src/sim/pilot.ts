// The autopilot: turns the wheel as a person would, to hold a heading or to make for a place. It knows nothing of depth, ships or marks. No graphics.
import type { Vessel } from './vessel.ts'
const wrap = (a: number) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)), clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b)
export class Pilot {
  /** off, holding a heading, or going to a place. */ mode: 'off' | 'hold' | 'go' = 'off'
  /** Heading asked for, in her own way of counting: radians from east towards south. */ course = 0; goal: { x: number; z: number } | null = null
  /** Wheel kept on against a steady push of wind or sails. */ private lean = 0; private set = 0
  hold(b: Vessel) { this.mode = 'hold'; this.course = b.heading; this.lean = b.helm * 0.6; this.set = 0 }
  go(b: Vessel, x: number, z: number) { this.goal = { x, z }; this.mode = 'go'; this.lean = 0; this.set = 0; this.course = Math.atan2(z - b.z, x - b.x) }
  off() { this.mode = 'off' }
  /** Metres still to go. */ left(b: Vessel) { return this.goal ? Math.hypot(this.goal.x - b.x, this.goal.z - b.z) : 0 }
  /** Returns true on arriving. */
  steer(b: Vessel, dt: number): boolean {
    if (this.mode === 'off' || dt <= 0) return false
    const speed = Math.hypot(b.u, b.v)
    if (this.mode === 'go' && this.goal) {
      if (this.left(b) < 30) { this.mode = 'off'; return true }
      // Points up into a tide or a wind that sets her sideways, by as much as they do.
      const made = Math.atan2(b.u * Math.sin(b.heading) + b.v * Math.cos(b.heading), b.u * Math.cos(b.heading) - b.v * Math.sin(b.heading)), slip = speed > 0.8 && b.u > 0 ? clamp(wrap(made - b.heading), -0.6, 0.6) : 0
      this.set += (slip - this.set) * (1 - Math.exp(-dt / 6)); this.course = Math.atan2(this.goal.z - b.z, this.goal.x - b.x) - this.set
    }
    const err = wrap(this.course - b.heading), back = b.u < -0.3 ? -1 : 1; if (Math.abs(err) < 0.35 && speed > 0.5) this.lean = clamp(this.lean + err * 0.05 * dt * back, -0.6, 0.6)
    const want = clamp((err * 2.4 - b.r * 6) * back + this.lean, -1, 1); b.helm += clamp(want - b.helm, -0.6 * dt, 0.6 * dt); return false
  }
}
