// What the water mirrors of the things near by: they are drawn a second time, upside down below the surface, into a picture that the water reads where its reflected ray points. True for flat water; ripples bend the ray, and how far it runs is a guess.
import * as THREE from 'three/webgpu'
import { Fn, If, uniform, textureLoad, vec2, vec3, vec4, float, ivec2, floor, mix, max, positionWorld, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, select } from 'three/tsl'
import { U, shared } from './shared.ts'
type N = any
export class Mirror {
  target = new THREE.RenderTarget(960, 540, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, samples: 1 })
  /** Share of the picture's width and height. */ scale = 0.6
  /** How far the ray is taken to run to things other than the boat, metres. */ beyond: N = uniform(18)
  private on: N = uniform(0); private size: N = uniform(new THREE.Vector2(960, 540)); /** The part of the picture that can hold anything: left, top, right, bottom. */ private box: N = uniform(new THREE.Vector4(-9, -9, 9, 9)); private spot = new THREE.Vector3(); private black = new THREE.Color(0, 0, 0); private kept = new THREE.Color()
  /** Colour and cover along a ray leaving the water. rough: spread of the slopes too small to see. */
  read = (r: N, rough: N): N => (Fn(() => {
    const out = vec4(0).toVar() as N; If(this.on.greaterThan(0.5), () => {
      const gap = shared.boat ? positionWorld.xz.sub(cameraPosition.xz).sub(shared.boat.at.xz).length() : float(1e3), far = select(gap.lessThan(16), max(gap.sub(1.6), 0.6), this.beyond) as N        // her side is about as far off as she is; anything else is taken to be this far away
      const at = (lift: N): N => { const p = (cameraProjectionMatrix as N).mul(cameraViewMatrix).mul(vec4(positionWorld.add(vec3(r.x, r.y.abs().max(0.004).add(lift).negate(), r.z).mul(far)), 1)) as N, uv = p.xy.div(p.w).mul(vec2(0.5, -0.5)).add(0.5) as N, q = uv.mul(this.size).sub(0.5) as N, i = floor(q) as N, f = q.sub(i) as N, get = (x: number, y: number): N => textureLoad(this.target.texture, ivec2(i.add(vec2(x, y)).clamp(vec2(0), (this.size as N).sub(1)))), c = vec4(0).toVar() as N, B = this.box; If(uv.x.greaterThan(B.x).and(uv.y.greaterThan(B.y)).and(uv.x.lessThan(B.z)).and(uv.y.lessThan(B.w)), () => { c.assign(mix(mix(get(0, 0), get(1, 0), f.x), mix(get(0, 1), get(1, 1), f.x), f.y)) }); return c }
      const blur = rough.mul(1.1).min(0.3) as N; out.assign(at(float(0)).mul(0.4).add(at(blur).mul(0.3)).add(at(blur.negate()).mul(0.3))); out.assign(vec4(out.rgb.div(out.a.max(1e-3)), out.a))
    }); return out
  }) as N)()
  /** Finds that part: all of it, unless each thing says where it is and how big. */
  private frame(camera: THREE.Camera, list: { level: number; at?: THREE.Vector3; reach?: number; high?: number }[]) {
    const B = this.box.value as THREE.Vector4, p = this.spot; B.set(9, 9, -9, -9); camera.updateMatrixWorld()
    for (const t of list) for (let i = 0; i < 8; i++) {
      if (!t.at) { B.set(-9, -9, 9, 9); return }
      p.set(camera.position.x + t.at.x + (i & 1 ? t.reach! : -t.reach!), i & 4 ? t.level + 2 : t.level - t.high!, camera.position.z + t.at.z + (i & 2 ? t.reach! : -t.reach!)).applyMatrix4(camera.matrixWorldInverse); if (p.z > -0.2) { B.set(-9, -9, 9, 9); return }
      p.applyMatrix4(camera.projectionMatrix); const x = p.x / 2 + 0.5, y = 0.5 - p.y / 2; B.set(Math.min(B.x, x - 0.01), Math.min(B.y, y - 0.01), Math.max(B.z, x + 0.01), Math.max(B.w, y + 0.01))
    }
  }
  /** Leaves out what cannot show in the water: parts wholly under it, and whatever lies further off than `within`, behind the front. Returns what it hid. */
  private thin(group: THREE.Object3D, camera: THREE.Camera, level: number, within: number) {
    const out: THREE.Object3D[] = [], g = group.position, c = camera.position
    for (const o of group.children) {
      const q = (o as THREE.Mesh).geometry, s = q?.boundingSphere; if (!o.visible || !s || !(o as THREE.Mesh).frustumCulled) continue
      const m = o.matrixAutoUpdate ? o.position : this.spot.setFromMatrixPosition(o.matrix), wide = q.userData.wide ?? s.radius, top = q.userData.top ?? s.center.y + s.radius
      if (top < level || Math.hypot(g.x + m.x + s.center.x - c.x, g.z + m.z + s.center.z - c.z) - wide > within) { o.visible = false; out.push(o) }
    }
    return out
  }
  draw(r: THREE.WebGPURenderer, camera: THREE.Camera, on: boolean, things: { group: THREE.Object3D; on: boolean; level: number; at?: THREE.Vector3; reach?: number; high?: number; within?: number }[]) {
    const list = things.filter(t => t.on && t.group.visible), rooms = shared.boat?.cabin?.group; this.on.value = +(on && list.length > 0); if (!this.on.value) return
    this.frame(camera, list); const scale = list.some(t => t.within) ? this.scale * 0.75 : this.scale, w = Math.round(r.domElement.width * scale), h = Math.round(r.domElement.height * scale); if (this.target.width !== w || this.target.height !== h) { this.target.setSize(w, h); this.size.value.set(w, h) }
    const was = r.getRenderTarget(), alpha = r.getClearAlpha(), auto = r.autoClear; r.getClearColor(this.kept as N); r.setRenderTarget(this.target); r.setClearColor(this.black, 0); U.flip.value = 1; let first = true
    const shown = rooms?.visible; if (rooms) rooms.visible = false
    for (const t of list) { U.plane.value = t.level; const back = t.within ? this.thin(t.group, camera, t.level, t.within) : []; r.autoClear = first; first = false; r.render(t.group as N, camera); for (const o of back) o.visible = true }
    if (rooms) rooms.visible = shown!
    U.flip.value = 0; r.autoClear = auto; r.setRenderTarget(was); r.setClearColor(this.kept, alpha)
  }
}
