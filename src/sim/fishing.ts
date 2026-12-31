// Rod and line over the side: where the bait goes, what is down there to take it, and the fight. No graphics.
// Size and bag limits are the Queensland Government's for tidal waters, as its page stood on 11 December 2026. Where and when each kind bites follows local reports where there were any; the rest, and every size, weight and strength, is estimated (see DATA.md). Bites come much sooner than in life.
export const BAITS = ['Yabby', 'Worm', 'Squid', 'Pilchard', 'Metal lure'] as const, DEPTHS = ['On the bottom', 'Halfway down', 'Near the top'] as const, RULES = '11 December 2026'
export interface Kind {
  name: string; /** Smallest and largest that may be kept, cm; 0 where there is none. */ min: number; max: number; /** How many one person may have. */ limit: number; note?: string
  /** Closed season, month × 100 + day. */ shut?: [number, number]; /** How much it likes sand, seagrass, mud, rock, 0 to 1. */ ground: [number, number, number, number]
  /** Depth, m: none shallower, best from, best to, none deeper. */ deep: [number, number, number, number]; /** January to December. */ month: number[]; /** Dawn and dusk, day, night. */ hours: [number, number, number]; /** Flood, ebb, slack. */ tide: [number, number, number]
  /** Bottom, halfway, near the top. */ layer: [number, number, number]; /** For each of BAITS. */ bait: number[]; /** Usual length, spread, longest, cm. */ long: [number, number, number]; /** kg for a fish a metre long. */ plump: number; /** Pull for its weight, and fastest run, m/s. */ pull: number; fast: number; common: number
}
const WARM = [1, 1, 0.9, 0.7, 0.5, 0.4, 0.4, 0.5, 0.8, 1, 1, 1], COOL = [0.3, 0.3, 0.5, 0.7, 0.9, 1, 1, 1, 0.9, 0.6, 0.4, 0.3]
export const FISH: Record<string, Kind> = {
  flathead: { name: 'Dusky flathead', min: 40, max: 75, limit: 5, ground: [1, 0.8, 0.7, 0.1], deep: [0.4, 1, 6, 16], month: [0.8, 0.7, 0.7, 0.7, 0.7, 0.7, 0.7, 0.8, 1, 1, 1, 0.9], hours: [1, 0.9, 0.3], tide: [0.5, 1, 0.3], layer: [1, 0.15, 0], bait: [0.5, 0.3, 0.5, 1, 0.7], long: [47, 12, 95], plump: 7.3, pull: 9, fast: 1.8, common: 0.8 },
  bream: { name: 'Yellowfin bream', min: 25, max: 0, limit: 30, note: 'counted with pikey bream and tarwhine', ground: [0.5, 0.6, 0.5, 1], deep: [0.5, 1.5, 8, 18], month: COOL.map(v => 0.5 + v * 0.5), hours: [1, 0.6, 0.9], tide: [1, 0.7, 0.3], layer: [1, 0.5, 0.1], bait: [1, 0.8, 0.7, 0.6, 0.15], long: [26, 5, 48], plump: 18, pull: 14, fast: 1.7, common: 1 },
  whiting: { name: 'Sand whiting', min: 23, max: 0, limit: 30, note: 'counted with goldenline and northern whiting', ground: [1, 0.3, 0.3, 0], deep: [0.2, 0.5, 2.5, 6], month: WARM, hours: [1, 0.6, 0.6], tide: [1, 0.5, 0.2], layer: [1, 0.05, 0], bait: [1, 1, 0.2, 0, 0.05], long: [26, 4.5, 45], plump: 8.6, pull: 11, fast: 1.6, common: 1.1 },
  diver: { name: 'Winter whiting', min: 0, max: 0, limit: 50, ground: [1, 0.8, 0.6, 0], deep: [1, 2.5, 8, 14], month: COOL, hours: [0.8, 1, 0.4], tide: [1, 0.9, 0.5], layer: [1, 0.1, 0], bait: [0.8, 1, 0.8, 0.1, 0], long: [20, 2.5, 30], plump: 8.4, pull: 9, fast: 1.3, common: 1.3 },
  tailor: { name: 'Tailor', min: 35, max: 0, limit: 20, ground: [0.5, 0.3, 0.2, 1], deep: [1, 2, 20, 45], month: COOL, hours: [1, 0.35, 0.8], tide: [1, 0.8, 0.4], layer: [0.2, 0.7, 1], bait: [0, 0, 0.4, 1, 1], long: [37, 8, 100], plump: 9.6, pull: 17, fast: 3, common: 0.7 },
  snapper: { name: 'Snapper', min: 35, max: 0, limit: 4, note: 'only one over 70 cm', shut: [715, 815], ground: [0.12, 0.15, 0.15, 1], deep: [2.5, 5, 35, 90], month: COOL.map(v => 0.35 + v * 0.65), hours: [1, 0.5, 0.8], tide: [1, 0.8, 0.5], layer: [1, 0.6, 0.1], bait: [0.4, 0.2, 0.8, 1, 0.3], long: [36, 11, 105], plump: 17, pull: 16, fast: 2.3, common: 0.7 },
  sweetlip: { name: 'Grass emperor', min: 30, max: 0, limit: 10, ground: [0.2, 0.9, 0.2, 1], deep: [1.5, 3, 15, 35], month: WARM, hours: [1, 0.7, 0.8], tide: [1, 0.8, 0.5], layer: [1, 0.3, 0], bait: [0.7, 0.4, 1, 0.9, 0.1], long: [30, 6, 55], plump: 18, pull: 16, fast: 1.9, common: 0.7 },
  mackerel: { name: 'School mackerel', min: 50, max: 0, limit: 10, ground: [0.8, 0.5, 0.6, 0.7], deep: [3, 6, 30, 60], month: [0.6, 0.5, 0.5, 0.6, 0.8, 0.9, 1, 1, 0.8, 0.7, 0.7, 0.7], hours: [1, 0.6, 0.1], tide: [1, 1, 0.5], layer: [0.05, 0.7, 1], bait: [0, 0, 0.2, 1, 1], long: [56, 9, 100], plump: 6.6, pull: 19, fast: 4, common: 0.5 },
}
/** What the fishing needs to know. Heights are from the water's level. rise: 1 flood, -1 ebb, near 0 slack. */
export interface Place { tip: [number, number, number]; /** Which way is over the side, world x and z. */ out: [number, number]; depth: (x: number, z: number) => number; flow: readonly [number, number]; /** mud, seagrass, rock. */ ground: (x: number, z: number) => readonly [number, number, number]; month: number; date: number; /** Height of the sun, sine. */ sun: number; rise: number }
export interface Catch { kind: string; long: number; kg: number; keep: boolean; why: string }
type State = 'away' | 'fly' | 'out' | 'nibble' | 'take' | 'fight' | 'landed'
/** Line strength and the pull at which the reel gives line, newtons: about 7 kg line. */
export const BREAK = 68, DRAG = 30
const G = 9.81, STIFF = 30, clamp = (v: number, a = 0, b = 1) => Math.min(Math.max(v, a), b), ramp = (v: number, [a, b, c, d]: readonly number[]) => v < b ? clamp((v - a) / (b - a)) : clamp((d - v) / (d - c))
export class Fishing {
  bait = 0; rig = 0; state: State = 'away'; hook = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }; /** Line off the reel, m. */ line = 0; /** Pull on it, N. */ pull = 0; fish: { kind: string; long: number; kg: number; force: number; fresh: number; run: number; way: number; dive: number } | null = null; caught: Catch | null = null; bag: Record<string, { n: number; big: number }> = {}; /** What just happened, and for how long it has stood. */ said = ''; age = 0; /** Things for the water to show: where, how big. */ splashes: { x: number; z: number; size: number }[] = []
  private s: number; private left = 0; private slack = 0; private speed = 0; private reel = 0
  constructor(seed = 1) { this.s = seed >>> 0 || 1 }
  private r() { this.s = Math.imul(this.s ^ (this.s >>> 15), 1 | this.s) + 0x6d2b79f5 | 0; let t = this.s; t = Math.imul(t ^ (t >>> 7), 61 | t) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  private say(w: string) { this.said = w; this.age = 0 }
  /** How keenly each kind would take this bait here and now, 0 to about 1. */
  keen(p: Place, x = this.hook.x, z = this.hook.z, layer = this.rig, speed = this.speed): [string, number][] {
    const deep = p.depth(x, z), [mud, weed, rock] = p.ground(x, z), sand = clamp(1 - mud - weed - rock), low = clamp(1 - Math.abs(p.sun) / 0.2), day = p.sun > 0 ? 1 - low : 0, night = p.sun <= 0 ? 1 - low : 0, run = Math.abs(p.rise), lure = this.bait === 4
    // A lure must move to look alive; bait must not be dragged about.
    const moves = lure ? ramp(speed, [0.25, 0.8, 2.8, 5]) : ramp(speed, [-1, 0, 0.6, 1.6])
    return Object.entries(FISH).map(([k, f]) => [k, f.common * (f.ground[0] * sand + f.ground[1] * weed + f.ground[2] * mud + f.ground[3] * rock) * ramp(deep, f.deep) * f.month[p.month] * (f.hours[0] * low + f.hours[1] * day + f.hours[2] * night) * ((p.rise > 0 ? f.tide[0] : f.tide[1]) * run + f.tide[2] * (1 - run)) * f.layer[layer] * f.bait[this.bait] * moves] as [string, number])
  }
  /** The one key: cast, strike, or (held) reel. */
  press(p: Place) {
    if (this.state === 'away') { this.state = 'fly'; this.caught = null; const v = 9.5, [x, y, z] = p.tip; Object.assign(this.hook, { x, y, z, vx: p.out[0] * v, vy: 3.2, vz: p.out[1] * v }); this.line = 0.5; this.say('') }
    else if (this.state === 'nibble') { this.state = 'out'; this.left = 0; if (this.bait !== 4 && this.r() < 0.5) this.home('Too soon: it let go, and took the bait with it.'); else this.say('Too soon: wait until the rod bends down.') }
    else if (this.state === 'take') this.strike()
  }
  private strike() { const f = this.fish!; this.state = 'fight'; this.slack = 0; f.run = 1.5; this.say(f.kg > 3 ? 'Hooked, and it is a big one!' : 'Hooked!') }
  private home(words: string) { this.state = 'away'; this.fish = null; this.line = this.pull = 0; this.say(words) }
  /** Winds everything in: she is under way, or the rod is put down. */
  stow(words = '') { if (this.state !== 'away') this.home(words); this.caught = null }
  /** What the law says of a fish, with what is in the bag already. date: month × 100 + day. */
  judge(kind: string, cm: number, date: number): { keep: boolean; why: string } {
    const f = FISH[kind], b = this.bag[kind], no = (why: string) => ({ keep: false, why: `${why} It must go back.` }), size = f.min ? f.max ? `${f.min} to ${f.max} cm` : `${f.min} cm or longer` : 'any size'
    if (f.shut && date >= f.shut[0] && date <= f.shut[1]) return no('Closed season, 15 July to 15 August.'); if (f.min && cm < f.min) return no(`Too small: ${size}.`); if (f.max && cm > f.max) return no(`Too big: ${size}.`)
    if (b && b.n >= f.limit) return no(`You already have ${f.limit}, the limit.`); if (kind === 'snapper' && cm > 70 && b?.big) return no('Only one over 70 cm, and you have it.'); return { keep: true, why: `Legal: ${size}, up to ${f.limit} each${f.note ? `, ${f.note}` : ''}.` }
  }
  keep() { const c = this.caught; if (!c?.keep) return; const b = this.bag[c.kind] ??= { n: 0, big: 0 }; b.n++; if (c.long > 70) b.big++; this.home(`In the esky: ${FISH[c.kind].name.toLowerCase()}, ${c.long} cm.`); this.caught = null }
  release(p: Place) { const c = this.caught; if (!c) return; this.splashes.push({ x: p.tip[0], z: p.tip[2], size: c.long / 100 }); this.home('Back it goes.'); this.caught = null }
  private pick(p: Place) {
    const list = this.keen(p), all = list.reduce((s, k) => s + k[1], 0); let at = this.r() * all; const kind = (list.find(k => (at -= k[1]) <= 0) ?? list[0])[0], f = FISH[kind], bell = (this.r() + this.r() + this.r() - 1.5) * 1.6, tail = this.r() < 0.06 ? this.r() * 0.6 : 0, cm = Math.round(clamp(f.long[0] + bell * f.long[1] * 1.3 + tail * (f.long[2] - f.long[0]), Math.max(f.long[0] * 0.5, 12), f.long[2])), kg = f.plump * (cm / 100) ** 3
    this.fish = { kind, long: cm, kg, force: f.pull * kg ** 0.72 + 2, fresh: 1, run: 0, way: this.r() * 6.283, dive: 0 }
  }
  /** held: the key is down. */
  update(dt: number, p: Place, held: boolean) {
    this.age += dt; const h = this.hook, [tx, ty, tz] = p.tip; if (this.state === 'away' || this.state === 'landed') return
    const deep = Math.max(p.depth(h.x, h.z), 0.05), dx = tx - h.x, dy = ty - h.y, dz = tz - h.z, far = Math.hypot(dx, dy, dz) || 1e-3
    if (this.state === 'fly') { h.x += h.vx * dt; h.y += h.vy * dt; h.z += h.vz * dt; h.vy -= G * dt; this.line = Math.hypot(tx - h.x, ty - h.y, tz - h.z) + 0.3; if (h.y > 0) return; if (p.depth(h.x, h.z) < 0.15) { this.home('That landed on dry ground. Cast again.'); return } this.splashes.push({ x: h.x, z: h.z, size: 0.1 }); this.state = 'out'; h.y = -0.05; h.vx = h.vy = h.vz = 0; this.left = 0; return }
    if (this.state === 'fight') { this.fight(dt, p, held, deep); return }
    // Bait and sinker: they fall at about a metre a second, drift with the tide, and rest on the bottom.
    const want = this.rig === 0 ? deep - 0.05 : this.rig === 1 ? deep / 2 : Math.min(1.5, deep * 0.5), rests = h.y <= -deep + 0.08, x0 = h.x, z0 = h.z, y0 = h.y; if (!rests || this.rig) { h.x += p.flow[0] * dt * 0.7; h.z += p.flow[1] * dt * 0.7 } if (h.y > -want) h.y = Math.max(h.y - (this.bait === 4 ? 0.8 : 1.1) * dt, -want); else if (this.rig) h.y += Math.min(-want - h.y, 0.5 * dt)
    h.y = Math.max(h.y, -deep + 0.05); const sinks = h.y > -want + 0.1
    if (held && this.state === 'out') { this.reel += dt; if (this.reel > 0.25) this.line -= 1.1 * dt } else { this.reel = 0; if (sinks && far > this.line - 0.4 && this.line < 160) this.line = far + 0.4 }
    { const ex = tx - h.x, ey = ty - h.y, ez = tz - h.z, l = Math.hypot(ex, ey, ez), over = l - this.line; if (over > 0) { h.x += ex / l * over; h.y = Math.min(h.y + ey / l * over, 0); h.z += ez / l * over } /* eased: in a sea the line goes taut and slack many times a second, and the rod must not jump with it */ this.pull += ((over > 0 ? Math.min(4 + this.speed * this.speed * 5, 40) : sinks ? 1 : 2) - this.pull) * Math.min(dt * 5, 1) }
    this.speed += (Math.hypot((h.x - x0) / dt - p.flow[0], (h.y - y0) / dt * (sinks ? 0 : 1), (h.z - z0) / dt - p.flow[1]) * (rests && !this.rig && this.speed < 0.3 && !held ? 0.2 : 1) - this.speed) * Math.min(dt * 2, 1)
    if (this.line < Math.max(ty, 0) + 1.4) { this.home('Wound in.'); return }
    if (this.state === 'out') { const all = this.keen(p).reduce((s, k) => s + k[1], 0), near = h.y < -want + 0.6 ? 1 : 0.1; if (this.r() < dt * near * Math.min(all, 1.6) / 20) { this.pick(p); const hits = this.bait === 4; this.state = hits ? 'take' : 'nibble'; this.left = hits ? 1.6 : 0.8 + this.r() * 2.6; this.say(hits ? 'Something has hit the lure! Strike now.' : 'A nibble. Wait for it…') } }
    else { this.left -= dt; if (this.state === 'nibble') { this.pull = 2 + 7 * Math.max(Math.sin(this.left * 19), 0) * +(Math.sin(this.left * 4.3) > 0); if (this.left <= 0) { this.state = 'take'; this.left = 2.4; this.say('It has taken it! Strike now.') } } else { this.pull = 14 + 4 * Math.sin(this.left * 11); if (this.left <= 0) { if (this.bait === 4) { this.state = 'out'; this.fish = null; this.say('It spat the lure out.') } else this.home('Too late: it has gone, and so has the bait.') } } }
  }
  private fight(dt: number, p: Place, held: boolean, deep: number) {
    const h = this.hook, f = this.fish!, k = FISH[f.kind], [tx, ty, tz] = p.tip, dx = tx - h.x, dy = ty - h.y, dz = tz - h.z, far = Math.hypot(dx, dy, dz) || 1e-3
    // It runs, tires, rests and runs again, mostly away and down.
    f.run -= dt; if (f.run < -(0.8 + (1 - f.fresh) * 3)) { f.run = 0.8 + this.r() * 2.6 * f.fresh; f.way = Math.atan2(-dz, -dx) + (this.r() - 0.5) * 2.4; f.dive = -0.5 + this.r() * 0.6 } const S = f.force * (f.run > 0 ? 0.35 + 0.65 * f.fresh : 0.18 * f.fresh)
    // The line stretches. The reel gives line at its setting; with the handle held it gives hardly any, and the line can break.
    if (held) this.line -= Math.max(0.95 * (1 - this.pull / (DRAG * 1.5)), 0) * dt; const most = held ? BREAK * 1.15 : DRAG; let T = Math.max(far - this.line, 0) * STIFF; if (T > most) { this.line = far - most / STIFF; T = most } this.pull += (T - this.pull) * Math.min(dt * 12, 1)
    if (T > BREAK) { this.home(`The line broke. It felt like a good ${k.name.toLowerCase()}. Let go of the key when it runs.`); return } if (this.line > 220) { this.home('It took all the line and was gone.'); return }
    const flat = Math.cos(f.dive), fx = Math.cos(f.way) * flat * S + dx / far * T, fy = Math.sin(f.dive) * S + dy / far * T, fz = Math.sin(f.way) * flat * S + dz / far * T, F = Math.hypot(fx, fy, fz) || 1e-6, v = Math.sqrt(F / f.force) * k.fast, q = Math.min(dt * 4, 1)
    h.vx += (fx / F * v - h.vx) * q; h.vy += (fy / F * v - h.vy) * q; h.vz += (fz / F * v - h.vz) * q; h.x += (h.vx + p.flow[0]) * dt; h.z += (h.vz + p.flow[1]) * dt; const was = h.y; h.y = clamp(h.y + h.vy * dt, -Math.max(deep - 0.15, 0.1), -0.05); if (was < -0.3 && h.y >= -0.3 && S > 6) this.splashes.push({ x: h.x, z: h.z, size: f.long / 160 })
    f.fresh = Math.max(f.fresh - dt * (0.008 + 0.034 * T / Math.max(f.force, 6)), 0)
    this.slack = T < 1 ? this.slack + dt : 0; if (this.slack > 3.5) { this.home('Slack line: it shook the hook. Keep reeling when it is not running.'); return }
    if (this.line < Math.max(ty, 0) + 1.3 && h.y > -0.8 && (f.fresh < 0.4 || f.kg < 0.7)) { const c = this.judge(f.kind, f.long, p.date); this.caught = { kind: f.kind, long: f.long, kg: f.kg, ...c }; this.state = 'landed'; this.pull = Math.min(f.kg * G, BREAK); this.splashes.push({ x: h.x, z: h.z, size: f.long / 150 }); this.fish = null; this.say('') }
    else this.line = Math.max(this.line, Math.max(ty, 0) + 1)
  }
}
