// The other vessels on the bay and the aircraft's lights. Where they are comes from sim/traffic.ts; their shapes, colours and names are made up. Small boats use the marina's shapes.
import * as THREE from 'three/webgpu'
import { Fn, If, Loop, Break, attribute, varying, textureLoad, ivec2, vec2, vec3, vec4, float, uniform, uniformArray, select, normalize, positionWorld, cameraPosition, modelWorldMatrix, smoothstep, max, step, fract, floor, sin, cos, exp, mix, dot, reflect, sqrt, sign, fwidth, mx_noise_float } from 'three/tsl'
import { MOST_TRAINS, type Craft, type Kind, type Plane, type Train } from '../sim/traffic.ts'
import { Shape, boat, tight, loose, WHITE, type V } from './harbour.ts'
import { ACROSS, ROWS, type Tail } from '../sim/tail.ts'
import type { Field } from './field.ts'
import { makeStreaks } from './streaks.ts'
import { U, behindWater, curved, finish, litBy, skyNow, sunHere, trueHeight, rainBetween } from './shared.ts'
type N = any
/** The map of passing waves: cells a side, and the distance at which they are four times as coarse as at the eye, metres. */
const TN = 1024, TR = 90
/** The passing vessels' waves and wash on the graphics card: the same sum as waveAt() in sim/traffic.ts. */
export class Trains {
  private a = Array.from({ length: MOST_TRAINS }, () => new THREE.Vector4()); private b = Array.from({ length: MOST_TRAINS }, () => new THREE.Vector4()); private c = Array.from({ length: MOST_TRAINS }, () => new THREE.Vector4())
  /** Waves or wash of anything at all to show. */ private any: N = uniform(0); private trail?: { mesh: THREE.Mesh; geo: THREE.BufferGeometry; rows: number }
  private A: N = uniformArray(this.a); private B: N = uniformArray(this.b); private C: N = uniformArray(this.c); private count: N = uniform(0); private live = 0
  /** Worked out once a frame into a map round the eye, fine near it and coarser with distance, because the water asks for it many times over. */
  private map = new THREE.RenderTarget(TN, TN, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); private scene = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  constructor() {
    const m = new THREE.NodeMaterial(), g: N = attribute('uv', 'vec2'), uv = varying(g) as N; m.vertexNode = vec4(g.x.mul(2).sub(1), float(1).sub(g.y.mul(2)), 0.5, 1); const q = uv.mul(2).sub(1) as N, r = q.length().min(0.995) as N, p = q.mul(TR).div(r.oneMinus()) as N
    m.fragmentNode = this.sum(p, r.oneMinus().pow(-2).mul(TR * 2 / TN)); m.depthTest = m.depthWrite = false; m.toneMapped = false; m.side = THREE.DoubleSide; m.blending = THREE.NoBlending; const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); mesh.frustumCulled = false; this.scene.add(mesh)
  }
  /** The strip of water a small boat has disturbed, laid into the same map along the way she went. See sim/tail.ts. */
  private strip(t: Tail) {
    const g = new THREE.BufferGeometry(), index = new Uint16Array((ROWS - 1) * (ACROSS - 1) * 6); let n = 0; for (let i = 0; i < ROWS - 1; i++) for (let j = 0; j < ACROSS - 1; j++) { const a = i * ACROSS + j, b = a + ACROSS; index[n++] = a; index[n++] = b; index[n++] = a + 1; index[n++] = a + 1; index[n++] = b; index[n++] = b + 1 }
    g.setIndex(new THREE.BufferAttribute(index, 1)); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ROWS * ACROSS * 3), 3)); for (const [k, d, s] of [['spot', t.at, 2], ['tailA', t.a, 4], ['tailB', t.b, 4]] as const) { const a = new THREE.BufferAttribute(d, s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a) }
    const m = new THREE.NodeMaterial(), p: N = attribute('spot', 'vec2'), q = p.div(p.length().add(TR)) as N; m.vertexNode = vec4(q.x, q.y.negate(), 0.5, 1)
    m.fragmentNode = this.left(varying(attribute('tailA', 'vec4')), varying(attribute('tailB', 'vec4')), t.long, t.beam); m.transparent = true; m.depthTest = m.depthWrite = false; m.toneMapped = false; m.side = THREE.DoubleSide
    m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation; m.blendSrc = m.blendDst = THREE.OneFactor; m.blendEquationAlpha = THREE.MaxEquation; m.blendSrcAlpha = m.blendDstAlpha = THREE.OneFactor
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 1; this.scene.add(mesh); return { mesh, geo: g, rows: 0 }
  }
  private left(a: N, b: N, long: number, beam: number): N {
    return (Fn(() => {
      const y = a.x as N, Y = y.abs().toVar() as N, t = a.y.max(0).toVar() as N, d = a.z.toVar() as N, u = a.w.max(0.3).toVar() as N, on = b.w as N, back = d.max(0).toVar() as N
      const slow = smoothstep(0.6, 3.1, u).toVar() as N, plane = smoothstep(3.2, 4.6, u).toVar() as N
      // The two arms: crests stand still against her while she keeps her speed, so what is seen depends only on the time since she passed and the distance to the side.
      const e = u.min(Math.sqrt(9.81 * long / (2 * Math.PI)) * 1.25) as N, k = float(9.81 / 0.6667).div(e.mul(e)).toVar() as N, L = float(2 * Math.PI).div(k) as N, run = sqrt(float(9.81).div(k)) as N, ahead = run.div(u).min(0.8165).toVar() as N, side = sqrt(ahead.mul(ahead).oneMinus()).toVar() as N, out = run.mul(0.5).mul(side).mul(u).div(u.sub(run.mul(0.5).mul(ahead))) as N, gone = t.mul(u) as N
      const off = Y.sub(beam * 0.4).sub(out.mul(t)) as N, w = L.mul(0.55).mul(gone.div(L).add(1).pow(0.3333)) as N, q = exp(off.div(w).mul(off.div(w)).negate()).toVar() as N, env = q.add(step(off, 0).mul(0.2).mul(q.oneMinus()).mul(exp(off.min(0).div(w.mul(5))))) as N
      const high = env.mul(0.05 * long).mul(slow).mul(plane.mul(-0.25).add(1)).mul(gone.div(L).div(2).add(1).pow(-0.3333)).mul(smoothstep(0, L.mul(0.4), gone)).mul(smoothstep(0, beam * 0.5, Y)).toVar() as N, ph = k.mul(side).mul(Y).sub(sqrt(k.mul(9.81)).mul(t)).toVar() as N, down = high.mul(sin(ph)).mul(k).negate() as N
      const height = high.mul(cos(ph)).toVar() as N, sx = down.mul(ahead).toVar() as N, sy = down.mul(side).mul(sign(y)).toVar() as N
      // Behind the transom: a hollow, then the water closes over it in a churned mound, further back and longer when she planes.
      const lump = (tall: N, at: N, half: N, wide: N) => { const p = d.sub(at).div(half) as N, r = y.div(wide) as N, h = tall.mul(exp(p.mul(p).add(r.mul(r)).negate())).mul(step(0, d)).toVar() as N; height.addAssign(h); sx.addAssign(h.mul(p).mul(2).div(half)); sy.subAssign(h.mul(r).mul(2).div(wide)) }
      lump(slow.mul(-0.075), float(0.15 * long), mix(float(0.16 * long), float(0.26 * long), plane), float(beam * 0.42)); lump(slow.mul(0.125).add(b.z.mul(0.02)), mix(float(0.52 * long), float(0.95 * long), plane), mix(float(0.26 * long), float(0.55 * long), plane), mix(float(beam * 0.42), float(beam * 0.27), plane))
      // Froth: solid at her stern, torn into lace further off, denser along its edges and down the middle where the propeller beat it in.
      const n = sqrt(back.div(long)) as N, half = mix(n.mul(0.62).add(0.95), n.mul(0.46).add(1.1), plane).mul(beam * 0.5).mul(mix(float(0.45), float(1), slow)).toVar() as N, in1 = smoothstep(half, half.mul(0.72), Y) as N, rim = smoothstep(half.mul(0.45), half.mul(0.85), Y) as N, mid = exp(y.div(n.mul(0.07).add(0.2)).pow(2).negate()) as N
      const since = back.div(u) as N, last = exp(t.sub(float(long).div(u)).max(since).div(mix(float(1.2), mix(float(6), float(8), plane), slow)).negate()) as N, solid = exp(back.div(mix(float(1.0 * long), float(2.8 * long), plane)).negate()) as N
      const ribbon = in1.mul(smoothstep(-0.15, 0.1, d)).mul(slow.mul(last.mul(0.62).add(solid.mul(0.7))).mul(max(rim, mid).mul(0.45).add(0.6)).add(mid.mul(b.z).mul(last).mul(solid).mul(0.4))) as N
      // White on the first crests close by, and where the sheet leaves her sides: the after part of her when she planes, more of her when she ploughs.
      const curl = q.mul(smoothstep(0.35, 0.95, cos(ph))).mul(exp(back.div(mix(float(0.7 * long), float(1.8 * long), plane)).negate())).mul(slow.pow(2)).mul(0.62) as N
      const reach = d.add(long).div(long) as N, start = mix(float(0.38), float(0.58), plane) as N, sheet = smoothstep(start, start.add(0.14), reach).mul(smoothstep(0.35 * long, 0, d)).mul(smoothstep(float(beam * 0.5).add(reach.sub(start).max(0).mul(mix(float(0.3), float(0.85), plane))), float(beam * 0.44), Y)).mul(slow.pow(2)).mul(0.8) as N
      return vec4(height, sx.mul(b.x).sub(sy.mul(b.y)), sx.mul(b.y).add(sy.mul(b.x)), max(ribbon, max(curl, sheet))).mul(on)
    }) as N)()
  }
  /** The small boat's strip for this picture; rows 0 for none. */
  follow(t: Tail, rows: number) { if (!this.trail) { if (!rows) return; this.trail = this.strip(t) } const s = this.trail; s.rows = rows; s.mesh.visible = rows > 1; s.geo.setDrawRange(0, Math.max(rows - 1, 0) * (ACROSS - 1) * 6); if (rows > 1) for (const k of ['spot', 'tailA', 'tailB']) (s.geo.attributes[k] as THREE.BufferAttribute).needsUpdate = true; this.any.value = +(this.live > 0 || rows > 1) }
  paint(r: THREE.WebGPURenderer) { if (!this.any.value) return; const was = r.getRenderTarget(), auto = r.autoClear; r.autoClear = false; r.setRenderTarget(this.map); r.render(this.scene, this.cam); r.setRenderTarget(was); r.autoClear = auto }
  set(l: Train[], x: number, z: number, on: boolean) { this.live = this.count.value = on ? l.length : 0; this.any.value = +(this.live > 0 || (this.trail?.rows ?? 0) > 1); l.forEach((t, i) => { this.a[i].set(t.x - x, t.z - z, t.c, t.s); this.b[i].set(t.long, t.beam, t.speed, t.k); this.c[i].set(t.ahead, t.spread, t.high, Math.sqrt(1 - t.ahead ** 2)) }) }
  /** Height, slopes, froth. size: how small a wave can be seen from here, metres. */
  at = (p: N, size: N): N => (Fn(() => {
    const out = vec4(0).toVar() as N; If((this.any as N).greaterThan(0.5), () => {
      const q = p.div(p.length().add(TR)).mul(0.5).add(0.5).mul(TN).sub(0.5) as N, i = floor(q) as N, f = q.sub(i) as N, get = (x: number, y: number): N => textureLoad(this.map.texture, ivec2(i.add(vec2(x, y)).clamp(vec2(0), vec2(TN - 1)))); out.assign(mix(mix(get(0, 0), get(1, 0), f.x), mix(get(0, 1), get(1, 1), f.x), f.y)); out.assign(vec4(out.xyz.mul(smoothstep(9, 2.5, size)), out.w))
    }); return out
  }) as N)()
  private sum = (p: N, size: N): N => (Fn(() => {
    const out = vec4(0).toVar() as N; If(this.count.greaterThan(0.5), () => { Loop(MOST_TRAINS, ({ i }: N) => {
      If(float(i).greaterThanEqual(this.count), () => { Break() }); const A = this.A.element(i) as N, B = this.B.element(i) as N, C = this.C.element(i) as N, d = p.sub(A.xy) as N, X = d.x.mul(A.z).add(d.y.mul(A.w)).toVar() as N, y = d.y.mul(A.z).sub(d.x.mul(A.w)).toVar() as N, Y = y.abs() as N, a = B.x.mul(0.46).sub(X).toVar() as N
      If(a.greaterThan(0).and(a.lessThan(4000)).and(Y.lessThan(a.mul(C.y).add(B.y).add(float(24).div(B.w).mul(a.mul(B.w).div(6.28).add(1).pow(0.3333))))), () => {
        const L = float(2 * Math.PI).div(B.w) as N, off = Y.sub(B.y.mul(0.4)).sub(a.mul(C.y)) as N, w = L.mul(0.6).mul(a.div(L).add(1).pow(0.3333)) as N, q = exp(off.div(w).mul(off.div(w)).negate()).toVar() as N, env = q.add(step(off, 0).mul(0.22).mul(q.oneMinus()).mul(exp(off.min(0).div(w.mul(5))))) as N
        const high = C.z.mul(env).mul(a.div(L).div(2).add(1).pow(-0.3333)).mul(smoothstep(0, L.mul(0.5), a)).mul(smoothstep(2200, 4000, a).oneMinus()).mul(smoothstep(0, B.y.mul(0.5), Y)).mul(smoothstep(L.mul(0.5), L.mul(0.12), size)) as N, ph = B.w.mul(X.mul(C.x).add(Y.mul(C.w))) as N, down = high.mul(sin(ph)).mul(B.w).negate() as N, sx = down.mul(C.x) as N, sy = down.mul(C.w).mul(sign(y)) as N
        // Wash: a white band where the water closes behind her that thins over about a minute, and curls thrown off along her bow.
        const back = a.sub(B.x.mul(0.92)) as N, old = back.max(0).div(B.z.max(1)) as N, wide = B.y.mul(0.34).add(sqrt(back.max(0)).mul(0.35)) as N, band = smoothstep(wide, wide.mul(0.35), Y).mul(smoothstep(-2, 3, back)).mul(exp(old.div(-26)).mul(0.5).add(exp(old.div(-5)).mul(0.3))).mul(smoothstep(1.2, 5, B.z)) as N
        const nose = exp(Y.sub(B.y.mul(0.5).mul(smoothstep(0, B.x.mul(0.2), a))).abs().div(B.y.mul(0.05).add(0.25)).negate()).mul(smoothstep(B.x.mul(0.75), 0, a)).mul(smoothstep(2.5, 9, B.z)).mul(0.6) as N
        out.assign(vec4(out.x.add(high.mul(cos(ph))), out.y.add(sx.mul(A.z).sub(sy.mul(A.w))), out.z.add(sx.mul(A.w).add(sy.mul(A.z))), max(out.w, max(band, nose))))
      })
    }) }); return out
  }) as N)()
}
const RED: V = [0.24, 0.03, 0.02], DARK: V = [0.012, 0.014, 0.017], GREY: V = [0.3, 0.31, 0.31], TINT: V = [-1, 0, 0]
/** Ships at their full size, bow towards +x, middle at 0, water at 0. */
function hullOf(kind: Kind): Shape {
  const s = new Shape(), l = kind === 'box' ? 215 : kind === 'tanker' ? 183 : 200, b = 32; let seed = 5; const rnd = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647 }
  const mast = (x: number, y: number, h: number) => { s.rod([x, y, 0], [x, y + h, 0], 0.35, WHITE, 0, 6); s.rod([x, y + h * 0.7, -3], [x, y + h * 0.7, 3], 0.18, WHITE, 0, 5) }
  if (kind === 'cars') {                                                       // a car carrier: one tall windowless box
    s.hull(l, b, 13, 12, 9, { side: TINT, stripe: TINT, bottom: RED, deck: GREY, stern: 0.96, full: 5, rake: 0.028 }); const q = s.box(-l / 2 + 1, l / 2 - 9, 11.8, 27, b / 2 - 0.15, WHITE, 1, { rf: 7, bow: 0.72, top: [0.36, 0.4, 0.38] }); void q
    const c = s.box(l / 2 - 40, l / 2 - 24, 27, 30.5, b / 2 - 3, WHITE, 1, { rf: 1 }); s.band(c, 0.35, 0.8, [0, 1, 2], 0.04); s.box(-l / 2 + 16, -l / 2 + 28, 27, 34, 4, TINT, 1); mast(l / 2 - 34, 30.5, 8)
    for (let k = 0; k < 9; k++) for (const z of [-1, 1]) s.box(-80 + k * 18, -74 + k * 18, 22, 23.4, 0.06, DARK, 0, { z: z * (b / 2 - 0.12) })
    return s
  }
  const box = kind === 'box'; s.hull(l, b, box ? 13.5 : 10.5, box ? 9.5 : 7.2, 9, { side: TINT, stripe: TINT, bottom: RED, deck: box ? GREY : [0.2, 0.07, 0.05], stern: 0.92, full: box ? 3.4 : 6.5, rake: box ? 0.045 : 0.022 }); const deck = box ? 10 : 7.4, aft = box ? -l / 2 + 30 : -l / 2 + 12, tall = box ? 34 : 24
  const h = s.box(aft, aft + 14, deck - 0.6, tall, b / 2 - (box ? 2.5 : 5), WHITE, 1, { ra: 1 }), floors = Math.round((tall - deck) / 3); for (let k = 0; k < floors - 1; k++) s.band(h, (k + 0.4) / floors, (k + 0.72) / floors, [0, 1, 2], 0.24)
  const br = s.box(aft + 3, aft + 14.6, tall, tall + 3.2, b / 2, WHITE, 1); s.band(br, 0.36, 0.84, [0, 1, 2], 0.05); s.box(aft - 9, aft - 1, deck - 0.5, tall + 1.5, 4.2, TINT, 1); mast(aft + 8, tall + 3.2, 9); mast(l / 2 - 7, box ? 13 : 10.3, 11)
  if (box) {
    // Containers: 13 across and up to 6 high in bays of 12.2 m. Only the ones that can be seen from outside are made.
    const paint: V[] = [[0.2, 0.03, 0.025], [0.02, 0.07, 0.2], [0.33, 0.12, 0.02], [0.05, 0.16, 0.1], [0.45, 0.45, 0.43], [0.13, 0.05, 0.04], [0.03, 0.17, 0.22], [0.3, 0.3, 0.31], [0.2, 0.03, 0.025]]
    for (let k = 0; k < 13; k++) { const x = -l / 2 + 3 + k * 14.4; if (x > aft - 24 && x < aft + 16) continue; const narrow = x > 62 ? Math.round((x - 62) / 12) * 2 : 0, n = 13 - narrow, high = Math.max(3, Math.round(6 - rnd() * 2.2 - (x > 70 ? 1 : 0))); for (let j = 0; j < n; j++) { const up = Math.max(high - (rnd() < 0.18 ? 1 : 0), 2); for (let t = 0; t < up; t++) if (j < 1 || j >= n - 1 || t >= up - 2) s.box(x, x + 12.2, deck + 0.8 + t * 2.62, deck + 0.8 + t * 2.62 + 2.56, 1.19, paint[Math.floor(rnd() * paint.length)], 4, { z: (j - (n - 1) / 2) * 2.44 }) } }
  } else {
    for (const z of [-2.4, -1.2, 0, 1.2, 2.4]) s.rod([aft + 16, deck + 1.6, z], [l / 2 - 24, deck + 1.9, z], 0.3, [0.32, 0.3, 0.26], 0, 6); for (let k = 0; k < 9; k++) s.box(aft + 24 + k * 14, aft + 24.6 + k * 14, deck - 0.2, deck + 1.6, 4, GREY); for (const z of [-1, 1]) s.box(-6, 6, deck, deck + 2.3, 0.8, GREY, 0, { z: z * 11 }); s.rod([0, deck, 0], [0, deck + 15, 0], 0.6, GREY, 0, 8); s.rod([0, deck + 14, 0], [15, deck + 9, 0], 0.4, GREY, 0, 6)
  }
  return s
}
/** A yacht's sails, filled, with the wind coming over her starboard side: boom out to port (z below 0). */
function canvas(): Shape {
  const s = new Shape(), CLOTH: V = [0.62, 0.61, 0.57], cloth = (tack: V, head: V, clew: V, belly: number) => { const at = (u: number, v: number): V => { const k = [0, 1, 2].map(i => tack[i] + (head[i] - tack[i]) * v + (clew[i] - tack[i]) * u * (1 - v)) as V; k[2] -= belly * Math.sin(Math.PI * Math.sqrt(u)) * (1 - v * 0.7); return k }, n = 6, nor = (u: number, v: number): V => { const e = 0.03, a = at(Math.min(u + e, 1), v), b = at(Math.max(u - e, 0), v), c = at(u, Math.min(v + e, 0.98)), d = at(u, Math.max(v - e, 0)), p = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], q = [c[0] - d[0], c[1] - d[1], c[2] - d[2]], w: V = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], m = Math.hypot(...w) || 1; return [w[0] / m, w[1] / m, w[2] / m] }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [a / n, b / n] as const); s.quad(at(...c[0]), at(...c[1]), at(...c[2]), at(...c[3]), CLOTH, 8, undefined, c.map(q => nor(...q))) } }
  cloth([1.0, 2.2, 0], [1.0, 13.9, 0], [-3.1, 2.3, -1.7], 0.42); cloth([4.9, 1.5, 0], [1.1, 12.9, 0], [0.2, 1.9, -1.9], 0.5); return s
}
/** Lamps of the ships: along her length and up from the water, for side, fore and after ones. */
const LIGHTS = { box: [-0.293, 36, 0.467, 25, -0.323, 47], tanker: [-0.355, 26, 0.462, 22, -0.39, 37], cars: [0.37, 29, 0.47, 25, 0.33, 39.5] }
/** The same for the small boats: a red and a green one low on the bow, a white one ahead on the mast or the cabin, and how far off the middle the coloured ones are, as a share of her width. */
const SMALL = { yacht: [0.4, 1.75, 0.07, 9.2, 0.16], cruiser: [0.3, 2.3, 0.02, 5.6, 0.3], sports: [0.32, 1.25, -0.2, 2.5, 0.28], trawler: [0.12, 4.3, 0.05, 8.6, 0.28] }
/** A lamp of the player's own boats, at its place in the world. */ export interface Shining { x: number; y: number; z: number; size: number; colour: V }
const MOST = 24, LAMPS = 72
interface Part { kind: Kind | 'port' | 'starboard'; geo: THREE.InstancedBufferGeometry }
export class TrafficView {
  group = new THREE.Group(); /** The hulls without their lamps, for the mirror. */ hulls = new THREE.Group(); private trains: Trains; /** Near enough to be mirrored. */ near = false
  private parts: Part[] = []; private lamp: N = uniform(0); private time: N = uniform(0); private power: N = uniform(1); private thin: N = uniform(0.0005); private lampGeo = new THREE.InstancedBufferGeometry(); private streaks: THREE.Mesh; private zero = new THREE.Vector3(); private lampMesh: THREE.Mesh
  constructor(field: Field) {
    this.trains = field.trains!; this.group.add(this.hulls); const skin = this.skin(field), add = (kind: Part['kind'], s: Shape, flip = false) => { if (flip) { for (let i = 2; i < s.pos.length; i += 3) { s.pos[i] *= -1; s.nor[i] *= -1 } } const g = s.geometry(new THREE.InstancedBufferGeometry()) as THREE.InstancedBufferGeometry; for (const [k, n] of [['spot', 4], ['more', 4], ['dye', 2]] as const) { const a = new THREE.InstancedBufferAttribute(new Float32Array(MOST * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a) } g.instanceCount = 0; const m = new THREE.Mesh(g, skin); m.frustumCulled = false; this.hulls.add(m); this.parts.push({ kind, geo: g }) }
    for (const k of ['box', 'tanker', 'cars'] as const) add(k, hullOf(k)); for (const k of ['yacht', 'cruiser', 'sports', 'trawler'] as const) add(k, boat(k, true)); add('port', canvas()); add('starboard', canvas(), true)
    // Lamps, as on the beacons: never smaller than about a pixel and a half.
    const g = this.lampGeo, ball = new THREE.IcosahedronGeometry(1, 1); g.setAttribute('position', ball.attributes.position); for (const [k, n] of [['spot', 4], ['glow', 3]] as const) { const a = new THREE.InstancedBufferAttribute(new Float32Array(LAMPS * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a) } g.instanceCount = 0
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), spot: N = attribute('spot', 'vec4'), at = (modelWorldMatrix as N).mul(vec4(spot.xyz, 1)).xyz as N, away = at.sub(cameraPosition).length() as N; /* below 0: rides the drawn waves, as the small boats do */ const wide = spot.w.abs() as N, rise = select(spot.w.lessThan(0), field.height(spot.xz, 2, 2), float(0)) as N; m.positionNode = curved(spot.xyz.add(vec3(0, rise, 0)).add((attribute('position', 'vec3') as N).mul(max(wide.mul(0.1), away.mul(this.thin).mul(wide.mul(1.1).add(1.7)))))); m.outputNode = vec4((varying(attribute('glow', 'vec3')) as N).mul(this.power), (varying(rainBetween(at.xz)) as N).mul(smoothstep(0, 0.75, dot(normalize(varying(attribute('position', 'vec3'))), normalize(cameraPosition.sub(positionWorld))))) as N) as N; const mesh = this.lampMesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6; this.group.add(mesh)
    this.streaks = makeStreaks(Array.from({ length: 24 }, () => ({ at: this.zero, colour: [0, 0, 0] as V, beat: [1, 1, 3, 0] })), field, this.time, this.power); this.group.add(this.streaks)
  }
  /** Paint, glass and windows. Small boats ride the drawn waves; ships only the tide. */
  private skin(field: Field) {
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), p0: N = attribute('position', 'vec3'), n0: N = attribute('normal', 'vec3'), feel: N = attribute('feel', 'vec3'), spot: N = attribute('spot', 'vec4'), more: N = attribute('more', 'vec4'), dye: N = attribute('dye', 'vec2'), here = spot.xz as N, small = step(more.x, 1.9).mul(step(spot.y, 0.5)) as N      // spot.y: 1 for a ship
    const c = cos(spot.w) as N, s = sin(spot.w) as N, tilt = field.slope(here, 2.5, 2).mul(spot.y.oneMinus()).mul(0.7) as N, lean = more.y.add(tilt.y.mul(c).sub(tilt.x.mul(s))) as N, pitch = more.z.add(tilt.x.mul(c).add(tilt.y.mul(s))) as N; void small
    // Lean over about her length, then pitch, then turn to her heading.
    const spin = (v: N): N => { const a = vec3(v.x, v.y.mul(cos(lean)).add(v.z.mul(sin(lean))), v.z.mul(cos(lean)).sub(v.y.mul(sin(lean)))) as N, b = vec3(a.x.sub(a.y.mul(pitch)), a.y.add(a.x.mul(pitch)), a.z) as N; return vec3(b.x.mul(c).sub(b.z.mul(s)), b.y, b.x.mul(s).add(b.z.mul(c))) }
    const lift = U.tide.add(select(spot.y.lessThan(0.5), field.height(here, 2, 2), float(0))) as N, placed = spin(p0.mul(more.x)).add(vec3(here.x, lift, here.y)) as N, away = (modelWorldMatrix as N).mul(vec4(placed, 1)).xyz.sub(cameraPosition).length() as N, nor = normalize(spin(n0)) as N, local = placed.add(nor.mul(step(0.0001, feel.y).mul(max(away.mul(this.thin).mul(0.7).sub(feel.y), 0)))) as N, h = trueHeight(local) as N
    m.positionNode = curved(local); m.vertexNode = behindWater(local)
    const paint0: N = attribute('paint', 'vec3'), col = varying(select(paint0.x.lessThan(-1.5), loose(dye.y), select(paint0.x.lessThan(-0.5), loose(dye.x), paint0))) as N, f = varying(feel) as N, own = varying(p0) as N, uv = varying(attribute('uv', 'vec2')) as N, is = (k: number): N => step(f.x.sub(k).abs(), 0.1), view = normalize(positionWorld.sub(cameraPosition)) as N, nn = normalize(varying(nor) as N) as N, face = select(dot(view, nn).greaterThan(0), nn.negate(), nn) as N, big = varying(spot.y) as N
    const fw = fwidth(uv.x) as N, rib = sin(uv.x.mul(2 * Math.PI / 0.28)).mul(smoothstep(0.1, 0.03, fw)).mul(is(4)) as N, rust = mx_noise_float(own.mul(vec3(0.16, 0.05, 0.16))).mul(0.5).add(0.5).mul(big) as N, streak = smoothstep(0.55, 0.9, mx_noise_float(own.mul(vec3(0.5, 0.05, 0.5)).add(7)).mul(0.5).add(0.5)).mul(big) as N, paint = mix(col.mul(rust.mul(0.22).add(0.86)).mul(rib.mul(0.18).add(1)), vec3(0.13, 0.05, 0.025), streak.mul(0.35).mul(is(4).oneMinus())) as N
    const gloss = max(is(1).mul(0.35), is(5)) as N, r = reflect(view, face) as N, F = float(0.04).add(float(0.96).mul(float(1).sub(dot(view, face).abs()).pow(5))).mul(gloss) as N, sky0 = skyNow(normalize(vec3(r.x, r.y.abs().max(0.02), r.z)), float(3)) as N, through = is(8).mul(sunHere).mul(dot(face, U.sun).negate().max(0)).mul(col).mul(0.3 / Math.PI) as N      // the sun shines through sailcloth
    const lit = litBy(paint, face, float(1)).add(through).mul(F.oneMinus()).add(sky0.mul(F)) as N, room = step(0.45, fract(sin(floor(own.y.mul(0.33)).mul(12.9).add(floor(own.z.div(2.2)).mul(78.2)).add(floor(own.x.div(2.2)).mul(37.7))).mul(43758.5))) as N
    m.outputNode = finish(h, U.tide)(lit.add((vec3(1, 0.8, 0.52) as N).mul(this.lamp).mul(is(5)).mul(mix(float(0.12), room.mul(0.55), big)))) as N; return m
  }
  place(list: Craft[], trains: Train[], planes: Plane[], x: number, y: number, z: number, ox: number, oz: number, time: number, fov: number, tall: number, exposure: number, level: number, base: number, cover: number, on: boolean, mine: Shining[], lit: number) {
    this.group.visible = on || lit > 0; this.trains.set(trains, x, z, on); this.near = false; if (!on && !lit) return
    const dark = (U.gain.value as number) > 1.5; this.group.position.set(x - ox, 0, z - oz); this.time.value = time % 5000; this.lamp.value = dark ? 1.1 / exposure : 0; this.power.value = 1.8 / exposure; this.thin.value = Math.tan(fov * Math.PI / 360) / tall * 1.4; const count = new Map<string, number>()
    const spots = this.lampGeo.getAttribute('spot') as THREE.InstancedBufferAttribute, glows = this.lampGeo.getAttribute('glow') as THREE.InstancedBufferAttribute; let n = 0, w = 0; const ss = this.streaks.geometry.getAttribute('spot') as THREE.InstancedBufferAttribute, sg = this.streaks.geometry.getAttribute('glow') as THREE.InstancedBufferAttribute
    const shine = (px: number, py: number, pz: number, size: number, r: number, g: number, b: number, wet = true, soft = 1) => { if (n < LAMPS) { spots.setXYZW(n, px, py, pz, size); glows.setXYZ(n++, r, g, b) } if (wet && w < 24) { ss.setXYZ(w, px, py, pz); sg.setXYZ(w++, r * soft, g * soft, b * soft) } }
    const put = (k: string, c: Craft, dx: number, dz: number) => { const p = this.parts.find(q => q.kind === k)!, i = count.get(k) ?? 0; if (i >= MOST) return; count.set(k, i + 1); const big = c.long > 60, full = k === 'port' || k === 'starboard' ? 11 : { box: 215, tanker: 183, cars: 200, yacht: 11, cruiser: 13, sports: 7.5, trawler: 16 }[c.kind], [a, b, d] = ['spot', 'more', 'dye'].map(q => p.geo.getAttribute(q) as THREE.InstancedBufferAttribute), pick = (l: V[], t: number) => l[Math.floor(t * 0.9999 * l.length)]
      const planing = c.kind === 'sports' || c.kind === 'cruiser' ? Math.min(c.speed / 10, 1) * 0.06 : 0; a.setXYZW(i, dx, +big, dz, c.aim); b.setXYZW(i, c.long / full, -c.heel, planing, c.tone); const side = pick(big ? [[0.02, 0.05, 0.16], [0.03, 0.03, 0.035], [0.17, 0.025, 0.02], [0.02, 0.1, 0.1], [0.3, 0.3, 0.3]] : c.kind === 'trawler' ? [[0.03, 0.14, 0.3], [0.55, 0.55, 0.52], [0.02, 0.2, 0.17]] : [[0.02, 0.05, 0.2], [0.25, 0.02, 0.02], [0.03, 0.03, 0.035], [0.05, 0.2, 0.3], [0.62, 0.62, 0.6]], c.tone), cloth = pick([[0.02, 0.07, 0.28], [0.03, 0.05, 0.1], [0.22, 0.02, 0.03], [0.02, 0.12, 0.08], [0.45, 0.4, 0.3]], c.tone * 7 % 1); d.setXY(i, tight(...side), tight(...cloth)) }
    for (let i = 0; i < lit; i++) { const l = mine[i]; shine(l.x - x, l.y, l.z - z, l.size, l.colour[0], l.colour[1], l.colour[2], true, 0.07) }        // seen from so close, their glitter on the water would outshine the lamps
    if (on) for (const c of list) {
      const dx = c.x - x, dz = c.z - z, far = Math.hypot(dx, dz); if (far > (c.long > 60 ? 45000 : 9000)) continue; if (far < 700) this.near = true; put(c.kind, c, dx, dz); if (c.sail) put(c.sail > 0 ? 'port' : 'starboard', c, dx, dz)
      if (!dark) continue; const co = Math.cos(c.aim), si = Math.sin(c.aim), big = c.long > 60, at = (f: number, up: number, s: number): V => [dx + co * f * c.long - si * s, level + up, dz + si * f * c.long + co * s], top = c.kind === 'yacht' ? 14.5 : c.kind === 'trawler' ? 9.5 : c.kind === 'cruiser' ? 6.2 : 3
      if (c.anchored) { shine(...at(0.05, top, 0), big ? 1 : -1, 1, 0.95, 0.8); continue }
      // Which lamps can be seen from here: red to port, green to starboard, white ahead, white astern (the rules every vessel follows at night).
      const bear = Math.atan2(-(dz * co - dx * si), -(dx * co + dz * si)), a = Math.abs(bear) * 57.3, side = Math.sign(bear) || 1, [fs, us, ff, uf, fa, ua] = big ? LIGHTS[c.kind as 'box'] : SMALL[c.kind as 'yacht'], size = big ? 1 : -0.6, soft = Math.min(Math.max(far / 500, 0.06), 1)        // close by, the glitter on the water must not outshine the lamp
      if (a < 112.5) { shine(...at(fs, us, side * c.beam * (big ? 0.505 : fa)), size, ...(side > 0 ? [0.03, 0.75, 0.25] : [1, 0.04, 0.03]) as V, true, soft); if (!c.sail) { shine(...at(ff, uf, 0), size * 1.2, 1, 0.95, 0.85, true, soft); if (big) shine(...at(fa, ua, 0), 1.2, 1, 0.95, 0.85) } } else shine(...at(-0.49, big ? 12 : 1.6, 0), size, 1, 0.95, 0.85, true, soft)
      if (c.kind === 'trawler') shine(...at(-0.1, 5, 0), -2, 1, 0.92, 0.75, true, soft)
    }
    if (on) for (const p of planes) {
      const dx = p.x - x, dz = p.z - z; if (p.y > base && cover > 0.6 && y < base) continue; const ahead = -(dx * p.vx + dz * p.vz) / Math.hypot(dx, dz), t = (time + p.beat * 10) % 1.2, side = -(dz * p.vx - dx * p.vz) > 0; if (p.y < 3300 && ahead > 0.2) shine(dx, p.y, dz, dark ? 0.8 + ahead ** 4 * 1.1 : 0.5 + ahead ** 6 * 0.8, 1, 0.97, 0.88, false)
      if (dark) { if (ahead < 0.6) shine(dx, p.y, dz, 0.4, ...(side ? [0.03, 0.75, 0.25] : [1, 0.04, 0.03]) as V, false); if (t < 0.09) shine(dx, p.y - 2, dz, 0.8, 1, 0.05, 0.03, false); if ((t > 0.5 && t < 0.55) || (t > 0.64 && t < 0.69)) shine(dx - p.vz * 17, p.y, dz + p.vx * 17, 1, 1, 1, 1, false) }
    }
    for (const p of this.parts) { p.geo.instanceCount = count.get(p.kind) ?? 0; for (const k of ['spot', 'more', 'dye']) p.geo.getAttribute(k).needsUpdate = true }
    this.lampGeo.instanceCount = n; this.lampMesh.visible = n > 0; spots.needsUpdate = glows.needsUpdate = true; (this.streaks.geometry as THREE.InstancedBufferGeometry).instanceCount = w; this.streaks.visible = dark && w > 0 && !!U.water.value && !U.under.value; ss.needsUpdate = sg.needsUpdate = true
  }
}
