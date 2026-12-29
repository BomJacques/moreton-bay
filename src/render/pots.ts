// The floats of the crab pots near the eye, riding the real surface, with the top of each line running down into the water. Their shapes and colours are invented; Queensland asks for light colours.
import * as THREE from 'three/webgpu'
import { attribute, varying, vec3, float, normalize, mix, step, mx_noise_float, modelWorldMatrix, cameraPosition, vec4, max, uniform } from 'three/tsl'
import type { Pots } from '../sim/pots.ts'
import type { Field } from './field.ts'
import { U, behindWater, curved, finish, litBy, trueHeight } from './shared.ts'
type N = any
const MOST = 80, FAR = 1500, PAINT = [[0.62, 0.62, 0.58], [0.6, 0.42, 0.03], [0.62, 0.6, 0.5], [0.6, 0.24, 0.05]]
export class PotView {
  group = new THREE.Group(); private geo = new THREE.InstancedBufferGeometry(); private spots: THREE.InstancedBufferAttribute; private dyes: THREE.InstancedBufferAttribute; private lies: THREE.InstancedBufferAttribute; private at: [number, number] = [0, 0]; private thin: N = uniform(0.0005)
  private pots: Pots
  constructor(pots: Pots, field: Field) {
    this.pots = pots; const pos: number[] = [], nor: number[] = [], kind: number[] = [], put = (g: THREE.BufferGeometry, k: number, y = 0) => { const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position, n = q.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i) + y, p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); kind.push(k) } }
    // A foam float with rounded ends lying half awash, a dark band where the owner's name goes, a spigot, and the line.
    const body = new THREE.CapsuleGeometry(0.5, 0.45, 6, 18); put(body, 0, 0.18); put(new THREE.CylinderGeometry(0.506, 0.506, 0.2, 18, 1, true), 1, 0.2); put(new THREE.CylinderGeometry(0.1, 0.13, 0.3, 10), 1, -0.6); put(new THREE.CylinderGeometry(1, 1, 1, 6, 6, true), 2, -0.5)
    const set = (k: string, d: number[], n: number) => this.geo.setAttribute(k, new THREE.BufferAttribute(new Float32Array(d), n)); set('position', pos, 3); set('normal', nor, 3); set('kind', kind, 1)
    const many = (k: string, n: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MOST * n), n); a.setUsage(THREE.DynamicDrawUsage); this.geo.setAttribute(k, a); return a }; this.spots = many('spot', 3); this.dyes = many('dye', 3); this.lies = many('lies', 3); this.geo.instanceCount = 0
    const p: N = attribute('position', 'vec3'), n0: N = attribute('normal', 'vec3'), k: N = attribute('kind', 'float'), spot: N = attribute('spot', 'vec3'), lies: N = attribute('lies', 'vec3'), here = spot.xy as N, lift = field.height(here, 0.4, 3).add(U.tide) as N, tilt = field.slope(here, 0.8, 2) as N, line = step(1.5, k) as N, s = spot.z as N
    // It leans over with the pull of the line and rocks with the slope of the water.
    const lean = lies.xz.mul(0.35).sub(tilt.mul(0.6)) as N, q = p.mul(s) as N, bob = vec3(q.x.add(lean.x.mul(q.y)), q.y.sub(q.x.mul(lean.x)).sub(q.z.mul(lean.y)), q.z.add(lean.y.mul(q.y))) as N
    const away = (modelWorldMatrix as N).mul(vec4(here.x, lift, here.y, 1)).xyz.sub(cameraPosition).length() as N, down = p.y.negate() as N, rope = vec3(lies.x.mul(down.mul(2.6)), down.mul(-2.6).sub(s.mul(0.6)), lies.z.mul(down.mul(2.6))).add(vec3(p.x, 0, p.z).mul(max(float(0.006), away.mul(this.thin)))) as N
    const local = mix(bob, rope, line).add(vec3(here.x, lift, here.y)) as N, m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), h = trueHeight(local) as N, kk = varying(k) as N, own = varying(p) as N, dye = varying(attribute('dye', 'vec3')) as N, grime = mx_noise_float(own.mul(4).add(dye.mul(40))).mul(0.5).add(0.5) as N
    m.positionNode = curved(local); m.vertexNode = behindWater(local); const paint = mix(mix(dye.mul(grime.mul(0.2).add(0.8)), vec3(0.03, 0.03, 0.035), step(0.5, kk).mul(step(kk, 1.5))), vec3(0.12, 0.13, 0.08), step(1.5, kk)) as N, weed = step(own.y, grime.mul(0.25).sub(0.12)).mul(step(kk, 0.5)) as N
    m.outputNode = finish(h)(litBy(mix(paint, vec3(0.07, 0.08, 0.035), weed.mul(0.7)), normalize(varying(n0)), float(1))) as N; const mesh = new THREE.Mesh(this.geo, m); mesh.frustumCulled = false; this.group.add(mesh)
  }
  /** flow: the current, m/s. tow: where the caught one is held. */
  place(x: number, y: number, z: number, ox: number, oz: number, level: number, flow: readonly [number, number], fov: number, tall: number, tow: [number, number, number] | null) {
    this.thin.value = Math.tan(fov * Math.PI / 360) / tall * 0.9; this.group.position.set(x - ox, 0, z - oz); let n = 0
    if (y < 400) for (const p of this.pots.list) {
      if (p.gone || n >= MOST) continue; const held = p === this.pots.caught && tow; if (!held && (Math.abs(p.x - x) > FAR || Math.abs(p.z - z) > FAR)) continue
      const [fx, fz] = held ? [tow[0], tow[2]] : this.pots.float(p, level, flow, this.at), deep = Math.max(level - p.bed, 1), c = PAINT[p.paint]; this.spots.setXYZ(n, fx - x, fz - z, p.size); this.dyes.setXYZ(n, c[0], c[1], c[2]); this.lies.setXYZ(n, Math.max(Math.min((p.x - fx) / deep, 1.5), -1.5), 0, Math.max(Math.min((p.z - fz) / deep, 1.5), -1.5)); n++
    }
    this.geo.instanceCount = n; this.group.visible = n > 0; this.spots.needsUpdate = this.dyes.needsUpdate = this.lies.needsUpdate = true
  }
}
