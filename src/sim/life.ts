// Birds and fish round the eye. No graphics. They live only near by: those left behind are taken away and others come in from out of sight. They keep their own pace however fast the clock runs.
// Kinds and places follow what is seen on the bay; speeds, wingbeats, numbers and times under water are estimated (see DATA.md). Every one is made up.
import { Dolphins } from './dolphins.ts'
export type BirdKind = 'cormorant' | 'pelican' | 'gull' | 'tern' | 'swallow'
export const BIRDS: BirdKind[] = ['cormorant', 'pelican', 'gull', 'tern', 'swallow']
/** speed: cruising, m/s. beat: wingbeats a second. swing: how far the wings go up and down, radians. turn: sharpest turn, radians a second. shy: how near a boat may come, metres. */
export const WAYS: Record<BirdKind, { speed: number; beat: number; swing: number; turn: number; shy: number }> = {
  cormorant: { speed: 15, beat: 5, swing: 0.55, turn: 0.5, shy: 28 }, pelican: { speed: 13, beat: 2.4, swing: 0.5, turn: 0.35, shy: 18 }, gull: { speed: 9.5, beat: 3.1, swing: 0.6, turn: 1.3, shy: 14 }, tern: { speed: 9, beat: 3.6, swing: 0.7, turn: 2, shy: 0 }, swallow: { speed: 10.5, beat: 8, swing: 0.85, turn: 4.5, shy: 0 }
}
/** x, z: world metres. y: height over the water where it is. fold: 0 wings spread, 1 shut. beating: 0 gliding, 1 full strokes. doing: what it is at. left: seconds until it does something else. */
export interface Bird { kind: BirdKind; x: number; y: number; z: number; aim: number; bank: number; pitch: number; phase: number; beating: number; fold: number; vy: number; doing: 'fly' | 'sit' | 'hop' | 'under' | 'hover' | 'dive' | 'rise' | 'leave'; left: number; party: number; slot: number; size: number; tone: number }
/** A fish in the air. roll: turning onto its side. */
export interface Fish { x: number; y: number; z: number; vx: number; vy: number; vz: number; aim: number; roll: number; spin: number; long: number; more: number }
/** A ring running out over the water. size: how big a thing made it, metres. froth: 0 to 1. */
export interface Ring { x: number; z: number; age: number; size: number; hard: number; froth: number }
export interface Drop { x: number; y: number; z: number; vx: number; vy: number; vz: number; size: number }
/** Small fish near the top, driven up from below, with terns over them. */
export interface School { x: number; z: number; vx: number; vz: number; r: number; left: number; on: number }
/** depth: metres of water at a place, less than 0 on land. day: 0 night to 1 full light. wind: m/s. */
export interface Scene { x: number; z: number; depth: (x: number, z: number) => number; day: number; wind: number; from: number; rain: number; boat: { x: number; z: number; speed: number; /** Way she is heading, radians from east towards south. */ aim?: number } | null }
export const MOST_RINGS = 12, MOST_DROPS = 240, G = 9.81, REACH = 900
const TAU = Math.PI * 2, wrap = (a: number) => a - TAU * Math.round(a / TAU), clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b)
interface Party { id: number; kind: BirdKind; x: number; z: number; aim: number; high: number; job: 'pass' | 'flit' | 'feed' }
export class Life {
  birds: Bird[] = []; fish: Fish[] = []; rings: Ring[] = []; drops: Drop[] = []; school: School | null = null; dolphins: Dolphins
  private seed: number; private at = { x: 1e9, z: 1e9 }; private parties: Party[] = []; private next = 1; private wait = { pass: 5, school: 20, leap: 4 }; private look = 0; private shore = false; private rung = 0
  constructor(seed = 7) { this.seed = seed; let own = seed * 7919 + 17; this.dolphins = new Dolphins(() => { own = (own * 1664525 + 1013904223) >>> 0; return own / 4294967296 }, { splash: (x, z, size, hard, vx, vz) => this.splash(x, z, size, hard, vx, vz), blow: (x, y, z, vx, vz) => this.blow(x, y, z, vx, vz) }) }
  private r = () => { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return this.seed / 4294967296 }
  private between(a: number, b: number) { return a + (b - a) * this.r() }
  private bird(kind: BirdKind, x: number, y: number, z: number, aim: number, party: number, slot: number, doing: Bird['doing'] = 'fly'): Bird { const b: Bird = { kind, x, y, z, aim, bank: 0, pitch: 0, phase: this.r() * TAU, beating: 1, fold: doing === 'sit' ? 1 : 0, vy: 0, doing, left: this.between(2, 14), party, slot, size: this.between(0.94, 1.06), tone: this.r() }; this.birds.push(b); return b }
  /** Something hits or leaves the water. size: metres across. */
  splash(x: number, z: number, size: number, hard: number, vx = 0, vz = 0) {
    const ring = { x, z, age: 0, size: clamp(size * 0.5, 0.03, 0.4), hard, froth: clamp((hard - 0.35) * 1.4, 0, 1) }; if (this.rings.length < MOST_RINGS) this.rings.push(ring); else this.rings[this.rung = (this.rung + 1) % MOST_RINGS] = ring
    for (let n = Math.round(6 + hard * 26); n > 0 && this.drops.length < MOST_DROPS; n--) { const a = this.r() * TAU, up = this.between(0.7, 3) * Math.sqrt(hard), out = this.between(0.1, 0.9) * Math.sqrt(hard); this.drops.push({ x: x + Math.cos(a) * size * 0.3, y: 0.01, z: z + Math.sin(a) * size * 0.3, vx: Math.cos(a) * out + vx * 0.25, vy: up, vz: Math.sin(a) * out + vz * 0.25, size: 0.002 + 0.005 * this.r() ** 2 }) }
  }
  /** A dolphin's breath: a short puff of fine drops, up and fanning out. */
  blow(x: number, y: number, z: number, vx: number, vz: number) { for (let n = 34; n > 0 && this.drops.length < MOST_DROPS; n--) { const a = this.r() * TAU, up = this.between(1.6, 4.4), out = up * 0.17 * this.r(); this.drops.push({ x, y, z, vx: Math.cos(a) * out + vx * 0.7, vy: up, vz: Math.sin(a) * out + vz * 0.7, size: 0.0025 + 0.0035 * this.r() }) } }
  /** One fish into the air. more: how many leaps are still to follow. */
  leap(x: number, z: number, aim: number, long: number, more: number) { const h = long > 0.2 ? this.between(0.25, 0.85) : this.between(0.05, 0.22), v = long > 0.2 ? this.between(1.5, 2.8) : this.between(0.5, 1.3); this.fish.push({ x, y: 0, z, vx: Math.cos(aim) * v, vy: Math.sqrt(2 * G * h), vz: Math.sin(aim) * v, aim, roll: 0, spin: this.between(-3.5, 3.5), long, more }); if (long > 0.2) this.splash(x, z, long * 0.4, 0.22) }
  clear() { this.birds.length = this.fish.length = this.rings.length = this.drops.length = this.parties.length = 0; this.school = null; this.dolphins.clear(); this.wait = { pass: this.between(3, 25), school: this.between(5, 30), leap: 3 }; this.look = 0 }
  update(dt: number, s: Scene) {
    if (Math.hypot(s.x - this.at.x, s.z - this.at.z) > 700) this.clear(); this.at.x = s.x; this.at.z = s.z; dt = Math.min(dt, 0.1); if (dt <= 0) return
    const awake = s.day > 0.25 && s.wind < 25 && s.rain < 12
    if ((this.look -= dt) <= 0) { this.look = 6; this.shore = false; for (const d of [250, 700, 1300]) for (let k = 0; k < 8; k++) if (s.depth(s.x + Math.cos(k * TAU / 8) * d, s.z + Math.sin(k * TAU / 8) * d) < 0) this.shore = true; this.settle(s, awake) }
    if (awake && (this.wait.pass -= dt) <= 0) { this.wait.pass = this.between(50, 150); this.pass(s) }
    this.shoal(dt, s, awake); this.dolphins.update(dt, s)
    if ((this.wait.leap -= dt) <= 0) {
      // Mullet leap in the shallows. Most by day (Australian Museum); at night now and then, as the user has seen them do.
      this.wait.leap = -Math.log(1 - this.r() * 0.99) * (s.day > 0.4 ? 14 : 22) + 1.5; const a = this.r() * TAU, d = this.between(7, 70), x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d, deep = s.depth(x, z), hull = s.boat && Math.hypot(x - s.boat.x, z - s.boat.z) < 9
      if (deep > 0.5 && deep < 9 && !hull && s.wind < 18) this.leap(x, z, this.r() * TAU, this.between(0.28, 0.5), this.r() < 0.45 ? 1 + Math.floor(this.r() * 2) : 0)
    }
    for (const p of this.parties) if (p.job === 'pass') { const v = WAYS[p.kind].speed; p.x += Math.cos(p.aim) * v * dt; p.z += Math.sin(p.aim) * v * dt } else if (p.job === 'feed' && this.school) { p.x = this.school.x; p.z = this.school.z }
    for (const b of this.birds) this.live(b, dt, s, awake)
    this.birds = this.birds.filter(b => Math.hypot(b.x - s.x, b.z - s.z) < REACH + 60 && b.y < 200); this.parties = this.parties.filter(p => this.birds.some(b => b.party === p.id))
    for (let i = this.fish.length - 1; i >= 0; i--) { const f = this.fish[i]; f.x += f.vx * dt; f.z += f.vz * dt; f.y += f.vy * dt; f.vy -= G * dt; f.roll = clamp(f.roll + f.spin * dt, -1.5, 1.5); if (f.y < 0 && f.vy < 0) { this.fish.splice(i, 1); this.splash(f.x, f.z, f.long * 0.8, f.long > 0.2 ? 0.55 : 0.03, f.vx, f.vz); if (f.more > 0 && s.depth(f.x, f.z) > 0.5) this.leap(f.x + f.vx * 0.25, f.z + f.vz * 0.25, f.aim + this.between(-0.25, 0.25), f.long, f.more - 1) } }
    for (let i = this.drops.length - 1; i >= 0; i--) { const d = this.drops[i]; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.vy -= G * dt; if (d.y < 0) { this.drops[i] = this.drops[this.drops.length - 1]; this.drops.pop() } }
    for (let i = this.rings.length - 1; i >= 0; i--) if ((this.rings[i].age += dt) > 9) this.rings.splice(i, 1)
  }
  /** Keeps up the numbers of those that stay about: cormorants and gulls on the water, pelicans in the shallows, swallows near land. New ones start far enough off not to be seen arriving. */
  private settle(s: Scene, awake: boolean) {
    const many = (k: BirdKind, d: Bird['doing'][]) => this.birds.filter(b => b.kind === k && d.includes(b.doing)).length, afloat = (k: BirdKind, n: number, lo: number, hi: number, near: number) => { for (let i = many(k, ['sit', 'under', 'hop']); i < n; i++) { const a = this.r() * TAU, d = this.between(near, near * 3.2), x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d, deep = s.depth(x, z); if (deep > lo && deep < hi && !(s.boat && Math.hypot(x - s.boat.x, z - s.boat.z) < 45)) this.bird(k, x, 0, z, this.r() * TAU, 0, 0, 'sit') } }
    if (s.wind < 20 && s.day > 0.1) { afloat('cormorant', this.shore ? 4 : 2, 1.2, 16, 55); if (this.shore) { afloat('pelican', 2, 0.6, 6, 60); afloat('gull', 4, 0.3, 30, 45) } }
    if (awake && s.wind < 15 && s.rain < 2 && this.shore && many('swallow', ['fly']) < 3) { const id = this.next++, n = 4 + Math.floor(this.r() * 6), a = this.r() * TAU, x = s.x + Math.cos(a) * 220, z = s.z + Math.sin(a) * 220; this.parties.push({ id, kind: 'swallow', x: s.x, z: s.z, aim: 0, high: 1, job: 'flit' }); for (let i = 0; i < n; i++) this.bird('swallow', x + this.between(-12, 12), this.between(1, 3), z + this.between(-12, 12), a + Math.PI, id, i) }
  }
  /** A line of cormorants high up, or pelicans gliding low, crossing not far from the eye. */
  private pass(s: Scene) {
    const kind: BirdKind = this.r() < 0.65 ? 'cormorant' : 'pelican', a = this.r() * TAU, side = this.between(-160, 160), aim = a + Math.PI, x = s.x + Math.cos(a) * 800 - Math.sin(a) * side, z = s.z + Math.sin(a) * 800 + Math.cos(a) * side, id = this.next++, n = kind === 'cormorant' ? 3 + Math.floor(this.r() * 8) : 2 + Math.floor(this.r() * 3), high = kind === 'cormorant' ? this.between(14, 48) : this.between(1.4, 12)
    this.parties.push({ id, kind, x, z, aim, high, job: 'pass' }); for (let i = 0; i < n; i++) { const [px, pz] = this.place(kind, i, x, z, aim); this.bird(kind, px, high + this.between(-0.6, 0.6), pz, aim, id, i) }
  }
  /** Where the i-th bird of a line belongs: a slanting line, or a V with uneven arms. */
  private place(kind: BirdKind, i: number, x: number, z: number, aim: number): [number, number] { const gap = kind === 'pelican' ? 3.6 : 2.1, arm = i % 3 === 2 ? 1 : -1, k = i === 0 ? 0 : arm > 0 ? (i + 1) / 3 : i - Math.floor(i / 3), back = -k * gap * 0.9, out = arm * k * gap * 0.8, c = Math.cos(aim), q = Math.sin(aim); return [x + c * back - q * out, z + q * back + c * out] }
  private shoal(dt: number, s: Scene, awake: boolean) {
    const h = this.school; if (h) {
      h.x += h.vx * dt; h.z += h.vz * dt; h.left -= dt; h.on = clamp(h.on + (h.left > 0 ? dt : -dt) / 4, 0, 1); if (h.on > 0.5 && this.fish.length < 26 && this.r() < dt * 14) { const a = this.r() * TAU, d = Math.sqrt(this.r()) * h.r; this.leap(h.x + Math.cos(a) * d, h.z + Math.sin(a) * d, this.r() * TAU, this.between(0.07, 0.12), 0) }
      if ((h.left <= 0 && h.on <= 0) || Math.hypot(h.x - s.x, h.z - s.z) > 700 || s.depth(h.x, h.z) < 1) { this.school = null; for (const b of this.birds) if (b.party && this.parties.some(p => p.id === b.party && p.job === 'feed') && b.doing !== 'under') b.doing = 'leave' } return
    }
    if (!awake || (this.wait.school -= dt) > 0) return; this.wait.school = this.between(40, 120); const a = this.r() * TAU, d = this.between(70, 260), x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d, deep = s.depth(x, z); if (deep < 2.2 || deep > 28) { this.wait.school = 5; return }
    const w = this.r() * TAU; this.school = { x, z, vx: Math.cos(w) * 0.5, vz: Math.sin(w) * 0.5, r: this.between(4, 8), left: this.between(120, 300), on: 0 }; const id = this.next++, n = 7 + Math.floor(this.r() * 8), e = this.r() * TAU
    this.parties.push({ id, kind: 'tern', x, z, aim: 0, high: 6.5, job: 'feed' }); for (let i = 0; i < n + 3; i++) this.bird(i < n ? 'tern' : 'gull', x + Math.cos(e) * 300 + this.between(-25, 25), this.between(6, 14), z + Math.sin(e) * 300 + this.between(-25, 25), e + Math.PI, id, i)
  }
  /** Turns towards a place, leaning into the turn as its speed asks, and moves on. */
  private steer(b: Bird, dt: number, x: number, y: number, z: number, speed: number, turn: number) {
    const rate = clamp(wrap(Math.atan2(z - b.z, x - b.x) - b.aim) * 2.2, -turn, turn), climb = clamp((y - b.y) * 1.2, -speed * 0.4, speed * 0.25); b.aim += rate * dt; b.bank += (Math.atan(speed * rate / G) - b.bank) * Math.min(dt * 6, 1); b.vy += (climb - b.vy) * Math.min(dt * 3, 1); const flat = Math.sqrt(Math.max(speed * speed - b.vy * b.vy, 1)); b.x += Math.cos(b.aim) * flat * dt; b.z += Math.sin(b.aim) * flat * dt; b.y += b.vy * dt; b.pitch += (Math.atan2(b.vy, flat) - b.pitch) * Math.min(dt * 6, 1)
  }
  private live(b: Bird, dt: number, s: Scene, awake: boolean) {
    const way = WAYS[b.kind], party = b.party ? this.parties.find(p => p.id === b.party) : undefined; b.left -= dt; let beating = 1, fold = 0, beat = way.beat; const t = b.phase
    const scared = way.shy > 0 && s.boat && b.y < 1 && Math.hypot(b.x - s.boat.x, b.z - s.boat.z) < way.shy + s.boat.speed * 3, off = () => { b.doing = 'leave'; b.party = 0; if (s.boat) b.aim = Math.atan2(b.z - s.boat.z, b.x - s.boat.x) + this.between(-0.5, 0.5) }
    switch (b.doing) {
      case 'sit': {
        fold = 1; beating = 0; b.y = 0; b.pitch = b.bank = 0; b.aim += Math.sin(b.left * 0.9 + b.tone * 9) * 0.25 * dt; b.x += Math.cos(b.aim) * 0.18 * dt; b.z += Math.sin(b.aim) * 0.18 * dt
        if (scared || s.depth(b.x, b.z) < 0.2) { if (b.kind === 'cormorant' && this.r() < 0.4 && s.depth(b.x, b.z) > 1) { b.doing = 'hop'; b.left = 0.55 } else { off(); this.splash(b.x, b.z, 0.3, 0.3) } }
        else if (b.left <= 0) { if (b.kind === 'cormorant' && s.depth(b.x, b.z) > 1 && s.day > 0.25) { b.doing = 'hop'; b.left = 0.55 } else b.left = this.between(6, 20) } break
      }
      // A cormorant leaves with a small leap, bill first, and hardly a splash; it comes up again somewhere else.
      case 'hop': { fold = 1; beating = 0; const u = 1 - clamp(b.left / 0.55, 0, 1); b.y = 0.16 * Math.sin(Math.PI * Math.min(u * 1.15, 1)) - Math.max(u - 0.75, 0) * 1.4; b.pitch = 0.6 - u * 2; b.x += Math.cos(b.aim) * 0.9 * dt; b.z += Math.sin(b.aim) * 0.9 * dt; if (b.left <= 0) { b.doing = 'under'; b.left = this.between(14, 38); this.splash(b.x, b.z, 0.2, 0.2) } break }
      case 'under': { fold = 1; beating = 0; b.y = -2; if (b.left > 0) break; if (b.kind === 'tern') { b.doing = 'rise'; b.y = 0; b.vy = 1; b.pitch = 0.3; b.left = 1.6; this.splash(b.x, b.z, 0.2, 0.25); break } const a = this.r() * TAU, d = this.between(6, 32), x = b.x + Math.cos(a) * d, z = b.z + Math.sin(a) * d; if (s.depth(x, z) > 0.8 && !(s.boat && Math.hypot(x - s.boat.x, z - s.boat.z) < 14)) { b.x = x; b.z = z } else if (s.boat && Math.hypot(b.x - s.boat.x, b.z - s.boat.z) < 14) { b.left = 2; break } b.doing = 'sit'; b.aim = a; b.y = 0; b.left = this.between(8, 24); this.splash(b.x, b.z, 0.2, 0.12); break }
      case 'leave': { b.x += 0; const far = 500; this.steer(b, dt, b.x + Math.cos(b.aim) * far, b.kind === 'cormorant' ? 6 : 16, b.z + Math.sin(b.aim) * far, way.speed * clamp(0.45 + b.y * 0.2, 0.45, 1.1), 0.3); b.y = Math.max(b.y, 0.05); break }
      case 'hover': { beat = 5; b.bank *= 0.9; b.pitch += (0.25 - b.pitch) * Math.min(dt * 5, 1); b.vy *= 0.9; b.y += Math.sin(t) * 0.02 * dt; if (b.left <= 0) { b.doing = this.school && this.school.on > 0.3 ? 'dive' : 'fly'; b.vy = 0; b.left = 4 } break }
      case 'dive': { fold = 0.72; beating = 0; b.vy -= G * 1.15 * dt; b.y += b.vy * dt; b.x += Math.cos(b.aim) * 1.6 * dt; b.z += Math.sin(b.aim) * 1.6 * dt; b.pitch += (-1.35 - b.pitch) * Math.min(dt * 7, 1); if (b.y <= 0) { this.splash(b.x, b.z, 0.35, 0.85); b.doing = 'under'; b.left = this.between(0.5, 1.1); b.vy = 0 } break }
      case 'rise': { beat = 5.5; this.steer(b, dt, b.x + Math.cos(b.aim) * 50, 7, b.z + Math.sin(b.aim) * 50, 5, 0.5); if (b.left <= 0) { b.doing = 'fly'; b.left = this.between(3, 12) } break }
      default: {
        if (!party || !awake) { b.doing = 'leave'; break }
        if (party.job === 'pass') {
          const [x, z] = this.place(b.kind, b.slot, party.x, party.z, party.aim), gap = (x - b.x) * Math.cos(party.aim) + (z - b.z) * Math.sin(party.aim), glide = b.kind === 'pelican' && Math.sin(party.x * 0.02 + party.z * 0.02 - b.slot * 0.5) > -0.1; beating = glide ? 0 : 1
          this.steer(b, dt, x + Math.cos(party.aim) * 40, party.high + Math.sin(b.left * 0.4 + b.slot) * 0.5, z + Math.sin(party.aim) * 40, way.speed + clamp(gap * 0.5, -2, 2), way.turn)
        } else if (party.job === 'flit') {
          // Swallows: low over the water, quick turns, a few strokes and a short glide, always coming back past.
          party.x += (s.x - party.x) * Math.min(dt * 0.3, 1); party.z += (s.z - party.z) * Math.min(dt * 0.3, 1); const k = b.left * 0.55 + b.slot * 2.4, R = 16 + 26 * (0.5 + 0.5 * Math.sin(b.slot * 5 + b.left * 0.13)), low = 0.35 + 1.5 * (0.5 + 0.5 * Math.sin(b.left * 0.8 + b.slot * 3)) ** 2; if (b.left < -600) b.left = 0
          beating = Math.sin(b.left * 4.1 + b.slot) > -0.2 ? 1 : 0; const near = s.boat && Math.hypot(b.x - s.boat.x, b.z - s.boat.z) < 11; this.steer(b, dt, party.x + Math.cos(k) * R + Math.sin(k * 2.3) * 12, near ? 7 : low, party.z + Math.sin(k * 0.8) * R + Math.cos(k * 1.7) * 12, way.speed, way.turn); b.y = Math.max(b.y, 0.16)
          if (b.y < 0.45 && this.r() < dt * 0.06) this.splash(b.x, b.z, 0.06, 0.08)
        } else {
          const k = this.r, a = b.slot * 2.4 + b.left * 0.32 * (b.slot % 2 ? 1 : -1), R = b.kind === 'gull' ? 16 : 6 + (b.slot % 4) * 3, x = party.x + Math.cos(a) * R, z = party.z + Math.sin(a) * R; this.steer(b, dt, x, b.kind === 'gull' ? 4 + b.slot % 3 : 5 + (b.slot % 4) * 1.3, z, way.speed * 0.75, way.turn)
          if (b.kind === 'tern' && b.left <= 0 && this.school) { if (Math.hypot(b.x - party.x, b.z - party.z) < this.school.r + 2 && b.y > 3.5 && b.y < 11) { b.doing = 'hover'; b.left = 0.5 + k() * 1.1 } else b.left = 0.3 }
        }
      }
    }
    const k = Math.min(dt * 5, 1); b.beating += (beating - b.beating) * k; b.fold += (fold - b.fold) * Math.min(dt * 9, 1); b.phase = (b.phase + TAU * beat * dt * (0.25 + 0.75 * b.beating)) % (TAU * 100)
  }
}
