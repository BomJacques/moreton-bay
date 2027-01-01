// The water close to the eye, really flowing: shallow-water equations on a square of points that slides with the eye.
// Waves come in from the big wave patches where it is deep. Over the shallows they are on their own: they slow, steepen, break, run up the sand and pour back, and pile up around anything solid.
// Left out: differences between top and bottom water, and the different speeds of short waves. Both matter little in water shallower than about 2.5 m, and deeper water is held to the wave patches.
import * as THREE from 'three/webgpu'
import { Fn, If, storage, instanceIndex, uniform, uniformArray, float, int, uint, vec2, vec4, uvec2, ivec2, texture, textureLoad, storageTexture, select, min, max, abs, sqrt, mix, smoothstep, clamp, floor, fract, log2, step, Loop } from 'three/tsl'
import { HALF, CELL, N as CELLS, type Patch } from '../sim/terrain.ts'
import { U } from './shared.ts'
import type { Field } from './field.ts'
type N = any
export interface Solid { x: number; z: number; size: number; top: number; long?: number; turn?: number }     // rock: size across; hull: long by size, turned
export const ROOM = 192
/** Around wrecks and piles in deep water the simulation pretends to be this deep, so its waves travel at the speed of the bay's 3 second chop. True depth is kept for everything seen. */
const DEEP = 2.4
export class Close {
  static N = 1024; static DX = 0.25
  tex: N; private f: Field; private r: THREE.WebGPURenderer
  private base: N = uniform(new THREE.Vector2()); private old: N = uniform(new THREE.Vector2(1e7, 1e7)); private corner: N = uniform(new THREE.Vector2()); private off: N = uniform(new THREE.Vector2())
  /** Mean way the waves go, the tide's current here, and the step in seconds. */
  way: N = uniform(new THREE.Vector2(1, 0)); stream: N = uniform(new THREE.Vector2()); on: N = uniform(1)
  private solidA: N = uniformArray(Array.from({ length: ROOM }, () => new THREE.Vector4())); private solidB: N = uniformArray(Array.from({ length: ROOM }, () => new THREE.Vector4())); private solids: N = uniform(0, 'int')
  private move1: N; private flow: N[]; private owed = 0; private level = 1e9; private at = { i: 1e7, j: 1e7 }; private list: Solid[] = []
  constructor(r: THREE.WebGPURenderer, f: Field, land: THREE.DataTexture, fine?: Patch) {
    this.r = r; this.f = f; const M = Close.N, DX = Close.DX, H = 1 / 60, G = 9.81, cells = M * M
    const t: N = this.tex = new THREE.StorageArrayTexture(M, M, 2); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.colorSpace = THREE.NoColorSpace; t.mipmapsAutoUpdate = true
    const buf = () => storage(new THREE.StorageBufferAttribute(new Float32Array(cells * 4), 4), 'vec4') as N
    const A = buf(), B = buf(), bed: N = buf()       // A, B: depth, speed over the east and south faces, froth. bed: height, 1 near something solid, height without solid things
    const id: N = instanceIndex, ci = id.mod(uint(M)).toInt() as N, cj = id.div(uint(M)).toInt() as N
    const wrap = (a: N): N => a.add(M).mod(int(M)), at = (di: number, dj: number): N => wrap(cj.add(dj)).mul(M).add(wrap(ci.add(di)))
    const world = (): N => { const b = this.base; const m = (c: N, o: N): N => { const q = float(c).sub(o) as N; return q.sub(floor(q.div(M)).mul(M)) }; return vec2(m(ci, b.x), m(cj, b.y)) }     // place in the window, in cells
    const place = (w: N): N => this.corner.add(w.add(0.5).mul(DX))                                      // metres from the eye
    const edge = (w: N): N => { const e = min(min(w.x, w.y), min(float(M).sub(w.x), float(M).sub(w.y))) as N; return smoothstep(M * 0.1, M * 0.03, e) }
    // Bed: the same smooth join of the survey points as the land that is drawn, with rocks and hulls on top.
    const cubic = (u: N): N => vec4(u.mul(u.mul(float(2).sub(u)).sub(1)), u.mul(u).mul(u.mul(3).sub(5)).add(2), u.mul(u.mul(float(4).sub(u.mul(3))).add(1)), u.mul(u).mul(u.sub(1))).mul(0.5)
    this.move1 = Fn(() => {
      const w = world().toVar(), p = place(w).toVar(), g = p.add(f.eye).add(HALF).div(CELL).toVar(), k = floor(g).toVar(), q = (fract(g) as N).toVar(), cx = cubic(q.x).toVar(), cz = cubic(q.y).toVar(); let h: N = float(0)
      for (let j = 0; j < 4; j++) { let row: N = float(0); for (let i = 0; i < 4; i++) row = row.add((textureLoad(land, ivec2(k.add(vec2(i - 1, j - 1)).clamp(0, CELLS - 1))) as N).r.mul(cx.element(i))); h = h.add(row.mul(cz.element(j))) }
      // Along the Redcliffe peninsula the finer survey, so that waves meet the beaches and walls that are drawn.
      if (fine) {
        const [x0, z0, x1, z1, nx, nz] = fine.box, ground = new THREE.DataTexture(Uint16Array.from(fine.heights, v => THREE.DataUtils.toHalfFloat(v / 100 - 100)), nx, nz, THREE.RedFormat, THREE.HalfFloatType); ground.unpackAlignment = 1; ground.needsUpdate = true
        h = h.toVar(); const u = p.add(f.eye).sub(vec2(x0, z0)).div(vec2(x1 - x0, z1 - z0)).mul(vec2(nx - 1, nz - 1)).toVar() as N
        If(u.x.greaterThan(0).and(u.y.greaterThan(0)).and(u.x.lessThan(nx - 1)).and(u.y.lessThan(nz - 1)), () => { const i = floor(u) as N, t = u.sub(i) as N, get = (x: number, y: number): N => (textureLoad(ground, ivec2(i.add(vec2(x, y)))) as N).r; h.assign(mix(mix(get(0, 0), get(1, 0), t.x), mix(get(0, 1), get(1, 1), t.x), t.y)) })
      }
      const b = h.toVar(), near = float(0).toVar()
      Loop(this.solids, ({ i }: N) => {
        const a = this.solidA.element(i), c = this.solidB.element(i), d = p.sub(a.xy).toVar(), l = vec2(d.x.mul(c.x).add(d.y.mul(c.y)), d.y.mul(c.x).sub(d.x.mul(c.y))), r2 = l.length().div(a.z.mul(0.44))
        const dome = a.w.sub(a.z.mul(0.36).mul(float(1).sub(sqrt(max(float(1).sub(r2.mul(r2)), 0))))), nose = max(abs(l.x).div(c.z.max(0.1).mul(0.5)), 0), wide = a.z.mul(0.5).mul(float(1).sub(nose.pow(4).mul(0.6)))
        const hull = c.z.greaterThan(0.1), inside = select(hull, nose.lessThan(1).and(abs(l.y).lessThan(wide)), r2.lessThan(1)); b.assign(select(inside, max(b, select(hull, a.w, dome)), b))
        const far = max(l.length().sub(max(a.z, c.z).mul(0.5)), 0); near.assign(max(near, smoothstep(9, 3, far).mul(step(-0.7, a.w.sub(U.tide)))))
      })
      bed.element(id).assign(vec4(max(b, U.tide.sub(DEEP)), near, h, b))
      b.assign(max(b, U.tide.sub(DEEP))); const I = this.base.add(w), o = I.sub(this.old), known = min(o.x, o.y).greaterThanEqual(0).and(max(o.x, o.y).lessThan(M))
      If(known.not(), () => { A.element(id).assign(vec4(max(U.tide.add(this.incoming(p)).sub(b), 0), 0, 0, 0)) })
    })().compute(cells)
    const weight = (p: N): N => f.wake ? (Fn(() => { const h = float(0).toVar(); If(p.sub(f.wake!.at).length().lessThan(9), () => { h.assign(f.wake!.headAt(p)) }); return h }) as N)() : float(0)     // a hull presses on the water
    const hold = (w: N, b: N): N => max(edge(w), smoothstep(1.5, 2.7, U.tide.sub(b.w)).mul(b.y.oneMinus()))      // 1 where the big waves are in charge
    const push = Fn(() => {
      const a = A.element(id).toVar(), E = A.element(at(1, 0)).toVar(), S = A.element(at(0, 1)).toVar(), Wt = A.element(at(-1, 0)).toVar(), No = A.element(at(0, -1)).toVar(), b = bed.element(id).toVar(), bE = bed.element(at(1, 0)).x, bS = bed.element(at(0, 1)).x
      const y = a.x.add(b.x).toVar(), yE = E.x.add(bE).toVar(), yS = S.x.add(bS).toVar(), w = world().toVar(), k = hold(w, b).toVar(), h0 = weight(place(w)).toVar(), hE = weight(place(w.add(vec2(1, 0)))).sub(h0).toVar(), hS = weight(place(w.add(vec2(0, 1)))).sub(h0).toVar()
      const run = (u: N, dep: N, fall: N, U1: N, V1: N, dx: N, dz: N): N => { const s = sqrt(U1.mul(U1).add(V1.mul(V1))), n2 = float(0.0006); const v = u.sub(fall.mul(G / DX).add(U1.mul(dx).add(V1.mul(dz)).div(DX)).mul(H)).div(s.mul(n2).mul(G * H).div(dep.max(0.02).pow(4 / 3)).add(1)); return select(dep.greaterThan(0.015), clamp(v, -7, 7), float(0)) }
      const SE = A.element(at(1, -1)), SW = A.element(at(-1, 1)), V1 = a.z.add(E.z).add(No.z).add(SE.z).mul(0.25), U2 = a.y.add(S.y).add(Wt.y).add(SW.y).mul(0.25)
      const depE = max(y, yE).sub(max(b.x, bE)), depS = max(y, yS).sub(max(b.x, bS))
      let u: N = run(a.y, depE, yE.sub(y).add(hE), a.y, V1, select(a.y.greaterThan(0), a.y.sub(Wt.y), E.y.sub(a.y)), select(V1.greaterThan(0), a.y.sub(No.y), S.y.sub(a.y))), v: N = run(a.z, depS, yS.sub(y).add(hS), U2, a.z, select(U2.greaterThan(0), a.z.sub(Wt.z), E.z.sub(a.z)), select(a.z.greaterThan(0), a.z.sub(No.z), S.z.sub(a.z)))
      // A falling front is churned: the turbulence rubs out differences in speed there. Without it the front stood as sharp as one cell and showed the grid as saw teeth. How strong is estimated.
      const churn = smoothstep(0.35, 1.4, max(a.y.sub(Wt.y).add(a.z.sub(No.z)).div(-DX), 0)).mul(0.16).mul(step(0.05, a.x)).toVar() as N; u = u.add(E.y.add(Wt.y).add(S.y).add(No.y).sub(a.y.mul(4)).mul(churn).mul(step(0.015, depE))); v = v.add(E.z.add(Wt.z).add(S.z).add(No.z).sub(a.z.mul(4)).mul(churn).mul(step(0.015, depS)))
      u = u.toVar(); v = v.toVar()
      If(k.greaterThan(0.001), () => { const d = max(U.tide.sub(b.x), 0.3), want = this.way.mul(this.incoming(place(w))).mul(sqrt(float(G).div(d))).add(this.stream) as N; u.assign(mix(u, want.x, k.mul(0.35))); v.assign(mix(v, want.y, k.mul(0.35))) })
      // Froth is carried along, fades in seconds, and is made where the front of a wave falls over: water rushing together under a steep face.
      const back = vec2(ci, cj).sub(vec2(a.y.add(Wt.y), a.z.add(No.z)).mul(0.5 * H / DX)) as N, k0 = floor(back) as N, q = fract(back) as N, get = (i: number, j: number): N => A.element(wrap(k0.y.toInt().add(j)).mul(M).add(wrap(k0.x.toInt().add(i)))).w
      const old: N = mix(mix(get(0, 0), get(1, 0), q.x), mix(get(0, 1), get(1, 1), q.x), q.y), pinch = max(a.y.sub(Wt.y).add(a.z.sub(No.z)).div(-DX), 0) as N, steep = vec2(yE.sub(Wt.x.add(bed.element(at(-1, 0)).x)), yS.sub(No.x.add(bed.element(at(0, -1)).x))).length().div(2 * DX)
      const rough = smoothstep(0.35, 0.9, f.w.height) as N, made = smoothstep((mix as any)(1.1, 0.55, rough), (mix as any)(3.2, 1.7, rough), pinch).mul(smoothstep((mix as any)(0.1, 0.06, rough), (mix as any)(0.3, 0.2, rough), steep))       // a hard wind pushes them over sooner: judged by eye against Redcliffe in 20 to 25 knots
       .mul(smoothstep(0.02, 0.07, a.x))
      const froth = (old as N).mul(select(old.greaterThan(0.35), float(1 - H * 0.42), float(1 - H * 0.16))).add(made.mul(H * 9)).min(1).mul(step(0.004, a.x))
      B.element(id).assign(vec4(a.x, u, v, froth))
    })().compute(cells)
    const keep = Fn(() => {
      const a = B.element(id).toVar(), E = B.element(at(1, 0)).toVar(), S = B.element(at(0, 1)).toVar(), Wt = B.element(at(-1, 0)).toVar(), No = B.element(at(0, -1)).toVar(), b = bed.element(id).toVar(), bE = bed.element(at(1, 0)).x, bS = bed.element(at(0, 1)).x, bW = bed.element(at(-1, 0)).x, bN = bed.element(at(0, -1)).x
      const y = a.x.add(b.x).toVar(), over = (v: N, y0: N, y1: N, b0: N, b1: N, h0: N, h1: N): N => v.mul(max(select(v.greaterThan(0), min(y0.sub(max(b0, b1)), h0), min(y1.sub(max(b0, b1)), h1)), 0))
      const net = over(a.y, y, E.x.add(bE), b.x, bE, a.x, E.x).sub(over(Wt.y, Wt.x.add(bW), y, bW, b.x, Wt.x, a.x)).add(over(a.z, y, S.x.add(bS), b.x, bS, a.x, S.x)).sub(over(No.z, No.x.add(bN), y, bN, b.x, No.x, a.x))
      const w = world().toVar(), k = hold(w, b).toVar(), h = max(a.x.sub(net.mul(H / DX)).sub(step(0.02, b.z.sub(U.tide)).mul(0.004 * H)), 0).toVar()      // thin sheets sink into dry sand, about 4 mm a second (estimated)
      If(k.greaterThan(0.001), () => { h.assign(mix(h, max(U.tide.add(this.incoming(place(w))).sub(weight(place(w))).sub(b.x), 0), k.mul(0.35))) })
      A.element(id).assign(vec4(h, a.y, a.z, a.w))
    })().compute(cells)
    const show = Fn(() => {
      const a = A.element(id).toVar(), b = bed.element(id).toVar(), w = world(), dry = (c: N): N => min(c.z.sub(0.04), (U.tide as N).add(1.2)) as N, top = (q: N, c: N): N => select(q.x.greaterThan(0.006), q.x.add(c.x), select(c.x.greaterThan(c.z.add(0.02)), max(U.tide, dry(c)), dry(c))), own = top(a, b).toVar(), side = float(0).toVar(), wet = float(0).toVar()
      // Dry ground and solid things beside water: the water's level is carried on underneath them, so that the edge falls where the two surfaces cross and not in steps of a cell.
      If(a.x.lessThanEqual(0.006).and(b.z.lessThan(U.tide.add(0.8))), () => { for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (i * i + j * j && i * i + j * j < 5 && i * i + j * j !== 2 || Math.abs(i * j) === 1) { const o = at(i, j), q = A.element(o).toVar(), k = step(0.006, q.x).mul(1 / (i * i + j * j) ** 1.5); side.addAssign(q.x.add(bed.element(o).x).mul(k)); wet.addAssign(k) } })
      const over = side.div(wet.max(1e-4)), y = mix(own, select(b.x.greaterThan(b.z.add(0.02)), over, min(over, b.z.add(0.02))), smoothstep(0, 0.15, wet)).toVar(), n = (i: number, j: number): N => { const o = at(i, j), q = A.element(o); return select(q.x.greaterThan(0.006), q.x.add(bed.element(o).x), y) }
      const e = min(min(w.x, w.y), min(float(M).sub(w.x), float(M).sub(w.y))) as N, mine = max(float(1).sub(smoothstep(1.5, 2.7, U.tide.sub(b.w))), b.y).mul(smoothstep(M * 0.08, M * 0.2, e))
      // Drawn a little rounder than it is worked out, where it is steep: a front one cell wide cannot be drawn without steps.
      const ring = n(1, 0).add(n(-1, 0)).add(n(0, 1)).add(n(0, -1)).mul(2).add(n(1, 1)).add(n(-1, 1)).add(n(1, -1)).add(n(-1, -1)).add(y.mul(4)).div(16) as N, bent = smoothstep(0.02, 0.07, ring.sub(y).abs()).mul(step(0.05, a.x)) as N, drawn = mix(y, ring, bent) as N
      const slope = vec2(n(1, 0).sub(n(-1, 0)), n(0, 1).sub(n(0, -1))).div(2 * DX).clamp(-1.2, 1.2)
      const put = (value: N, layer: number) => { const s: N = (storageTexture as N)(this.tex, uvec2(ci, cj), value); s.depthNode = uint(layer); s.toWriteOnly().toStack() }
      put(vec4(drawn.add(weight(place(w))).sub(U.tide), a.w, mine, max(drawn.sub(b.z), 0)), 0); put(vec4(select(a.x.greaterThan(0.006), slope, vec2(0)), a.y, a.z), 1)
    })().compute(cells)
    this.flow = [push, keep]; this.last = show
  }
  private last: N
  /** Height of the big waves here, seen as the long ones only. */
  private incoming = (p: N): N => this.f.far(p)
  /** height against the tide, froth, how much this water is in charge, depth. */
  read = (p: N, size: N): N => (texture(this.tex, p.add(this.off).div(Close.N * Close.DX)) as N).depth(0).level(max(log2(float(size).div(Close.DX)), 0)).mul(vec4(1, 1, this.on.mul(this.inside(p)), 1))
  slope = (p: N, size: N): N => (texture(this.tex, p.add(this.off).div(Close.N * Close.DX)) as N).depth(1).level(max(log2(float(size).div(Close.DX)), 0))
  private inside = (p: N): N => { const q = p.sub(this.corner).div(Close.N * Close.DX); return step(0.02, min(min(q.x, q.y), min(q.x.oneMinus(), q.y.oneMinus()))) }
  /** Slides the window with the eye in steps of 8 m. Solid things are asked for only when it moves. */
  place(x: number, z: number, solids: (x: number, z: number, reach: number) => Solid[], fresh = false) {
    // A jump of the clock moves the tide in one go: water left at its old level would run in from the edge as a straight step.
    const level = U.tide.value as number; if (Math.abs(level - this.level) > 0.02) fresh = true; this.level = level
    const M = Close.N, D = Close.DX, S = 32, i = Math.round(x / D / S) * S - M / 2, j = Math.round(z / D / S) * S - M / 2, L = M * D, m = (v: number) => v - Math.floor(v / L) * L
    this.corner.value.set(i * D - x, j * D - z); this.off.value.set(m(x), m(z)); if (i === this.at.i && j === this.at.j && !fresh) return
    this.old.value.set(fresh ? 1e7 : this.at.i, fresh ? 1e7 : this.at.j); this.base.value.set(i, j); this.at = { i, j }
    const list = this.list = solids(x, z, L / 2 + 6).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)).slice(0, ROOM); this.solids.value = list.length
    list.forEach((s, k) => { this.solidA.array[k].set(s.x - x, s.z - z, s.size, s.top); const t = s.turn ?? 0; this.solidB.array[k].set(Math.cos(t), Math.sin(t), s.long ?? 0, 0) }); this.r.compute(this.move1)
  }
  get count() { return this.list.length }
  run(dt: number) { this.owed = Math.min(this.owed + dt * 60, 3); const k = Math.floor(this.owed); if (!k) return; this.owed -= k; for (let i = 0; i < k; i++) this.r.compute(this.flow); this.r.compute(this.last) }
}
