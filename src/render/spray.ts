// Spray, off breaking crests and off the boat. Both are made of two things that behave differently:
//  mist: drops under about a quarter of a millimetre. They take the wind's speed almost at once and stream away in thin veils.
//  drops: one to several millimetres. They fly in arcs, slowed by the air, and fall back within a second or so.
// Ship spray has been measured from 0.014 to 7.7 mm, half its volume in drops above about 1.1 mm (Ryerson 1995). Wind starts to tear drops off crests at about 7 m/s; streamers off the crests belong to a gale, 17 m/s and up (Beaufort scale).
// Air drag is taken as proportional to speed: k = gravity / falling speed, so mist has a large k and big drops a small one. How much flies is estimated; where and when comes from the simulated waves and boat.
import * as THREE from 'three/webgpu'
import { attribute, uniform, varying, vec2, vec3, vec4, float, cameraPosition, normalize, fract, floor, smoothstep, sin, dot, mod, max, min, mix, exp, step, cross, positionWorld, mx_noise_float, select, instanceIndex } from 'three/tsl'
import type { Tinny } from '../sim/tinny.ts'
import type { Vessel } from '../sim/vessel.ts'
import { breadth, sheer, EXHAUST } from '../sim/ketch.ts'
import { heading } from '../sim/weather.ts'
import { U, drop, shared } from './shared.ts'
import type { Field } from './field.ts'
type N = any
const VEILS = 7000, FAR = 150, DROPS = 6000, NEAR = 56, BOW = 5200, G = 9.81, FINE = 6, WHITE = 4        // drag above FINE is mist; between WHITE and FINE, white water: a thick cloud of drops with a little mist among them
const quad = (n: number) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n; return g }
export class Spray {
  group = new THREE.Group(); private time: N = uniform(0); private wind: N = uniform(new THREE.Vector2()); private veil: N = uniform(0); private torn: N = uniform(0); private pixel: N = uniform(0.001)
  private data = new Float32Array(BOW * 8); private a: THREE.InstancedInterleavedBuffer; private next = 0; private owed = 0; private crests: THREE.Mesh[] = []; private bow: THREE.Mesh; private lastShot = -99
  private eyeNear: N = uniform(new THREE.Vector2()); private eyeFar: N = uniform(new THREE.Vector2()); private eyeAt: N = uniform(new THREE.Vector2()); private origin = { x: 0, z: 0 }
  /** The jet of the moment: water leaves the bow in separate fingers, not as an even cloud. */ private jet = { until: 0, x: 5, side: 1, hard: 0, out: 1, up: 1 }
  constructor(f: Field) {
    const p: N = attribute('position', 'vec3'), hash = (a: N, k: number): N => fract(sin(a.mul(12.9898 + k * 7.13).add(k * 3.7)).mul(43758.5453)), air = vec3(this.wind.x, 0, this.wind.y).mul(0.7) as N        // the wind a metre or so up is weaker than at 10 m
    /** Light on drops: sky and sun from all sides, much more of it when they hang between the eye and the sun. */
    const glow = (): N => { const v = normalize(positionWorld.sub(cameraPosition)) as N, k = dot(v, U.sun).max(0).pow(6).mul(2.2).add(0.45) as N; return (U.open as N).add((U.sunlight as N).mul(max(U.sun.y, 0.05)).mul(k)).mul(0.9 / Math.PI) }
    /** puff: gusts carry some of it much faster than the rest. */
    /** Path and speed after t seconds of something thrown at v with drag k. */
    const fly = (v: N, k: N, t: N, puff: N = float(1)): { at: N; speed: N } => { const e = exp(k.mul(t).negate()) as N, s = e.oneMinus().div(k) as N, end = air.mul(puff).sub(vec3(0, float(G).div(k), 0)) as N; return { at: v.mul(s).add(end.mul(t.sub(s))), speed: v.mul(e).add(end.mul(e.oneMinus())) } }
    /** A flat card facing the eye, its length along the way it moves. */
    const card = (base: N, speed: N, long: N, high: N): N => { const to = normalize(cameraPosition.sub(base)) as N, s0 = speed.sub(to.mul(dot(speed, to))) as N, s = normalize(s0.add(vec3(0.001, 0.0005, 0.001))) as N; return base.add(s.mul(p.x.mul(long))).add(cross(to, s).mul(p.y.mul(high))) }
    /** 0 inside her: a cloud a metre or two across would otherwise hang through her sides into the rooms. */
    const outside = (): N => { if (!shared.boat) return float(1); const p = vec3(positionWorld.x.sub(cameraPosition.x), positionWorld.y, positionWorld.z.sub(cameraPosition.z)) as N; return max(shared.boat.indoors(p), shared.boat.inTinny(p)).oneMinus() }
    /** Thin veil, torn into wisps: noise at three sizes eats into it from the edges, more as it ages. */
    const mist = (q: N, id: N, age: N): N => { const at = vec3(q.x.mul(1.1).sub(age.mul(0.8)).add(id.mul(50)), q.y.mul(1.9).add(id.mul(91)), id.mul(13).add(age.mul(0.8))) as N, n = mx_noise_float(at.mul(vec3(1.7, 2.1, 1.5))).add(mx_noise_float(at.mul(vec3(6.5, 10, 3))).mul(0.75)) as N, body = exp(dot(q, q).mul(-3)).sub(0.05).max(0) as N; return smoothstep(0.22, 1.05, body.mul(0.85).add(n.mul(0.85)).sub(age.mul(0.3))).mul(body.sqrt()) as N }
    /** Single drops scattered over a card of half length and height `half` metres: a streak each, as long as it moves in a hundred-and-twentieth of a second. No thinner than a pixel; then fainter instead. They come in clusters with gaps between, many small and a few large. */
    const drops = (q: N, id: N, half: N, blur: N, dot1: N, thick: N = float(0)): N => {
      let all: N = float(0)
      for (const [C, far] of [[5, 0], [3, 40], [11, 90]]) {
        const g = q.mul(C / 2).add(C / 2 + 0.37) as N, c = floor(g) as N, n = c.x.add(c.y.mul(7)).add(id.mul(97 + far)).add(far) as N, size = hash(n, 4).pow(C === 3 ? 1.5 : 3).mul(C === 5 ? 0.0024 : C === 3 ? 0.0035 : 0.0016).add(C === 5 ? 0.0007 : C === 3 ? 0.0016 : 0.0005) as N, w = max(size, dot1) as N, l = w.add(blur) as N, cell = half.mul(2 / C) as N
        const at = fract(g).sub(vec2(hash(n, 1), hash(n, 2)).mul(0.84).add(0.08)).mul(cell) as N, d = vec2(at.x.div(min(l, cell.x.mul(0.3))), at.y.div(w)).length() as N, there = mx_noise_float(vec3(c.div(C).mul(2.3).add(id.mul(70)), far)).mul(0.9).add(C === 11 ? thick.mul(0.75).sub(0.35) : thick.mul(0.25).add(C === 5 ? 0.42 : 0.25)) as N
        all = max(all, smoothstep(1, 0.3, d).mul(min(size.div(dot1), 1).pow(0.8)).mul(step(hash(n, 3), there)))
      } return all.mul(smoothstep(1.1, 0.8, q.length().add(hash(floor(q.mul(3)).x.add(id), 5).mul(0.2)))) as N
    }
    const seeds = (g: THREE.InstancedBufferGeometry, n: number): N => { const s = new Float32Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) s[i * 4 + k] = (i * [0.7548776662, 0.5698402909, 0.8191725134, 0.6180339887][k]) % 1; g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); return attribute('seed', 'vec4') }
    // Off the crests: each card belongs to a spot of water and shows only while the crest breaks there. Gusts let it fly in one place and not in the next.
    for (const fine of [true, false]) {
      const n = fine ? VEILS : DROPS, side = fine ? FAR : NEAR, eye = fine ? this.eyeFar : this.eyeNear, g = quad(f.caps ? n : 0), seed = seeds(g, n), life = seed.w.mul(fine ? 1.1 : 0.5).add(fine ? 0.9 : 0.5) as N, beat = this.time.div(life).add(seed.z.mul(17)) as N, turn = mod(floor(beat), 512) as N, age = fract(beat) as N, t = age.mul(life) as N
      const spot = fract(vec2(hash(seed.x.add(turn.mul(0.137)), 1), hash(seed.y.add(turn.mul(0.211)), 2)).sub(eye)).sub(0.5).mul(side) as N, gust = smoothstep(-0.05, 0.35, mx_noise_float(vec3(spot.add(this.eyeAt).mul(0.11), this.time.mul(0.7)))) as N, live = f.caps ? smoothstep(0.3, 0.85, f.caps.read(spot).x).mul(f.caps.on).mul(gust) as N : float(0)
      const puff = hash(seed.x.add(turn.mul(0.19)), 14).pow(1.5).mul(1.15).add(0.75).mul(gust.mul(0.5).add(0.6)) as N, k = fine ? float(16) as N : hash(seed.x.add(turn.mul(0.3)), 6).mul(2).add(1.3) as N, v0 = vec3(this.wind.x, 0, this.wind.y).mul(puff.mul(0.5)).add(vec3(hash(seed.x.add(turn.mul(0.05)), 7).sub(0.5), hash(seed.x.add(turn.mul(0.071)), 3).mul(1.5).add(0.7), hash(seed.y.add(turn.mul(0.09)), 8).sub(0.5)).mul(fine ? 1 : 1.7)) as N, way = fly(v0, k, t, puff), lift = fine ? t.mul(hash(seed.y, 9).mul(0.55).add(0.35)) : float(0)
      const wide = hash(seed.y, 12).pow(2).mul(1.3).add(0.5) as N, y = f.move(spot, 0.4, 2) as N, at = spot.add(way.at.xz) as N, base = vec3(at.x.add(y.x).add(cameraPosition.x), y.y.add(U.tide).add(way.at.y).add(lift).add(fine ? wide.mul(0.17) : float(0.12)).sub(drop(at)), at.y.add(y.z).add(cameraPosition.z)) as N, on = step(0.02, live) as N, away = at.length() as N
      const half = (fine ? vec2(t.mul(1.1).add(0.45), t.mul(0.3).add(0.2)).mul(wide) : vec2(t.mul(0.55).add(0.22), t.mul(0.35).add(0.16))) as N, m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.positionNode = card(base, way.speed, half.x.mul(on), half.y.mul(on))
      const q = varying(p.xy) as N, id = varying(seed.x.add(turn.mul(0.0173)).fract()) as N, show = varying(live.mul(smoothstep(0, 0.12, age)).mul(age.oneMinus().pow(fine ? 1.8 : 1.2)).mul(smoothstep(side * 0.5, side * 0.34, away)).mul(smoothstep(0.8, 3, away))) as N
      m.outputNode = vec4(glow(), fine ? mist(q, id, varying(age)).mul(show).mul(this.veil).mul(0.34) : drops(q, id, varying(half), varying(way.speed.length().div(120)), varying(away.mul(this.pixel))).mul(show).mul(this.torn)).mul(vec4(1, 1, 1, outside())) as N; this.crests.push(new THREE.Mesh(g, m))
    }
    { // Off the boat: thrown by the simulation into a ring that writes over the oldest.
      const g = quad(BOW); for (let i = 0; i < BOW; i++) { this.data[i * 8 + 3] = -99; this.data[i * 8 + 7] = 2 } const a = this.a = new THREE.InstancedInterleavedBuffer(this.data, 8, 1); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('start', new THREE.InterleavedBufferAttribute(a, 4, 0)); g.setAttribute('thrown', new THREE.InterleavedBufferAttribute(a, 4, 4))
      const from: N = attribute('start', 'vec4'), v: N = attribute('thrown', 'vec4'), t = this.time.sub(from.w).max(0) as N, k = v.w, fine = step(FINE, k) as N, sheet = step(WHITE, k).mul(fine.oneMinus()) as N, seed = hash(float(instanceIndex).add(from.w.fract().mul(31)).mul(0.013), 1) as N, life = mix(mix(seed.mul(0.7).add(0.9), seed.mul(0.45).add(0.45), sheet), seed.mul(1.1).add(0.8), fine) as N, age = t.div(life).min(1) as N, way = fly(v.xyz, mix(k, k.mul(0.42), sheet), t)
      const at = from.xyz.add(way.at).add(vec3(0, t.mul(fine).mul(seed.mul(0.5).add(0.3)), 0)) as N, base = vec3(at.x.sub(this.eyeAt.x).add(cameraPosition.x), at.y, at.z.sub(this.eyeAt.y).add(cameraPosition.z)) as N, on = select(t.greaterThan(life), float(0), float(1)) as N, away = base.sub(cameraPosition).length() as N
      const half = (mix as N)((mix as N)(vec2(t.mul(0.9).add(0.14), t.mul(0.75).add(0.12)), vec2(t.mul(0.8).add(0.2), t.mul(0.42).add(0.11)), sheet), vec2(t.mul(0.75).add(0.17), t.mul(0.6).add(0.14)).mul(seed.mul(0.9).add(0.55)), fine) as N, m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.positionNode = card(base, way.speed, half.x.mul(on), half.y.mul(on))
      const q = varying(p.xy) as N, id = varying(seed) as N, show = varying(smoothstep(0, 0.06, age).mul(age.oneMinus().pow(1.6)).mul(smoothstep(0.8, 2.6, away))) as N, white = varying(sheet) as N, misty = varying(fine) as N
      m.outputNode = vec4(glow(), max(drops(q, id, varying(half), varying(way.speed.length().div(120)), varying(away.mul(this.pixel)), white).mul(misty.oneMinus()), mist(q, id, varying(age)).mul(misty.mul(0.15).add(white.mul(0.11)))).mul(show).mul(outside())) as N; this.bow = new THREE.Mesh(g, m)
    }
    for (const m of [...this.crests, this.bow]) { m.frustumCulled = false; m.renderOrder = 8; this.group.add(m) }
  }
  private throw(x: number, y: number, z: number, vx: number, vy: number, vz: number, drag: number, time: number) { const o = this.next * 8; this.next = (this.next + 1) % BOW; const d = this.data; d[o] = x - this.origin.x; d[o + 1] = y; d[o + 2] = z - this.origin.z; d[o + 3] = time; d[o + 4] = vx; d[o + 5] = vy; d[o + 6] = vz; d[o + 7] = drag; this.lastShot = time
    // What goes up comes down: for one lump in a few, where and when it lands is worked out, so the water there can answer.
    if (drag < FINE && !this.small && Math.random() < 0.09 && this.falling.length < 160) { const k = drag > WHITE ? drag * 0.42 : drag, wx = this.wind.value.x * 0.7, wz = this.wind.value.y * 0.7; let t = 0.1, h = 0; for (; t < 2.5; t += 0.04) { const s = (1 - Math.exp(-k * t)) / k; h = y + vy * s - G / k * (t - s); if (h < this.level) break } const s = (1 - Math.exp(-k * t)) / k; this.falling.push({ at: time + t, x: x + vx * s + wx * (t - s), z: z + vz * s + wz * (t - s), hard: (0.4 + 0.6 * Math.random()) * Math.min(Math.hypot(vy, 2) / 4, 1.4) }) } }
  private small = false; /** Height of the water by the boat. */ private level = 0; private falling: { at: number; x: number; z: number; hard: number }[] = []
  /** Lumps of water landing now. Each kicks up a few small drops of its own; the caller makes the rings and the froth. */
  landed(time: number) {
    const now = this.falling.filter(f => f.at <= time); if (!now.length) return now; this.falling = this.falling.filter(f => f.at > time && f.at < time + 4); this.small = true
    for (const f of now) if (f.at > time - 0.2) for (let i = 0; i < 2; i++) { const a = Math.random() * 6.283, v = (0.4 + 0.9 * Math.random()) * f.hard; this.throw(f.x, this.level + 0.02, f.z, Math.cos(a) * v, (1.2 + 1.5 * Math.random()) * f.hard, Math.sin(a) * v, 1.6 + 2 * Math.random(), time) } this.small = false; return now
  }
  /** After the boat has moved: throws water where her bow drives in, or when a crest breaks on her. Only ever from the bow: along her sides and stern the water swells and froths (wake.ts) but nothing flies (user). */
  sail(b: Vessel, dt: number, time: number) {
    if (Math.hypot(b.x - this.origin.x, b.z - this.origin.z) > 1500) { this.origin = { x: b.x, z: b.z }; for (let i = 0; i < BOW; i++) this.data[i * 8 + 3] = -99 }
    this.level = b.y + b.sit[0]; const R = Math.random, drive = Math.max(b.plunge - 0.3, 0) * 1.6 * (0.6 + Math.max(b.u, 0) * 0.35), c = Math.cos(b.heading), s = Math.sin(b.heading), j = this.jet, hit = b.struck > 0.02
    if (time >= j.until || time < j.until - 1) { j.until = time + 0.05 + 0.13 * R(); j.hard = R() ** 2 * 2.6; j.side = hit ? Math.sign(b.sit[2]) || 1 : R() < 0.5 ? -1 : 1; j.x = 6 - 1.6 * R() ** 1.6; j.out = 0.6 + 1.1 * R(); j.up = 0.55 + 0.9 * R() }
    this.owed = Math.min(this.owed + (drive * drive * 420 + b.struck * 500) * j.hard * dt, 70)
    while (this.owed >= 1) {
      this.owed--; const x = Math.min(j.x + (R() - 0.5) * 0.5, 6), [px, py, pz] = b.world(x, hit ? sheer(x) * 0.7 : 0.1 + 0.4 * R(), j.side * (breadth(x) + 0.08)), k = Math.min(0.5 + drive * 0.5, 2) + b.struck, fast = 0.45 + 0.85 * R(), out = 2.6 * k * j.out * fast * j.side, ahead = b.u * 0.7 + (hit ? 0 : R() * 1.5), up = 4.2 * k ** 0.7 * j.up * fast
      this.throw(px, py, pz, ahead * c - out * s, up, ahead * s + out * c, R() < 0.18 ? 9 + 12 * R() : R() < 0.2 ? 4.2 + 1.6 * R() : 1.15 + 2.2 * R() ** 1.5, time)
    }
  }
  /** Water falling out of the holes in her bulwark: litres a second from each. */
  drain(b: Vessel, holes: { x: number; side: number; flow: number }[], dt: number, time: number) {
    const R = Math.random, c = Math.cos(b.heading), s = Math.sin(b.heading); this.small = true
    for (const h of holes) { if (h.flow < 0.25) continue; let n = Math.min(h.flow * 2.5, 9) * dt; for (; n > R(); n--) { const x = h.x + (R() - 0.5) * 0.2, [px, py, pz] = b.world(x, sheer(x) - 0.175 + 0.02 * R(), h.side * (breadth(x) + 0.03)), out = (0.2 + 0.3 * R()) * Math.min(h.flow / 3, 1.3) * h.side, ahead = b.u * 0.9; this.throw(px, py, pz, ahead * c - out * s, -0.1, ahead * s + out * c, 1.3 + 1.5 * R(), time) } } this.small = false
  }
  /** The exhaust: cooling water spat out in gulps with the gas, and a little white smoke that the wind takes. work: 0 stopped, 1 full revs. How much is estimated from other wet exhausts. */
  exhaust(b: Vessel, dt: number, time: number, work: number) {
    if (work <= 0) return; const R = Math.random, c = Math.cos(b.heading), s = Math.sin(b.heading), [ex, ey, ez] = EXHAUST, [px, py, pz] = b.world(ex, ey, ez - 0.04), out = -1; this.small = true; this.gulp += dt * (1.3 + 3.2 * work)
    const spit = Math.max(Math.sin(this.gulp * 2 * Math.PI) + 0.25 * Math.sin(this.gulp * 17), 0) ** 2, send = (v: number, up: number, drag: number, wide: number) => { const o = out * v, a = b.u * 0.9 + (R() - 0.5) * wide; this.throw(px + (R() - 0.5) * 0.05, py + (R() - 0.5) * 0.04, pz + (R() - 0.5) * 0.05, a * c - o * s, up, a * s + o * c, drag, time) }
    for (let n = (6 + 34 * work) * spit * dt; n > R(); n--) send((0.5 + 1.5 * work) * (0.5 + 0.7 * R()), 0.1 + 0.25 * R(), R() < 0.25 ? 4.3 + R() : 1.5 + 2 * R(), 0.35)
    for (let n = (2 + 7 * work) * dt; n > R(); n--) send(0.5 + 0.9 * work, 0.25 + 0.3 * R(), 7 + 3 * R(), 0.4); this.small = false
  }
  /** Off the tinny: little sheets thrown aside as she meets a wave or runs at speed. */
  tinny(t: Tinny, dt: number, time: number) {
    const hard = t.slam + Math.max(t.u - 2.2, 0) * 0.22, back = Math.min(Math.max(t.u - 2.5, 0) / 2, 1) * 0.85; if (t.aground || hard < 0.45) return; const R = Math.random, c = Math.cos(t.heading), s = Math.sin(t.heading); this.small = true
    for (let n = Math.min((hard - 0.4) ** 1.5 * 42, 90) * dt; n > R(); n--) { const side = R() < 0.5 ? -1 : 1, [x, y, z] = t.world(0.7 - 0.8 * R() - back, 0.1, side * 0.56), out = side * (0.7 + 1.1 * R()) * Math.min(hard, 1.8), a = t.u * (0.55 + 0.3 * R()); this.throw(x, y, z, a * c - out * s, (0.4 + 0.9 * R()) * Math.min(hard, 1.8), a * s + out * c, R() < 0.2 ? 9 + 8 * R() : 1.4 + 2.5 * R(), time) } this.small = false
  }
  private walls: { x: number; z: number; ox: number; oz: number; next: number }[] = []; private looked = -9; private seen = { x: 1e9, z: 0 }
  /** Waves bursting against rock walls near the eye: about once a wave at each place, harder some times than others. height: of the sea there, m; ground: height of the land and sea bed, m. Where the walls are and how big the sea is come from the maps; when each wave lands and how high it bursts are estimated. */
  shore(x: number, z: number, height: number, period: number, tide: number, ground: (x: number, z: number) => number, time: number) {
    const R = Math.random; if (height < 0.3) return
    if (Math.abs(time - this.looked) > 2 && Math.hypot(x - this.seen.x, z - this.seen.z) > 12) {
      this.looked = time; this.seen = { x, z }; const old = this.walls; this.walls = []
      for (let i = -12; i <= 12; i++) for (let j = -12; j <= 12; j++) { const a = x + i * 5 + (R() - 0.5) * 5, b = z + j * 5 + (R() - 0.5) * 5, g = ground(a, b); if (g > tide + 0.1 || g < tide - 3) continue
        for (let k = 0; k < 8; k++) { const c = Math.cos(k * 0.7854), s = Math.sin(k * 0.7854); if (ground(a + c * 4, b + s * 4) < tide + 0.9) continue; let d = 0; while (d < 4 && ground(a + c * d, b + s * d) < tide - 0.15) d += 0.4; this.walls.push({ x: a + c * (d - 1.9), z: b + s * (d - 1.9), ox: -c, oz: -s, next: time + R() * period }); break } }
      if (!this.walls.length) this.walls = old.filter(w => Math.hypot(w.x - x, w.z - z) < 70)
    }
    this.small = true; for (const w of this.walls) { if (time < w.next && w.next < time + 30) continue; w.next = time + period * (0.7 + 0.8 * R()); const hard = height * (0.35 + 1.1 * R() ** 2); if (hard < 0.25) continue
      const n = Math.min(Math.round(hard * 380), 420), up = Math.sqrt(2 * G * hard * 2); for (let i = 0; i < n; i++) { const t = (R() - 0.5) * (3 + 5 * hard), v = up * (0.3 + 0.75 * R()), o = (R() - 0.35) * 1.5; this.throw(w.x - w.oz * t, tide + 0.15 + 0.35 * hard * R(), w.z + w.ox * t, w.ox * o - w.oz * (R() - 0.5) * 1.6, v, w.oz * o + w.ox * (R() - 0.5) * 1.6, R() < 0.15 ? 8 + 9 * R() : R() < 0.6 ? 4.2 + 1.5 * R() : 1.3 + 2 * R(), time) } } this.small = false
  }
  private gulp = 0
  /** pixel: width of one pixel, a metre away. */
  update(x: number, z: number, f: Field, wind: number, from: number, time: number, on: boolean, pixel: number) {
    const m = (v: number, side: number) => v / side - Math.floor(v / side), [a, b] = heading(from), dx = x - f.drift.x, dz = z - f.drift.z; this.time.value = time; this.pixel.value = pixel * 0.75; this.wind.value.set(a * wind, b * wind)
    this.torn.value = Math.min(Math.max((wind - 7) / 8, 0), 1); this.veil.value = Math.min(Math.max((wind - 10) / 9, 0), 1.6) ** 1.3; this.eyeNear.value.set(m(dx, NEAR), m(dz, NEAR)); this.eyeFar.value.set(m(dx, FAR), m(dz, FAR)); this.eyeAt.value.set(x - this.origin.x, z - this.origin.z)
    this.crests[0].visible = on && this.veil.value > 0; this.crests[1].visible = on && this.torn.value > 0; this.bow.visible = on && time - this.lastShot < 3; if (this.bow.visible) this.a.needsUpdate = true
  }
}
