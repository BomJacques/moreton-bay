// What breaks: sails tear, masts go over the side, and water gets in until she sinks. No graphics.
// Every strength here is estimated, not measured on her: heavy cruising sails tear at around 45 knots of wind over them when all set, rolled small they stand twice that; a stayed alloy mast goes when the sails on it pull harder than about four tonnes, or when she is rolled right over.
import type { Vessel } from './vessel.ts'
export const PARTS = ['Mainsail', 'Mizzen sail', 'Staysail', 'Genoa'] as const
/** Most she can take in before every space is full, tonnes. */ export const FULL = 95
const STRONG = [23, 24, 25, 22], MAST = [37000, 5500], G = 9.81, clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b)
export interface Mast { broken: boolean; /** How far over it has fallen, radians, and to which side: 1 starboard. */ fall: number; side: number; speed: number; /** Where it comes to rest. */ rest: number }
export class Damage {
  /** How far each sail is torn, 0 to 1. */ rip = [0, 0, 0, 0]; masts: Mast[] = [0, 1].map(() => ({ broken: false, fall: 0, side: 1, speed: 0, rest: 0 })); /** Size of the hole in her, square metres, and the pump at work, tonnes a second. */ hole = 0; pumped = 0; sunk = false
  /** Tiredness of each sail and each mast: 1 and it goes. */ private tired = [0, 0, 0, 0]; private worn = [0, 0]; private going = [0, 0, 0, 0]
  /** What has just happened, for the page to tell. */ news: string[] = []
  get hurt() { return this.rip.some(r => r > 0) || this.masts.some(m => m.broken) || this.hole > 0 || this.sunk }
  mend(b?: Vessel) { this.rip.fill(0); this.tired.fill(0); this.worn.fill(0); this.going.fill(0); this.hole = 0; this.sunk = false; this.news.length = 0; for (const m of this.masts) Object.assign(m, { broken: false, fall: 0, speed: 0 }); if (b) { b.flood = 0; b.whole.fill(1) } }
  /** A blow from outside, m/s. Rock and other boats' stems open steel up; a pontoon's rubber does not. */
  strike(speed: number, b: Vessel, at = 2) { if (speed < 2.2 || this.sunk) return; const more = Math.min((speed - 2) ** 2 * 0.004, 0.05); if (!this.hole) this.news.push('She is holed and taking water! Stop the leak, or put her in the shallows.'); this.hole = Math.min(this.hole + more, 0.09); b.floodAt = at }
  private break(i: number, b: Vessel, why: string) {
    const m = this.masts[i]; if (m.broken) return; m.broken = true; m.side = b.press !== 0 ? Math.sign(b.press) : Math.sign(b.roll) || 1; m.speed = 0.25; m.rest = i ? 2.38 : 1.92; this.news.push(`${why}: the ${i ? 'mizzen' : 'main'} mast has gone over the side!`)
  }
  /** rock: share of rock under her. open: her steps and hatches lie under water. */
  run(dt: number, b: Vessel, rock: number) {
    if (dt <= 0) return
    for (let i = 0; i < 4; i++) {
      const up = b.hoist > 0 ? b.up[i] : 0; if (up > 0.02 && !this.rip[i]) {        // cloth: pressure on what is up, worse when it flogs
        const x = b.air * (0.45 + 0.55 * up) * (b.bite[i] < 0.12 ? 1.12 : 1) / STRONG[i]; if (x > 0.85) this.tired[i] += dt / 45 * x ** 9; if (this.tired[i] >= 1) { this.going[i] = 1; this.news.push(`${PARTS[i]} has torn! ${b.crewReefs ? '' : 'Shorten sail before the others go.'}`.trim()) }
      }
      if (this.going[i] > 0 && this.rip[i] < 1) this.rip[i] = Math.min(this.rip[i] + dt * (this.rip[i] < 0.35 ? 0.5 : 0.012 * Math.min(b.air / 12, 3)), 1)
      const mast = this.masts[i === 1 ? 1 : 0]; b.whole[i] = mast.broken ? 0 : 1 - 0.92 * this.rip[i] ** 0.6
    }
    for (let i = 0; i < 2; i++) {
      const m = this.masts[i], pull = i ? b.load[1] : b.load[0] + b.load[2] + b.load[3], x = pull / MAST[i]; if (!m.broken) { if (x > 0.8) this.worn[i] += dt / 4 * x ** 8; else this.worn[i] = Math.max(this.worn[i] - dt / 60, 0); if (this.worn[i] >= 1) this.break(i, b, 'Too much sail'); else if (Math.abs(b.roll) > 1.95) this.break(i, b, 'Rolled over') }
      else if (m.fall < m.rest) { m.speed += (0.9 * Math.sin(m.fall + 0.1) - m.speed * 0.15) * dt * (i ? 1.7 : 1.15); m.fall += m.speed * dt; if (m.fall > m.rest) { m.fall = m.rest; m.speed = 0 } }
    }
    // Water in: through a hole two feet or so down, and down the steps when she is laid over or her deck is awash. Rock under a moving keel makes holes.
    if (b.aground > 0.06 && rock > 0.45) { const v = Math.hypot(b.u, b.v), hard = v * 0.75 + Math.max(-b.vy, 0) * 2.2; if (hard > 1.6) this.strike(hard + 0.8, b, 1.5) }
    const over = clamp((Math.abs(b.roll) - 1.12) / 0.35, 0, 1), awash = clamp((b.sit[0] - 0.95) / 0.3, 0, 1), room = 1 - b.flood / FULL, inward = this.hole * 0.6 * Math.sqrt(2 * G * clamp(0.7 + b.sit[0], 0.1, 3)) * 1.025 + over * 0.55 + awash * 1.6; this.pumped = b.flood > 0.05 && b.flood < 30 ? 0.009 : 0
    if (inward > 0 && b.flood < 0.5 && over > 0) b.floodAt = -1.5; b.flood = clamp(b.flood + dt * (inward * clamp(room * 4, 0, 1) - this.pumped), 0, FULL)
    if (b.flood > 16) { if (b.throttle && !this.sunk) this.news.push('The engine has drowned.'); b.throttle = 0 }
    if (b.flood > 60) b.floodAt *= Math.exp(-dt / 8)        // full, she settles level again
    if (!this.sunk && b.sit[0] > 1.7 && b.flood > 40) { this.sunk = true; this.news.push('She has sunk.') }
  }
}
