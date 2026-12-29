// Light patterns on the sea floor. A net of points on the real wave surface is bent by refraction down to the floor and drawn from above.
// Each patch of net carries the light it started with, so where it is squeezed it brightens and where it spreads it dims: nothing is added or lost.
import * as THREE from 'three/webgpu'
import { Fn, uniform, attribute, varying, vec3, vec4, float, texture, cameraPosition, positionWorld, refract, normalize, dFdx, dFdy, max, log2, smoothstep, step, mix } from 'three/tsl'
import { U } from './shared.ts'
import { IOR } from '../sim/surface.ts'
import type { Field } from './field.ts'
type N = any
const NET = 420
export class Caustics {
  /** Near floor, far floor, and a level sheet just under the surface that makes the shafts of light. */
  maps: { half: number; ahead: number; size: number; at: N; rt: THREE.RenderTarget; scene: THREE.Scene }[] = []
  static SHEET = 1.2
  private calm: THREE.RenderTarget; private spare: THREE.RenderTarget; private blend: THREE.Scene; private store: THREE.Scene; private slid: N = uniform(new THREE.Vector2()); private keep: N = uniform(0); private was = { x: 0, z: 0, time: -1e9 }; private eye = { x: 0, z: 0 }
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private renderer: THREE.WebGPURenderer
  constructor(renderer: THREE.WebGPURenderer, f: Field) {
    this.renderer = renderer
    const geo = new THREE.PlaneGeometry(2, 2, NET, NET)
    for (const [half, ahead, size, sheet] of [[12, 7, 1024, 0], [64, 40, 1024, 0], [16, 8, 512, 1]]) {
      const rt = new THREE.RenderTarget(size, size, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.NoColorSpace })
      const at: N = uniform(new THREE.Vector2()), detail: N = sheet ? 0.12 : 2.6 * half / NET, m = new THREE.NodeMaterial()
      const g: N = attribute('position', 'vec3'), p: N = at.add(g.xy.mul(half * 1.3)), mv = f.move(p, detail), s = f.slope(p, detail)
      const sun = normalize(vec3(U.sun.x, max(U.sun.y, 0.18), U.sun.z)) as N, n: N = normalize(vec3(s.x.negate(), 1, s.y.negate())), t: N = refract(sun.negate(), n, 1 / IOR), run = t.xz.div(t.y.negate())
      const from: N = p.add(mv.xz), top = U.tide.add(mv.y)
      const floor = sheet ? U.tide.sub(Caustics.SHEET) : f.bed(from.add(run.mul(max(U.tide.sub(f.bed(from)), 0))))
      const hit = from.add(run.mul(max(top.sub(floor), 0))), was: N = varying(from), lean = varying(max(n.dot(sun).div(n.y.mul(sun.y)), 0)) as N
      const q = hit.sub(at).div(half)
      m.vertexNode = vec4(q.x, q.y.negate(), 0.5, 1)
      m.fragmentNode = Fn(() => { const a: N = dFdx(was), b: N = dFdy(was), share = a.x.mul(b.y).sub(a.y.mul(b.x)).abs().div((2 * half / size) ** 2).mul(lean).min(40); return vec4(share, 0, 0, 1) })() as N
      m.blending = THREE.AdditiveBlending; m.transparent = true; m.depthTest = m.depthWrite = false; m.side = THREE.DoubleSide; m.toneMapped = false
      const mesh = new THREE.Mesh(geo, m), scene = new THREE.Scene(); mesh.frustumCulled = false; scene.add(mesh)
      this.maps.push({ half, ahead, size, at, rt, scene })
    }
    // The sheet is averaged over about half a second, so beams swell and fade instead of flashing. Two passes: blend with the last picture, moved as far as the map has slid, then keep the result.
    const m = this.maps[2], make = () => m.rt.clone(), quad = (colour: (q: N) => N) => {
      const q: N = varying(attribute('position', 'vec3').xy), mat = new THREE.NodeMaterial(); mat.vertexNode = vec4(q.x, q.y.negate(), 0.5, 1); mat.fragmentNode = colour(q); mat.depthTest = mat.depthWrite = false; mat.side = THREE.DoubleSide; mat.toneMapped = false
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat), scene = new THREE.Scene(); mesh.frustumCulled = false; scene.add(mesh); return scene
    }
    this.calm = make(); this.spare = make(); this.spare.texture.generateMipmaps = false; this.spare.texture.minFilter = THREE.LinearFilter
    const at = (t: THREE.Texture, q: N) => (texture(t, q.mul(0.5).add(0.5)) as N).level(0)
    this.blend = quad(q => { const o = q.add(this.slid), kept = this.keep.mul(step(max(o.x.abs(), o.y.abs()), 0.995)); return mix(at(m.rt.texture, q), at(this.calm.texture, o), kept) })
    this.store = quad(q => at(this.spare.texture, q))
  }
  /** Maps slide with the eye in whole pixels, so the pattern never swims. */
  place(x: number, z: number, yaw: number) {
    this.eye.x = x; this.eye.z = z
    for (const m of this.maps) { const t = 2 * m.half / m.size, c = (v: number) => Math.round(v / t) * t; m.at.value.set(c(x - Math.sin(yaw) * m.ahead) - x, c(z - Math.cos(yaw) * m.ahead) - z) }
  }
  draw(sheet: boolean, time: number) {
    const r = this.renderer, old = r.getRenderTarget(), colour = new THREE.Color(); r.getClearColor(colour as N); const alpha = r.getClearAlpha(); r.setClearColor(0, 0)
    this.maps.forEach((m, i) => { if (i === 2 && !sheet) return; r.setRenderTarget(m.rt); r.render(m.scene, this.cam) })
    if (sheet) {
      const m = this.maps[2], w = this.was, x = m.at.value.x + this.eye.x, z = m.at.value.y + this.eye.z, dt = time - w.time
      this.slid.value.set((x - w.x) / m.half, (z - w.z) / m.half); this.keep.value = dt < 0 || dt > 1 ? 0 : Math.exp(-dt / 0.5); w.x = x; w.z = z; w.time = time
      r.setRenderTarget(this.spare); r.render(this.blend, this.cam); r.setRenderTarget(this.calm); r.render(this.store, this.cam)
    }
    r.setRenderTarget(old); r.setClearColor(colour, alpha)
  }
  private read(i: number, p: N, blur: N): N {
    const m = this.maps[i], q = p.sub(m.at).div(m.half), e = max(q.x.abs(), q.y.abs())
    return { value: (texture(i === 2 ? this.calm.texture : m.rt.texture, q.mul(0.5).add(0.5)) as N).level(log2(blur.div(2 * m.half / m.size)).max(0)).r, inside: smoothstep(0.98, 0.8, e) }
  }
  /** Brightness of direct sun on the floor here: 1 on average. Blurred by the sun's own width and by ripples too fine for the net. */
  floor = (depth: N): N => {
    const p: N = positionWorld.xz.sub(cameraPosition.xz), far = positionWorld.sub(cameraPosition).length().mul(0.0016), blur = max(far, depth.mul(0.02).add(0.02))
    const a = this.read(0, p, blur), b = this.read(1, p, blur)
    return mix(mix(float(1), b.value, b.inside), a.value, a.inside)
  }
  /** The light just under the surface, p metres from the eye, softer the deeper the beam has run. */
  under = (p: N, depth: N): N => { const a = this.read(2, p, max(depth.mul(0.03), 0.08)); return mix(float(1), a.value, a.inside) }
  /** The same inside the water, p metres from the eye and this far below the surface: follow the sun's rays to the sheet. */
  inside = (p: N, depth: N): N => { const t: N = refract(U.sun.negate(), vec3(0, 1, 0), 1 / IOR), a = this.read(2, p.sub(t.xz.div(t.y.negate()).mul(depth.sub(Caustics.SHEET))), max(depth.mul(0.03), 0.08)); return mix(float(1), a.value, a.inside) }
  /** Average and spread of a map, to check that no light is lost. The outer edge is left out. */
  async check(i = 0) {
    const m = this.maps[i], a = await this.renderer.readRenderTargetPixelsAsync(m.rt, 0, 0, m.size, m.size) as N, k = a.length / (m.size * m.size), v = (x: number) => a instanceof Uint16Array ? THREE.DataUtils.fromHalfFloat(x) : x
    let s = 0, q = 0, n = 0, top = 0; const e = Math.floor(m.size * 0.08)
    for (let y = e; y < m.size - e; y++) for (let x = e; x < m.size - e; x++) { const c = v(a[(y * m.size + x) * k]); s += c; q += c * c; n++; top = Math.max(top, c) }
    return { average: s / n, spread: Math.sqrt(q / n - (s / n) ** 2), brightest: top }
  }
}
