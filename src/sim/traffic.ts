// Other vessels on the bay, and aircraft coming and going over it. No graphics. Everybody's place follows from the clock alone, so time can be sped up, set back or jumped.
// Ships keep to the marked channel: the way runs between the mapped beacons and buoys and the deepest surveyed water. How many there are, their sizes, speeds and hours are estimated; every vessel is made up, unless live positions are handed to report().
import { toWorld } from './geo.ts'
export type Kind = 'box' | 'tanker' | 'cars' | 'yacht' | 'cruiser' | 'sports' | 'trawler'
type P = [number, number]
/** aim: which way she points, radians, 0 east. heel: leaning over, radians, positive to starboard. sail: 0 furled, 1 or -1 with the boom out to port or starboard. */
export interface Craft { id: string; kind: Kind; x: number; z: number; aim: number; speed: number; long: number; beam: number; heel: number; sail: number; anchored: boolean; tone: number; live?: boolean }
/** Waves that leave a moving hull in a V. k: radians a metre. ahead: cosine of the angle their crests travel at from her course. spread: how fast the arms open. high: half the height from trough to crest near her. */
export interface Train { x: number; z: number; c: number; s: number; long: number; beam: number; speed: number; k: number; ahead: number; spread: number; high: number }
export const MOST_TRAINS = 4, G = 9.81
const LENGTH: Record<Kind, number> = { box: 215, tanker: 183, cars: 200, yacht: 11, cruiser: 13, sports: 7.5, trawler: 16 }, BEAM: Record<Kind, number> = { box: 32, tanker: 32, cars: 32, yacht: 3.5, cruiser: 4.4, sports: 2.5, trawler: 5 }
/** Half the height of the waves near her at her usual speed, metres. Estimated. */
const WAVE: Record<Kind, [number, number]> = { box: [0.5, 7.2], tanker: [0.45, 6.2], cars: [0.48, 7.2], yacht: [0.05, 2.8], cruiser: [0.18, 9], sports: [0.13, 11], trawler: [0.12, 4] }
const smooth = (a: number, b: number, v: number) => { const t = Math.min(Math.max((v - a) / (b - a), 0), 1); return t * t * (3 - 2 * t) }
const chance = (...n: number[]) => { let h = 2166136261; for (const v of n) h = Math.imul(h ^ (v | 0), 16777619) ^ (h >>> 15); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
/** A line of points with its corners cut round, and any place along it. */
export class Way {
  at: P[]; run: number[] = [0]; long: number
  constructor(p: P[], rounds = 3) { for (let k = 0; k < rounds; k++) p = p.flatMap((a, i) => { if (i === 0) return [a]; const b = p[i - 1], q: P[] = [[b[0] * 0.75 + a[0] * 0.25, b[1] * 0.75 + a[1] * 0.25], [b[0] * 0.25 + a[0] * 0.75, b[1] * 0.25 + a[1] * 0.75]]; return i === p.length - 1 ? [...q, a] : q }); this.at = p; for (let i = 1; i < p.length; i++) this.run.push(this.run[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); this.long = this.run[p.length - 1] }
  place(s: number): [number, number, number] { s = Math.min(Math.max(s, 0), this.long); let a = 0, b = this.run.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (this.run[m] <= s) a = m; else b = m } const p = this.at[a], q = this.at[b], t = (s - this.run[a]) / (this.run[b] - this.run[a] || 1); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, Math.atan2(q[1] - p[1], q[0] - p[0])] }
}
/** The ships' way in: from the sea north of the bay, past North West 10, down inside Moreton Island and along the Bar cutting to the river. */
export const SHIPS = new Way([[-9000, -41000], [-4200, -31000], [-2500, -25500], [-1900, -22500], [-100, -20100], [1700, -18300], [2900, -17650], [5700, -16400], [6600, -15400], [6810, -12325], [8300, -9900], [8000, -8500], [7930, -7500], [8230, -6700], [8400, -5900], [8450, -5100], [7700, -3500], [6600, -700], [4200, -300], [3900, 1200], [3900, 3900], [2700, 5600], [900, 7550], [-1500, 9900], [-3300, 12030], [-4933, 14632], [-6400, 16950]], 2)
const SLOW = 6000, V1 = 3.5, GAP = 6200
/** How far a ship that left the river has gone after so many seconds: slowly down the cutting, then up to speed. */
const gone = (t: number, v: number) => { const t1 = 2 * SLOW / (V1 + v); return t < t1 ? V1 * t + (v - V1) / t1 * t * t / 2 : SLOW + v * (t - t1) }, takes = (d: number, v: number) => 2 * SLOW / (V1 + v) + (d - SLOW) / v, paceAt = (d: number, v: number) => d < SLOW ? Math.sqrt(V1 * V1 + (v * v - V1 * V1) * d / SLOW) : v
/** Out of Scarborough harbour between the beacons. Drawn after tools/build_harbour.py. */
const OUT: P[] = [[-13440, -905], [-13600, -928], [-13694, -928], [-13810, -941], [-13878, -1014], [-13851, -1540], [-13750, -2300]]
interface Trip { kind: Kind; way: Way; leaves: number; stays: number; speed: number; limit: number; often: number }
const trip = (kind: Kind, leaves: number, stays: number, speed: number, limit: number, often: number, p: P[]): Trip => ({ kind, leaves, stays, speed, limit, often, way: new Way([...OUT, ...p], 2) })
/** Where they go and when: made up. limit: they stay home in more wind than this, m/s. */
export const TRIPS: Trip[] = [
  trip('yacht', 7.5, 2.5, 3, 12, 0.8, [[-12000, -4200], [-7000, -5200], [-1500, -4000], [3000, -3800]]), trip('yacht', 9.2, 1, 2.8, 12, 0.8, [[-11000, -3600], [-6500, -1500], [-4200, 3000], [-6500, 5200]]), trip('yacht', 10.4, 0.5, 2.6, 11, 0.7, [[-12500, -5000], [-11500, -8000], [-8000, -8600]]), trip('yacht', 12.6, 0.7, 2.9, 11, 0.7, [[-10500, -3200], [-7000, -200], [-7600, 2600]]), trip('yacht', 14.1, 0.3, 2.7, 10, 0.6, [[-11800, -3500], [-9000, -3000], [-6500, -4200]]),
  trip('cruiser', 8.4, 5.5, 8.5, 9, 0.8, [[-11500, -3800], [-4000, -3400], [4500, -2600], [9200, 1300]]), trip('cruiser', 9.6, 3, 9, 9, 0.6, [[-11000, -3400], [-3500, -2000], [5200, 1500], [9300, 3600]]), trip('cruiser', 13.2, 2, 8, 9, 0.5, [[-12000, -5000], [-9000, -9800], [-7700, -10700]]),
  trip('sports', 4.8, 4, 10.5, 7.5, 0.8, [[-11800, -3300], [-9200, -3500]]), trip('sports', 5.4, 5, 11, 7.5, 0.8, [[-12600, -4600], [-11200, -6200]]), trip('sports', 6.2, 3.5, 11, 7.5, 0.7, [[-10800, -2700], [-9900, -900], [-9600, 1500]]), trip('sports', 14.6, 3, 10.5, 7.5, 0.7, [[-11800, -3500], [-10300, -4600]]), trip('sports', 16.8, 4, 10.5, 7.5, 0.5, [[-12400, -3400], [-11300, -3000]]),
  trip('trawler', 17.6, 6, 3.6, 12, 0.8, [[-11500, -4000], [-6000, -6200], [500, -5600], [1500, -1000], [-4500, -600]]), trip('trawler', 18.4, 5, 3.6, 12, 0.7, [[-11000, -3500], [-6000, 2200], [-1500, 3500], [-1200, -2500]])
]
const NEAR = 1400, CREEP = 2.6
/** Brisbane's runways lie 25 degrees east of north; from the north, aircraft come in over the bay. Place from the published airport position; the bearing is worked out from the runway's number and the compass error there. */
const FIELD = toWorld(153.127, -27.372), LINE = 25 / 57.2958, UX = Math.sin(LINE), UZ = -Math.cos(LINE)
export interface Plane { x: number; y: number; z: number; /** Way it goes, world. */ vx: number; vz: number; coming: boolean; beat: number }
export class Traffic {
  list: Craft[] = []; trains: Train[] = []; planes: Plane[] = []; private known = new Map<string, Craft & { at: number }>()
  /** Real positions, should there ever be a feed: they take the place of the made-up ships. Kept going on their course between reports, for ten minutes at most. ms: when it was there. */
  report(r: { id: string; lon: number; lat: number; course: number; speed: number; long?: number; kind?: Kind }, ms: number) { const p = toWorld(r.lon, r.lat), kind = r.kind ?? 'box'; this.known.set(r.id, { id: r.id, kind, x: p.x, z: p.z, aim: (r.course - 90) / 57.2958, speed: r.speed, long: r.long ?? LENGTH[kind], beam: (r.long ?? LENGTH[kind]) / LENGTH[kind] * BEAM[kind], heel: 0, sail: 0, anchored: r.speed < 0.3, tone: chance(r.id.length, r.id.charCodeAt(r.id.length - 1)), live: true, at: ms }) }
  /** wind: m/s and degrees it comes from, at an hour of the day in question. */
  update(ms: number, eye: { x: number; z: number }, windAt: (hour: number) => { wind: number; from: number }) {
    const out: Craft[] = this.list = [], t = ms / 1000; for (const [id, k] of this.known) { const s = (ms - k.at) / 1000; if (s > 600 || s < -60) { if (s > 600) this.known.delete(id); continue } out.push({ ...k, x: k.x + Math.cos(k.aim) * k.speed * s, z: k.z + Math.sin(k.aim) * k.speed * s }) }
    if (!out.length) for (let n = Math.floor(t / GAP), k = n - 2; k <= n; k++) {
      const v = 5.8 + chance(k, 3) * 1.8, all = takes(SHIPS.long, v), since = t - (k + chance(k, 1) * 0.45) * GAP; if (since < 0 || since > all) continue
      const inward = chance(k, 2) < 0.5, d = gone(inward ? all - since : since, v), [x, z, a] = SHIPS.place(SHIPS.long - d), q = chance(k, 4), kind: Kind = q < 0.5 ? 'box' : q < 0.8 ? 'tanker' : 'cars', aim = inward ? a : a + Math.PI
      const side = 75; out.push(this.make('ship' + k, kind, x - Math.sin(aim) * side, z + Math.cos(aim) * side, aim, paceAt(d, v), chance(k, 5), 0.82 + chance(k, 6) * 0.25))       // each keeps to her own right
    }
    const hour = (ms / 3.6e6 + 10) % 24, today = Math.floor((ms / 3.6e6 + 10) / 24), now = windAt(hour)
    TRIPS.forEach((q, i) => { for (const day of [today, today - 1]) {
      if (chance(day, i, 7) > q.often) continue; const leaves = q.leaves + chance(day, i, 8) * 0.8, since = (hour + (today - day) * 24 - leaves) * 3600; if (since < 0 || windAt(Math.min(leaves, 23.9)).wind > q.limit) continue
      const slow = NEAR / CREEP, one = slow + (q.way.long - NEAR) / q.speed, stay = q.stays * 3600; if (since > one * 2 + stay) continue
      const back = since > one + stay, s = back ? one * 2 + stay - since : Math.min(since, one), d = s < slow ? s * CREEP : NEAR + (s - slow) * q.speed, there = since > one && !back; let [x, z, aim] = q.way.place(d); if (back) aim += Math.PI
      const ends = smooth(NEAR - 60, NEAR + 200, d), c = this.make(`boat${i}.${day}`, q.kind, x, z, aim, there ? 0 : CREEP + (q.speed - CREEP) * ends, chance(i, 9), 0.85 + chance(i, 10) * 0.35)
      if (there && q.kind !== 'trawler') { c.anchored = true; c.aim = (now.from - 90) / 57.2958 + Math.sin(t / 47 + i * 2) * 0.3 * Math.min(6 / Math.max(now.wind, 2), 1.4) }
      else if (there) { const turn = i + 2 * Math.PI * Math.max(Math.round(stay * 1.4 / 700 / 2 / Math.PI), 1) * (since - one) / stay; c.speed = 1.4; c.x += Math.sin(turn) * 700 - Math.sin(i) * 700; c.z += Math.cos(i) * 700 - Math.cos(turn) * 700; c.aim = turn }      // dragging her net round and round
      else if (q.kind === 'yacht' && ends > 0.5 && now.wind > 2.2) { const off = Math.atan2(Math.sin((now.from - 90) / 57.2958 - aim), Math.cos((now.from - 90) / 57.2958 - aim)); if (Math.abs(off) > 0.8) { c.sail = off > 0 ? 1 : -1; c.heel = -Math.sign(off) * Math.min(now.wind / 12, 1) ** 1.5 * 0.42 * Math.max(Math.sin(Math.abs(off)), 0.15) } }        // off the wind she sails; dead to windward she motors
      out.push(c)
    } })
    out.sort((a, b) => (a.x - eye.x) ** 2 + (a.z - eye.z) ** 2 - (b.x - eye.x) ** 2 - (b.z - eye.z) ** 2)
    this.trains = out.filter(c => c.speed > 1.5 && Math.hypot(c.x - eye.x, c.z - eye.z) < (c.long > 60 ? 3500 : 900)).slice(0, MOST_TRAINS).map(trainOf); this.fly(t, hour, now)
  }
  private make(id: string, kind: Kind, x: number, z: number, aim: number, speed: number, tone: number, size: number): Craft { return { id, kind, x, z, aim, speed, long: LENGTH[kind] * size, beam: BEAM[kind] * size, heel: 0, sail: 0, anchored: false, tone } }
  /** One in or out about every six minutes, fewer in the small hours. With the wind in the north they land from the other side, and only the ones leaving pass over the bay. */
  private fly(t: number, hour: number, w: { wind: number; from: number }) {
    this.planes = []; const north = Math.cos(w.from / 57.2958 - LINE) * w.wind, every = 190, busy = hour > 5.5 && hour < 22.5 ? 0.85 : hour < 5 ? 0.22 : 0.5
    for (let n = Math.floor(t / every), k = n - 4; k <= n; k++) {
      if (chance(k, 21) > busy) continue; const s = t - (k + chance(k, 22) * 0.3) * every, coming = north < 2.6 && chance(k, 23) < 0.55, sway = (chance(k, 24) - 0.5) * 0.5
      if (coming) { const d = 48000 - (s * 78); if (s < 0 || d < 0) continue; const far = Math.max(d - 22000, 0), a = LINE + sway * Math.min(far / 26000, 1), f = [Math.sin(a), -Math.cos(a)]; this.planes.push({ x: FIELD.x + UX * Math.min(d, 22000) + f[0] * far, z: FIELD.z + UZ * Math.min(d, 22000) + f[1] * far, y: 5 + Math.min(d * 0.0524, 1500), vx: -UX, vz: -UZ, coming, beat: chance(k, 25) }) }        // the usual three degrees down
      else if (north > -2.6) { const d = s * 85; if (s < 0 || d > 48000) continue; const far = Math.max(d - 9000, 0), a = LINE + sway * 1.6, f = [Math.sin(a), -Math.cos(a)]; this.planes.push({ x: FIELD.x + UX * Math.min(d, 9000) + f[0] * far, z: FIELD.z + UZ * Math.min(d, 9000) + f[1] * far, y: Math.max((d - 1500) * 0.11, 5), vx: UX, vz: UZ, coming, beat: chance(k, 25) }) }
    }
  }
  /** Keeps a boat from passing through another vessel: shoves her out sideways. Returns how fast they met, m/s, or 0. */
  fend(b: Pushed, long: number, beam: number): number { for (const c of this.list) { const hit = fendOff(c, b, long, beam); if (hit) return hit } return 0 }
  /** A ship that will pass close to this place soon: minutes until then, or null. */
  bearing(x: number, z: number): number | null { for (const c of this.list) { if (c.long < 60 || c.speed < 1) continue; const dx = x - c.x, dz = z - c.z, X = dx * Math.cos(c.aim) + dz * Math.sin(c.aim), Y = dz * Math.cos(c.aim) - dx * Math.sin(c.aim); if (X > 0 && X < c.speed * 420 && Math.abs(Y) < 160) return X / c.speed / 60 } return null }
  /** Height the passing vessels' waves add at a place, metres. */
  lift(x: number, z: number) { let h = 0; for (const t of this.trains) h += waveAt(t, x, z); return h }
}
export interface Pushed { x: number; z: number; heading: number; u: number; v: number }
/** Keeps a boat out of another hull, pushing her off its nearer side. Gives how fast they met, m/s, or 0 if clear. */
export function fendOff(c: { x: number; z: number; aim: number; long: number; beam: number; speed: number }, b: Pushed, long: number, beam: number): number {
  const dx = b.x - c.x, dz = b.z - c.z; if (Math.abs(dx) + Math.abs(dz) > c.long + long * 2) return 0
  const co = Math.cos(c.aim), si = Math.sin(c.aim), X = dx * co + dz * si, Y = dz * co - dx * si, turn = Math.abs(Math.sin(b.heading - c.aim)), wide = c.beam / 2 + beam / 2 + turn * (long - beam) / 2, end = c.long / 2 + beam / 2 + (1 - turn) * (long - beam) / 2
      if (Math.abs(X) >= end || Math.abs(Y) >= wide) return 0; const side = Y < 0 ? -1 : 1, out = (wide - Math.abs(Y)), step = Math.min(out, 0.25) * side, h = Math.cos(b.heading), s = Math.sin(b.heading), vx = b.u * h - b.v * s, vz = b.u * s + b.v * h, hit = Math.hypot(vx - co * c.speed, vz - si * c.speed)
      b.x -= si * step; b.z += co * step; const into = (vz * co - vx * si) * side; if (into < 0) { const nx = -si * side, nz = co * side, ax = vx - nx * into * 1.1, az = vz - nz * into * 1.1; b.u = ax * h + az * s; b.v = az * h - ax * s } return hit || 0.01
}
/** The waves a hull leaves. Their length goes with the square of her speed, but a short hull cannot make waves much longer than herself. */
export function trainOf(c: Craft): Train {
  const u = Math.max(c.speed, 0.1), most = Math.sqrt(G * c.long / (2 * Math.PI)) * 1.25, e = Math.min(u, most), k = G / (e * e * 0.6667), run = Math.sqrt(G / k), ahead = Math.min(run / u, 0.8165), [high, usual] = WAVE[c.kind], aft = run * 0.5 * ahead
  return { x: c.x, z: c.z, c: Math.cos(c.aim), s: Math.sin(c.aim), long: c.long, beam: c.beam, speed: u, k, ahead, spread: run * 0.5 * Math.sqrt(1 - ahead * ahead) / (u - aft), high: high * Math.min(u / usual, 1.2) ** 2 * (c.long / LENGTH[c.kind]) }
}
/** render/traffic.ts has the same sum for the graphics card. Kelvin's far-away pattern, simplified: the long crests along the two arms, and a weaker trace between them. A turn she made earlier does not bend them. */
export function waveAt(t: Train, x: number, z: number): number {
  const dx = x - t.x, dz = z - t.z, X = dx * t.c + dz * t.s, Y = Math.abs(dz * t.c - dx * t.s), a = t.long * 0.46 - X; if (a <= 0 || a > 4000) return 0
  const L = 2 * Math.PI / t.k, off = Y - t.beam * 0.4 - a * t.spread, w = L * 0.6 * (1 + a / L) ** 0.3333, env = Math.exp(-((off / w) ** 2)) + (off < 0 ? 0.22 * (1 - Math.exp(-((off / w) ** 2))) * Math.exp(off / (w * 5)) : 0)
  return t.high * env * (1 + a / L / 2) ** -0.3333 * smooth(0, L * 0.5, a) * (1 - smooth(2200, 4000, a)) * smooth(0, t.beam * 0.5, Y) * Math.cos(t.k * (X * t.ahead + Y * Math.sqrt(1 - t.ahead * t.ahead)))
}
