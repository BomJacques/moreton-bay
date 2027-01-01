// The moving surface and the sea floor as functions of place, for everything that needs them: water, light patterns, glow, waterline.
// Places are metres from the eye (x, z), so nothing loses precision far from the middle of the map.
import * as THREE from 'three/webgpu'
import { sin, cos, uniform, texture, vec2, vec3, float, log2, max, exp, smoothstep, step, sqrt, mix } from 'three/tsl'
import { HALF, SIZE, N as CELLS, CELL } from '../sim/terrain.ts'
import { WN } from '../sim/wavefield.ts'
import { GN, GUST_CELLS, RIPPLES_FROM, RIPPLES_FULL, gustTile, heading, lullAt, puff, type Weather } from '../sim/weather.ts'
import { MIX, rippleWind } from '../sim/spectrum.ts'
import { U, groundAt } from './shared.ts'
import type { Rings } from './life.ts'
import type { Waves } from './waves.ts'
import type { Caps } from './caps.ts'
import type { Close } from './close.ts'
import type { Wake } from './wake.ts'
import type { Trains } from './traffic.ts'
type N = any
/** Share of the 1 to 6 m waves laid back on top of the simulated water by the shore: its grid wears them away as they come in. Judged by eye. */
export const CHOP = 0.55
export class Field {
  waves: N = uniform(1); ripples: N = uniform(1)
  /** The eye in world metres. Its own number, because the light maps are drawn by another camera. */
  eye: N = uniform(new THREE.Vector2())
  offs: N[]; texel: number[]; w: Waves
  land: THREE.DataTexture; close?: Close; wake?: Wake; /** Waves and wash of the other vessels. */ trains?: Trains; /** Rings, froth and shivering water from birds and fish. */ rings?: Rings; caps?: Caps; private laceAt: N = uniform(new THREE.Vector2()); private laceX: N = uniform(new THREE.Vector2(1, 0)); private laceY: N = uniform(new THREE.Vector2(0, 1)); private mapped: Float32Array<ArrayBufferLike> = new Float32Array(0)
  private map: THREE.DataTexture; gusts: THREE.DataTexture; private noise: Float32Array
  /** Wind over open water, how strong the gusts are, and where the gust pattern has been carried to. */
  wind: N = uniform(5); gust: N = uniform(0.3); puffs: N = uniform(1); private lull: N = uniform(1); private tile: N = uniform(4000); private ga: N = uniform(new THREE.Vector2()); private gb: N = uniform(new THREE.Vector2()); private refWind: N = uniform(5)
  /** How far the water itself has moved with the current at the eye, metres. */
  drift = { x: 0, z: 0 }; /** The eye's place within a 48 m square, for patterns that repeat in it. */ square: N = uniform(new THREE.Vector2()); private carried = { x: 0, z: 0 }; private weather?: Weather
  constructor(w: Waves, raw: Uint16Array) {
    this.w = w; this.offs = w.bands.map(() => uniform(new THREE.Vector2())); this.turns = w.bands.map(() => MIX.ways.map(() => uniform(0))); this.texel = w.bands.map(b => b.L / w.n)
    const data = new Uint16Array(CELLS * CELLS); for (let i = 0; i < data.length; i++) data[i] = THREE.DataUtils.toHalfFloat(raw[i] / 100 - 100)
    const land = this.land = new THREE.DataTexture(data, CELLS, CELLS, THREE.RedFormat, THREE.HalfFloatType); land.minFilter = land.magFilter = THREE.LinearFilter; land.unpackAlignment = 1; land.needsUpdate = true
    const tex = (n: number, f: THREE.PixelFormat, k: number) => { const t = new THREE.DataTexture(new Uint16Array(n * n * k), n, n, f, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; return t }
    this.map = tex(WN, THREE.RGBAFormat, 4); this.setMap(new Float32Array(WN * WN * 4).fill(0.4))
    const g = this.gusts = tex(GN, THREE.RedFormat, 1), noise = this.noise = gustTile(); for (let i = 0; i < noise.length; i++) (g.image.data as unknown as Uint16Array)[i] = THREE.DataUtils.toHalfFloat(noise[i])
    g.wrapS = g.wrapT = THREE.RepeatWrapping; g.generateMipmaps = true; g.minFilter = THREE.LinearMipmapLinearFilter; g.needsUpdate = true
  }
  /** Places where walls keep the waves out: middle, reach, and the share of the wave height that gets in. The wave map's cells are too coarse to see a harbour wall. */ walls: { x: number; z: number; reach: number; left: number }[] = []
  setMap(m: Float32Array<ArrayBufferLike>) { this.mapped = m; for (const q of this.walls) for (let j = 0; j < WN; j++) for (let i = 0; i < WN; i++) { const x = ((i + 0.5) / WN - 0.5) * SIZE, z = ((j + 0.5) / WN - 0.5) * SIZE; if (Math.hypot(x - q.x, z - q.z) < q.reach) m[(j * WN + i) * 4] *= q.left } const d = this.map.image.data as unknown as Uint16Array; for (let i = 0; i < m.length; i++) d[i] = THREE.DataUtils.toHalfFloat(m[i]); this.map.needsUpdate = true }
  setWeather(w: Weather, waves = w.wind) { this.weather = w; this.wind.value = w.wind; this.gust.value = w.gust; this.lull.value = lullAt(w.wind); this.tile.value = w.patch * GUST_CELLS; this.refWind.value = rippleWind(waves) }
  /** Gusts travel with the wind, the finer ones slower, so the pattern keeps changing. */
  blow(dt: number) { const w = this.weather; if (!w) return; const [x, z] = heading(w.from); this.carried.x += x * w.wind * dt; this.carried.z += z * w.wind * dt }
  here = (p: N): N => p.add(this.eye)
  bed = (p: N): N => (texture(this.land, this.here(p).add(HALF).div(CELL).add(0.5).div(CELLS)) as N).level(0).r
  /** The wave map at a place: height, period, wind left in the lee, steepening by the current. */
  sea = (p: N): N => (texture(this.map, this.here(p).div(SIZE).add(0.5)) as N).level(0)
  /** Long waves here against those at the eye: from the wave map, and never taller than the water allows. */
  calm = (p: N): N => { const H = max(this.sea(p).r, 0.002) as N, d = max(U.tide.sub(this.bed(p)), 0), q = this.here(p).abs(), out = step(HALF, max(q.x, q.y)); return max(float(1).sub(exp(d.mul(-1.6).div(H))), out).mul(H.div(max(this.w.height, 0.004)).min(this.w.room)).mul(this.waves).mul(this.wake ? this.wake.flatten(p, H) : 1) }
  /** The same without the graphics card, at a world place, for the boat. depth: water there. */
  calmAt(x: number, z: number, depth: number): number {
    const gx = Math.min(Math.max((x / SIZE + 0.5) * WN - 0.5, 0), WN - 1.001), gz = Math.min(Math.max((z / SIZE + 0.5) * WN - 0.5, 0), WN - 1.001), i = Math.floor(gx), j = Math.floor(gz), u = gx - i, v = gz - j, m = this.mapped, at = (a: number, b: number) => m[((j + b) * WN + i + a) * 4]
    const H = Math.max((at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v, 0.002); return (1 - Math.exp(-1.6 * Math.max(depth, 0) / H)) * Math.min(H / Math.max(this.w.height.value, 0.004), this.w.room.value) * (this.waves.value as number)
  }
  /** Height and period of the sea at a world place, without the graphics card: the nearest cell of the wave map. */
  seaAt(x: number, z: number): [number, number] { const c = (v: number) => Math.min(Math.max(Math.floor((v / SIZE + 0.5) * WN), 0), WN - 1), o = (c(z) * WN + c(x)) * 4; return [this.mapped[o] * (this.waves.value as number), this.mapped[o + 1]] }
  /** Wind on the water here, with its gusts and the shelter of the land, m/s. */
  windAt = (p: N, size: N = float(0)): N => {
    const q = this.here(p), T = this.tile, lod = (k: number): N => log2(float(size).mul(GN * k).div(T).max(1)), a = (texture(this.gusts, q.sub(this.ga).div(T)) as N).level(lod(1)).r, b = (texture(this.gusts, vec2(q.y, q.x.negate()).sub(this.gb).mul(3.7).div(T)) as N).level(lod(3.7)).r
    return this.wind.mul(groundAt(q.sub(U.origin)).z).mul(this.sea(p).b.mul(0.65).add(0.35)).mul(((g: N): N => max(g, g.mul(this.lull)))(a.mul(0.8).add(b.mul(0.45)).toVar() as N).mul(this.gust).mul(this.puffs).add(1).max(0.05))
  }
  /** The gust at a world place, as a share of the steady wind: the same one that darkens the water there. Worked out without the graphics card, for the boat. */
  puffAt = (x: number, z: number): number => puff(this.noise, this.tile.value as number, this.gust.value as number * (this.puffs.value as number), this.lull.value as number, x, z, this.ga.value.x, this.ga.value.y, this.gb.value.x, this.gb.value.y)
  /** Ripples answer the wind of the moment. Below a certain wind there are none and the water is glass. */
  ripple = (p: N, size: N = float(0)): N => { const u = this.windAt(p, size), g = (v: N): N => sqrt(v.mul(0.0051).add(0.003)); return max(smoothstep(0, 0.12, U.tide.sub(this.bed(p))), step(HALF, this.here(p).abs().x)).mul(smoothstep(RIPPLES_FROM, RIPPLES_FULL, u)).mul(g(u).div(g(this.refWind))).mul(this.waves) }
  /** A torn, bubbly pattern from 0 to 1, for froth. In strong wind it is drawn out into streaks along the wind. */
  // Its three sizes lie at angles to each other, turned by whole-number triangles (3-4-5 and 5-12-13) so that all of them still join up every 585 m, and the largest pushes the smaller ones about. Square to one another they showed as a grid in thick foam.
  private torn = (p: N, size: N, sizes: [number, number][], share: number[], push: number): N => {
    const q = vec2(p.dot(this.laceX), p.dot(this.laceY)).add(this.laceAt) as N, at = (v: N, m: number): N => (texture(this.gusts, v.div(m)) as N).level(log2(float(size).mul(GN / m).max(1))).r, big = at(q, sizes[0][0]).toVar() as N; let sum: N = big.abs().mul(share[0])
    sizes.slice(1).forEach(([m, a], i) => { const [c, d] = i ? [5 / 13, 12 / 13] : [0.6, 0.8], w = big.mul(push * (i ? -0.7 : 1)) as N; sum = sum.add(at(vec2(q.x.mul(c).sub(q.y.mul(d)).add(w), q.x.mul(d).add(q.y.mul(c)).sub(w)).add(a * m), m).abs().mul(share[i + 1])) }); return sum
  }
  lace = (p: N, size: N): N => this.torn(p, size, [[13, 0], [3, 0.37], [1, 0.71]], [0.5, 0.35, 0.3], 0.6).clamp(0, 1)
  uv = (p: N, c: number): N => p.add(this.offs[c]).div(this.w.bands[c].L)
  /** The same froth, in heaps a hand to a stride across, for shading: how high it stands, 0 to 1. */
  heap = (p: N, size: N): N => this.torn(p, size, [[1.5, 0], [0.5, 0.71]], [0.5, 0.5], 0.12).mul(1.5).clamp(0, 1).oneMinus()
  /** One patch of waves read twice, far apart, in shares that wander from place to place: see MIX. The two patches of ripples, 11 and 2 m, are read once: they are too small to show as a pattern once the larger waves carry them, and reading them twice cost 60 fps at Redcliffe. */
  private turns: N[][]
  two = (get: (uv: N) => N, p: N, c: number, share?: N): N => {
    const uv = this.uv(p, c); if (c > 1) return get(uv); const k = share ?? this.shares(p, c)
    return get(uv).mul(k.x).add(get(uv.add(vec2(...MIX.shift as [number, number]))).mul(k.y))
  }
  /** The shares of the two readings at a place. */
  shares = (p: N, c: number): N => { const L = this.w.bands[c].L; let t: N = float(0); MIX.ways.forEach(([a, b], i) => { t = t.add(sin(p.x.mul(a / L).add(p.y.mul(b / L)).add(this.turns[c][i]))) }); t = t.mul(MIX.size).toVar(); return vec2(cos(t), sin(t)) }
  lod = (size: N, c: number): N => log2(float(size).div(this.texel[c])).max(0)
  /** Height of the long waves alone, without the simulated water: what drives it from outside. */
  far = (p: N): N => { const cm = this.calm(p), get = (q: N): N => { let m: N = vec3(0); for (let c = 0; c < 2; c++) m = m.add(this.two((v: N) => this.w.move(c, v).level(this.lod(0.5, c)).xyz, q, c)); return m.mul(cm) }; const own = get(p.sub(get(p).xz)).y.add(this.trains ? this.trains.at(p, float(0.5)).x : 0) as N; return this.wake ? own.add(this.wake.wavesAt(p).x) : own }
  /** Froth on the water, 0 to 1. Only where the water is simulated, for now. */
  froth = (p: N, size: N): N => this.close ? this.close.read(p, size).y.mul(this.close.read(p, size).z) : float(0)
  /** Depth of water here: the simulated depth where there is one, else tide above bed. */
  depth = (p: N, size: N): N => { const d = max(U.tide.sub(this.bed(p)), 0); if (!this.close) return d; const s = this.close.read(p, size); return mix(d, s.w, s.z) }
  /** Where the water starting at p has moved to, for detail of about this size in metres. */
  move = (p: N, size: N, bands = 3, cm: N = this.calm(p)): N => {
    const read = (c: number): N => this.two((v: N) => this.w.move(c, v).level(this.lod(size, c)).xyz, p, c), mid = read(1).mul(cm).toVar() as N, big = read(0).mul(cm).add(mid).toVar() as N; let small: N = vec3(0)
    if (bands > 2) { const rp = this.ripple(p).mul(this.ripples).toVar(); for (let c = 2; c < bands; c++) small = small.add(read(c).mul(rp)) }
    const passing = this.trains ? vec3(0, this.trains.at(p, size).x, 0) : vec3(0); if (!this.close) return big.add(small).add(passing)
    // Simulated water takes the place of the long waves only; the ripples stay on top of it.
    const s = this.close.read(p, size).toVar() as N, k = bands > 2 ? this.close.read(p, 0.3).z.oneMinus().toVar() as N : null; if (!k) { const m = big.add(small).add(passing); return vec3(m.x.mul(s.z.oneMinus()), mix(m.y, s.x, s.z), m.z.mul(s.z.oneMinus())).add(mid.mul(s.z).mul(CHOP)) }
    return big.mul(s.z.oneMinus()).add(mid.mul(s.z).mul(CHOP)).add(small).add(passing.mul(k)).add(vec3(0, s.x.mul(s.z).add(this.wake ? this.wake.wavesAt(p).x.mul(k) : 0), 0))
  }
  slope = (p: N, size: N, bands = 3, cm: N = this.calm(p)): N => {
    const rp = bands > 2 ? this.ripple(p).mul(this.ripples) : 0; let s: N = vec2(0)
    for (let c = 0; c < bands; c++) s = s.add(this.two((v: N) => this.w.slope(c, v).level(this.lod(size, c)).xy, p, c).mul(c < 2 ? (this.close ? cm.mul(this.close.read(p, size).z.oneMinus()) : cm) : rp)); if (!this.close) return s
    return s.add(this.close.slope(p, size).xy.mul(this.close.read(p, size).z))
  }
  /** Water height above the tide at a fixed place: undo the sideways movement once, which is enough for these waves. */
  height = (p: N, size: N, bands = 2, cm?: N): N => { const m: N = this.move(p, size, bands, cm); return this.move(p.sub(m.xz), size, bands, cm).y }
  place(x: number, z: number) {
    { const w = this.weather, [a, b] = heading(w?.from ?? 0), k = 1 - 0.72 * Math.min(Math.max(((w?.wind ?? 0) - 8) / 9, 0), 1), u = x - this.drift.x, v = z - this.drift.z, m9 = (n: number) => n - Math.floor(n / 585) * 585; this.laceX.value.set(a * k, b * k); this.laceY.value.set(-b, a); this.laceAt.value.set(m9((a * u + b * v) * k), m9(-b * u + a * v)); this.caps?.place(x, z) }
    this.eye.value.set(x, z); this.square.value.set(x - Math.floor(x / 48) * 48, z - Math.floor(z / 48) * 48); const u = x - this.drift.x, v = z - this.drift.z, T = this.tile.value, k = T / 3.7, c = this.carried, m = (a: number, b: number) => a - Math.floor(a / b) * b
    this.w.bands.forEach((b, c) => { this.offs[c].value.set(m(u, b.L), m(v, b.L)); MIX.ways.forEach(([a, d], i) => { this.turns[c][i].value = m((a * u + d * v) / b.L + i * 2.1, 2 * Math.PI) }) }); this.ga.value.set(m(c.x, T), m(c.z, T)); this.gb.value.set(m(c.z * 0.72, k), m(-c.x * 0.72, k))
  }
}
