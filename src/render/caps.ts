// White horses. Where a crest is squeezed too sharp it breaks, and leaves foam that thins away over some seconds. A square of water round the eye remembers its foam; beyond it the share of white is worked out from the waves alone.
// The foam lies on the water itself, so it rides up and down and to and fro with each wave, and the crest that made it runs on and leaves it behind.
import * as THREE from 'three/webgpu'
import { Fn, storage, instanceIndex, uniform, float, int, uint, vec2, vec4, uvec2, ivec2, textureLoad, storageTexture, select, min, max, mix, smoothstep, floor, fract, exp, step, texture } from 'three/tsl'
import { breaksAt, BREAKING } from '../sim/whitecaps.ts'
import type { Field } from './field.ts'
type N = any
const M = 768, DX = 0.4, HF = 1 / 30
export class Caps {
  /** On or off, and how sharply the surface is squeezed where it breaks. */ on: N = uniform(1); limit: N = uniform(9)
  private tex: N; private base: N = uniform(new THREE.Vector2()); private old: N = uniform(new THREE.Vector2(1e7, 1e7)); private lead: N = uniform(new THREE.Vector2()); private life: N = uniform(5); private stepNode: N; private owed = 0; private r: THREE.WebGPURenderer; private f: Field; private was = { i: 1e7, j: 1e7 }
  /** How much sooner a crest breaks where the waves are a little lower than at the middle of things: the wind, not their height, says how much of the sea is white. Without this, waves an eighth lower inshore had next to no white on them. Behind land and in a wake they really are smooth, and stay so. */
  static ease = (cm: N): N => cm.clamp(0.62, 1.4)
  constructor(r: THREE.WebGPURenderer, f: Field) {
    this.r = r; this.f = f; const cells = M * M, id: N = instanceIndex, ci = id.mod(uint(M)).toInt() as N, cj = id.div(uint(M)).toInt() as N, S: N = storage(new THREE.StorageBufferAttribute(new Float32Array(cells * 2), 2), 'vec2')
    const t: N = this.tex = new THREE.StorageTexture(M, M); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.NoColorSpace
    this.stepNode = Fn(() => {
      const m = (c: N, o: N): N => { const q = float(c).sub(o) as N; return q.sub(floor(q.div(M)).mul(M)) }, w = vec2(m(ci, this.base.x), m(cj, this.base.y)).toVar() as N, p = this.lead.add(w.mul(DX)).toVar() as N, seen = this.base.add(w).sub(this.old) as N, known = step(0, min(seen.x, seen.y)).mul(step(max(seen.x, seen.y), M - 1)) as N
      const cm = f.calm(p).toVar() as N; let s: N = float(0); for (let c = 0; c < 2; c++) { const v = f.two((uv: N) => f.w.slope(c, uv).level(f.lod(DX, c)), p, c) as N; s = s.sub(v.z.add(v.w)) }
      const squeeze = s.mul(cm).toVar() as N
      // No two crests alike: patches some tens of metres across break sooner or later than the rest, tear along their length, and leave foam that lasts longer or shorter, thick or thin (invented; the share over a wide area stays near the measured one).
      const at = this.base.add(w).mul(DX).toVar() as N, rag = (m: number, o: number): N => (texture(f.gusts, at.div(m).add(o)) as N).level(0).r.clamp(-1, 1), big = rag(311, 0.2).toVar() as N, mid = rag(67, 0.6).toVar() as N, limit = this.limit.mul(Caps.ease(cm)).mul(big.mul(0.22).add(mid.mul(0.2)).add(1.0)).toVar() as N, kind = big.mul(-0.45).add(mid.mul(0.75)).add(0.5).clamp(0, 1).toVar() as N
      const now = smoothstep(limit, limit.mul(1.22).add(0.02), squeeze).toVar() as N, a = S.element(id).mul(known).toVar() as N
      const fresh = max(a.x.mul(Math.exp(-HF / 0.8)), now).toVar() as N, left = max(a.y.sub(HF * 0.012), 0).mul(exp(float(-HF).div(this.life.mul(kind.mul(1.5).add(0.35))))).add(fresh.mul(HF * 2)).min(1).toVar() as N
      S.element(id).assign(vec2(fresh, left)); (storageTexture as N)(t, uvec2(ci, cj), vec4(fresh, left, kind, 1)).toWriteOnly().toStack()
    })().compute(cells); void int; void mix; void select
  }
  /** Foam at a place in metres from the eye. x: breaking now, y: left behind, z: 0 thin and open to 1 thick. */
  read = (p: N): N => (Fn(() => {
    const c = p.sub(this.lead).div(DX) as N, i = floor(c).toVar() as N, q = fract(c) as N, edge = min(min(c.x, c.y), min(float(M - 2).sub(c.x), float(M - 2).sub(c.y))) as N
    const g = (x: number, y: number): N => { const a = i.add(this.base).add(vec2(x, y)) as N; return (textureLoad(this.tex, ivec2(a.sub(floor(a.div(M)).mul(M)))) as N).xyz }
    return mix(mix(g(0, 0), g(1, 0), q.x), mix(g(0, 1), g(1, 1), q.x), q.y).mul(smoothstep(2, 60, edge)) as N
  }) as N)()
  /** How far the remembered square stands in for the rest: 1 near the eye, 0 beyond. */
  near = (p: N, foot: N): N => { const c = p.sub(this.lead).div(DX) as N; return smoothstep(2, 60, min(min(c.x, c.y), min(float(M - 2).sub(c.x), float(M - 2).sub(c.y)))).mul(smoothstep(1.1, 0.5, foot)) as N }
  /** Share of white water far off: how likely it is that waves too small to see here, on top of the ones that show, bring the surface to breaking. */
  far = (squeeze: N, spread: N, cm: N): N => (float(1) as N).div(exp(this.limit.mul(Caps.ease(cm)).sub(squeeze).div(spread.max(0.004)).mul(1.7).clamp(-20, 20)).add(1)).div(BREAKING * 1.6).min(1)
  /** Wind the waves have felt, m/s, and the spread of their slopes. */
  set(wind: number, spread: number) { this.limit.value = wind < 3 ? 9 : breaksAt(wind, spread); this.life.value = 2.7 + Math.min(wind, 30) * 0.19 }
  place(x: number, z: number) {
    const u = x - this.f.drift.x, v = z - this.f.drift.z, i = Math.round(u / DX / 8) * 8 - M / 2, j = Math.round(v / DX / 8) * 8 - M / 2; this.lead.value.set(i * DX - u, j * DX - v); this.base.value.set(i, j)
  }
  run(dt: number) { this.owed += dt; if (this.owed < HF - 1e-4) return; this.owed = Math.min(this.owed - HF, HF); const b = this.base.value as THREE.Vector2; this.old.value.set(this.was.i, this.was.j); this.r.compute(this.stepNode); this.was = { i: b.x, j: b.y } }
}
