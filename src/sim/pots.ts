// Crab pots: a wire trap on the bottom, a line, and a float at the surface that the tide pulls to one side. Where each one lies is invented; the depths they are set in and how close together follow common practice (estimated).
// Queensland asks for a light-coloured float at least 15 cm across: https://www.qld.gov.au/recreation/activities/boating-fishing/rec-fishing/rules/equipment
import type { Vessel } from './vessel.ts'
export interface Pot { x: number; z: number; bed: number; line: number; size: number; paint: number; gone: boolean }
/** Repeatable numbers from 0 to 1. */
const dice = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
const REACH = 0.6        // how near a line must pass to be drawn into a turning propeller, metres (estimated)
export class Pots {
  list: Pot[] = []; /** The one round her propeller. */ caught: Pot | null = null
  /** bed: height of the ground. free: false where no one may set a pot, such as beside the shipping marks. box: x0, z0, x1, z1. */
  constructor(bed: (x: number, z: number) => number, free: (x: number, z: number) => boolean, box: [number, number, number, number], strings = 95) {
    const r = dice(20261229); for (let n = 0, tries = 0; n < strings && tries < 6000; tries++) {
      const x0 = box[0] + r() * (box[2] - box[0]), z0 = box[1] + r() * (box[3] - box[1]), a = r() * Math.PI, many = r() < 0.45 ? 1 + Math.floor(r() * 2) : 5 + Math.floor(r() * 5), gap = 45 + r() * 40, paint = Math.floor(r() * 4), size = 0.19 + r() * 0.12; let set = 0
      for (let i = 0; i < many; i++) { const x = x0 + Math.cos(a) * gap * i + (r() - 0.5) * 14, z = z0 + Math.sin(a) * gap * i + (r() - 0.5) * 14, b = bed(x, z); if (b > -2.4 || b < -11 || !free(x, z)) continue; this.list.push({ x, z, bed: b, line: -b * 1.25 + 2.5, size, paint, gone: false }); set++ }
      if (set) n++
    }
  }
  /** Where a pot's float lies: the line's spare length lets the current carry it off to one side. out: x, z. */
  float(p: Pot, level: number, flow: readonly [number, number], out: [number, number]) {
    const deep = Math.max(level - p.bed, 0.1), far = Math.sqrt(Math.max(p.line ** 2 - deep ** 2, 0)), v = Math.hypot(flow[0], flow[1]), k = v < 0.02 ? 0 : far * Math.min(v / 0.35, 1) * 0.95 / v; out[0] = p.x + flow[0] * k; out[1] = p.z + flow[1] * k; return out
  }
  private at: [number, number] = [0, 0]
  /** Looks for a line drawn into her propeller. Only a turning one catches. Returns true when it does. */
  snag(b: Vessel, level: number, flow: readonly [number, number]): boolean {
    if (this.caught || Math.abs(b.turns) < 1 || b.aground > 0.2) return false; const P = b.def.propeller, [px, py, pz] = b.world(P.x, -P.depth, 0)
    for (const p of this.list) {
      if (p.gone || Math.abs(p.x - px) > 25 || Math.abs(p.z - pz) > 25) continue; const [fx, fz] = this.float(p, level, flow, this.at), t = Math.min(Math.max((level - py) / Math.max(level - p.bed, 1), 0), 1), ex = (p.x - fx) * t, ez = (p.z - fz) * t, l = ex * ex + ez * ez, k = l < 1e-6 ? 0 : Math.min(Math.max(((px - fx) * ex + (pz - fz) * ez) / l, 0), 1)
      if (Math.hypot(fx + ex * k - px, fz + ez * k - pz) < REACH) { this.caught = p; b.fouled = true; return true }
    } return false
  }
  /** The line has been cut away: that pot is lost. */
  free(b: Vessel) { if (this.caught) this.caught.gone = true; this.caught = null; b.fouled = false }
}
