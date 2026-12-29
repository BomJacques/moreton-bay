// What the water mirrors of the things near by: they are drawn a second time, upside down below the surface, into a picture that the water reads where its reflected ray points. True for flat water; ripples bend the ray, and how far it runs is a guess.
import * as THREE from 'three/webgpu'
import { Fn, If, uniform, textureLoad, vec2, vec3, vec4, float, ivec2, floor, mix, max, positionWorld, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, select } from 'three/tsl'
import { U, shared } from './shared.ts'
type N = any
export class Mirror {
  target = new THREE.RenderTarget(960, 540, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, samples: 4 })
  /** Share of the picture's width and height. */ scale = 0.5
  private on: N = uniform(0); private size: N = uniform(new THREE.Vector2(960, 540)); private black = new THREE.Color(0, 0, 0); private kept = new THREE.Color()
  /** Colour and cover along a ray leaving the water. rough: spread of the slopes too small to see. */
  read = (r: N, rough: N): N => (Fn(() => {
    const out = vec4(0).toVar() as N; If(this.on.greaterThan(0.5), () => {
      const gap = shared.boat ? positionWorld.xz.sub(cameraPosition.xz).sub(shared.boat.at.xz).length() : float(1e3), far = select(gap.lessThan(16), max(gap.sub(1.6), 0.6), float(18)) as N        // her side is about as far off as she is; anything else is taken to be 18 m away
      const at = (lift: N): N => { const p = (cameraProjectionMatrix as N).mul(cameraViewMatrix).mul(vec4(positionWorld.add(vec3(r.x, r.y.abs().max(0.004).add(lift).negate(), r.z).mul(far)), 1)) as N, uv = p.xy.div(p.w).mul(vec2(0.5, -0.5)).add(0.5) as N, q = uv.mul(this.size).sub(0.5) as N, i = floor(q) as N, f = q.sub(i) as N, get = (x: number, y: number): N => textureLoad(this.target.texture, ivec2(i.add(vec2(x, y)).clamp(vec2(0), (this.size as N).sub(1)))); return mix(mix(get(0, 0), get(1, 0), f.x), mix(get(0, 1), get(1, 1), f.x), f.y) }
      const blur = rough.mul(1.1).min(0.3) as N; out.assign(at(float(0)).mul(0.4).add(at(blur).mul(0.3)).add(at(blur.negate()).mul(0.3))); out.assign(vec4(out.rgb.div(out.a.max(1e-3)), out.a))
    }); return out
  }) as N)()
  draw(r: THREE.WebGPURenderer, camera: THREE.Camera, on: boolean, things: { group: THREE.Object3D; on: boolean; level: number }[]) {
    const list = things.filter(t => t.on && t.group.visible); this.on.value = +(on && list.length > 0); if (!this.on.value) return
    const w = Math.round(r.domElement.width * this.scale), h = Math.round(r.domElement.height * this.scale); if (this.target.width !== w || this.target.height !== h) { this.target.setSize(w, h); this.size.value.set(w, h) }
    const was = r.getRenderTarget(), alpha = r.getClearAlpha(), auto = r.autoClear; r.getClearColor(this.kept as N); r.setRenderTarget(this.target); r.setClearColor(this.black, 0); U.flip.value = 1; let first = true
    for (const t of list) { U.plane.value = t.level; r.autoClear = first; first = false; r.render(t.group as N, camera) }
    U.flip.value = 0; r.autoClear = auto; r.setRenderTarget(was); r.setClearColor(this.kept, alpha)
  }
}
