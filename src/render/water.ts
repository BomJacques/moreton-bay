// The sea surface: a fan of points in front of the eye, moved by the wave patches and shaded from their slopes.
import * as THREE from 'three/webgpu'
import { Fn, If, uniform, attribute, varying, vec2, vec3, vec4, float, positionWorld, positionView, cameraPosition, cameraViewMatrix, cameraProjectionMatrix, screenUV, viewportSharedTexture, normalize, reflect, refract, dot, sqrt, clamp, mix, select, smoothstep, exp, max, min, log2, cos, sin, dFdx, dFdy, step, fract, floor, mod, screenCoordinate, interleavedGradientNoise } from 'three/tsl'
import { HALF } from '../sim/terrain.ts'
import { roughTable, RF_W, RF_H, RF_MAX, IOR } from '../sim/surface.ts'
import { U, byHand, groundAt, skyNow, sunHere, downHere, rainHere, haze, fade, sandBelow, deep, waterAt, sunInWater, phase, drop, shared, ifWet, type Mix } from './shared.ts'
import type { Field } from './field.ts'
import { CHOP } from './field.ts'
type N = any

const COLS = 384, HALF_FAN = 1.05
export class Water {
  mesh: THREE.Mesh
  time: N = uniform(0); yaw = uniform(0); fan = uniform(HALF_FAN)
  waves: N; ripples: N; rough: N = uniform(1); bend: N = U.bend
  /** The brightest that glitter may get: hardly held back by day. */
  /** Soft shading inside froth, on or off. */ shade: N = uniform(1)
  cap: N = uniform(3000)
  constructor(f: Field) {
    const w = f.w; this.waves = f.waves; this.ripples = f.ripples
    const g = this.grid(), m = new THREE.MeshBasicNodeMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: true })
    const rt = roughTable(), rh = new Uint16Array(rt.length); for (let i = 0; i < rt.length; i++) rh[i] = THREE.DataUtils.toHalfFloat(rt[i])
    const table = new THREE.DataTexture(rh, RF_W, RF_H, THREE.RGBAFormat, THREE.HalfFloatType); table.minFilter = table.magFilter = THREE.NearestFilter; table.needsUpdate = true

    const a: N = attribute('fan', 'vec3'), ang = this.yaw.add(a.x.mul(this.fan)) as N, flat = vec2(sin(ang).negate(), cos(ang).negate()).mul(a.y)
    const { texel, bed, calm, ripple, here } = f, move: N = f.move(flat, a.z)
    m.positionNode = vec3(flat.x, 0, flat.y).add(move).add(vec3(0, f.caps ? f.caps.read(flat).x.mul(f.caps.on).mul(w.height.mul(0.09).min(0.22)) : 0, 0))        // a breaking crest carries a tumbling roll of water
     .sub(vec3(0, drop(flat), 0))

    const p: N = varying(flat), cosV = (v: N, n: N) => max(dot(v.negate(), n), 0.004)
    // The level of detail the graphics card reads, worked out here so that whatever it averages away becomes roughness.
    const dx = dFdx(p) as N, dy = dFdy(p) as N, A = max(dot(dx, dx), dot(dy, dy)), B = min(dot(dx, dx), dot(dy, dy)), foot = max(sqrt(A).div(16), sqrt(B)).max(1e-5).toVar() as N
    const lods = vec4(...texel.map(t => log2(foot.div(t)).max(0)) as [N, N, N, N]), cm0 = calm(p).toVar() as N, pool: N = f.close ? f.close.read(p, foot).toVar() : vec4(0), cm = cm0.mul(pool.z.oneMinus()), cm1 = cm0.mul(pool.z.mul(1 - CHOP).oneMinus())
    // The boat's waves, foam, boils and slicks. Churned water has no ripples of its own left, except where it is churning now and where two currents meet.
    const bow = (f.wake ? f.wake.curl(p).toVar() : vec4(0)) as N, wk: N = f.wake ? f.wake.wavesAt(p, bow).toVar() : vec4(0), ws: N = f.wake ? f.wake.washAt(p).toVar() : vec4(0), sw: N = f.wake ? f.wake.swirlAt(p).toVar() : vec4(0)
    const rp0 = ripple(p, foot) as N, rp = (f.wake ? rp0.mul(smoothstep(0.02, 0.13, ws.y).mul(-0.85).add(1)).add(smoothstep(0.1, 0.5, ws.y).mul(0.8)).add(ws.w.sub(0.08).clamp(0, 0.5).mul(0.8)) : rp0).mul(this.ripples), gain = [cm, cm1, rp, rp]
    let s: N = vec4(0), cross: N = float(0), squeeze: N = float(0)
    const ways = [0, 1].map(c => f.shares(p, c).toVar() as N); w.bands.forEach((_, c) => { s = s.add(f.two((v: N) => w.slope(c, v), p, c, ways[c]).mul(gain[c])); if (c === 1) squeeze = s.z.add(s.w).negate(); if (c < 2) cross = cross.add(f.two((v: N) => w.move(c, v).w, p, c, ways[c]).mul(gain[c])) })
    if (f.close) s = s.add(vec4(f.close.slope(p, foot).xy.mul(pool.z), 0, 0))
    if (f.wake) s = s.add(vec4(wk.yz.mul(pool.z.oneMinus()).mul(smoothstep(1.2, 0.3, foot)).add(sw.xy.mul(smoothstep(0.9, 0.2, foot))), 0, 0))
    const tr = (f.trains ? f.trains.at(p, foot).toVar() : vec4(0)) as N; if (f.trains) s = s.add(vec4(tr.yz.mul(pool.z.oneMinus()), 0, 0))
    const li = (f.rings ? f.rings.at(p, foot).toVar() : vec3(0)) as N; if (f.rings) s = s.add(vec4(li.xy, 0, 0))
    const wetness = rainHere.mul(U.wet).toVar() as N; s = s.add(vec4(this.rings(p.add(f.square), foot, wetness), 0, 0))
    // aired, below: clouds of fine bubbles under churned water make it milky; the light goes about 2.4 m through the water on its way down and back, which gives it the water's own tint. How bright is estimated.
    const jx = s.z.add(1), jz = s.w.add(1), det = max(jx.mul(jz).sub(cross.mul(cross)), 0.25), slope: N = vec2(jz.mul(s.x).sub(cross.mul(s.y)), jx.mul(s.y).sub(cross.mul(s.x))).div(det).clamp(-1.6, 1.6)
    const vary: N = w.lost(lods, vec4(cm, cm1, rp, rp)).mul(this.rough).add((w.fine as N).mul(rp.mul(rp)).mul(this.rough)).add(wetness.div(40).min(1).mul(0.009)).add(1.2e-5)

    const d = mix(max(U.tide.sub(bed(p)), 0), pool.w, pool.z).toVar() as N       // depth of water
    const v: N = normalize(positionWorld.sub(cameraPosition)), n: N = normalize(vec3(slope.x.negate(), 1, slope.y.negate())).toVar(), cv = cosV(v, n).toVar() as N, sigma = sqrt(vary.x.add(vary.y).mul(0.5))
    const look: N = byHand(table, vec2(sqrt(cv).mul(RF_W - 1).add(0.5).div(RF_W), sigma.div(RF_MAX).min(1).mul(RF_H - 1).add(0.5).div(RF_H)), RF_W, RF_H).toVar(), F = look.r
    const r0 = reflect(v, n) as N, r = vec3(r0.x, r0.y.add(look.g), r0.z), wt = waterAt(positionWorld.xz, ws.z), body0 = deep(wt).toVar() as N, aired = exp(wt.a.add(wt.b.mul(0.12)).mul(-2.4)).mul(0.17).mul(downHere).div(Math.PI).mul(smoothstep(0.06, 0.6, ws.y)).mul(0.42) as N, body = body0.add(aired).add(this.glow(f, cm0, wt, p, v, n, cv, foot, body0, d, ways, pool.z)), nd = () => n.negate()
    // A reflection that points down has met another wave: mostly dark water, with a little sky in it. Estimated.
    const up = skyNow(normalize(vec3(r.x, r.y.abs().max(0.004), r.z)), log2(sigma.mul(650)).clamp(0, 7)), high = vec3(p.x, positionWorld.y, p.y) as N, boat = shared.boat, near = (n: N, get: () => N): N => (Fn(() => { const o = n.toVar() as N; If(boat!.on.greaterThan(0.5).and(p.sub(boat!.at.xz).length().lessThan(45)), () => { o.assign(get()) }); return o }) as N)(), image: N = shared.mirror ? shared.mirror.read(r, sigma).toVar() : vec4(0), lit: N = boat ? near(float(1), () => boat.sun(high)).toVar() : float(1)
    const seen = mix(mix(up, image.rgb, image.a), body.add(up.mul(0.3)), smoothstep(0, -0.2, r.y))
    // Sun glitter: Cox and Munk facets around the slope that is drawn, spread by whatever is too small to draw.
    const L = U.sun as N, hv: N = normalize(L.sub(v)), hs = hv.xz.negate().div(hv.y.max(0.02)).sub(slope), sv = vary.add((U.disc as N).mul(U.disc).div(4))
    const pr = exp(hs.x.mul(hs.x).div(sv.x).add(hs.y.mul(hs.y).div(sv.y)).mul(-0.5)).div(sqrt(sv.x.mul(sv.y)).mul(2 * Math.PI))
    const hide = (c: N): N => { const t = c.div(sqrt(float(1).sub(c.mul(c)).max(1e-6))).div(sigma.mul(1.4142)); return select(t.lessThan(1.6), float(1).sub(t.mul(1.259)).add(t.mul(t).mul(0.396)).div(t.mul(3.535).add(t.mul(t).mul(2.181)).max(1e-4)), float(0)) }
    const fr = (c: N): N => { const t = sqrt(float(1).sub(float(1).sub(c.mul(c)).div(IOR * IOR))), x = c.sub(t.mul(IOR)).div(c.add(t.mul(IOR))), y = c.mul(IOR).sub(t).div(c.mul(IOR).add(t)); return x.mul(x).add(y.mul(y)).mul(0.5) }
    const cl = max(dot(L, n), 0), glint = sunHere.mul(lit).mul(fr(clamp(dot(hv, L), 0.001, 1))).mul(pr).div(hv.y.max(0.02).pow(4)).div(cv.mul(4).mul(hide(cv).add(hide(cl.max(0.004))).add(1))).mul(step(0.0001, cl)).min(3000).mul(U.night.mul(-0.6).add(1)).toVar() as N, shine = glint.div(glint.div(this.cap).add(1)) as N       // moonlight glitters softly: eyes used to the dark see it as silver, not as the sun's white blaze. A visual choice
    // What shows through: the scene behind, shifted as far as real refraction moves it.
    const tilt = (cameraViewMatrix.mul(vec4(slope.x.negate(), 0, slope.y.negate(), 0)) as N).xy, shift = tilt.mul(min(d, 4)).mul(0.25).div(positionView.z.negate().max(0.3)).mul(vec2((cameraProjectionMatrix as N).element(0).x, (cameraProjectionMatrix as N).element(1).y)).mul(0.5).mul(this.bend).clamp(-0.1, 0.1)
    const w2 = here(p).abs(), outside = smoothstep(HALF - 2500, HALF - 100, max(w2.x, w2.y)), seenBed = viewportSharedTexture(screenUV.add(vec2(shift.x, shift.y.negate())).clamp(0.001, 0.999)) as N, down: N = refract(v, n, 1 / IOR), path = d.div(down.y.negate().max(0.05)) as N
    const guess = (vec3(0.36, 0.31, 0.23) as N).mul(downHere).div(Math.PI).mul(exp(wt.kd.mul(d.add(path)).negate())).add(body0.mul(exp(wt.kd.mul(d.add(path)).negate()).oneMinus()))      // where the picture behind is dry land or sky
    // Something dry straight behind the water, seen looking down, can only be close: a rock or a wall standing in the wave. It shows through that little water. Taking it for sand gave rocks and hulls a pale rim.
    const wetAt = (c: N): N => c.a.oneMinus().mul(100).clamp(0, 1) as N, straight = viewportSharedTexture(screenUV) as N, gap = positionWorld.y.sub(U.tide).max(0).div(v.y.negate().max(0.002)) as N, close = max(wetAt(straight), smoothstep(4, 1.5, gap)).mul(smoothstep(0, -0.002, v.y)) as N, nearby = straight.rgb.mul(mix(exp(wt.kd.mul(gap.min(4)).negate()).mul(0.6), vec3(1), wetAt(straight))) as N
    const behind = mix(mix(mix(guess, nearby, close), seenBed.rgb, wetAt(seenBed).mul(smoothstep(0, -0.002, v.y))), body0, outside), through = max(behind.add(body.sub(body0)), 0).mul(lit.mul(0.4).add(0.6))
    // Froth: bubbles that throw back most of the light, in torn patches. The amount comes from the simulated water, the lace is a pattern.
    const capped = (f.caps ? f.caps.read(p).toVar() : vec3(0)) as N, caps: N = f.caps ? this.whitecaps(f, p, capped, cm0, foot, squeeze, w.lost(lods, vec4(cm, cm1, 0, 0)), pool.z) : float(0)
    // White water where a sea runs into water too shallow for it: waves trip at a depth a little over their height. Crests are whitest; some froth stays between them. Worked out from depth and wave height alone; how white is estimated.
    const tall = f.sea(p).r.mul(f.waves as N).toVar() as N, surf: N = f.caps ? smoothstep(1.7, 0.7, d.div(tall.max(0.05))).mul(smoothstep(0.02, 0.1, d)).mul(smoothstep(0.3, 0.75, tall)).mul(smoothstep(-0.1, 0.4, positionWorld.y.sub(U.tide).add(drop(p)).div(tall.max(0.05))).mul(0.5).add(smoothstep(1.1, 0.3, d.div(tall.max(0.05))).mul(0.24).add(0.13))).mul(f.caps.on) : float(0), all = max(surf, max(max(max(max(pool.y.mul(pool.z), ws.x), caps), bow.w), max(tr.w, li.z))).toVar() as N
    // Colour and cover, worked out only where there is any.
    const froth: N = (Fn(() => {
      const out = vec4(0).toVar() as N
      If(all.greaterThan(0.02).or(wetness.greaterThan(0)), () => {
        const pf = (f.wake ? f.wake.drape(p, bow.x).toVar() : p) as N, lace0 = f.lace(pf, foot).toVar() as N, heap = f.heap(pf, foot).toVar() as N, kind = (f.caps ? mix(float(0.5), capped.z, f.caps.near(p, foot)) : float(0.5)).toVar() as N
        // Thin foam is an open net of threads, thick foam a creamy sheet with small holes; most lies between.
        const lace = mix(lace0.mul(1.12).add(0.06), mix(lace0, heap.oneMinus(), 0.45).mul(1.02).add(0.03), smoothstep(0.35, 0.8, kind)).clamp(0, 1).toVar() as N, fresh = smoothstep(0.04, 0.36, all).toVar() as N,
          // Age shows: new froth is bright and close, old froth is dull, see-through, and torn open where the heaps were lowest.
          foam = all.sub(heap.oneMinus().mul(fresh.oneMinus()).mul(0.1)).max(0).toVar() as N, white = smoothstep(lace.mul(0.7).sub(0.05), lace.mul(0.7).add(0.45), foam).mul(smoothstep(0.02, 0.2, foam)).mul(mix(float(0.55), float(0.96), fresh)), rough = lace.mul(0.6).add(0.7).mul(wetness.div(70).min(1)).mul(0.085), bubbles = downHere.mul(lit.mul(0.5).add(0.5)).mul(0.72 / Math.PI).mul(mix(float(0.5), float(1), fresh)).mul((U.night as N).mul(-0.6).add(1))
        // Froth has depth: thick heaps stand up bright, their thin edges and the hollows between them get less sky, and each heap shades the one behind it from the sun. Light that does reach the hollows has been through wet bubbles, so it comes back a little blue-green.
        const thick = smoothstep(0.02, 0.55, foam.sub(lace.mul(0.7).sub(0.05))), hollow = smoothstep(0.25, 0.95, heap).mul(0.65).add(thick.mul(0.35)), shaded = f.heap(pf.add(L.xz.div(max(L.y, 0.25)).mul(0.035)), foot).sub(heap).mul(2.5).clamp(0, 1).mul(lit), open2 = mix(float(1), hollow.mul(0.62).add(0.32).mul(shaded.mul(0.24).oneMinus()), this.shade).toVar() as N
        out.assign(vec4(bubbles.mul(mix(vec3(0.8, 0.97, 1), vec3(1), open2)).mul(open2), max(white, rough)))       // rough: hard rain covers the water in a pale fuzz of tiny splashes
      }); return out
    }) as N)().toVar()
    const above = haze(mix(seen.mul(F).add(through.mul(F.oneMinus())).add(shine), froth.rgb, froth.a))
    const rb = reflect(v, nd()) as N, md = d.div(rb.y.negate().max(0.05)).min(200) as N, mirror = fade(wt, sandBelow(wt, d), rb, md)
    // From below: the sky squeezed into a circle, and total reflection outside it.
    const t = refract(v, nd(), IOR) as N, open = smoothstep(0, 0.02, dot(t, t)), ci = clamp(dot(v, n), 0.001, 1), co = clamp(dot(normalize(t.add(vec3(0, 1e-5, 0))), n), 0.001, 1), pass = fr(co).oneMinus()
    const below = fade(waterAt(cameraPosition.xz), mix(mirror, skyNow(normalize(vec3(t.x, t.y.max(0.01), t.z))).mul(pass).mul(IOR * IOR), open.mul(step(0.001, ci))), v, positionWorld.sub(cameraPosition).length())
    // No water inside her: it is drawn fully clear there. Throwing the pixels away instead cost 2 ms, as the card then cannot skip hidden water.
    const dry = shared.boat ? shared.boat.holds(vec3(positionWorld.x.sub(cameraPosition.x), positionWorld.y, positionWorld.z.sub(cameraPosition.z))).oneMinus() : float(1)
    // The side seen from below is worked out only where the eye is under water: it cost 3 ms of every picture taken from above.
    const shown = ifWet(v, above, () => below)
    m.outputNode = vec4(shown, dry) as N
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5
  }
  /** Foam of breaking crests: remembered near the eye, worked out from the waves further off. */
  private whitecaps(f: Field, p: N, a: N, cm: N, foot: N, squeeze: N, lost: N, pool: N): N {
    const c = f.caps!, k = c.near(p, foot) as N, near = max(a.x, a.y.mul(0.8)).mul(a.z.mul(0.65).add(0.62)), far = c.far(squeeze, sqrt(lost.x.add(lost.y).add(1e-6)), cm).mul(smoothstep(0.02, 0.3, cm))
    return mix(far, near, k).mul(c.on).mul(pool.oneMinus())
  }
  /** Rings where drops land, close to the eye. Further off rain only roughens the water. Size and number are estimated. */
  private rings = (p: N, foot: N, rain: N): N => (Fn(() => { const o = vec2(0).toVar() as N; If(rain.greaterThan(0).and(foot.lessThan(0.012)), () => { o.assign(this.ringsAt(p, foot, rain)) }); return o }) as N)()
  private ringsAt(p: N, foot: N, rain: N): N {
    let s: N = vec2(0); const hash = (q: N, k: number): N => fract(sin(dot(q, vec2(127.1 + k, 311.7 - k * 3))).mul(43758.5453))
    for (let i = 0; i < 3; i++) {
      const cell = 0.16, q = p.add(i * 0.057).div(cell) as N, id = mod(floor(q), 300) as N, beat = this.time.mul(2.1).add(hash(id, i)) as N, age = fract(beat) as N, turn = floor(beat) as N, spot = vec2(hash(id.add(mod(turn, 91)), 3 + i), hash(id.add(mod(turn, 83)), 7 + i)).mul(0.5).add(0.25) as N
      const d = fract(q).sub(spot).mul(cell) as N, r = d.length().max(1e-4), w = r.sub(age.mul(0.062)).div(0.0085) as N, live = step(hash(id.add(mod(turn, 97)), 11 + i), rain.div(45)); s = s.add(d.div(r).mul(w).mul(exp(w.mul(w).negate())).mul(age.oneMinus().pow(2)).mul(live).mul(1.9))
    }
    return s.mul(smoothstep(0.012, 0.003, foot))
  }
  /** Sunlight scattered once inside the wave itself, beyond what looking straight down gives: crests lit from behind glow, because light crosses only a little water to reach the eye. */
  private glow(f: Field, cm: N, w: Mix, p: N, v: N, n: N, cv: N, foot: N, limit: N, d: N, ways: N[], share: N): N {
    const t = refract(v, n, 1 / IOR).toVar() as N, sun = sunInWater().toVar() as N, k = w.a.add(w.b.mul(0.15)).toVar() as N, size = max(foot, 0.12).toVar() as N
    const into = (c: N): N => { const q = sqrt(float(1).sub(float(1).sub(c.mul(c)).div(IOR * IOR))), x = c.sub(q.mul(IOR)).div(c.add(q.mul(IOR))), y = c.mul(IOR).sub(q).div(c.mul(IOR).add(q)); return float(1).sub(x.mul(x).add(y.mul(y)).mul(0.5)) }
    const climb = max(sun.y.negate(), 0.3).toVar() as N, flatIn = into(max(U.sun.y, 0.01)).mul(max(U.sun.y, 0)).div(climb).toVar() as N, seen = smoothstep(2, 0.5, foot).toVar() as N        // further off single crests cannot be told apart, and the work is saved
    // The long waves and the simulated water, read at each step. The shares of the two copies of each patch, and of the simulated water, change over hundreds of metres, so the ones at this pixel do for all the steps.
    const lod = [0, 1].map(c => f.lod(size, c).toVar() as N), wide = (get: (c: number, uv: N) => N, q: N): N => { let m: N = 0; for (let c = 0; c < 2; c++) { const r = f.two((uv: N) => get(c, uv).level(lod[c]), q, c, ways[c]); m = c ? m.add(r) : r } return m.mul(cm) }
    const carried = (q: N): N => { const m = wide((c, uv) => f.w.move(c, uv), q); return f.close ? vec3(m.x.mul(share.oneMinus()), mix(m.y, f.close.read(q, size).x, share), m.z.mul(share.oneMinus())) : m.xyz }, leaning = (q: N): N => { const m = wide((c, uv) => f.w.slope(c, uv), q).xy; return f.close ? mix(m, f.close.slope(q, size).xy, share) : m }
    // Only where it can show: by day, and near enough for the crests to be seen one by one.
    const sum: N = (Fn(() => {
      const all = vec3(0).toVar() as N
      If(seen.greaterThan(0.002).and(flatIn.greaterThan(0.004)).and(U.glow.greaterThan(0)), () => {
        const reach = float(2.2).div(k.g.add(0.25)).toVar() as N, top = carried(p).toVar() as N, alive = float(1).toVar() as N; let was: N = float(0)      // close by, the waves have carried the water sideways by nearly the same amount
        for (let i = 0; i < 5; i++) {
          const s1 = reach.mul(((i + 1) / 5) ** 2), s = was.add(s1).mul(0.5).toVar() as N, q = p.add(t.xz.mul(s)).toVar() as N, y = top.y.add(t.y.mul(s)).toVar() as N, h0 = carried(q).y.toVar() as N
          alive.mulAssign(smoothstep(-0.02, 0.01, h0.sub(y)))
          const e1 = q.sub(sun.xz.mul(max(h0.sub(y), 0).div(climb))).toVar() as N, h1 = carried(e1).y, way = max(h1.sub(y), 0).div(climb), sl = leaning(e1).toVar() as N
          const ln = normalize(vec3(sl.x.negate(), 1, sl.y.negate())).toVar() as N, c = max(dot(ln, U.sun), 0).toVar() as N, enters = into(max(c, 0.01)).mul(c).div(max(dot(ln, sun.negate()), 0.3))
          const flat = max(top.y.sub(y), 0).div(climb)
          all.addAssign(exp(k.mul(way.add(s)).negate()).mul(enters).mul(alive).sub(exp(k.mul(flat.add(s)).negate()).mul(flatIn)).mul(s1.sub(was))); was = s1
        }
      }); return all
    }) as N)()
    // Deep water's own colour is measured looking straight down, so only the difference from that view is added.
    const facing = phase(dot(t, sun.negate())), flatAll = flatIn.div(k.mul(t.y.negate().max(0).div(climb).add(1))), nadir = flatIn.div(k.mul(float(1).div(climb).add(1))).mul(phase(sun.y))
    const g = flatAll.add(sum.mul(seen)).mul(facing).sub(nadir).mul(exp(k.mul(d).mul(-2)).oneMinus()).mul(w.b).mul(sunHere).mul(into(cv)).div(IOR * IOR).mul(U.glow)
    return max(g.add(this.beams(p, v, n, k, d, foot).mul(flatIn).mul(facing).mul(w.b).mul(sunHere).mul(into(cv)).div(IOR * IOR)), limit.mul(-0.6))
  }
  /** Shafts of sunlight seen from above: waves bunch the light going in, and silt or plankton along each bright beam shows it. How much brighter or darker than evenly lit water. */
  private beams(p: N, v: N, n: N, k: N, d: N, foot: N): N {
    const c = shared.caustics; if (!c) return vec3(0)
    const t = refract(v, normalize(mix(vec3(0, 1, 0), n, 0.2)), 1 / IOR) as N          // mostly as through level water: ripples would make the beams jump about
    // The beams stand upright, so looking down they point at the eye and fan out from below it, as the user knows them. Real ones lean with the sun, and fan out from the eye's shadow; at midday in summer the two are the same.
    // Only where the eye looks along them: seen end on each beam adds up, from the side they blur together. CONE: 28 degrees off, inside the water, none; 9, all; estimated from what the user sees.
    // Only where the sun itself gets through: none under an overcast or in a cloud's shadow. BOOST is a visual choice, not physics.
    const CONE = [0.883, 0.988], clear = mix(float(1), groundAt(positionWorld.xz).x, U.clouds) as N, BOOST = 1.9, foot0 = foot.toVar()
    const show = (U.shafts as N).mul(U.night.oneMinus()).mul(smoothstep(0.05, 0.015, foot0)).mul(smoothstep(0.1, 0.35, U.sun.y)).mul(smoothstep(CONE[0], CONE[1], t.y.negate())).mul(smoothstep(0.35, 0.8, clear)).toVar()
    return (Fn(() => {
      const sum = vec3(0).toVar() as N
      If(show.greaterThan(0.01), () => {
        const climb = max(sunInWater().y.negate(), 0.3), down = t.y.negate().max(0.1), reach = min(float(2.6).div(k.g.add(0.2)), d.div(down)) as N, jitter = interleavedGradientNoise(screenCoordinate.xy) as N
        for (let i = 0; i < 9; i++) { const a = float(i).add(jitter).div(9), s = a.mul(a).mul(reach), deep = s.mul(down), ds = a.mul(2 / 9).mul(reach); sum.addAssign(exp(k.mul(s.add(deep.div(climb))).negate()).mul(c.under(p.add(t.xz.mul(s)), deep.add(0.3)).sub(1).min(1.8).mul(smoothstep(0, 0.6, deep))).mul(ds)) }
      })
      return sum.mul(show).mul(BOOST)
    }) as N)()
  }
  private grid() {
    const r: number[] = [0.02]; while (r[r.length - 1] < 420000) { const d = r[r.length - 1]; r.push(d + Math.max(0.03, d * (d < 40 ? 0.014 : d < 250 ? 0.018 : d < 3000 ? 0.028 : 0.05))) }
    const R = r.length, W = COLS + 1, a = new Float32Array(R * W * 3), idx = new Uint32Array((R - 1) * COLS * 6); let q = 0
    for (let j = 0; j < R; j++) for (let i = 0; i < W; i++) { const o = (j * W + i) * 3; a[o] = i / COLS * 2 - 1; a[o + 1] = r[j]; a[o + 2] = Math.max(j ? r[j] - r[j - 1] : 0.03, r[j] * 2 * HALF_FAN / COLS) }
    // Drawn in strips 32 wide, each from the eye outwards, so the card still has most points at hand from the row before: 1.6 ms less than whole rows.
    for (let from = 0; from < COLS; from += 32) for (let j = 0; j + 1 < R; j++) for (let i = from; i < from + 32; i++) { const k = j * W + i; idx[q++] = k; idx[q++] = k + 1; idx[q++] = k + W; idx[q++] = k + 1; idx[q++] = k + W + 1; idx[q++] = k + W }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(R * W * 3), 3)); g.setAttribute('fan', new THREE.BufferAttribute(a, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g
  }
  private ray = new THREE.Vector3(); private turned = new THREE.Quaternion()
  /** World position of the eye in double precision, so patches never slide or shake. */
  place(yaw: number, pitch: number, aspect: number, fov: number, lean?: THREE.Quaternion, high = 9) {
    // Aboard, the eye leans with the boat: the sheet has to reach the lowest corner of the picture, wherever that is. Waves also carry the water aside by up to half a metre, which counts for much when the eye is low.
    if (lean) {
      const t = Math.tan(fov * Math.PI / 360) * 1.03, w = t * aspect, d = this.ray, over = (y: number) => { d.set(0, y, 0).applyQuaternion(this.turned.copy(lean).conjugate()); return d.z < 0 && Math.abs(d.x) <= -d.z * w && Math.abs(d.y) <= -d.z * t }; let most = 0
      if (over(-1) || over(1)) most = Math.PI; else for (let i = 0; i < 4; i++) { d.set(i & 1 ? w : -w, i & 2 ? t : -t, -1).applyQuaternion(lean); const a = Math.atan2(-d.x, -d.z) - yaw; most = Math.max(most, Math.abs(a - 2 * Math.PI * Math.round(a / (2 * Math.PI)))) }
      this.fan.value = Math.min(most + 0.12 + Math.min(0.5 / Math.max(high, 0.6), 0.5), Math.PI); this.yaw.value = yaw; return
    }
    const up = Math.abs(pitch) + fov * Math.PI / 360; this.fan.value = up > 1.05 ? Math.PI : Math.min(Math.atan(Math.tan(fov * Math.PI / 360) * aspect / Math.cos(up)) + 0.06, Math.PI); this.yaw.value = yaw
  }
}
