// A boat as the water knows it: six ways of moving, worked out from forces at a fixed step. No graphics. The ocean only ever sees a VesselDefinition, so another boat needs no change to the water.
// Body axes: x forward, y up, z to starboard, metres, from the middle of the waterline. World: x east, y up from mean sea level, z south. heading: radians from east towards south, so growing means turning to starboard.
import { hang, newHang } from './chain.ts'
const RHO = 1025, G = 9.81, AIR = 1.2
/** A sail held at three corners, metres in her side view (x forward, y above the waterline). least, most: how far it can swing out, radians. share: how much of its pull is left after the sails beside it have used the wind. */
export interface Sail { foot: [number, number]; head: [number, number]; clew: [number, number]; least: number; most: number; share: number }
export interface VesselDefinition {
  name: string
  /** Metres and kilograms, floating upright in still water. */
  length: number; waterline: number; beam: number; draft: number; mass: number
  /** Height of the middle of her weight above the waterline, and how far her weight lies from it (radius for roll, pitch and turning). */
  weightAt: number; radius: { roll: number; pitch: number; yaw: number }
  /** How far sideways her weight and the push of the water stand apart when she leans, metres: a, b and c of a sin(lean) + b sin(2 lean) + c sin(3 lean). This is what brings her upright, and past the angle where it crosses zero, what keeps her upside down. */
  righting: [number, number, number]
  /** Kilograms of water the drawn hull holds aside, where that is not her mass: the size of the waves she makes follows this. */ shown?: number
  /** Half breadth at the waterline and depth of the keel, as shares of beam / 2 and draft, for a place from -1 (stern) to 1 (bow). */
  plan: (t: number) => number; keel: (t: number) => number
  /** Height of the deck edge above the waterline, metres. */
  sheer: (t: number) => number
  propeller: { x: number; depth: number; diameter: number; turns: number; hand: 1 | -1 }        // turns: most a second. hand: 1 turns clockwise seen from astern
  rudder: { x: number; area: number; aspect: number; most: number }
  wind: { side: number; front: number; height: number; x: number }                                // areas the wind sees, m2, and where it pushes
  /** Where her stern runs on beyond the waterline: how far aft, half her width there, and how high its bottom has risen by then. */ counter?: { x: number; half: number; rise: number }
  /** Roughness of the hull and its fittings: friction as a multiple of a smooth plate's. */
  rough: number
  sails?: Sail[]
  /** Anchor gear: where the chain leaves her, kilograms of anchor, kilograms of chain a metre, and metres of chain in the locker. */ tackle?: { x: number; y: number; z: number; anchor: number; chain: number; long: number }
}
/** What the boat meets at a place: height of the surface, the water's own movement, the ground, how muddy it is (0 to 1), and the wind. */
/** grip: what the bottom is made of there, each 0 to 1: mud, weed, rock. Left out, only the mud counts. */
export interface Around { /** Told before a frame's steps how many seconds they cover, and before each step how long it is, so the water can move on between them. */ start?: (s: number) => void; tick?: (s: number) => void; grip?: (x: number, z: number) => readonly [number, number, number]; surface: (x: number, z: number) => number; bed: (x: number, z: number) => number; mud: (x: number, z: number) => number; flow: [number, number]; wind: [number, number] }
const ACROSS = 5, ALONG = 13, clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b)
export const STEP = 1 / 120
/** Thrust falls as she gathers way: a straight line fitted to common three-bladed propellers. Estimated. */
const pull = (j: number) => 0.36 * (1 - j / 0.85)
/** The share of full revs the engine can hold: from a standstill the propeller bites hardest and a diesel labours, and it only gets up to full revs once she runs at about 0.3 on the usual scale of way over revs. Estimated from common propeller curves. */
const labour = (j: number) => Math.sqrt(0.684 / clamp(1 - j / 0.95, 0.684, 1.5))
/** How hard a sail pulls across and along the wind, by the angle it makes to it in radians. It pulls best at about 20 degrees, then the flow lets go and it is only pushed. Rounded from published wind-tunnel curves for cloth sails, from memory (estimated). */
const CUT = [0, 0.09, 0.18, 0.27, 0.36, 0.5, 0.75, 1.05, 1.3, 1.571], LIFT = [0, 0.45, 0.9, 1.25, 1.42, 1.3, 1.02, 0.62, 0.32, 0], DRAG = [0.09, 0.04, 0.045, 0.07, 0.14, 0.33, 0.68, 0.98, 1.14, 1.2]
const curve = (t: number[], a: number) => { let i = 0; while (i < CUT.length - 2 && a > CUT[i + 1]) i++; return t[i] + (t[i + 1] - t[i]) * clamp((a - CUT[i]) / (CUT[i + 1] - CUT[i]), 0, 1) }
export class Vessel {
  def: VesselDefinition
  x = 0; y = 0; z = 0; heading = 0; roll = 0; pitch = 0
  /** Speed over the ground in body axes (forward, up, to starboard) and turning speeds. */
  u = 0; vy = 0; v = 0; p = 0; q = 0; r = 0
  /** Asked for by the hand on them: -1 to 1. */ throttle = 0; helm = 0
  /** Where they are now: turns a second, and radians, positive steering to starboard. */ turns = 0; rudder = 0
  /** Worked out each step for the water: speed added by the propeller, force on the ground, how her waterline sits against the water (metres; per metre forward; per metre to starboard), water under the keel. */
  /** Sails: 1 set, 0 furled. How far each has swung out, radians, positive to port. The side the wind comes over: 1 starboard, -1 port. */ hoist = 0; swing: number[] = []; tack = 1; /** Share of the sails left up: the crew shortens them above about 20 knots of felt wind. */ reef = 0
  /** Who trims and who shortens sail: the crew, or the hands on the ropes. sheet: how far each sail's rope lets it out, 0 hauled in to 1. want: how much of each sail is asked for, 0 to 1. The crew writes both, so taking over starts from where they are. up: how much is up now. bite: angle each sail makes to the wind, radians. */
  /** The side the headsails are held out against the wind, to push her bow round; 0 when they are not. */ aback = 0
  crewTrims = true; crewReefs = true; sheet: number[] = []; want: number[] = []; up: number[] = []; bite: number[] = []
  /** What is left of each sail, 0 to 1, and how hard each pulls now, newtons. */ whole = [1, 1, 1, 1]; load = [0, 0, 0, 0]; /** Sea water inside her, tonnes, and how far ahead of her middle it lies, m. */ flood = 0; floodAt = 0
  /** The wind she feels: m/s, and radians off the bow, positive over the starboard side. */ air = 0; airFrom = 0
  /** Pull of the sails, newtons, forward and to starboard. */ drive = 0; press = 0
  jet = 0; thrust = 0; aground = 0; scrape = 0; sit = [0, 0, 0]; under = 9
  /** Ropes ashore: where each is made fast on her (body axes) and on the pontoon (world), and its length, metres. They only pull. */ ropes: { x: number; y: number; z: number; to: [number, number, number]; long: number }[] = []
  /** The anchor. out, want: metres of chain let out, now and asked for. down: on the bottom. x, y, z: where it is, in the world. set: how far it has dug in, 0 to 1. hold: the most it can hold now, newtons. drag: how fast it is slipping, m/s. */
  anchor = { out: 0, want: 0, down: false, x: 0, y: 0, z: 0, set: 0, hold: 0, drag: 0, /** How fast the chain is running out, m/s. */ fall: 0, hang: newHang() }
  /** A line is wound round her propeller: it will not turn. */ fouled = false
  /** How fast her bow drives down into the water, m/s, and how much of a breaking crest is on her side. */ plunge = 0; struck = 0; private bowWas = 0
  private cols: { x: number; z: number; area: number; deep: number; top: number }[] = []; private feet: { x: number; y: number; z: number }[] = []; private owed = 0; private slices: { x: number; deep: number; dx: number; a: number }[] = []; private swayMass = 0; /** Where the keel ends, aft: its slice, and metres from the middle. */ private heel = 0; private keelEnd = 0
  constructor(def: VesselDefinition) {
    this.def = def; const L = def.waterline, dx = L / ALONG
    for (const s of def.sails ?? []) { const [a, b, c] = [s.foot, s.head, s.clew]; this.cloth.push({ area: Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2, x: a[0], y: (a[1] + b[1] + c[1]) / 3, chord: (a[0] - c[0]) * 0.6 }); this.swing.push(s.least); this.sheet.push(0); this.want.push(1); this.up.push(0); this.bite.push(0) }
    for (let i = 0; i < ALONG; i++) {
      const t = (i + 0.5) / ALONG * 2 - 1, b = def.plan(t) * def.beam / 2 * 0.95, x = t * L / 2, deep = def.keel(t) * def.draft
      for (let j = 0; j < ACROSS; j++) { const s = (j + 0.5) / ACROSS * 2 - 1; this.cols.push({ x, z: s * b, area: dx * 2 * b / ACROSS, deep: (1 - Math.abs(s) ** 2.4) * (0.35 + 0.65 * def.keel(t)) * def.plan(t) ** 0.5, top: def.sheer(t) }) }
      const a = RHO * Math.PI / 2 * deep * deep * 0.75; this.slices.push({ x, deep, dx, a }); this.swayMass += a * dx
    }
    this.heel = Math.max(this.slices.findIndex(s => s.deep > def.draft * 0.5), 0); let end = -1; while (end < 0 && def.keel(end) < 0.5) end += 0.002; this.keelEnd = end * L / 2
    // The body of the hull is made just deep enough to float her weight at the drawn waterline.
    const k = def.mass / RHO / this.cols.reduce((s, c) => s + c.area * c.deep, 0); for (const c of this.cols) c.deep *= k
    // Trim: her weight is put over the middle of what floats her.
    const mx = this.cols.reduce((s, c) => s + c.area * c.deep * c.x, 0) / this.cols.reduce((s, c) => s + c.area * c.deep, 0); this.gx = mx
    for (const t of [-0.75, -0.4, 0, 0.35, 0.65]) this.feet.push({ x: t * L / 2, y: -def.keel(t) * def.draft, z: 0 })
    for (const t of [-0.4, 0.3]) for (const s of [-1, 1]) this.feet.push({ x: t * L / 2, y: -def.draft * 0.29, z: s * def.beam * 0.4 })       // the turn of her side, which she comes down on when she falls over aground (place estimated)
  }
  private swell: number[] | null = null; private heave = [0, 0, 0]; private before: number[] | null = null; private rising: number[] = new Array(ALONG).fill(0)
  private gx: number; private cloth: { area: number; x: number; y: number; chord: number }[] = []
  /** Half breadth at the waterline in metres, and depth of the hull's body, for the shape drawn in the water. */
  get bodyDepth() { return Math.max(...this.cols.map(c => c.deep)) * (this.def.shown ?? this.def.mass) / this.def.mass }
  /** Sets her down at rest in the water, so moving with the tide. */
  put(x: number, z: number, heading: number, level = 0, [fx, fz] = [0, 0]) { this.true6 = null; this.whole.fill(1); this.flood = 0; const c = Math.cos(heading), s = Math.sin(heading); this.ropes = []; this.fouled = false; this.aback = 0; Object.assign(this.anchor, { out: 0, want: 0, down: false, set: 0, hold: 0, drag: 0, fall: 0 }); this.swell = this.before = null; this.heave.fill(0); this.rising.fill(0); Object.assign(this, { x, z, y: level, heading, roll: 0, pitch: 0, u: fx * c + fz * s, vy: 0, v: fz * c - fx * s, p: 0, q: 0, r: 0, turns: 0, rudder: 0, throttle: 0, helm: 0, jet: 0, thrust: 0, aground: 0, scrape: 0, reef: 0, drive: 0, press: 0, plunge: 0, struck: 0, bowWas: 0 }) }
  /** World place of a point given in body axes. */
  world(bx: number, by: number, bz: number): [number, number, number] {
    const cr = Math.cos(this.roll), sr = Math.sin(this.roll), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), ch = Math.cos(this.heading), sh = Math.sin(this.heading)
    const y1 = by * cr - bz * sr, z1 = by * sr + bz * cr, x2 = bx * cp - y1 * sp, y2 = bx * sp + y1 * cp; return [this.x + x2 * ch - z1 * sh, this.y + y2, this.z + x2 * sh + z1 * ch]
  }
  private true6: number[] | null = null; private shown6 = [0, 0, 0, 0, 0, 0]
  /** Steps at the fixed rate, then shows her where she will be at the moment of the picture: up to one step ahead, by her own speed. Without this a picture falls now just before, now just after a step, and she seems to shiver at speed. */
  run(dt: number, w: Around) {
    if (this.true6) { const t = this.true6, s = this.shown6; this.x += t[0] - s[0]; this.y += t[1] - s[1]; this.z += t[2] - s[2]; this.heading += t[3] - s[3]; this.pitch += t[4] - s[4]; this.roll += t[5] - s[5] }
    this.owed = Math.min(this.owed + dt, 0.1); w.start?.(this.owed); while (this.owed >= STEP - 1e-9) { this.owed -= STEP; w.tick?.(STEP); this.step(w) }
    const o = this.owed, c = Math.cos(this.heading), s = Math.sin(this.heading); this.true6 = [this.x, this.y, this.z, this.heading, this.pitch, this.roll]; this.x += o * (this.u * c - this.v * s); this.z += o * (this.u * s + this.v * c); this.y += o * this.vy; this.heading += o * this.r; this.pitch += o * this.q; this.roll += o * this.p; this.shown6 = [this.x, this.y, this.z, this.heading, this.pitch, this.roll]
  }
  step(w: Around) {
    const d = this.def, h = STEP, ch = Math.cos(this.heading), sh = Math.sin(this.heading), P = d.propeller, L = d.waterline
    const most = P.turns * labour(Math.abs(this.turns) > 0.3 ? this.u * 0.8 / (Math.abs(this.turns) * P.diameter) * Math.sign(this.turns) : 0), rev = this.fouled ? 0 : clamp(this.throttle * P.turns * (this.throttle < 0 ? 0.7 : 1), -most, most), quick = this.fouled ? 0.5 : 5; this.turns += clamp(rev - this.turns, -P.turns * h / quick, P.turns * h / quick); this.rudder += clamp(this.helm * d.rudder.most - this.rudder, -0.35 * h, 0.35 * h)
    // Speed through the water: the tide carries water and boat alike.
    const [fx, fz] = w.flow, u = this.u - (fx * ch + fz * sh), v = this.v - (-fx * sh + fz * ch), r = this.r
    const wet9 = this.flood * 1000 * G; let X = 0, Y = -d.mass * G - wet9, Z = 0, K = 0, M = -wet9 * (this.floodAt - this.gx) * Math.min(this.flood / 6, 1) * Math.cos(this.pitch), N = 0                        // forces forward, up, to starboard; turning about the same axes: roll, turning to starboard, bow up
    // Floating: each upright column of the hull is pushed up by the water it holds aside, square to the water's slope.
    const level: number[] = [], cosRoll = Math.cos(this.roll); let s0 = 0, sx = 0, sz = 0, w0 = 0, w1 = 0, w2 = 0, ax = 0, az = 0, all = 0
    for (const c of this.cols) { const [wx, , wz] = this.world(c.x, 0, c.z); level.push(w.surface(wx, wz)) }
    this.cols.forEach((c, i) => {
      const j = i % ACROSS, k = i - j, bow = Math.min(k + ACROSS, this.cols.length - ACROSS) + j, aft = Math.max(k - ACROSS, 0) + j, a = this.cols[k], b = this.cols[k + ACROSS - 1]
      const slopeX = (level[bow] - level[aft]) / (this.cols[bow].x - this.cols[aft].x), slopeZ = b.z - a.z > 0.3 ? (level[k + ACROSS - 1] - level[k]) / (b.z - a.z) * 0.75 : 0       // a hull this deep feels about three quarters of the slope at the surface (estimated)
      const [, yk] = this.world(c.x, 0, c.z), turned = (1 - cosRoll) / 2, low = c.deep * (1 - turned) + (c.top + 0.9) * turned, high = c.top * (1 - turned) + c.deep * turned, wet = clamp(level[i] - yk + low, 0, low + high), over = Math.max(wet - low, 0), t = 2 * c.x / L
      const wade = this.aground > 0 ? clamp((level[i] - w.bed(this.x + c.x * ch - c.z * sh, this.z + c.x * sh + c.z * ch)) / (d.draft * 0.7), 0, 1) : 1        // left by the tide, there is less and less water to hold her up
      const F = wade * RHO * G * c.area * (wet + over * (0.3 + 2.4 * t ** 4)), yb = -low + wet / 2, still = wet > 0 ? RHO * G * c.area * c.deep : 0        // her sides flare, and bow and counter run on beyond the waterline: they lift harder the deeper they are pushed (sizes estimated)
      const lx = c.x - this.gx - (yb - d.weightAt) * Math.sin(this.pitch)
      Y += F; M += F * lx; X -= still * slopeX * 0.8; Z -= still * slopeZ; N -= still * (slopeZ * lx - slopeX * c.z)        // sliding down the slope of a wave: this is what makes her surf
      const e = level[i] - yk; s0 += e * c.area; sx += e * c.area * c.x; sz += e * c.area * c.z; w0 += level[i] * c.area; w1 += level[i] * c.area * c.x; w2 += level[i] * c.area * c.z; ax += c.area * c.x * c.x; az += c.area * c.z * c.z; all += c.area
    })
    this.sit = [s0 / all, sx / ax, sz / az]
    // Coming upright: her lean against the slope of the water under her, by the curve in her definition. A hull this deep feels about three quarters of the slope at the surface (estimated).
    const across = w2 / az, along = w1 / ax, lean = this.roll + Math.atan(across * 0.75), [ga, gb, gc] = d.righting; K -= d.mass * G * Math.max(1 - this.aground, 0) * (1 - 0.55 * clamp(this.flood / 40, 0, 1)) * (ga * Math.sin(lean) + gb * Math.sin(2 * lean) + gc * Math.sin(3 * lean))
    // A crest steep enough to break falls on her side: a sheet of water moving as fast as the wave, over the top of her weight (estimated). This, not the wind, is what turns a heavy boat over.
    this.struck = clamp((Math.abs(across) - 0.3 + 0.13 * clamp((Math.abs(this.heave[0]) - 0.9) / 1.2, 0, 1)) / 0.12, 0, 1); if (this.struck > 0) { const hit = -Math.sign(across) * this.struck * 0.5 * RHO * Math.min(20 + 14 * this.heave[0] ** 2, 110) * L * 0.8 * Math.max(cosRoll, 0.5); Z += hit; K += hit * 2 }
    const bow = this.sit[0] + this.sit[1] * L * 0.45; this.plunge += ((bow - this.bowWas) / h - this.plunge) * Math.min(h / 0.06, 1); this.bowWas = bow
    // How fast the water under her rises and tilts. Only her movement against the water costs energy; one that rides up and down with it feels no drag and is not pushed along.
    const tilt = [w0 / all, w1 / ax, w2 / az]; if (!this.swell) this.swell = tilt; for (let i = 0; i < 3; i++) { this.heave[i] += ((tilt[i] - this.swell[i]) / h - this.heave[i]) * h / 0.12; this.swell[i] = tilt[i] } const pR = this.p + this.heave[2] * 0.75
    // Making waves by bobbing takes energy out. Shares of critical damping estimated: heavy hulls stop bobbing within a swing or two, and roll on for several.
    // The waves she makes this way carry off her speed too: the usual rule for how much head seas slow a hull (Gerritsma and Beukelman 1972), with waves taken to run at 5 m/s.
    const kh = RHO * G * all, mh = d.mass * 1.9, mp = d.mass * d.radius.pitch ** 2 * 1.8, bh = 2 * Math.sqrt(kh * mh), mr = d.mass * d.radius.roll ** 2 * 1.2
    // Worked out in strips along her length. The water pushes her by how fast it rises itself, not by how fast she meets the wave, so driving into a sea her own way through it is taken off; of the two the smaller counts. And the water's acceleration carries her with it, as it carries the water she takes the place of: a boat lying in a long swell goes up and down like a cork. (After the usual strip theory for ships in waves, much simplified.)
    let lost = 0; const now = this.before ?? new Array<number>(ALONG); for (let k = 0; k < ALONG; k++) {
      const o = k * ACROSS, c = this.cols[o], f = Math.min(k + 1, ALONG - 1) * ACROSS, g = Math.max(k - 1, 0) * ACROSS, share = c.area * ACROSS / all, lx = c.x - this.gx; let mean = 0, slope = 0; for (let n = 0; n < ACROSS; n++) { mean += level[o + n] / ACROSS; slope += (level[f + n] - level[g + n]) / ACROSS } slope /= this.cols[f].x - this.cols[g].x
      const met = this.before ? (mean - now[k]) / h : 0, own = met - u * slope - v * across, rise = met * own > 0 ? Math.sign(met) * Math.min(Math.abs(met), Math.abs(own)) : 0, up = this.before ? (rise - this.rising[k]) / 0.12 : 0; now[k] = mean; this.rising[k] += up * h
      const vr = this.vy + this.q * lx - this.rising[k], F = share * (mh * up - bh * vr); Y += F; M += share * (mh * up - bh * 0.6 * vr) * lx; lost += share * bh * vr * vr
    } this.before = now
    X -= clamp(u / 1.5, -1, 1) * lost / (5 + Math.abs(u))
    K -= 2 * (0.1 + 0.6 * clamp((0.25 - cosRoll) / 0.4, 0, 1)) * Math.sqrt(d.mass * G * (ga + 2 * gb + 3 * gc) * mr) * pR + 0.5 * RHO * 0.9 * d.draft ** 4 * L * 0.6 * Math.abs(pR) * pR
    // Friction and the waves she makes. The wave part climbs steeply near hull speed: fitted by eye to published towing-tank curves for heavy displacement hulls (estimated).
    const sp = Math.abs(u), Fr = sp / Math.sqrt(G * L), wetted = L * (d.beam * 0.75 + d.draft * 1.6), Re = Math.max(sp * L / 1.1e-6, 1e4), cf = 0.075 / (Math.log10(Re) - 2) ** 2
    const shallow = clamp(this.under + d.draft, d.draft, 99), squat = 1 + 0.6 * Math.exp(-(shallow - d.draft) / 0.9)
    X -= Math.sign(u) * squat * (0.5 * RHO * wetted * cf * d.rough * u * u + d.mass * G * 0.012 * Math.min((Fr / 0.35) ** 6.5, 25)) * (u < 0 ? 1.6 : 1)
    // Sideways: the keel as a long low wing while she moves ahead, and plain drag of water passing under and round her when she skids.
    const a = this.swayMass, ax0 = d.mass * 0.06, tail = this.slices[this.heel], stern = this.keelEnd, lift = -Math.abs(u) * tail.a * 0.8 * (v + r * (u >= 0 ? stern : -stern * 0.8)); Z += lift; N += lift * (u >= 0 ? stern : -stern * 0.8); X -= Math.sign(u) * Math.min(lift * lift / (0.5 * RHO * Math.max(u * u, 0.25) * Math.PI * (2 * d.draft) ** 2 * 0.8), Math.abs(lift) * 0.3)        // holding her sideways costs some speed
    let drag = 0; for (const s of this.slices) { const c = v + r * s.x, f = -0.5 * RHO * (0.9 + 1.1 * (2 * s.x / L) ** 2) * s.deep * s.dx * Math.abs(c) * c; Z += f; N += f * s.x; drag += f }
    // Propeller and rudder. The rudder feels the propeller's stream when she drives ahead, and about three quarters of her own speed when she sails (estimated); the stream covers about a third of it (estimated).
    const n = this.turns, D = P.diameter, va = u * 0.8, j = Math.abs(n) > 0.3 ? clamp(va / (n * D), -0.5, 0.85) : 0, T = RHO * n * Math.abs(n) * D ** 4 * pull(j) * (n < 0 ? 0.75 : 1); this.thrust = T
    X += T * 0.82; const ahead = Math.max(va * Math.sign(n || 1), 0), through = Math.sqrt(ahead * ahead + 8 * Math.abs(T) / (RHO * Math.PI * D * D)); this.jet = Math.sign(T) * Math.max(through - ahead, 0)
    const walk = P.hand * T * (T < 0 ? 0.13 : 0.03); Z += walk; N += walk * P.x        // paddle-wheel push: a right-handed propeller swings the stern to port when going astern
    const R = d.rudder, side = v + r * R.x, stream = n > 0 ? through : 0, ur = Math.max(Math.max(va, 0) * 0.5 + stream * 0.36, u * 0.75), flowOver = u >= 0 || n > 0 ? 1 : -0.8, at = this.rudder * flowOver + Math.atan2(side * 0.55, Math.max(ur, 0.4))
    const Lr = -0.5 * RHO * R.area * (n > 0 || u >= 0 ? ur * ur : u * u) * 6.13 * R.aspect / (R.aspect + 2.25) * (Math.abs(at) < 0.45 ? at : Math.sign(at) * 0.45 * (1 - 0.45 * clamp((Math.abs(at) - 0.45) / 0.5, 0, 1))); Z += Lr; N += Lr * R.x; X -= Math.abs(Lr * Math.sin(this.rudder))
    // Leaning in a turn: water pushes sideways on keel and rudder, below her weight, and that tips her outwards. Under way her stern settles a little and her bow lifts, most near hull speed; the propeller pushes from low down and lifts it too. (Sizes estimated; the user remembers the water passing just underneath her stern under motor.)
    K -= (Z - Lr) * (d.draft * 0.5 + d.weightAt) + Lr * (P.depth + d.weightAt); M += T * 0.82 * (P.depth + d.weightAt)
    const way = Math.min((Fr / 0.38) ** 2, 1.5) * Math.sign(u); M += RHO * G * ax * 0.004 * way; Y -= kh * 0.012 * Math.abs(way)
    // Wind on hull, house and masts.
    const wx = w.wind[0] * ch + w.wind[1] * sh - this.u, wz = -w.wind[0] * sh + w.wind[1] * ch - this.v, ws = Math.hypot(wx, wz); X += 0.5 * AIR * d.wind.front * 0.9 * ws * wx; const push = 0.5 * AIR * d.wind.side * 1.05 * ws * wz; Z += push; N += push * d.wind.x; K += push * d.wind.height * Math.max(cosRoll, 0) ** 2
    // Sails: a rope sets how far each can swing out; the wind carries it that far, or until it streams like a flag. A careful crew lets them out or hauls them in, unless the user does, to the angle that pulls best, and let out further when she leans too far.
    this.drive = this.press = 0; this.air = ws; this.airFrom = Math.atan2(-wz, -wx); if (this.hoist <= 0) { this.load.fill(0); this.reef = 0; this.up.fill(0) }
    if (this.hoist > 0 && d.sails && ws > 0.1) {
      if (Math.abs(wz) > 0.12 * ws + 0.05) this.tack = -Math.sign(wz)
      const first = !this.reef, safe = clamp((10.5 / ws) ** 2, 0.12, 1); this.reef += (safe - this.reef) * (first ? 1 : h / 10)
      const from = Math.atan2(Math.abs(wz), -wx), upright = Math.max(cosRoll, 0), over = clamp((Math.abs(this.roll) - 0.36) / 0.2, 0, 1)
      // From a standstill the after sails would only swing her up into the wind, where she stops. So until she has way on, the crew lets main and mizzen flap and leaves the headsails to pull. Caught head to wind, they hold the headsails out on the wrong side, which pushes her bow round.
      const slow = this.crewTrims ? 1 - clamp((this.u - 0.5) / 0.8, 0, 1) : 0; if (!this.crewTrims || from > 0.95 || this.u > 1.1) this.aback = 0; else if (!this.aback && from < 0.6 && this.u < 0.35) this.aback = this.tack
      d.sails.forEach((s, i) => {
        if (this.crewReefs) this.want[i] = i === 2 ? 1 - 0.6 * (1 - this.reef) : this.reef; if (this.crewTrims) this.sheet[i] = clamp((from - 0.34 * (1 - Math.max(over, i < 2 ? slow : 0)) - s.least) / (s.most - s.least), 0, 1)
        this.up[i] += first ? this.want[i] - this.up[i] : clamp(this.want[i] - this.up[i], -h * 0.12, h * 0.12)
        const c = this.cloth[i], left = this.up[i], high = i < 2 ? s.foot[1] + (c.y - s.foot[1]) * left : c.y, out = this.tack * Math.min(s.least + (s.most - s.least) * this.sheet[i], from) * (this.aback && i > 1 ? 0 : 1) - (this.aback && i > 1 ? this.aback * 0.6 : 0); this.swing[i] += clamp((out - this.swing[i]) * h * 0.9, -h * 0.9, h * 0.9)
        // Rolling swings the sail through the air, and the air holds it back: sails steady a boat.
        const wz1 = wz - this.p * high, ws1 = Math.max(Math.hypot(wx, wz1), 0.1), from1 = Math.atan2(Math.abs(wz1), -wx), gust = ws1 * (high / 10) ** 0.11, at = -Math.sign(wz1 || 1) * this.swing[i], angle = this.bite[i] = clamp(from1 - at, 0, Math.PI), cut = Math.min(angle, Math.PI - angle), hid = i > 1 ? 1 - 0.65 * clamp((from - 2.1) / 0.8, 0, 1) : 1        // running before the wind the headsails hide behind the mainsail
        const cl = angle < Math.PI / 2 ? curve(LIFT, cut) * s.share * hid : 0, q = 0.5 * AIR * gust * gust * c.area * this.whole[i] * left * this.hoist * upright * upright, cd = (curve(DRAG, cut) * s.share + cl * cl / (Math.PI * 3.6)) * hid, ex = wx / ws1, ez = wz1 / ws1
        const FX = q * (cd * ex + cl * Math.abs(ez)), FZ = q * (cd * ez - cl * ex * Math.sign(ez || 1)), px = c.x - c.chord * Math.cos(this.swing[i]), pz = -c.chord * Math.sin(this.swing[i]) + high * Math.sin(this.roll)
        this.load[i] = Math.hypot(FX, FZ); this.drive += FX; this.press += FZ; N += px * FZ - pz * FX; K += FZ * (high - d.weightAt) * upright; M -= FX * (high - d.weightAt)
      }); X += this.drive; Z += this.press
    }
    // Ropes ashore: nylon, which gives about a tenth of its length before it pulls hard (stiffness estimated).
    for (const o of this.ropes) {
      const [px, , pz] = this.world(o.x, o.y, o.z), dx = o.to[0] - px, dz = o.to[1] - pz, far = Math.max(Math.hypot(dx, dz), 0.01), stretch = far - o.long; if (stretch <= 0) continue
      const ex = dx / far * ch + dz / far * sh, ez = dz / far * ch - dx / far * sh, away = -(this.u * ex + (this.v + this.r * o.x) * ez), F = clamp(45000 * stretch + 14000 * away, 0, 90000); X += F * ex; Z += F * ez; N += F * (ez * o.x - ex * o.z)
    }
    if (this.fouled) X -= 160 * u * Math.abs(u) + 250 * clamp(u, -1, 1)        // towing somebody's crab pot by the propeller (estimated)
    // The anchor. The chain's weight does most of the work: she has to lift it off the bottom before she pulls on the anchor itself, and an upward pull breaks it out.
    const A = this.anchor, gear = d.tackle; if (gear && (A.out > 0 || A.want > 0)) {
      const [px, py, pz] = this.world(gear.x, gear.y, gear.z), pulls = A.want < A.out - 0.01, w1 = gear.chain * G * 0.87, stuck = pulls && A.hang.pull + A.hang.top > 9000, drops = !A.down && !pulls && A.want > A.out + 0.01
      // Let go, the anchor falls with its weight: freely through the air, then as fast as the water lets it, about 3 m/s. On the bottom the chain runs out over the roller at the speed the brake allows. The windlass brings it in slowly, and a hard pull stalls it (speeds and strength estimated).
      if (drops) A.fall = A.out < 0.05 || A.y > w.surface(px, pz) ? Math.min(A.fall + 8.5 * h, 6) : A.fall + (3 - A.fall) * (1 - Math.exp(-3.5 * h)); else A.fall = 0
      if (!stuck) A.out = clamp(A.out + clamp(A.want - A.out, -0.6 * h, (drops ? A.fall : 1.1) * h), 0, gear.long)
      if (A.down) {
        const high = Math.max(py - A.y, 0.1), dx = A.x - px, dz = A.z - pz, far = Math.max(Math.hypot(dx, dz), 1e-3), H = hang(high, far, A.out, w1, A.hang)
        if (pulls && A.out < high + 0.4) { A.down = false; A.set = 0; A.drag = 0; H.pull = 0 } else {
          // What the bottom gives, in anchor weights: sand 28, soft mud 11, less through weed, little on rock (rounded from published tests of plough anchors; they vary widely). Freshly dropped it only scratches, and digs in as it is dragged.
          const [mud, weed, rock] = w.grip ? w.grip(A.x, A.z) : [w.mud(A.x, A.z), 0, 0], hard = (28 - 17 * mud) * (1 - 0.55 * weed) * (1 - rock) + 7 * rock, angle = Math.atan2(H.foot, Math.max(H.pull, 1)), bite = clamp(1 - angle / 0.45, 0.08, 1); A.hold = gear.anchor * G * hard * bite * (0.2 + 0.8 * A.set)
          const over = H.pull / Math.max(A.hold, 1); A.drag = over > 1 ? Math.min((over - 1) * 1.5, 1.5) : 0; if (A.drag > 0) { A.x -= dx / far * A.drag * h; A.z -= dz / far * A.drag * h; A.y = w.bed(A.x, A.z); A.set = clamp(A.set + A.drag * h / 2.5 * (bite > 0.5 ? 1 : -1.5), 0, 1) } else if (A.set < 0.5 && over > 0.5) A.set += h * 0.02
          const ex = dx / far * ch + dz / far * sh, ez = dz / far * ch - dx / far * sh, away = -(this.u * ex + (this.v + this.r * gear.x) * ez), F = H.pull > 1 ? clamp(Math.min(H.pull, A.hold * 1.6 + 500) + 2500 * away * clamp(H.pull / 2000, 0, 1), 0, 60000) : 0; X += F * ex; Z += F * ez; N += F * (ez * gear.x - ex * gear.z); Y -= H.top; M -= H.top * (gear.x - this.gx)
        }
      }
      if (!A.down) { A.hang.pull = 0; A.hang.top = A.out * w1; const bed = w.bed(px, pz); A.x = px; A.z = pz; A.y = py - A.out; if (A.y <= bed) { A.y = bed; if (!pulls) { A.down = true; A.set = 0 } } }
    }
    // The ground: hard sand holds her up at once, mud gives way and lets the keel sink in and plough.
    let touch = 0, slide = 0, gap = 99
    for (const f of this.feet) {
      const [px, py, pz] = this.world(f.x, f.y, f.z), bed = w.bed(px, pz), deep = bed - py; gap = Math.min(gap, -deep); if (deep <= 0) continue
      const mud = w.mud(px, pz), stiff = 420000 * (1 - mud) + 55000 * mud, sink = this.vy + this.q * f.x, up = Math.max(stiff * deep - stiff * 0.12 * sink, 0), gx = this.u, gz = this.v + this.r * f.x, g = Math.hypot(gx, gz), grip = (up * (0.42 * (1 - mud) + 0.22 * mud) + mud * 26000 * Math.min(deep, 0.6)) / Math.max(g, 0.06)
      Y += up; M += up * (f.x - this.gx); X -= grip * gx; Z -= grip * gz; N -= grip * gz * f.x; K += grip * gz * f.y * 0.5 - up * (f.y * Math.sin(this.roll) + f.z * cosRoll - d.weightAt * Math.sin(this.roll));       // held up from below, she topples to one side as the water leaves her
       touch += up; slide += up * g
    }
    this.under = gap; this.aground = touch / (d.mass * G); this.scrape = slide / (d.mass * G)
    // Moving: her own weight and the water that must move with her. The odd terms come from turning axes and from water pushed aside unevenly.
    const m = d.mass, iz = m * d.radius.yaw ** 2 + a * L * L / 14
    this.u += h * (X + (m * this.v + a * 0.35 * v) * r) / (m + ax0); this.v += h * (Z - (m * this.u + ax0 * u) * r) / (m + a); this.r += h * (N - (a - ax0) * u * v * 0.55) / iz        // 0.55 and 0.35: a real hull holds less water than the theory says (estimated)
    this.vy += h * Y / mh; this.q += h * M / mp; this.p += h * K / mr
    this.x += h * (this.u * ch - this.v * sh); this.z += h * (this.u * sh + this.v * ch); this.y += h * this.vy; this.heading += h * this.r; this.pitch = clamp(this.pitch + h * this.q, -0.7, 0.7); this.roll += h * this.p; if (Math.abs(this.roll) > Math.PI) this.roll -= Math.sign(this.roll) * 2 * Math.PI; void drag; void along
  }
}
/** Height of the wave at a bow moving at this speed through the water: Noblesse and others 2008, from memory. half: half the angle of the bow at the waterline, radians. */
export const bowWave = (speed: number, draft: number, half: number) => speed * speed / G * 2.2 / (1 + speed / Math.sqrt(G * draft)) * Math.tan(half) / Math.cos(half)
