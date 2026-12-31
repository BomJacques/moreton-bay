// What a boat does to the water around it, on the graphics card. Two square windows that travel with the boat but stay fixed to the drifting water:
//  1. Waves. Deep-water waves of every length, each at its own speed, set going by the hull pressing on the water. Exact linear waves, stepped in the frequency domain, so bow wave, stern wave and the V of the wake come out by themselves.
//  2. Wash. The moving surface water: the propeller's jet, water dragged and pushed aside by the hull, eddies, boils that well up, and the foam and silt they carry.
// Left out: waves bending as they cross the jet, and the wake leaving the window (205 m across). Both are noted in docs/milestone-e.md.
import * as THREE from 'three/webgpu'
import { sign, Fn, If, Loop, storage, instanceIndex, uniform, uniformArray, float, int, uint, vec2, vec3, vec4, uvec2, ivec2, textureLoad, storageTexture, select, min, max, abs, sqrt, mix, smoothstep, clamp, floor, fract, exp, cos, sin, tanh, dot, step, mod } from 'three/tsl'
import { HALF, CELL, N as CELLS } from '../sim/terrain.ts'
import { MUD } from '../sim/silt.ts'
import type { Vessel } from '../sim/vessel.ts'
import { U } from './shared.ts'
type N = any
/** Share of her rising and falling that the water feels. */
const HEAVE = 0.7
const M = 512, G = 9.81, SHAPE = 33, LUMPS = 24
/** Metres a cell: waves, wash. How far astern of the boat the middle of each window lies. */
const DW = 0.4, DF = 0.25, BACK = [52, 38]
/** Seconds between steps of the wash, and rounds of making its flow fit together. */
const HF = 1 / 30, ROUNDS = 7
/** Mud torn from the bed by a propeller jet, kg/m2/s at twice the push that first moves it. Jets scour far harder than tides. Estimated. */
const SCOUR = 1e-3
export class Wake {
  on: N = uniform(0)
  /** Share of the hull's weight that makes waves. Linear theory with the whole of it makes them far too tall. Set by eye with the user, who has sailed her: not measured. */
  gain = 0.33
  /** Boat's place from the eye, heading as cos and sin, half length and half breadth. */
  at: N = uniform(new THREE.Vector2()); way: N = uniform(new THREE.Vector2(1, 0)); half: N = uniform(new THREE.Vector2(6, 2))
  waves: N; wash: N; swirl: N; /** The eye, in metres from the floating origin. */ eye: N = uniform(new THREE.Vector2())
  private r: THREE.WebGPURenderer
  private shape: N = uniformArray(Array.from({ length: SHAPE }, () => new THREE.Vector2()))                 // half breadth and depth of the hull's body, stern to bow
  private sit: N = uniform(new THREE.Vector4()); private world: N = uniform(new THREE.Vector2()); private move: N = uniform(new THREE.Vector4())       // move: hull's speed forward, sideways, turning; crossflow
  /** Her stern beyond the waterline: length, half width at its end, height of its bottom there. How fast the water climbs her side, m/s, in the middle and its change along and across her. */ private tail: N = uniform(new THREE.Vector3(0.01, 0.5, 9)); private dive: N = uniform(new THREE.Vector3()); private sat = [0, 0, 0]
  /** Her bow wave: how high it climbs in metres, how far aft of the stem it stands highest, how white it is, and how far the pattern in it has run. */ private prow: N = uniform(new THREE.Vector4()); private ran = 0; /** y: how white the water is torn along her sides in a sea or on a surf, 0 to 1. x: how rough the sea is to her. */ private rush: N = uniform(new THREE.Vector2()); private seaway = 0
  private jet: N = uniform(new THREE.Vector4()); private screw: N = uniform(new THREE.Vector4()); private ground: N = uniform(new THREE.Vector4(9, 0, 0, 0))      // jet: added speed, way it points (body x, z), load; screw: place, depth, size, height over the bed; ground: depth, mud, scrape, weight on it
  /** How much harder her bow drives the water aside than the rest of her, for the waves that spread out in a V behind her. Set by eye. */ private plough: N = uniform(0.5)
  private draft: N = uniform(1.6); /** 1 while she stands up; the shape she presses into the water is an upright boat's. */ private stands: N = uniform(1); private deep: N = uniform(8); private dt: N = uniform(1 / 60); private wipe: N = uniform(1); private time: N = uniform(0)
  private base = [0, 1].map(() => uniform(new THREE.Vector2()) as N); private lead = [0, 1].map(() => uniform(new THREE.Vector2()) as N)
  /** Lumps of thrown water that have come down lately: place from the boat, seconds since, and how hard. */ private lumps: N = uniformArray(Array.from({ length: LUMPS }, () => new THREE.Vector4(0, 0, 9, 0))); private fell: { x: number; z: number; age: number; hard: number }[] = []
  private stepWaves: N[] = []; private stepWash: N[] = []; private owed = 0; private ramp = 0; private wet = { x: 0, z: 0 }; private began = false; private state: N
  constructor(r: THREE.WebGPURenderer, land: THREE.DataTexture) {
    this.r = r; const cells = M * M, id: N = instanceIndex, ci = id.mod(uint(M)).toInt() as N, cj = id.div(uint(M)).toInt() as N
    const tex = (): N => { const t: N = new THREE.StorageTexture(M, M); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.NoColorSpace; return t }
    this.waves = tex(); this.wash = tex(); this.swirl = tex()
    const buf = (n: number): N => storage(new THREE.StorageBufferAttribute(new Float32Array(cells * n), n), n === 1 ? 'float' : n === 2 ? 'vec2' : 'vec4')
    const wrap = (a: N): N => a.add(M * 4).mod(int(M)), at = (di: number, dj: number): N => wrap(cj.add(dj)).mul(M).add(wrap(ci.add(di)))
    const inWindow = (k: number): N => { const b = this.base[k], m = (c: N, o: N): N => { const q = float(c).sub(o) as N; return q.sub(floor(q.div(M)).mul(M)) }; return vec2(m(ci, b.x), m(cj, b.y)) }
    const edge = (w: N): N => min(min(w.x, w.y), min(float(M - 1).sub(w.x), float(M - 1).sub(w.y)))
    const body = (d: N): N => vec2(d.x.mul(this.way.x).add(d.y.mul(this.way.y)), d.y.mul(this.way.x).sub(d.x.mul(this.way.y))), out = (d: N): N => vec2(d.x.mul(this.way.x).sub(d.y.mul(this.way.y)), d.x.mul(this.way.y).add(d.y.mul(this.way.x)))
    const depthAt = (rel: N): N => { const g = this.world.add(rel).add(HALF).div(CELL) as N, k = floor(g) as N, q = fract(g) as N, h = (i: number, j: number): N => (textureLoad(land, ivec2(k.add(vec2(i, j)).clamp(0, CELLS - 1))) as N).r; return U.tide.sub(mix(mix(h(0, 0), h(1, 0), q.x), mix(h(0, 1), h(1, 1), q.x), q.y)) }
    // ---- Waves. State: height and flow potential at the surface, in one complex number a cell.
    const Z = this.state = buf(2), A = buf(2), B = buf(2), turn = (a: N): N => vec2(a.y.negate(), a.x), times = (a: N, w: N): N => vec2(a.x.mul(w.x).sub(a.y.mul(w.y)), a.x.mul(w.y).add(a.y.mul(w.x)))
    const relW = (w: N): N => w.mul(DW).add(this.lead[0])
    this.stepWaves.push(Fn(() => {
      const w = inWindow(0).toVar(), rel = relW(w).toVar(), z = Z.element(id).toVar(), e = edge(w), d = depthAt(rel)
      const keep = exp(this.dt.mul(smoothstep(M * 0.13, 0, e).mul(-5).sub(smoothstep(1.1, 0.2, d).mul(4)))).mul(step(3, e)).mul(this.wipe.oneMinus())
      const hit = float(0).toVar() as N; If(rel.length().lessThan(20), () => { Loop(LUMPS, ({ i }: N) => { const l = this.lumps.element(i), d = rel.sub(l.xy) as N; hit.addAssign(step(l.z, 1e-5).mul(l.w).mul(exp(dot(d, d).div(-0.22)))) }) })       // falling water punches the surface down, and rings run out from there
      A.element(id).assign(vec2(z.x, z.y.sub(this.dt.mul(G).mul(this.head(body(rel))).mul(this.plough.mul(smoothstep(0.35, 0.85, body(rel).x.div(this.half.x))).add(1))).sub(hit.mul(0.12))).mul(keep))
    })().compute(cells))
    const fft = (from: N, to: N, sign: 1 | -1): N => {
      for (const across of [true, false]) for (const [S, R] of [[1, 4], [4, 4], [16, 4], [64, 4], [256, 2]]) {
        const src = from, dst = to, q = M / R
        this.stepWaves.push(Fn(() => {
          const line = id.div(uint(q)), j = id.mod(uint(q)), k = j.mod(uint(S)), place = (p: N): N => across ? line.mul(uint(M)).add(p) : p.mul(uint(M)).add(line), ang = float(k).mul(sign * 2 * Math.PI / (R * S)).toVar(), o = j.div(uint(S)).mul(uint(S * R)).add(k).toVar()
          const v = Array.from({ length: R }, (_, r) => { const a = src.element(place(j.add(uint(r * q)))); return (r ? times(a, vec2(cos(ang.mul(r)), sin(ang.mul(r)))) : a).toVar() as N })
          const res: N[] = R === 2 ? [v[0].add(v[1]), v[0].sub(v[1])] : (() => { const b0 = v[0].add(v[2]).toVar(), b1 = v[0].sub(v[2]).toVar(), b2 = v[1].add(v[3]).toVar(), b3 = turn(v[1].sub(v[3])).mul(sign).toVar(); return [b0.add(b2), b1.add(b3), b0.sub(b2), b1.sub(b3)] })()
          res.forEach((x, r) => dst.element(place(o.add(uint(r * S)))).assign(x))
        })().compute(cells / R)); [from, to] = [to, from]
      }
      return from
    }
    const F = fft(A, B, -1), other = F === A ? B : A
    this.stepWaves.push(Fn(() => {
      const n = (c: N): N => float(c).sub(select(c.greaterThanEqual(M / 2), float(M), float(0))), dk = 2 * Math.PI / (M * DW), kx = n(ci).mul(dk), kz = n(cj).mul(dk), k = sqrt(kx.mul(kx).add(kz.mul(kz))).max(1e-5).toVar(), kt = k.mul(tanh(min(k.mul(this.deep), 15))).toVar(), w = sqrt(kt.mul(G)).toVar()
      const a = F.element(id).toVar(), b = F.element(wrap(cj.negate()).mul(M).add(wrap(ci.negate()))).toVar(), h = vec2(a.x.add(b.x), a.y.sub(b.y)).mul(0.5).toVar(), f = vec2(a.y.add(b.y), b.x.sub(a.x)).mul(0.5).toVar()
      const c = cos(w.mul(this.dt)).toVar(), s = sin(w.mul(this.dt)).toVar(), h2 = h.mul(c).add(f.mul(s.mul(kt).div(w))), f2 = f.mul(c).sub(h.mul(s.mul(G).div(w))), calm = exp(this.dt.mul(k.mul(k).mul(-0.004).sub(0.004))).mul(1 / cells).mul(smoothstep(Math.PI / DW * 1.02, Math.PI / DW * 0.75, k))
      other.element(id).assign(vec2(h2.x.sub(f2.y), h2.y.add(f2.x)).mul(calm))
    })().compute(cells))
    const back = fft(other, F, 1)
    // Her own following waves lose height in the churned strip as well.
    this.stepWaves.push(Fn(() => { const f = relW(inWindow(0)).sub(this.lead[1]).div(DF) as N, o = floor(f.add(this.base[1])) as N, inIt = step(1, min(min(f.x, f.y), min(float(M - 2).sub(f.x), float(M - 2).sub(f.y)))), t = (textureLoad(this.wash, ivec2(wrap(o.x.toInt()), wrap(o.y.toInt()))) as N).y.mul(inIt); Z.element(id).assign(back.element(id).mul(exp(smoothstep(0.012, 0.3, t).mul(this.dt).mul(-0.45)))) })().compute(cells))
    // Drawn height: the steady hollow the hull itself fills is taken out, so the water meets her side.
    this.stepWaves.push(Fn(() => {
      const y = (i: number, j: number): N => { const o = at(i, j), w = inWindow(0).add(vec2(i, j)); return this.clear(Z.element(o).x.add(this.head(body(relW(w)))), body(relW(w))) }
      const p = body(relW(inWindow(0))), h = y(0, 0).toVar(), sx = y(1, 0).sub(y(-1, 0)).div(2 * DW), sz = y(0, 1).sub(y(0, -1)).div(2 * DW)
      ;(storageTexture as N)(this.waves, uvec2(ci, cj), vec4(h, sx, sz, this.inside(p, -0.35).mul(this.stands))).toWriteOnly().toStack()
    })().compute(cells))
    // ---- Wash. State: surface current east and south, strength of its turbulence (m/s), foam. Beside it silt in mg/L.
    const S0 = buf(4), S1 = buf(4), T0 = buf(1), T1 = buf(1), P = buf(1), D = buf(2), relF = (w: N): N => w.mul(DF).add(this.lead[1])
    const hash = (q: N, k: number): N => fract(sin(dot(q, vec2(127.1 + k, 311.7 - k * 3))).mul(43758.5453))
    const abs0q = (w: N): N => w.add(this.base[1])
    /** Water welling up: patches that rise, spread and die. x: how hard, less the slow sinking between them; y: height of the dome, flat on top with a steep rim; z: the ring round it, where froth gathers. */
    const boils = (w: N): N => {
      const push = this.jet.w, abs0 = w.add(this.base[1]) as N; let up: N = float(0), dome: N = float(0), ring: N = float(0)
      for (const [size, beat, seed, lo, hi] of [[2.2, 2.6, 1, 0.45, 0.95], [1.6, 2, 5, 0.2, 0.65], [1.15, 1.5, 9, 0, 0.3]]) {       // big ones only when she is driven hard
        const q = abs0.mul(DF / size).add(seed * 0.37) as N, cell = mod(floor(q), 2048) as N, t = this.time.div(beat).add(hash(cell, seed)) as N, age = fract(t) as N, n = mod(floor(t), 97) as N, spot = vec2(hash(cell.add(n), seed + 1), hash(cell.add(n.mul(1.7)), seed + 2)).mul(0.36).add(0.32) as N
        const R = age.mul(0.15).add(0.13) as N, d = fract(q).sub(spot).length() as N, g = exp(d.mul(d).div(R.mul(R)).negate()) as N, live = sin(age.mul(Math.PI)).pow(2).mul(hash(cell.add(n), seed + 3).mul(0.6).add(0.4)).mul(smoothstep(lo, hi, push)) as N
        up = up.add(g.sub(R.mul(R).mul(Math.PI)).mul(live).div(size * 0.5)); const r = d.div(R) as N; dome = dome.add(exp(r.pow(4).negate()).mul(live).mul(size * 0.2)); ring = ring.add(exp(r.sub(1.25).mul(3).pow(2).negate()).mul(live))
      }
      return vec3(up, dome, ring)
    }
    this.stepWash.push(Fn(() => {
      const w = inWindow(1).toVar(), rel = relF(w).toVar(), b = body(rel).toVar(), e = edge(w), here = S0.element(id).toVar()
      // Carried by the current it holds. A smooth cubic read keeps small eddies alive.
      const from = vec2(ci, cj).sub(here.xy.mul(HF / DF)) as N, k = floor(from).toVar() as N, q = fract(from).toVar() as N, cub = (u: N): N => vec4(u.mul(u.mul(float(2).sub(u)).sub(1)), u.mul(u).mul(u.mul(3).sub(5)).add(2), u.mul(u.mul(float(4).sub(u.mul(3))).add(1)), u.mul(u).mul(u.sub(1))).mul(0.5), cx = cub(q.x).toVar() as N, cz = cub(q.y).toVar() as N
      const s = vec4(0).toVar() as N, lo = vec4(1e6).toVar() as N, hi = vec4(-1e6).toVar() as N, silt = float(0).toVar() as N, few = float(1e6).toVar() as N, many = float(0).toVar() as N, blur = float(0).toVar() as N
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const o = wrap(k.y.toInt().add(j - 1)).mul(M).add(wrap(k.x.toInt().add(i - 1))), v = S0.element(o).toVar(), g = cx.element(i).mul(cz.element(j)).toVar(); s.addAssign(v.mul(g)); const mg = T0.element(o).toVar() as N; silt.addAssign(mg.mul(g)); blur.addAssign(mg.mul(1 / 16)); if (i > 0 && i < 3 && j > 0 && j < 3) { lo.assign(min(lo, v)); hi.assign(max(hi, v)); few.assign(min(few, mg)); many.assign(max(many, mg)) } }
      s.assign(clamp(s, lo, hi)); silt.assign(mix(clamp(silt, few, many), blur, s.z.mul(0.12).add(0.008).min(0.06)))       // small eddies the grid cannot hold spread the mud
      const u = s.xy.toVar() as N, turb = s.z.toVar() as N, foam = s.w.toVar() as N, wide = this.half, near = max(abs(b.x).sub(wide.x.add(26)), abs(b.y).sub(14))
      If(near.lessThan(0).and(this.on.greaterThan(0.5)), () => {
        // Inside the hull the water must move as she does; the flow around her follows from that.
        const hull = this.inside(b, 0.1).toVar(), mv = this.move, own = out(vec2(mv.x.sub(b.y.mul(mv.z)), mv.y.add(b.x.mul(mv.z)))).toVar(), slip = own.sub(u).length()
        u.assign(mix(u, own.mul(0.8), hull.mul(0.45)))
        // Water torn along her side, and much more of it where she skids and the flow parts from keel and rudder.
        const side = this.inside(b, 0.75).mul(hull.oneMinus()).toVar(), cross = abs(mv.y.add(b.x.mul(mv.z))).toVar(), speed = mv.xy.length()
        turb.assign(max(turb, side.mul(speed.mul(0.035).mul(smoothstep(wide.x, wide.x.negate(), b.x)).add(smoothstep(0.12, 0.8, cross).mul(cross).mul(0.42)))))
        void slip
        // The jet: a published rule for how a propeller's stream spreads and slows, 2.8 widths of full speed and then one over distance.
        const J = this.jet, P0 = this.screw, d = b.sub(vec2(P0.x, 0)), s1 = d.x.mul(J.y).add(d.y.mul(J.z)).toVar(), l = d.y.mul(J.y).sub(d.x.mul(J.z)).toVar(), wideJ = max(s1, 0).mul(0.15).add(P0.z.mul(0.5)).toVar(), core = J.x.mul(min(float(1), P0.z.mul(2.8).div(max(s1, 0.1)))).mul(step(0, s1)).toVar(), two = wideJ.mul(wideJ).mul(2).toVar()
        const across = exp(l.mul(l).div(two).negate()).toVar(), top = exp(P0.y.mul(P0.y).div(two).negate()).toVar(), v = core.mul(across).mul(top).mul(smoothstep(17, 11, s1)).toVar()
        const swirl = l.div(wideJ).mul(0.3).add(0.12) as N, want = out(vec2(J.y.sub(J.z.mul(swirl)), J.z.add(J.y.mul(swirl)))).mul(v).mul(0.5)       // the top of the water moves at about half the speed inside the stream (estimated)
        u.assign(mix(u, want, smoothstep(0.04, 0.5, v).mul(0.12)))
        const boil = boils(w).toVar() as N, broad = max(s1, 0).mul(0.09).add(P0.z.mul(0.5)).add(0.2) as N, churn = core.mul(exp(l.mul(l).div(broad.mul(broad).mul(2)).negate())).mul(top.mul(0.7).add(0.3)).mul(smoothstep(14, 5, s1)).toVar() as N
        turb.assign(max(turb, churn.mul(boil.y.mul(1.3).add(0.3)).mul(0.75).min(0.7)))     // the churned water is wider than the stream that drives it
        foam.assign(max(foam, smoothstep(0.1, 1.3, churn).mul(J.w.mul(0.6).add(0.4)).mul(boil.z.mul(0.6).add(boil.y.mul(0.4)).add(0.12)).mul((this.rush.x as N).mul(1.6).add(1.05)).min((this.rush.x as N).mul(0.25).add(0.65))))        // in a sea the propeller comes near the surface and beats more air in. Bubbles come up with the boils: broken froth, never a solid white stream
        // Hard astern the stream runs forward under her, splits on the keel and comes up along both sides and ahead of the bow, boiling (user). How it divides is estimated.
        const back = step(0.5, J.y).mul(smoothstep(0.12, 0.7, J.w)).toVar() as N; If(back.greaterThan(0), () => {
          const ahead = b.x.sub(wide.x.add(0.6)) as N, zone = max(this.inside(b, 1.2).mul(hull.oneMinus()).mul(smoothstep(wide.x.negate().mul(0.8), wide.x.mul(0.6), b.x)).mul(0.8), exp(ahead.sub(0.6).div(3.4).pow(2).add(b.y.div(2.3).pow(2)).negate()).mul(hull.oneMinus())).mul(back).toVar() as N
          turb.assign(max(turb, zone.mul(boil.y.mul(1.4).add(0.25)).mul(0.7).min(0.65))); foam.assign(max(foam, zone.mul(boil.z.mul(0.7).add(boil.y.mul(0.9)).add(0.3)).min(0.8))); u.assign(mix(u, out(vec2(0.9, b.y.sign().mul(0.5))), zone.mul(0.06)))
        })
        // In a sea she works harder: driving down into a wave, or carried along by one faster than her engine can push her, she tears the water white along both sides and leaves a broad broken wake (user).
        const rush = this.rush as N, band = this.inside(b, 1.1).mul(hull.oneMinus()).mul(smoothstep(wide.x.mul(1.05), wide.x.mul(0.3), b.x)).toVar() as N, tailEnd = exp(b.x.add(wide.x.add(1.2)).div(1.5).pow(2).add(b.y.div(wide.y).pow(2)).negate()) as N, torn = max(band.mul(0.8), tailEnd).mul(rush.y).mul(hash(floor(abs0q(w).div(5)), 3).mul(0.7).add(0.45)).toVar() as N
        foam.addAssign(torn.mul(HF * 6)); turb.assign(max(turb, torn.mul(0.45)))
        // Foam where her own waves stand too steep to hold together, close to her.
        const o = rel.sub(this.lead[0]).div(DW).add(this.base[0]).add(0.5), wv: N = textureLoad(this.waves, ivec2(wrap(floor(o.x).toInt()), wrap(floor(o.y).toInt()))), steep = wv.yz.length()
        const spill = smoothstep(0.34, 0.8, steep).mul(this.inside(b, 1.5)).mul(smoothstep(0.8, 2.2, speed)).toVar(); foam.addAssign(spill.mul(HF * 1.3)); turb.assign(max(turb, spill.mul(0.22)))
        // The froth her bow wave sheds is left on the water, and drifts aft past her.
        const stem = this.curl(rel.add(this.at)).w as N; foam.addAssign(stem.mul(HF * 2.6))
        Loop(LUMPS, ({ i }: N) => { const l = this.lumps.element(i), d = rel.sub(l.xy) as N; foam.addAssign(exp(dot(d, d).div(-0.14)).mul(l.w).mul(step(l.z, 0.12)).mul(HF * 4.5)) })       // bubbles beaten in where it lands
        // Where she comes down, the water squeezed out along her side breaks into froth: a band against the plating, stern and all, as wide as she is quick.
        const climb = this.dive.x.add(this.dive.y.mul(b.x)).add(this.dive.z.mul(b.y)) as N, rim = max(this.inside(b, 0.5).mul(hull.oneMinus()), smoothstep(0.02, 0.25, this.stern(b, 0.55))) as N, beaten = smoothstep(0.35, 1.5, climb).mul(rim).toVar() as N; foam.addAssign(beaten.mul(HF * 3.5)); turb.assign(max(turb, beaten.mul(0.2)))
        // On the bed: the same jet, seen at the depth of the bottom, and the water squeezed out between keel and mud when there is little of it (how fast it runs there is estimated).
        const low = core.mul(across).mul(exp(P0.w.mul(P0.w).div(two).negate())).mul(smoothstep(28, 18, s1)), g = this.ground, squeeze = exp(g.x.sub(this.draft).max(0).div(-0.7)) as N, drag = speed.mul(squeeze).mul(hull) as N, tau = low.mul(low).mul(0.5 * 1025 * 0.01).add(drag.mul(drag).mul(0.5 * 1025 * 0.004)), share = g.y.mul(0.985).add(0.015)/* clean sand drops straight back */
        silt.addAssign(max(tau.div(MUD.hold).sub(1), 0).mul(SCOUR * 1000 * HF).div(max(g.x, 0.5)).mul(share).min(12))
        silt.addAssign(smoothstep(0.75, 0.2, abs(b.y)).mul(step(abs(b.x), wide.x)).mul(g.z.min(1.2)).mul(g.y.mul(290).add(10)).mul(HF))
      })
      // Turbulence dies the slower the weaker it is. Foam goes fast while it is thick, then thins to lace and is gone within about twenty seconds (estimated, and set with the user). Silt sinks: sand in a minute or two, mud over hours.
      turb.assign(turb.div(turb.mul(HF * 0.11).add(1)).sub(HF * 0.0004).max(0)); foam.assign(foam.mul(smoothstep(0.1, 0.5, foam).mul(-HF * 0.38).add(1 - HF * 0.11)).sub(HF * 0.006).max(0)); u.mulAssign(exp(turb.mul(0.2).add(0.018).mul(-HF)))
      const dw = depthAt(rel), wetHere = smoothstep(0.05, 0.4, dw); silt.mulAssign(exp(mix(float(0.013), float(MUD.sink), this.ground.y).div(max(dw, 0.5)).mul(-HF)))
      const keep = step(4, e).mul(this.wipe.oneMinus()), soft = exp(smoothstep(M * 0.1, 0, e).mul(-HF * 2)).mul(keep)
      S1.element(id).assign(vec4(u.mul(wetHere), turb, foam.min(1)).mul(soft)); T1.element(id).assign(silt.min(400).mul(soft))
    })().compute(cells))
    this.stepWash.push(Fn(() => {
      const c = S1.element(id), l = S1.element(at(-1, 0)).x, r0 = S1.element(at(1, 0)).x, u0 = S1.element(at(0, -1)).y, d0 = S1.element(at(0, 1)).y, b = boils(inWindow(1)).toVar(); D.element(id).assign(vec2(r0.sub(l).add(d0.sub(u0)).div(2 * DF).sub(b.x.mul(c.z).mul(2.6)), b.y.mul(c.z.mul(c.z).mul(1.8).min(0.6))))        // a dome stands as high as the square of the speed that lifts it
    })().compute(cells))
    const smooth = (odd: number) => Fn(() => { If(ci.add(cj).mod(int(2)).equal(int(odd)), () => { const n = P.element(at(-1, 0)).add(P.element(at(1, 0))).add(P.element(at(0, -1))).add(P.element(at(0, 1))); P.element(id).assign(mix(P.element(id), n.sub(D.element(id).x.mul(DF * DF)).mul(0.25), 1.6).mul(this.wipe.oneMinus())) }) })().compute(cells)
    const red = smooth(0), black = smooth(1); for (let i = 0; i < ROUNDS; i++) this.stepWash.push(red, black)
    this.stepWash.push(Fn(() => {
      const s = S1.element(id).toVar(), g = vec2(P.element(at(1, 0)).sub(P.element(at(-1, 0))), P.element(at(0, 1)).sub(P.element(at(0, -1)))).div(2 * DF); S0.element(id).assign(vec4(s.xy.sub(g).clamp(-6, 6), s.zw)); T0.element(id).assign(T1.element(id))
    })().compute(cells))
    this.stepWash.push(Fn(() => {
      const s = S0.element(id).toVar(), y = (i: number, j: number): N => D.element(at(i, j)).y, meet = S0.element(at(1, 0)).x.sub(S0.element(at(-1, 0)).x).add(S0.element(at(0, 1)).y.sub(S0.element(at(0, -1)).y)).div(-2 * DF), put = (t: N, v: N) => (storageTexture as N)(t, uvec2(ci, cj), v).toWriteOnly().toStack()
      const ring = vec2(0).toVar() as N, here = relF(inWindow(1)) as N; If(here.length().lessThan(18), () => { Loop(LUMPS, ({ i }: N) => { const l = this.lumps.element(i), d = here.sub(l.xy) as N, r1 = d.length().max(0.05) as N, x = r1.sub(l.z.mul(0.75).add(0.1)) as N; ring.addAssign(d.div(r1).mul(sin(x.mul(9.5)).mul(exp(x.mul(x).div(-0.16)))).mul(l.w).mul(exp(l.z.mul(-1.5))).mul(0.28).mul(step(l.z, 2.5))) }) })       // the finest rings, too small for the wave grid: drawn, not worked out
      put(this.wash, vec4(s.w, s.z, T0.element(id), max(meet, 0))); put(this.swirl, vec4(y(1, 0).sub(y(-1, 0)).div(2 * DF), y(0, 1).sub(y(0, -1)).div(2 * DF), s.x, s.y).add(vec4(ring, 0, 0)))
    })().compute(cells))
  }
  /** Under way the water leaves her at the end of her waterline and passes just under her counter (the user): her own stern wave is held below the plating there and rises behind it. Set by eye; the waves of the sea itself are not touched. */
  private clear = (h: N, b: N): N => { const past = b.x.negate().sub(this.half.x) as N, m = smoothstep(-1.6, 0, past).mul(smoothstep(this.tail.x.add(1.7), this.tail.x.add(0.2), past)).mul(smoothstep(this.tail.y.add(1.1), this.tail.y.add(0.2), abs(b.y))).mul(smoothstep(0.6, 2, this.move.x)) as N; return h.sub(h.add(0.05).max(0).mul(m)) }
  private hullAt = (x: N): N => { const t = x.div(this.half.x).mul(0.5).add(0.5).mul(SHAPE - 1).clamp(0, SHAPE - 1.001) as N, i = floor(t).toInt() as N; return mix(this.shape.element(i), this.shape.element(i.add(1)), fract(t)) }
  /** 1 inside the hull's outline grown by so many metres, 0 outside; body axes. */
  inside = (b: N, grow: number): N => { const w = this.hullAt(b.x).x as N, g = float(grow); return smoothstep(0.28, -0.28, max(abs(b.y).sub(w.add(g)), abs(b.x).sub(this.half.x.add(g)))) }
  /** Metres of water the hull holds aside here, body axes: its weight on the water. */
  /** Her weight at rest counts for `gain`; how far she is deeper or shallower than that counts for `HEAVE`, so that when she drops the water is shoved aside and swells up round her, and when she lifts it pours back in. Her stern beyond the waterline takes part once it is under. */
  head = (b: N): N => { const s = this.hullAt(b.x) as N, y = abs(b.y).div(max(s.x, 0.05)) as N, more = this.sit.x.add(this.sit.y.mul(b.x)).add(this.sit.z.mul(b.y)).clamp(-1.5, 1.2) as N, d = s.y.mul(float(1).sub(y.min(1).pow(2.4))).mul(this.gain).add(more.mul(HEAVE)) as N; return max(d, 0).mul(smoothstep(1.02, 0.9, y)).mul(step(abs(b.x), this.half.x)).add(this.stern(b, 0).mul(HEAVE)).mul(this.sit.w) }
  /** Metres of water over the bottom of her stern, outside the waterline; its outline grown by so many metres. */
  private stern = (b: N, grow: number): N => { const T = this.tail, past = b.x.negate().sub(this.half.x) as N, t = past.div(T.x).clamp(0, 1) as N, w = mix(this.hullAt(b.x).x, T.y, t).add(grow) as N, wet = this.sit.x.add(this.sit.y.mul(b.x)).add(this.sit.z.mul(b.y)).sub(t.mul(T.z)).clamp(0, 1.2) as N; return wet.mul(step(0, past)).mul(smoothstep(T.x.add(grow + 0.15), T.x.add(grow - 0.25), past)).mul(smoothstep(1.02, 0.9, abs(b.y).div(w))) }
  /** The same, for a place in metres from the eye. */
  headAt = (p: N): N => { const d = p.sub(this.at) as N; return this.head(vec2(d.x.mul(this.way.x).add(d.y.mul(this.way.y)), d.y.mul(this.way.x).sub(d.x.mul(this.way.y)))).mul(this.on) }
  private read = (t: N, k: number, d: number, p: N): N => (Fn(() => {
    const sum = vec4(0).toVar() as N, c = p.sub(this.at).sub(this.lead[k]).div(d).toVar() as N
    If(this.on.greaterThan(0.5).and(min(min(c.x, c.y), min(float(M - 2).sub(c.x), float(M - 2).sub(c.y))).greaterThan(1)), () => {
      const q = c.add(this.base[k]) as N, i = floor(q).toVar() as N, f = fract(q).toVar() as N, g = (x: number, y: number): N => { const a = i.add(vec2(x, y)) as N, m = a.sub(floor(a.div(M)).mul(M)) as N; return textureLoad(t, ivec2(m)) }
      sum.assign(mix(mix(g(0, 0), g(1, 0), f.x), mix(g(0, 1), g(1, 1), f.x), f.y))
    }); return sum
  }) as N)()
  /** At a place in metres from the eye. Waves: height, slope east, slope south, inside the hull. */
  wavesAt = (p: N, bow: N = this.curl(p)): N => this.read(this.waves, 0, DW, p).add(vec4(bow.xyz, 0))
  /** The bow wave itself: water her plates throw aside climbs them just aft of the stem, then falls away as a white crest that leaves her side at an angle. Far narrower than the wave grid's squares, so it is laid on the surface as a shape: height from a published rule, its cross-section by eye. Gives height, slope east and south, and how white. */
  curl = (p: N): N => (Fn(() => {
    const out = vec4(0).toVar() as N, d = p.sub(this.at) as N, b = vec2(d.x.mul(this.way.x).add(d.y.mul(this.way.y)), d.y.mul(this.way.x).sub(d.x.mul(this.way.y))).toVar() as N, W = this.prow, s = this.half.x.add(0.12).sub(b.x).toVar() as N
    If(this.on.greaterThan(0.5).and(W.x.greaterThan(0.01)).and(s.greaterThan(-0.5)).and(s.lessThan(14)).and(abs(b.y).lessThan(8)), () => {
      // Lumps run aft along the crest, so it never stands like glass.
      const side = select(b.y.greaterThan(0), float(1), float(-1)) as N, run1 = s.mul(5.2).sub(W.w).add(side), run2 = s.mul(11.7).sub(W.w.mul(1.7)).add(side.mul(2.3)), lump = sin(run1).mul(0.06).add(sin(run2).mul(0.04)).add(1) as N
      const rise = smoothstep(-0.35, W.y.mul(1.35), s) as N, fall = exp(s.sub(W.y).max(0).pow(2).div(s.sub(W.y).max(0).add(0.7)).div(-3)).mul(smoothstep(14, 7, s)) as N, A = W.x.mul(rise).mul(fall).mul(lump).toVar() as N
      const from = this.hullAt(b.x).x as N, line = max(from.add(0.06), s.mul(0.47).add(0.06)).toVar() as N, e = abs(b.y).sub(line).toVar() as N, wide = select(e.greaterThan(0), s.max(0).mul(0.07).add(0.36), s.max(0).mul(0.1).add(0.42)).toVar() as N        // steep outside, easy inside
      const h = A.mul(exp(e.mul(e).div(wide.mul(wide)).negate())).toVar() as N, across = e.mul(-2).div(wide.mul(wide)).mul(h) as N, along = across.mul(0.45).add(h.mul(select(s.greaterThan(W.y), float(1 / 3), float(-1.2)))) as N        // along: towards the bow
      const sy = across.mul(side) as N; out.assign(vec4(h, along.mul(this.way.x).sub(sy.mul(this.way.y)), along.mul(this.way.y).add(sy.mul(this.way.x)), 0))
      // White along the crest and down its outer face, thickest where it topples.
      const top = exp(e.sub(wide.mul(0.35)).div(wide.mul(1.15)).pow(2).negate()) as N; out.w.assign(top.mul(smoothstep(-0.05, 0.7, s)).mul(smoothstep(4.5, 1.2, s)).mul(W.z).mul(lump.mul(lump)).clamp(0, 1))
    }); return out
  }) as N)()
  /** Where a place on her bow wave falls on a flat sheet laid over the wave: the pattern in the foam follows the water up and over the crest. Read straight down from above, it was smeared into streaks on the steep face. */
  drape = (p: N, h: N): N => (Fn(() => {
    const o = vec2(0).toVar() as N, d = p.sub(this.at) as N, W = this.prow, b = vec2(d.x.mul(this.way.x).add(d.y.mul(this.way.y)), d.y.mul(this.way.x).sub(d.x.mul(this.way.y))).toVar() as N, s = this.half.x.add(0.12).sub(b.x) as N
    If(this.on.greaterThan(0.5).and(W.x.greaterThan(0.01)).and(s.greaterThan(-0.5)).and(s.lessThan(14)).and(abs(b.y).lessThan(8)), () => {
      const line = max(this.hullAt(b.x).x.add(0.06), s.mul(0.47).add(0.06)) as N, crest = b.add(vec2(0, line.sub(abs(b.y)).mul(sign(b.y)))) as N, top = this.curl(this.at.add(vec2(crest.x.mul(this.way.x).sub(crest.y.mul(this.way.y)), crest.x.mul(this.way.y).add(crest.y.mul(this.way.x))))).x as N
      const more = select(abs(b.y).greaterThan(line), top.mul(2).sub(h), h).mul(sign(b.y)) as N; o.assign(vec2(more.mul(this.way.y).negate(), more.mul(this.way.x)))
    }); return p.add(o)
  }) as N)()
  /** Foam, turbulence, silt in mg/L, how fast the surface is drawing together. */
  washAt = (p: N): N => this.read(this.wash, 1, DF, p)
  /** Share of the waves left where her wash has churned the water. Turbulence drains short waves; up to 0.6 lost straight astern, easing off as the churning dies. The amount is estimated. */
  /** Not beside or under her, though: she floats on the whole wave, and a crest drawn lower than the one that lifts her would leave her rudder hanging in the air. It comes in over the first few metres clear of her. */
  /** H: how high the waves are there. It takes a third of a metre at most: churned water stops small waves, not a storm sea. Taking the same share of every wave cut a trench with a cliff beside it behind her in heavy weather. */
  flatten = (p: N, H: N): N => { const d = p.sub(this.at) as N, b = vec2(d.x.mul(this.way.x).add(d.y.mul(this.way.y)), d.y.mul(this.way.x).sub(d.x.mul(this.way.y))) as N, clear = vec2(abs(b.x).sub(this.half.x.add(1.8)).max(0), abs(b.y).sub(this.half.y).max(0)).length() as N; return smoothstep(0.012, 0.22, this.washAt(p).y).mul(smoothstep(0.3, 6, clear)).mul(min(0.6, float(0.33).div(max(H, 0.05)))).mul(-1).add(1) }
  /** Slope of the domes over boils, and the surface current. */
  swirlAt = (p: N): N => this.read(this.swirl, 1, DF, p)
  take(b: Vessel) {
    const d = b.def, deep = b.bodyDepth; if (d.counter) this.tail.value.set(-d.counter.x - d.waterline / 2, d.counter.half, d.counter.rise); this.draft.value = d.draft; this.half.value.set(d.waterline / 2, d.beam / 2); for (let i = 0; i < SHAPE; i++) { const t = i / (SHAPE - 1) * 2 - 1; this.shape.array[i].set(d.plan(t) * d.beam / 2 * 0.95, deep * (0.35 + 0.65 * d.keel(t)) * d.plan(t) ** 0.5 * (t < -0.1 ? 1 - 0.88 * ((-t - 0.1) / 0.9) ** 1.6 : 1 + 0.75 * Math.min(Math.max((t - 0.25) / 0.45, 0), 1))) /* her bottom rises towards the stern, so the water closes in smoothly behind her; at the bow it is thrown aside harder than linear theory says (estimated) */ }
  }
  /** Reads the waves back from the graphics card, for checks: height at places given forward and to starboard of the boat, without the hollow under her. */
  async sample(places: [number, number][]) {
    const h = new Float32Array(await this.r.getArrayBufferAsync(this.state.value)), w = this.way.value, l = this.lead[0].value, b = this.base[0].value, m = (v: number) => ((v % M) + M) % M
    return places.map(([f, s]) => { const x = (f * w.x - s * w.y - l.x) / DW + b.x, z = (f * w.y + s * w.x - l.y) / DW + b.y, i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, at = (a: number, c: number) => h[(m(j + c) * M + m(i + a)) * 2]; return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v })
  }
  fresh() { this.began = false }
  /** Where the boat and its windows are against the eye: before drawing. */
  place(b: Vessel, x: number, z: number, ox: number, oz: number) { this.at.value.set(b.x - x, b.z - z); this.eye.value.set(x - ox, z - oz) }
  /** One frame. flow: the tide at the boat; bed: height of the ground under her; mud: 0 sand to 1 mud. */
  run(b: Vessel, dt: number, time: number, flow: [number, number], depth: number, mud: number, landed: { x: number; z: number; hard: number }[] = []) {
    const first = !this.began, d = b.def, ch = Math.cos(b.heading), sh = Math.sin(b.heading); if (first) { this.began = true; this.ramp = 0; this.wet = { x: 0, z: 0 } } this.ramp = Math.min(this.ramp + dt / 2.5, 1)
    this.wet.x += flow[0] * dt; this.wet.z += flow[1] * dt; const x = b.x - this.wet.x, z = b.z - this.wet.z
    ;[DW, DF].forEach((c, k) => { const i = Math.round((x - ch * BACK[k]) / c) - M / 2, j = Math.round((z - sh * BACK[k]) / c) - M / 2; this.base[k].value.set(i, j); this.lead[k].value.set(i * c - x, j * c - z) })
    if (first) this.fell = []; for (const l of this.fell) l.age += dt; for (const l of landed) this.fell.unshift({ x: l.x - this.wet.x, z: l.z - this.wet.z, age: 0, hard: l.hard }); if (this.fell.length > LUMPS) this.fell.length = LUMPS; for (let i = 0; i < LUMPS; i++) { const l = this.fell[i]; if (l) this.lumps.array[i].set(l.x - x, l.z - z, l.age, l.hard); else this.lumps.array[i].set(0, 0, 9, 0) }
    { const v = this.dive.value, q = Math.min(dt / 0.08, 1), rate = (i: number) => first ? 0 : Math.min(Math.max((b.sit[i] - this.sat[i]) / Math.max(dt, 1e-3), -4), 4); v.set(v.x + (rate(0) - v.x) * q, v.y + (rate(1) - v.y) * q, v.z + (rate(2) - v.z) * q); this.sat = [...b.sit] }
    // Height of a ship's bow wave, from her speed, how blunt her waterline is and how deep she sits: Noblesse and others, 2008. About a quarter of it is used, as the grid already holds some and the full height looked too fierce for her (user). A bow that is driving down throws more; one that is lifting clear throws none.
    { const speed = Math.max(b.u, 0), sq = speed * speed / G, F = speed / Math.sqrt(G * d.draft), angle = Math.atan2(d.plan(0.72) * d.beam / 2 * 0.95, d.waterline / 2 * 0.28), plunge = Math.min(Math.max(b.plunge, -1), 1.6), bow = b.sit[0] + b.sit[1] * d.waterline * 0.42, held = Math.min(Math.max((bow + 0.55) / 0.5, 0), 1)
      // How lively the sea under her is, from how fast she and the water meet, remembered for some seconds. On a flat day it is nothing and her bow wave stays as gentle as the user knows it; in a sea it stands higher, most as she drives down.
      const lively = Math.min(Math.max((Math.abs(b.plunge) + Math.abs(b.vy) - 0.25) / 0.8, 0), 1); this.seaway = first ? 0 : Math.max(lively, this.seaway * Math.exp(-dt / 6)); const surf = Math.min(Math.max((speed - 4.15) / 1, 0), 1), work = Math.min(this.seaway * Math.min(speed / 3, 1) * (0.55 + 0.6 * Math.max(plunge, 0)) + surf, 1); this.rush.value.set(this.seaway, work)
      const high = Math.min(2.2 / (1 + F) * Math.tan(angle) / Math.cos(angle) * sq * 0.24 * (1 + 0.3 * plunge) * (1 + 1.6 * this.seaway * Math.max(plunge + 0.4, 0) + 1.2 * surf), 0.22 + 0.4 * Math.max(this.seaway, surf)) * held, ease = first ? 1 : Math.min(dt / 0.15, 1), P = this.prow.value; P.x += (high - P.x) * ease; P.y = Math.min(Math.max(1.1 / (1 + F) * sq, 0.25), 1.4); P.z = Math.min(Math.max((speed - 1.5) / 1.8, 0), 1) * held * (1 + 0.5 * work); this.ran = (this.ran + speed * 4 * dt) % 6283.185; P.w = this.ran }
    const e = this.ramp, u = b.u - (flow[0] * ch + flow[1] * sh), v = b.v - (-flow[0] * sh + flow[1] * ch), P = d.propeller, astern = b.jet < 0, turn = astern ? 0 : b.rudder * 0.75, dir = astern ? 1 : -1
    this.way.value.set(ch, sh); this.world.value.set(b.x, b.z); this.sit.value.set(b.sit[0], b.sit[1], b.sit[2], e * e * (3 - 2 * e) * (this.stands.value = Math.min(Math.max((Math.cos(b.roll) - 0.35) / 0.3, 0), 1))); this.move.value.set(u, v, b.r, 0); this.deep.value = Math.max(depth, 0.6); this.dt.value = dt; this.time.value = time % 5000
    this.jet.value.set(Math.abs(b.jet), dir * Math.cos(turn), Math.sin(turn), Math.min(Math.abs(b.jet) / 6, 1)); this.screw.value.set(P.x, P.depth, P.diameter, Math.max(depth - P.depth, 0.3)); this.ground.value.set(depth, mud, b.scrape, b.aground)
    this.wipe.value = +first; this.r.compute(this.stepWaves); this.owed += dt; if (first || this.owed >= HF - 1e-4) { this.owed = first ? 0 : Math.min(this.owed - HF, HF); this.r.compute(this.stepWash) } this.wipe.value = 0
  }
}
