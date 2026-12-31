// The four wave patches as textures. Compute shaders where there are any (a radix-4 FFT), otherwise the processor.
import * as THREE from 'three/webgpu'
import { Fn, storage, texture, instanceIndex, uniform, uniformArray, float, uint, storageTexture } from 'three/tsl'
import * as TSL from 'three/tsl'
import { BANDS, SMALL_BANDS, MIX, mixAt, G, SURFACE, type Band, type Sea } from '../sim/spectrum.ts'
import { makeSeeds, LEVELS, type Seeds } from '../sim/seeds.ts'
import { wavePatch } from '../sim/fft.ts'
type N = any
const { vec2, vec4, uvec2, cos, sin, sqrt, tanh, min, max, mix, select } = TSL as unknown as Record<string, (...a: N[]) => N>
export class Waves {
  n: number; bands: Band[]
  /** One layered texture: how the water is moved, one layer per patch, then its slopes. Graphics cards allow few separate textures at once. */
  tex: N
  move = (c: number, uv: N): N => (texture(this.tex, uv) as N).depth(c)
  slope = (c: number, uv: N): N => (texture(this.tex, uv) as N).depth(c + this.bands.length)
  /** Slope variance lost at each mip level: x and z, then the four patches. */
  lostX = uniformArray(Array.from({ length: LEVELS }, () => new THREE.Vector4())) as N
  lostZ = uniformArray(Array.from({ length: LEVELS }, () => new THREE.Vector4())) as N
  fine = uniform(new THREE.Vector2())
  /** How many times taller these waves may be drawn before they are steeper than water can stand: when the wind has just risen, the short waves of the old sea must not be blown up into spikes. */ room = uniform(6)
  height = uniform(0.4); /** Spread of their slopes. */ steep = 0.1
  /** Number of waves in `strong`, eight values each. */
  gpu: boolean
  private renderer: THREE.WebGPURenderer; private seeds: Float32Array; private seedAttr?: THREE.StorageBufferAttribute
  private time = uniform(0); private depth = uniform(12); private nodes: N[] = []; private half = new Uint16Array(0); private result?: N
  constructor(renderer: THREE.WebGPURenderer) {
    this.renderer = renderer; this.gpu = !!(renderer.backend as N).isWebGPUBackend
    this.bands = this.gpu ? BANDS : SMALL_BANDS; this.n = this.gpu ? 256 : 64; this.seeds = new Float32Array(this.bands.length * this.n * this.n * 4)
    const layers = this.bands.length * 2, t: N = this.tex = this.gpu ? new THREE.StorageArrayTexture(this.n, this.n, layers) : new THREE.DataArrayTexture(this.half = new Uint16Array(this.n * this.n * 4 * layers), this.n, this.n, layers)
    t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 16; t.colorSpace = THREE.NoColorSpace
    if (this.gpu) t.mipmapsAutoUpdate = true
    if (this.gpu) this.build()
  }
  setSea(sea: Sea, seed = 1) { this.take(makeSeeds(sea, this.bands, this.n, seed)) }
  /** Waves made elsewhere. The random numbers and speeds never change, so the sea grows and dies without a jump. */
  take(s: Seeds) {
    this.seeds.set(s.seeds); if (this.seedAttr) this.seedAttr.needsUpdate = true
    const l = s.lost, [fx, fz] = s.fine
    for (let i = 0; i < LEVELS; i++) for (let c = 0; c < 4; c++) { this.lostX.array[i].setComponent(c, l[(i * 4 + c) * 2]); this.lostZ.array[i].setComponent(c, l[(i * 4 + c) * 2 + 1]) }
    this.fine.value.set(fx, fz); this.height.value = s.height; this.steep = s.steep; this.room.value = Math.min(Math.max(0.29 / Math.max(s.steep, 1e-3), 1), 6); this.depth.value = s.sea.depth; this.strong = s.strong
  }
  private build() {
    const M = this.n, C = this.bands.length, cells = M * M * C
    this.seedAttr = new THREE.StorageBufferAttribute(this.seeds, 4)
    const seeds: N = storage(this.seedAttr, 'vec4').toReadOnly()
    const A: N = storage(new THREE.StorageBufferAttribute(new Float32Array(cells * 8), 4), 'vec4'), B: N = storage(new THREE.StorageBufferAttribute(new Float32Array(cells * 8), 4), 'vec4')
    const dks: N = uniformArray(this.bands.map(b => 2 * Math.PI / b.L), 'float')
    this.nodes.push(Fn(() => {
      const id: N = instanceIndex, c = id.div(uint(M * M)), i = float(id.mod(uint(M))), j = float(id.div(uint(M)).mod(uint(M))), dk = dks.element(c)
      const kx = i.sub(select(i.greaterThanEqual(M / 2), float(M), float(0))).mul(dk).toVar(), kz = j.sub(select(j.greaterThanEqual(M / 2), float(M), float(0))).mul(dk).toVar()
      const k = max(sqrt(kx.mul(kx).add(kz.mul(kz))), 1e-6).toVar(), w = sqrt(k.mul(G).add(k.mul(k).mul(k).mul(SURFACE)).mul(tanh(min(k.mul(this.depth), 20)))), a = w.mul(this.time).toVar(), co = cos(a).toVar(), si = sin(a).toVar(), s = seeds.element(id).toVar()
      const hr = s.x.mul(co).add(s.y.mul(si)).add(s.z.mul(co)).sub(s.w.mul(si)).toVar(), hi = s.y.mul(co).sub(s.x.mul(si)).add(s.w.mul(co)).add(s.z.mul(si)).toVar()
      const ux = kx.div(k), uz = kz.div(k), t = kx.mul(kz).div(k), a1 = kx.mul(kx).div(k), b1 = kz.mul(kz).div(k)
      A.element(id.mul(2)).assign(vec4(hr.sub(ux.mul(hr)), hi.sub(ux.mul(hi)), t.sub(uz).mul(hi), uz.sub(t).mul(hr)))
      A.element(id.mul(2).add(1)).assign(vec4(kx.mul(hi).add(kz.mul(hr)).negate(), kx.mul(hr).sub(kz.mul(hi)), b1.mul(hi).sub(a1.mul(hr)), a1.mul(hi).add(b1.mul(hr)).negate()))
    })().compute(cells))
    const turn = (a: N) => vec4(a.y.negate(), a.x, a.w.negate(), a.z), times = (a: N, w: N) => a.mul(w.x).add(turn(a).mul(w.y))
    let from = A, to = B
    for (const across of [true, false]) for (let S = 1; S < M; S *= 4) {
      const src = from, dst = to
      this.nodes.push(Fn(() => {
        const id: N = instanceIndex, q = M / 4, c = id.div(uint(M * q)), rest = id.mod(uint(M * q)), line = rest.div(uint(q)), j = rest.mod(uint(q)), k = j.mod(uint(S)), base = c.mul(uint(M * M))
        const at = (p: N) => (across ? base.add(line.mul(uint(M))).add(p) : base.add(p.mul(uint(M))).add(line)).mul(2)
        const ang = float(k).mul(2 * Math.PI / (4 * S)).toVar(), out = j.div(uint(S)).mul(uint(S * 4)).add(k).toVar()
        for (let e = 0; e < 2; e++) {
          const v = [0, 1, 2, 3].map(r => { const a = src.element(at(j.add(uint(r * q))).add(uint(e))); return (r ? times(a, vec2(cos(ang.mul(r)), sin(ang.mul(r)))) : a).toVar() })
          const b0 = v[0].add(v[2]).toVar(), b1 = v[0].sub(v[2]).toVar(), b2 = v[1].add(v[3]).toVar(), b3 = turn(v[1].sub(v[3]).toVar()).toVar();
          [b0.add(b2), b1.add(b3), b0.sub(b2), b1.sub(b3)].forEach((o, r) => dst.element(at(out.add(uint(r * S))).add(uint(e))).assign(o))
        }
      })().compute(cells / 4)); [from, to] = [to, from]
    }
    const done = from; this.result = done.value
    this.nodes.push(Fn(() => {
      const id: N = instanceIndex, c = id.div(uint(M * M)), q = id.mod(uint(M * M)), p = uvec2(q.mod(uint(M)), q.div(uint(M))), o = id.mul(2), a = done.element(o).toVar(), b = done.element(o.add(1)).toVar()
      const put = (value: N, layer: N) => { const s: N = (storageTexture as N)(this.tex, p, value); s.depthNode = layer; s.toWriteOnly().toStack() }; put(vec4(a.y, a.x, a.z, a.w), c); put(b, c.add(uint(C)))
    })().compute(cells))
  }
  private strong: Float32Array = new Float32Array(0)
  /** Water height at one place without the graphics card: the strongest waves only. Fine for one point a frame; the boat will need whole patches. */
  at(x: number, z: number, t: number): number {
    let px = x, pz = z, h = 0
    for (let turn = 0; turn < 2; turn++) { h = 0; let dx = 0, dz = 0; const q = this.strong, two = [0, 1].map(c => { const L = this.bands[c].L, t = mixAt(px, pz, L); return [Math.cos(t), Math.sin(t), MIX.shift[0] * L, MIX.shift[1] * L] }); for (let i = 0; i < q.length; i += 8) { const kx = q[i], kz = q[i + 1], w = q[i + 2], a = q[i + 3], f = q[i + 4], ux = q[i + 5], uz = q[i + 6], p = kx * px + kz * pz - w * t + f, m = two[q[i + 7]], p2 = p + kx * m[2] + kz * m[3], s = a * (m[0] * Math.sin(p) + m[1] * Math.sin(p2)); h += a * (m[0] * Math.cos(p) + m[1] * Math.cos(p2)); dx -= ux * s; dz -= uz * s } if (!turn) { px = x - dx; pz = z - dz } }
    return h
  }
  /** The surface under a hull: 5 places along her by 3 across, `along` and `across` metres apart, each as height and how fast it rises. Uses fewer waves than `at`: a hull does not feel the small ones. */
  patch(x: number, z: number, heading: number, along: number, across: number, t: number, out = new Float32Array(30), count = 1500): Float32Array {
    out.fill(0); const q = this.strong, end = Math.min(q.length, count * 8), ch = Math.cos(heading), sh = Math.sin(heading); let px = x, pz = z
    const blend = () => [0, 1].map(c => { const L = this.bands[c].L, a = mixAt(px, pz, L); return [Math.cos(a), Math.sin(a), MIX.shift[0] * L, MIX.shift[1] * L] }); let two = blend()
    { let dx = 0, dz = 0; for (let i = 0; i < Math.min(end, 3200); i += 8) { const p = q[i] * px + q[i + 1] * pz - q[i + 2] * t + q[i + 4], m = two[q[i + 7]], s = q[i + 3] * (m[0] * Math.sin(p) + m[1] * Math.sin(p + q[i] * m[2] + q[i + 1] * m[3])); dx -= q[i + 5] * s; dz -= q[i + 6] * s } px -= dx; pz -= dz; two = blend() }
    for (let i = 0; i < end; i += 8) {
      const kx = q[i], kz = q[i + 1], w = q[i + 2], a = q[i + 3], m = two[q[i + 7]], p = kx * px + kz * pz - w * t + q[i + 4], p2 = p + kx * m[2] + kz * m[3], re = a * (m[0] * Math.cos(p) + m[1] * Math.cos(p2)), im = a * (m[0] * Math.sin(p) + m[1] * Math.sin(p2))
      const ka = (kx * ch + kz * sh) * along, kb = (-kx * sh + kz * ch) * across, ca = Math.cos(ka), sa = Math.sin(ka), cb = Math.cos(kb), sb = Math.sin(kb)
      for (let r = -1, o = 0; r <= 1; r++) {
        const rc = r ? cb : 1, rs = r * sb; let c = (ca * ca - sa * sa) * rc + 2 * ca * sa * rs, s = (ca * ca - sa * sa) * rs - 2 * ca * sa * rc           // two steps astern
        for (let k = 0; k < 5; k++, o += 2) { out[o] += re * c - im * s; out[o + 1] += w * (im * c + re * s); const c1 = c * ca - s * sa; s = s * ca + c * sa; c = c1 }
      }
    }
    return out
  }
  private scratch = [new Float32Array(64 * 64 * 4), new Float32Array(64 * 64 * 4)]
  update(t: number) {
    if (this.gpu) { this.time.value = t; this.renderer.compute(this.nodes); return }
    const [a, b] = this.scratch
    this.bands.forEach((band, c) => { wavePatch(this.seeds, band, c, this.n, this.depth.value, t, a, b); [a, b].forEach((s, e) => { const h = this.half, o = (e * this.bands.length + c) * s.length; for (let i = 0; i < s.length; i++) h[o + i] = THREE.DataUtils.toHalfFloat(s[i]) }) }); this.tex.needsUpdate = true
  }
  /** Reads the graphics card's answer back and compares it with the processor's. Largest difference and typical size, per patch. */
  async check(t: number) {
    this.update(t); const g = new Float32Array(await this.renderer.getArrayBufferAsync(this.result)), M = this.n, a = new Float32Array(M * M * 4), b = a.slice()
    return this.bands.map((band, c) => {
      wavePatch(this.seeds, band, c, M, this.depth.value, t, a, b); const worst = [0, 0], size = [0, 0]
      for (let p = 0; p < M * M; p++) { const o = (c * M * M + p) * 8; [[g[o + 1], a[p * 4], 0], [g[o], a[p * 4 + 1], 0], [g[o + 2], a[p * 4 + 2], 0], ...[0, 1, 2, 3].map(e => [g[o + 4 + e], b[p * 4 + e], 1])].forEach(([x, y, k]) => { worst[k] = Math.max(worst[k], Math.abs(x - y)); size[k] = Math.max(size[k], Math.abs(y)) }) }
      return { patch: band.L, moveError: worst[0], moveLargest: size[0], slopeError: worst[1], slopeLargest: size[1] }
    })
  }
  /** Slope variance missing from what the mip levels show, as x and z. lods holds the level read from each patch. */
  lost(lods: N, gain: N): N {
    const g2 = gain.mul(gain), l = lods.clamp(0, LEVELS - 1), i = l.floor(), f = l.sub(i), sum = (u: N) => {
      let s: N = float(0); ['x', 'y', 'z', 'w'].forEach(k => { const a = i[k].toInt(); s = s.add(mix(u.element(a)[k], u.element(a.add(1).min(LEVELS - 1))[k], f[k]).mul(g2[k])) }); return s }
    return vec2(sum(this.lostX), sum(this.lostZ))
  }
}
