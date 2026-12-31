// Clouds with real depth. Each ray of the sky is followed through a layer of cumulus, any thunderstorm, the rain under them and thin ice cloud above, lit by the same sun and sky as everything else.
// It is drawn into a map of the whole sky, a strip each frame, and two finished maps are faded into each other. Each remembers how far off its clouds are, so between drawings they slide along with the wind and past the eye instead of standing still. The sky, the water's mirror and the light on the ground all read that one map.
// A second map, looking straight down on the bay, holds cloud shadow, rain and squall wind.
import * as THREE from 'three/webgpu'
import { Fn, If, Loop, Break, attribute, uniform, uniformArray, int, varying, texture, texture3D, vec2, vec3, vec4, float, mix, smoothstep, exp, sqrt, max, min, dot, interleavedGradientNoise, fract, select } from 'three/tsl'
import { SIGHT_RADIUS } from '../sim/geo.ts'
import { SIZE } from '../sim/terrain.ts'
import { AIR_FAR } from '../sim/atmosphere.ts'
import { CLOUD_TILE, CN, heading, shapeAt, stormAt, type Storm, type Weather } from '../sim/weather.ts'
import { U, dome, ground, airBetween, airThrough, groundAt, sky, domeRay, domeUV, underTowns } from './shared.ts'
type N = any
export const VN = 96
const W = 4096, H = 1024, STRIPS = 64, SW = 64, SH = 32, GROUND = 768, FW = 512, FH = 128, STORMS = 5, HIGH = 9000, /** Where a row of the sky map is as tall as a column is wide: height up the map. */ QUARTER_ROW = 0.5
const half = (w: number, h: number, mips = false) => new THREE.RenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: mips, minFilter: mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.NoColorSpace, wrapS: THREE.RepeatWrapping })
export class Clouds {
  /** Frozen while one map of the sky is drawn, so that its strips fit together. */
  u: Record<string, N> = { eye: uniform(new THREE.Vector3()), shift: uniform(new THREE.Vector2()), cover: uniform(0.3), base: uniform(900), top: uniform(2000), high: uniform(0.2), shower: uniform(0), sun: uniform(new THREE.Vector3(0, 1, 0)), turn: uniform(0), any: uniform(0), peak: uniform(2000), wind: uniform(new THREE.Vector2()), far: uniform(0) }
  /** For each map: how far off its clouds are, and where they and the eye were when it was begun. */
  private about = new Map<THREE.RenderTarget, { far: THREE.RenderTarget; x: number; z: number; eye: THREE.Vector3 }>()
  private slid = [0, 1].map(() => ({ far: texture(new THREE.Texture()) as N, by: uniform(new THREE.Vector2()) as N, eye: uniform(new THREE.Vector3()) as N })); private eyeNow: N = uniform(new THREE.Vector3())
  /** The wind along the way the day's changes cross the bay, a sample every 5 km from 20 km behind the eye to 20 km ahead: so a change is seen coming as a dark line on the water. */
  private winds = Array.from({ length: 9 }, () => new THREE.Vector2()); private along: N = uniform(new THREE.Vector2(1, 0)); private wind9: N = uniformArray(this.winds); front: { way: [number, number]; at: (metres: number) => { wind: number; from: number } } | null = null
  storms = Array.from({ length: STORMS }, () => ({ at: uniform(new THREE.Vector4(0, 0, 1, 0)), how: uniform(new THREE.Vector4(12000, 0, 0, 0)), way: uniform(new THREE.Vector2(1, 0)) })) as { at: N; how: N; way: N }[]
  /** Each storm's towers (x, z, radius, top), their feet and lean, and its anvil. */
  private forms = Array.from({ length: STORMS * 6 }, () => new THREE.Vector4()); private form: N = uniformArray(this.forms)
  private maps = [half(W, H), half(W, H), half(W, H)]; private shown = half(W, H, true); private small = half(SW, SH); private down = half(GROUND, GROUND)
  private draw: THREE.Scene; private blend: THREE.Scene; private shrink: THREE.Scene; private look: THREE.Scene; private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private a: N = texture(this.maps[0].texture); private b: N = texture(this.maps[1].texture); private fade: N = uniform(0); private strip = 0; private reading = false; private cycle = 0
  /** Brightness of the whole sky as drawn, read back small. */
  seen: Float32Array | null = null; tile: Float32Array; private renderer: THREE.WebGPURenderer
  /** Strips each frame: more when the clock is sped up. */
  pace = 1; private begun = { x: 0, z: 0 }; private spots: { x: number; z: number; k: number; s: Storm }[] = []; private flashAt = 0
  constructor(renderer: THREE.WebGPURenderer, made: { bubbles: Uint8Array; tile: Float32Array }) {
    this.renderer = renderer; this.tile = made.tile; const u = this.u
    const vol = new THREE.Data3DTexture(made.bubbles as N, VN, VN, VN); vol.format = THREE.RGBAFormat; vol.type = THREE.UnsignedByteType; vol.minFilter = vol.magFilter = THREE.LinearFilter; vol.wrapS = vol.wrapT = vol.wrapR = THREE.RepeatWrapping; vol.unpackAlignment = 1; vol.needsUpdate = true
    const lie = new THREE.DataTexture(new Uint16Array(CN * CN).map((_, i) => THREE.DataUtils.toHalfFloat(made.tile[i])), CN, CN, THREE.RedFormat, THREE.HalfFloatType); lie.wrapS = lie.wrapT = THREE.RepeatWrapping; lie.minFilter = lie.magFilter = THREE.LinearFilter; lie.unpackAlignment = 1; lie.needsUpdate = true
    const lump = (p: N): N => (texture3D(vol, p) as N).level(0), lay = (xz: N): N => (texture(lie, xz.sub(u.shift).div(CLOUD_TILE)) as N).level(0).r
    /** How strongly cloud wants to be here, before it is carved. x: low cloud, y: storm. */
    const wants = Fn(([flat0, y0]: N[]) => {
      // The sides of a cloud bulge and hollow all the way up. Taken straight from a flat map, every cloud was a block with smooth upright walls, which showed at night against the bright high cloud (user).
      const y = y0.toVar() as N, own = flat0.sub(u.shift) as N, tower = smoothstep(500, 2200, u.top.sub(u.base)) as N, b1 = lump(vec3(own.x, y.mul(1.15), own.y).div(6900)).rg.sub(vec2(0.44, 0.4)) as N, b2 = lump(vec3(own.y, y.mul(1.1), own.x).div(2300)).rg.sub(vec2(0.44, 0.4)) as N, xz = flat0.add(b1.mul(tower.mul(2700).add(300))).add(b2.mul(tower.mul(900).add(120))).toVar() as N, kind = lay(xz.mul(0.31).add(vec2(9100, 4300))) as N, slope = u.wind.div(max(u.wind.length(), 1)).mul(y.sub(u.base).max(0)).mul(0.28) as N, c = lay(xz.sub(slope)).sub(float(0.93).sub(u.cover)).div(0.33).clamp(0, 1) as N, up = y.sub(u.base).div(u.top.sub(u.base)) as N, tall = mix(float(0.22), float(1), c.mul(c)).mul(mix(float(0.42), float(1.12), kind)), low = sqrt(c.sub(up.div(tall).mul(smoothstep(900, 3000, u.top.sub(u.base))).mul(0.5).mul(c)).max(0)).mul(1.6).mul(smoothstep(0, 0.07, up)).mul(smoothstep(0.35, 1, up.div(tall)).oneMinus())
      const big = float(0).toVar(); If(u.any.greaterThan(0.5), () => { const bend = lump(vec3(xz.x.sub(u.shift.x).div(38000), y.div(21000), xz.y.sub(u.shift.y).div(38000))).rg.sub(0.42).mul(1.15).toVar() as N; Loop(STORMS, ({ i }: N) => {
        const get = (k: number): N => this.form.element(int(i).mul(6).add(k)), a = get(4).toVar() as N, w = get(5).toVar() as N, at0 = get(0).toVar() as N
        If(w.w.greaterThan(0.01).and(xz.sub(at0.xy).length().lessThan(w.w.mul(4.5))), () => {
          const R = w.w, foot = get(3).toVar() as N
          for (let k = 0; k < 3; k++) { const t = get(k).toVar() as N; If(t.z.greaterThan(1), () => {
            const h = y.sub(u.base.mul(0.8)).div(t.w.sub(u.base.mul(0.8))) as N, d = xz.sub(t.xy).sub(w.xy.mul(R).mul(foot.w).mul(h.max(0).mul(h.max(0)))).add(bend.mul(t.z)) as N, r = d.length().div(t.z) as N
            big.assign(max(big, smoothstep(0.6, 1, r.add(h.sub(0.3).max(0).mul(0.42))).oneMinus().mul(smoothstep(0, 0.03, h)).mul(smoothstep(0.78, 1, h.add(r.mul(r).mul(0.2))).oneMinus()).mul(smoothstep((foot as N)[['x', 'y', 'z'][k]].sub(1500), (foot as N)[['x', 'y', 'z'][k]].add(700), y))))
          }) }
          If(a.w.greaterThan(0.01), () => {
            const h = y.div(w.z) as N, d = xz.sub(at0.xy).div(R).add(bend.mul(0.7)) as N, along = dot(d, w.xy).sub(a.x) as N, across = d.x.mul(w.y).sub(d.y.mul(w.x)) as N, e = sqrt(along.div(a.y).pow2().add(across.div(a.z).pow2())) as N, under = e.mul(0.12).add(bend.x.mul(0.05)).add(0.72) as N
            big.assign(max(big, smoothstep(0.45, 1, e).oneMinus().mul(smoothstep(under, under.add(0.09), h)).mul(smoothstep(0.93, 1, h).oneMinus()).mul(a.w)))
          })
        })
      }) })
      return vec2(low, big)
    }).setLayout({ name: 'cloudWants', type: 'vec2', inputs: [{ name: 'xz', type: 'vec2' }, { name: 'y0', type: 'float' }] }) as unknown as (xz: N, y: N) => N
    /** Density from 0 to 1 at a place. fine: carve the small billows too. */
    const thick = (p: N, w: N, fine: boolean, away: N = float(0)): N => {
      const q = p.add(vec3(u.shift.x.negate(), u.turn.mul(-1.2), u.shift.y.negate())) as N, flat = smoothstep(1500, 600, u.top.sub(u.base)).toVar() as N, s = vec3(1, flat.mul(1.6).add(1), 1) as N, a = lump(q.mul(s).div(mix(float(5200), float(7400), flat))).r as N, d = w.x.sub(a.oneMinus().mul(0.95)) as N, soft = (t: number): N => smoothstep(t, t * 3, away)
      // Billows of three sizes. Each gives way to its average once it is too far off to be followed in steps this long. A storm's are three times the size.
      const k = mix(lump(q.mul(s).div(2300)).g, float(0.45), soft(48000)) as N, n = d.sub(k.oneMinus().mul(0.85)).sub(lump(q.div(9000)).r.oneMinus().mul(0.5).mul(smoothstep(1200, 3000, u.top.sub(u.base)))).add(0.12) as N
      const small = (size: number, part: number, from: number): N => fine ? (mix as N)(lump(q.div(size)).g, float(0.45), soft(from)).oneMinus().mul(part) : float(part * 0.55), cum = n.sub(small(700, 0.34, 15000)).mul(mix(float(2.2), float(1.25), flat)).clamp(0, 1).toVar() as N
      If(u.any.greaterThan(0.5).and(w.y.greaterThan(0.01)), () => { cum.assign(max(cum, w.y.mul(1.7).sub(lump(q.div(17000)).r.oneMinus().mul(0.75)).sub(mix(lump(q.div(7000)).g, float(0.45), soft(60000)).oneMinus().mul(1.05)).sub(small(2300, 0.28, 20000)).add(0.2).mul(1.9).clamp(0, 1))) })
      return cum
    }
    const SIGMA = 0.034                                                        // light lost per metre in thick cumulus: 20 to 100 per km is usual; estimated
    const rainAt = (xz: N, soft: N = float(0)): N => { let r: N = u.shower.mul(smoothstep(float(1).sub(u.cover.mul(mix(float(0.15), float(0.4), soft))), mix(float(1), float(1.25), soft), lay(xz))); for (const s of this.storms) r = r.add(s.how.y.mul(s.at.w).mul(smoothstep(0.25, 0.85, xz.sub(s.at.xy).length().div(s.at.z)).oneMinus())); return r }
    // Falling rain leans back along the wind, thickens and thins in uneven swathes, and in places dries up before it lands.
    // soft: 0 near, 1 far off, where the steps are longer than a shower is wide and its edges would break up into a dark hatching: there it goes over to an even veil.
    const rainUp = (xz: N, y: N, soft: N): N => { const q = xz.add(u.wind.mul(y.max(0)).mul(0.09)) as N, s = q.sub(u.shift), n = mix(lump(vec3(s.x.div(5200), y.div(7000), s.y.div(5200))).g, float(0.45), soft) as N, big = lump(vec3(s.x.div(17000), 0.37, s.y.div(17000))).r as N, ends = smoothstep(big.mul(-900).add(420), big.mul(-900).add(1100), y) as N; return rainAt(q, soft).mul(smoothstep(0.2, 0.75, n).mul(1.15).add(0.25)).mul(mix(ends, float(1), smoothstep(0.3, 0.6, big))) }
    const hg = (g: number, c: N): N => float((1 - g * g) / (4 * Math.PI)).div(float(1 + g * g).sub(c.mul(2 * g)).pow(1.5))
    const R = SIGHT_RADIUS

    const at: N = varying(attribute('uv', 'vec2') as N), scene = (out: N) => { const m = new THREE.NodeMaterial(), g: N = attribute('uv', 'vec2'); m.vertexNode = vec4(g.x.mul(2).sub(1), float(1).sub(g.y.mul(2)), 0.5, 1); m.fragmentNode = out; m.depthTest = m.depthWrite = false; m.toneMapped = false; m.side = THREE.DoubleSide; const s = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; s.add(q); return s }
    this.draw = scene(Fn(() => {
      const dir = domeRay(at).toVar(), e = u.eye.y, dy = dir.y, L = vec3(0).toVar(), T = float(1).toVar(), far = float(0).toVar(), got = float(0).toVar(), cs = dot(dir, u.sun).toVar(), noise = fract((interleavedGradientNoise(at.mul(vec2(W, H)).floor()) as N).add(u.turn.mul(0.618))).toVar()
      const alt = (t: N): N => t.mul(dy).add(t.mul(t).div(2 * R)).add(e), up = (h: N): N => { const q = h.sub(e).max(0) as N; return q.mul(2).div(dy.add(sqrt(dy.mul(dy).add(q.mul(2 / R)))).max(1e-6)) }
      const cut = (h: N): N => { const q = e.sub(h).max(0) as N, k = dy.mul(dy).sub(q.mul(2 / R)); return select(k.greaterThan(0).and(dy.lessThan(0)), q.mul(2).div(dy.negate().add(sqrt(k.max(0)))), float(1e7)) }
      const isLow = e.lessThan(u.base), isHigh = e.greaterThan(u.peak), t0 = select(isLow, up(u.base), select(isHigh, cut(u.peak), float(0))).toVar(), t1 = select(isLow, up(u.peak), min(cut(u.base), select(isHigh, cut(u.peak).add(120000), up(u.peak)))).min(170000).toVar()
      const E = U.sunHigh as N, bright = U.clear.div(Math.PI) as N, floorLight = U.clear.add(U.sunHigh.mul(max(u.sun.y, 0))).mul(0.06 / Math.PI) as N
      const add = (S: N, tau: N, t: N) => { const k = exp(tau.negate()).oneMinus().mul(T); L.addAssign(S.mul(k)); far.addAssign(t.mul(k)); got.addAssign(k); T.mulAssign(exp(tau.negate())) }
      // Rain between the eye and the cloud base. Seen from far off it is part of the cloud: the grey of the cloud's underside, darkest where it hangs from it, soft at the sides and thinning on the way down (after photographs of rain shafts, at the user's request).
      const under = bright.mul(0.72 * 0.28 * 0.7).add(floorLight) as N
      If(u.shower.greaterThan(0.01).or(u.any.greaterThan(0.5)).and(isLow), () => { const end = min(t0, 60000).toVar(); Loop(64, ({ i }: N) => { const a = float(i).add(noise).div(64), t = a.mul(a).mul(end), dt = a.mul(2 / 64).mul(end), r = rainUp(u.eye.xz.add(dir.xz.mul(t)), alt(t), smoothstep(9000, 30000, t)).mul(smoothstep(60000, 38000, t)).toVar(); If(r.greaterThan(0.05), () => { const off = smoothstep(2500, 16000, t), k = r.pow(0.63).mul(0.365) as N; add(mix(U.veil, under, off), k.div(k.mul(off).mul(2.2).add(1)).mul(mix(float(1), smoothstep(-0.15, 1, alt(t).div(u.base)), off)).mul(dt).div(1000), t) }) }) })
      const t = t0.add(noise.mul(max(float(40), t0.mul(0.012)))).toVar(), clear = float(0).toVar()
      Loop(190, () => {
        If(t.greaterThan(t1).or(T.lessThan(0.012)), () => { Break() })
        const y = alt(t).toVar(), p = vec3(u.eye.x.add(dir.x.mul(t)), y, u.eye.z.add(dir.z.mul(t))).toVar(), w = wants(p.xz, y).toVar(), dt = max(float(24), t.mul(0.0048)).toVar()
        // Coming on cloud after a long stride through clear air, go back and find its edge, or far clouds get ragged, hatched edges.
        If(max(w.x, w.y).greaterThan(0.02).and(clear.greaterThan(0.5)), () => { clear.assign(0); dt.assign(max(float(90), t.mul(0.021)).mul(-0.85)) }).ElseIf(max(w.x, w.y).greaterThan(0.02), () => {
          const d = thick(p, w, true, t).toVar()
          If(d.greaterThan(0.01), () => {
            // Follow the light back towards the sun, in steps that double.
            const tau = float(0).toVar(); for (const [m, l] of [[25, 55], [90, 90], [230, 200], [560, 460], [1300, 1000], [3200, 2600]]) { const q = p.add(u.sun.mul(m)).toVar() as N; tau.addAssign(thick(q, wants(q.xz, q.y), false).mul(l * SIGMA)) }
            // Light scattered many times is stood in for by weaker, more even copies of light scattered once (Wrenninge's sum).
            let S: N = float(0); for (let k = 0; k < 4; k++) { const g = 0.78 * 0.55 ** k; S = S.add(exp(tau.mul(0.4 ** k).negate()).mul(0.72 ** k).mul(hg(g, cs).mul(0.72).add(hg(-0.25 * 0.6 ** k, cs).mul(0.28)))) }
            const tallness = y.sub(u.base).div(select(w.y.greaterThan(w.x), u.peak, u.top).sub(u.base)).clamp(0, 1) as N, open = mix(float(0.28), float(1), sqrt(tallness)).mul(mix(float(1), float(0.55), w.y.mul(tallness.oneMinus())))
            add(E.mul(S).mul(1.55).add(bright.mul(0.72).mul(open).mul(d.mul(-0.45).add(1))).add(floorLight.mul(tallness.oneMinus())).add(underTowns(p.xz).mul(exp(tallness.mul(-3)))), d.mul(SIGMA).mul(dt), t)
          }).Else(() => { dt.mulAssign(2) })
        }).Else(() => { clear.assign(1); dt.assign(max(float(90), t.mul(0.021))) })
        t.addAssign(dt)
      })
      // Thin ice cloud, a single sheet, stretched along its wind.
      If(e.lessThan(HIGH).and(dy.greaterThan(-0.01)), () => { const h = up(float(HIGH)), q = u.eye.xz.add(dir.xz.mul(h)).sub(u.shift.mul(1.6)) as N, warp = lump(vec3(q.div(90000), 0.3)).rg.sub(0.4) as N, s = vec2(q.x.mul(0.83).add(q.y.mul(0.56)), q.y.mul(0.83).sub(q.x.mul(0.56))).add(warp.mul(2600)) as N, k = lump(vec3(s.x.div(120000), s.y.div(26000), 0.6)).r.mul(0.75).add(lump(vec3(s.x.div(30000), s.y.div(7000), 0.2)).g.mul(0.35)).add(mix(lump(vec3(s.x.div(11000), s.y.div(2300), 0.8)).g, float(0.42), smoothstep(30000, 70000, h)).sub(0.42).mul(0.3)).add(mix(lump(vec3(s.x.div(4300), s.y.div(1100), 0.4)).g, float(0.42), smoothstep(14000, 34000, h)).sub(0.42).mul(0.16)) as N, tau = smoothstep(float(0.95).sub(u.high.mul(0.7)), 1.15, k).mul(u.high).mul(1.1).div(dy.max(0.12)).mul(smoothstep(-0.01, 0.05, dy)); add(E.mul(hg(0.72, cs).mul(0.6).add(0.036)).add(bright.mul(0.5)), tau, h.min(120000)) })
      // Air under cloud is in shade: read how much from the map of the bay. Its light is what the eye takes for the sun's glow.
      const D = far.div(max(got, 1e-4)).toVar(), hh = max(alt(D), 0), thru = airThrough(e, hh, D.div(1000)) as N, a = T.oneMinus() as N; let lit: N = float(0); for (let i = 0; i < 6; i++) { const b = (i + 0.5) / 6; lit = lit.add(groundAt(u.eye.xz.sub(U.origin).add(dir.xz.mul(D.mul(b * b)))).x.mul(b * 2 / 6)) }
      return select(u.far.greaterThan(0.5), vec4(D.div(1000).mul(got), got, 0, 1), vec4(L.mul(thru).add(airBetween(dir, D.div(1000).min(AIR_FAR), lit).mul(a)), T))
    })())
    // Four taps between the dots smooth away the grain that uneven steps leave.
    for (const t of [this.a, this.b, ...this.slid.map(q => q.far)]) t.mergeable = false      // the first two maps drawn are the same picture: without this three.js takes both inputs for one, for good
    const calm = (t: N, k: number): N => {
      const q = this.slid[k], dir = domeRay(at) as N, f = (q.far.sample(at) as N).level(0) as N, level = u.base.sub(this.eyeNow.y).abs().add(200).div(dir.y.abs().max(0.004)).min(60000) as N
      const D = mix(level, f.x.div(f.y.max(1e-4)).mul(1000), smoothstep(0.004, 0.03, f.y)).max(300) as N, high = smoothstep(6000, 8000, D.mul(dir.y).add(this.eyeNow.y)) as N, was = this.eyeNow.sub(q.eye).add(dir.mul(D)).sub(vec3(q.by.x, 0, q.by.y).mul(high.mul(0.6).add(1))) as N, at0 = domeUV(was.normalize()).toVar() as N
      // Near the horizon the map's rows lie far closer together than its columns, so the smoothing reaches over more of them there, with four taps more.
      const tall = float(QUARTER_ROW).div(at0.y.max(0.02)).clamp(1, 9) as N, s = vec4(0).toVar() as N, tap = (x: number, y: number) => { s.addAssign(t.sample(at0.add(vec2(x / W, tall.mul(y / H)))).level(0)) }
      for (const [x, y] of [[-0.75, -0.5], [0.5, -0.75], [0.75, 0.5], [-0.5, 0.75]]) tap(x, y); If(at0.y.lessThan(0.4).and(U.over.lessThan(0.5)), () => { for (const [x, y] of [[-1.75, 0.35], [1.75, -0.35], [0.3, -1.6], [-0.3, 1.6]]) tap(x, y); s.mulAssign(0.5) }); return s.mul(0.25) }
    this.blend = scene(Fn(() => mix(calm(this.a, 0), calm(this.b, 1), this.fade))())
    for (const m of this.maps) this.about.set(m, { far: half(FW, FH), x: 0, z: 0, eye: new THREE.Vector3() })
    this.shrink = scene(Fn(() => { const d = domeRay(at), c = (texture(this.shown.texture, at) as N).level(6); return vec4(sky(d).mul(c.a).add(c.rgb), 1) })())
    this.look = scene(Fn(() => {
      const xz = at.sub(0.5).mul(SIZE).toVar(), s = u.sun, lean = vec3(s.x, max(s.y, 0.09), s.z).toVar(), tau = float(0).toVar(), step = u.top.sub(u.base).div(9)
      for (let i = 0; i < 9; i++) { const y = u.base.add(step.mul(i + 0.5)) as N, p = vec3(xz.x.add(lean.x.div(lean.y).mul(y)), y, xz.y.add(lean.z.div(lean.y).mul(y))).toVar(); tau.addAssign(thick(p, wants(p.xz, y), false).mul(step).mul(SIGMA)) }
      If(u.any.greaterThan(0.5), () => { for (const y of [3200, 5600, 8200, 10800]) { const p = vec3(xz.x.add(lean.x.div(lean.y).mul(y)), y, xz.y.add(lean.z.div(lean.y).mul(y))).toVar(); tau.addAssign(thick(p, wants(p.xz, float(y)), false).mul(2500 * SIGMA)) } })
      const where = dot(xz.sub(u.eye.xz), this.along).div(5000).add(4).clamp(0, 7.999).toVar() as N, part = where.floor() as N; let v: N = mix(this.wind9.element(part.toInt()), this.wind9.element(part.add(1).toInt()), where.sub(part)); for (const q of this.storms) { const d = xz.sub(q.at.xy) as N, D = max(d.length(), 1), o = d.div(D), r = D.div(q.at.z), g = exp(r.sub(0.85).div(0.55).pow2().negate()).mul(dot(o, q.way).mul(0.38).add(0.62)), b = g.mul(q.how.z).mul(q.at.w); v = v.mul(g.mul(q.at.w).min(1).mul(0.75).oneMinus()).add(o.mul(0.6).add(q.way.mul(0.4)).mul(b)) }
      const pour = rainAt(xz).toVar() as N, wet = pour.max(0).pow(0.63).mul(0.365 / 1000).mul(u.base).div(max(s.y, 0.2))      // rain under the cloud takes its share of the beam too
      return vec4(exp(tau.mul(-0.55).sub(wet)), pour, v.length().div(max(u.wind.length(), 0.3)), 1)     // much of the light a cloud takes from the beam still goes nearly straight on, so shadows are softer than the beam alone
    })())
    dome.value = this.shown.texture; ground.value = this.down.texture; ground.value.wrapS = THREE.ClampToEdgeWrapping
  }
  private to(rt: THREE.RenderTarget, s: THREE.Scene) { const r = this.renderer, was = r.getRenderTarget(), clear = r.autoClear; r.autoClear = false; r.setRenderTarget(rt); r.render(s, this.cam); r.setRenderTarget(was); r.autoClear = clear }
  /** Takes the weather, place and sun for the next map of the sky. */
  private freeze(w: Weather, storms: Storm[], hour: number, shift: [number, number], eye: { x: number; y: number; z: number }, map = this.maps[2]) {
    const u = this.u, c = w.cloud, [hx, hz] = heading(w.from), m = CLOUD_TILE * 60; u.eye.value.set(eye.x, Math.max(eye.y, 1), eye.z); u.shift.value.set(shift[0] % m, shift[1] % m); this.begun = { x: shift[0], z: shift[1] }; u.cover.value = Math.max(c.cover, 0.001); u.base.value = c.base; u.top.value = c.top; u.high.value = c.high; u.shower.value = c.shower; u.sun.value.copy(U.sun.value); u.turn.value = this.cycle++ % 4096; u.wind.value.set(hx * w.wind, hz * w.wind)
    { const f = this.front; if (f) this.along.value.set(...f.way); this.winds.forEach((q, i) => { if (!f) { q.set(hx * w.wind, hz * w.wind); return } const k = f.at((i - 4) * 5000), [x, z] = heading(k.from); q.set(x * k.wind, z * k.wind) }) }
    let peak = c.top, any = 0; this.spots = []
    this.storms.forEach((q, i) => { const s = storms[i], k = s ? stormAt(s, hour) : null; const F = this.forms, o = i * 6; if (!s || !k) { q.at.value.w = 0; F[o + 5].w = 0; return } const g = shapeAt(s, hour); g.towers.forEach((t, n) => F[o + n].set(t.x, t.z, t.radius, t.top)); F[o + 3].set(g.towers[0].foot, g.towers[1].foot, g.towers[2].foot, s.lean); F[o + 4].set(g.anvil.along, g.anvil.long, g.anvil.wide, g.anvil.thick); const [x, z] = heading(s.to + 180); q.at.value.set(k.x, k.z, s.radius, k.strength); q.how.value.set(s.top, s.rain, s.blast, 0); q.way.value.set(x, z); F[o + 5].set(x, z, s.top, k.strength > 0.01 ? s.radius : 0); if (k.strength > 0.01) { any = 1; peak = Math.max(peak, s.top); this.spots.push({ ...k, k: k.strength, s }) } })
    u.any.value = any; u.peak.value = peak; U.over.value = +(eye.y > c.base)
    const q = this.about.get(map)!; q.x = shift[0]; q.z = shift[1]; q.eye.set(eye.x, Math.max(eye.y, 1), eye.z); u.far.value = 1; this.to(q.far, this.draw); u.far.value = 0
  }
  /** Draws this frame's share. all: finish a whole sky at once, after a jump. */
  private solo = true
  update(w: Weather, storms: Storm[], hour: number, shift: [number, number], eye: { x: number; y: number; z: number }, all: boolean) {
    const m = this.maps; if (all || +(eye.y > w.cloud.base) !== U.over.value) { this.freeze(w, storms, hour, shift, eye, m[0]); for (const t of m) t.scissorTest = false; this.to(this.down, this.look); this.to(m[0], this.draw); this.freeze(w, storms, hour, shift, eye); this.strip = 0; this.solo = true }
    else { const n = Math.min(this.pace, STRIPS - this.strip), w0 = W / STRIPS, c = m[2]; c.scissorTest = true; c.scissor.set(this.strip * w0, 0, n * w0, H); this.to(c, this.draw); this.strip += n }
    this.a.value = m[0].texture; this.b.value = m[this.solo ? 0 : 1].texture; this.fade.value = this.strip / STRIPS
    this.eyeNow.value.set(eye.x, Math.max(eye.y, 1), eye.z); [m[0], m[this.solo ? 0 : 1]].forEach((t, i) => { const q = this.about.get(t)!, k = this.slid[i]; k.far.value = q.far.texture; k.by.value.set(shift[0] - q.x, shift[1] - q.z); k.eye.value.copy(q.eye) }); this.to(this.shown, this.blend)
    if (this.strip >= STRIPS) { if (this.solo) { [m[1], m[2]] = [m[2], m[1]]; this.solo = false } else m.push(m.shift()!); this.strip = 0; this.freeze(w, storms, hour, shift, eye); this.to(this.down, this.look) }
    U.slide.value.set(shift[0] - this.begun.x, shift[1] - this.begun.z)
    if (all || (this.strip === 0 || this.strip === STRIPS / 2)) void this.measure()
  }
  /** Reads the sky's brightness back, for the light on the ground and the exposure. */
  async measure() { if (this.reading) return; this.reading = true; this.to(this.small, this.shrink); const a = await this.renderer.readRenderTargetPixelsAsync(this.small, 0, 0, SW, SH) as N, f = new Float32Array(SW * SH * 4), row = a.length / SH; for (let y = 0; y < SH; y++) for (let i = 0; i < SW * 4; i++) { const v = a[y * row + i]; f[y * SW * 4 + i] = a instanceof Uint16Array ? THREE.DataUtils.fromHalfFloat(v) : v } this.seen = f; this.reading = false }
  get busy() { return this.reading || !this.seen }
  /** Brightness of the sky in a direction, from the last reading. */
  private get(v: number, az: number): [number, number, number] { const f = this.seen!, x = ((Math.floor((az / (2 * Math.PI) + 0.5) * SW) % SW) + SW) % SW, y = Math.min(Math.max(Math.floor(v * SH), 0), SH - 1), o = (y * SW + x) * 4; return [f[o], f[o + 1], f[o + 2]] }
  private row(el: number) { return U.over.value ? 0.5 + 0.5 * Math.sign(el) * Math.sqrt(Math.abs(el) / (Math.PI / 2)) : Math.sqrt(Math.max(el + 0.02, 0) / (Math.PI / 2 + 0.02)) }
  /** Light from the whole sky on level ground. */
  open(): [number, number, number] | null { if (!this.seen) return null; const s: [number, number, number] = [0, 0, 0]; for (let j = 0; j < 16; j++) { const el = Math.asin(Math.sqrt((j + 0.5) / 16)); for (let i = 0; i < 32; i++) { const c = this.get(this.row(el), (i + 0.5) / 32 * 2 * Math.PI - Math.PI); for (let k = 0; k < 3; k++) s[k] += c[k] * Math.PI / 512 } } return s }
  /** Mean brightness of the sky where the eye looks. */
  glare(yaw: number): number | null { if (!this.seen) return null; let t = 0; for (const e of [0.06, 0.2, 0.4]) for (const a of [-0.45, 0, 0.45]) { const c = this.get(this.row(e), Math.atan2(-Math.sin(yaw + a), -Math.cos(yaw + a))); t += (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 9 } return t }
  /** Rain at a place, mm an hour, from the same tile the picture uses. Storm rain is counted by the weather model. */
  shower(w: Weather, shift: [number, number], x: number, z: number) { const q = (v: number) => ((Math.floor(v / CLOUD_TILE * CN) % CN) + CN) % CN, v = this.tile[q(z - shift[1]) * CN + q(x - shift[0])], a = 1 - w.cloud.cover * 0.15, t = Math.min(Math.max((v - a) / (1 - a), 0), 1); return w.cloud.shower * t * t * (3 - 2 * t) }
  /** Lightning inside the storms: now and then two to four quick strokes light the cloud from within, as wide as the storm looks from here. exposure: how the eye is set, for at night even a storm a hundred kilometres off flickers plainly. How often and how bright is estimated. */
  flash(time: number, eye: { x: number; z: number }, exposure = 1) {
    const f = U.flash.value as THREE.Vector4; f.w = 0; if (!this.spots.length) return; if (time > this.flashAt + 0.9 || time < this.flashAt - 30) { let all = 0; for (const s of this.spots) all += s.k; this.flashAt = time + 0.6 + Math.random() * 11 / Math.max(all, 0.3) }
    const t = time - this.flashAt; if (t < 0 || t > 0.8) return; const roll = (n: number) => { const v = Math.sin(this.flashAt * 91.7 + n * 47.3) * 43758.5453; return v - Math.floor(v) }, s = this.spots[Math.floor(roll(0) * this.spots.length)], dx = s.x - eye.x + (roll(5) - 0.5) * s.s.radius, dz = s.z - eye.z + (roll(6) - 0.5) * s.s.radius, d = Math.max(Math.hypot(dx, dz), 3000)
    let on = Math.exp(-t * 9) * 0.6; for (let n = 1; n < 4; n++) { const late = t - n * (0.07 + 0.09 * roll(n)); if (late > 0 && roll(n + 8) < 0.75) on += Math.exp(-late * 13) * (0.35 + 0.65 * roll(n + 12)) }
    const high = Math.min(4200, s.s.top * 0.45) - d * d / 1.48e7, wide = Math.min(Math.max(s.s.radius * 0.95 / d, 0.045), 0.42) / 0.16, l = Math.hypot(dx, high, dz), bright = Math.max(0.35 * Math.min(9000 / d, 1.5), 0.85 / exposure * Math.min(Math.max(26000 / d, 0.35), 1.5))
    f.set(dx / l * wide, high / l * wide, dz / l * wide, s.k * on * bright * (U.gain.value > 1.5 ? 1 : 0.5) )
  }
}
