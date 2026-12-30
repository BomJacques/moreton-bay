// Splashes where rain hits the water near the eye: a small crown, a spike and a few thrown drops each, sitting on the real moving surface. How many follows the rain; their size and life are estimated.
import * as THREE from 'three/webgpu'
import { attribute, uniform, varying, vec2, vec3, vec4, float, cameraPosition, normalize, fract, floor, smoothstep, sin, dot, mod, max, step, sqrt } from 'three/tsl'
import { U, drop } from './shared.ts'
import type { Field } from './field.ts'
type N = any
const MOST = 11000, SIDE = 14
export class Splash {
  mesh: THREE.Mesh; time: N = uniform(0); private hard: N = uniform(0); private geo = new THREE.InstancedBufferGeometry()
  constructor(f: Field) {
    const g = this.geo; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0
    const s = new Float32Array(MOST * 4); for (let i = 0; i < MOST; i++) for (let k = 0; k < 4; k++) s[i * 4 + k] = (i * [0.7548776662, 0.5698402909, 0.8191725134, 0.6180339887][k]) % 1; g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4))
    const seed: N = attribute('seed', 'vec4'), p: N = attribute('position', 'vec3'), hash = (a: N, k: number): N => fract(sin(a.mul(12.9898 + k * 7.13).add(k * 3.7)).mul(43758.5453))
    // Each one lives a fifth to a third of a second, then lands somewhere else. Places are fixed to the water, wrapped round the eye.
    const life = seed.w.mul(0.13).add(0.2) as N, beat = this.time.div(life).add(seed.z.mul(17)) as N, turn = mod(floor(beat), 512) as N, age = fract(beat) as N, spot = fract(vec2(hash(seed.x.add(turn.mul(0.137)), 1), hash(seed.y.add(turn.mul(0.211)), 2)).sub(mod(f.eye, SIDE).div(SIDE))).sub(0.5).mul(SIDE) as N
    const size = hash(seed.x.add(seed.y).add(turn.mul(0.071)), 3).pow(3).mul(0.034).add(0.009).mul(this.hard.mul(0.45).add(0.65)) as N, away = spot.length() as N, y = f.height(spot, 0.1, 2).add(U.tide).sub(drop(spot)) as N, base = vec3(spot.x.add(cameraPosition.x), y, spot.y.add(cameraPosition.z)) as N
    const to = normalize(vec3(cameraPosition.x.sub(base.x), 0, cameraPosition.z.sub(base.z))) as N, side = vec3(to.z, 0, to.x.negate()) as N, m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide })
    const size1 = size.mul(step(away, SIDE * 0.5)) as N        // those faded out are drawn as nothing
    m.positionNode = base.add(side.mul(p.x).mul(size1)).add(vec3(0, p.y.mul(size1).mul(1.9).sub(size.mul(0.1)), 0))
    const q: N = varying(vec2(p.x, p.y)), t: N = varying(age), id: N = varying(seed.x), wide = sqrt(t).mul(0.62).add(0.12) as N, up = t.mul(3.6).mul(t.oneMinus()) as N, blur = varying(max(away.mul(0.0011).div(size), 0.03)) as N
    // A crown: a thin see-through skirt with an uneven rim, brighter at its two edges where the eye looks along the sheet. A spike follows in the middle. Drops fly in arcs.
    const half = wide.mul(q.y.mul(0.7).add(0.75)) as N, x = q.x.div(half) as N, rim = up.mul(0.34).mul(sin(q.x.mul(9).add(id.mul(40))).mul(0.3).add(0.8)) as N, body = smoothstep(1.1, 0.75, x.abs()).mul(smoothstep(rim, rim.mul(0.2), q.y)).mul(smoothstep(0, 0.09, q.y)) as N
    let a: N = body.mul(x.mul(x).mul(0.6).add(0.22)).add(smoothstep(blur.add(0.06), 0, q.x.abs().add(q.y.mul(0.06))).mul(smoothstep(0.35, 0.6, t)).mul(smoothstep(up.mul(0.7), up.mul(0.3), q.y)).mul(step(0.55, hash(id, 51))).mul(0.6))
    for (let i = 0; i < 5; i++) { const vx = hash(id, 11 + i).mul(1.7).sub(0.85) as N, vy = hash(id, 21 + i).mul(1.6).add(2.2) as N, c = vec2(vx.mul(t), vy.mul(t).sub(t.mul(t).mul(3.6))) as N, d = q.sub(c).mul(vec2(1, 1.9)) as N; a = a.add(smoothstep(blur.add(0.055), blur.mul(0.3).add(0.02), sqrt(dot(d, d))).mul(step(0, c.y)).mul(0.75)) }
    m.outputNode = vec4((U.open as N).add((U.sunlight as N).mul(max(U.sun.y, 0)).mul(0.25)).mul(0.95 / Math.PI), a.min(1).mul(0.3).mul(t.oneMinus().mul(1.6).min(1)).mul(varying(smoothstep(SIDE * 0.5, SIDE * 0.12, away)))) as N
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; void float
  }
  update(rate: number, time: number, on: boolean, height: number) { this.time.value = time % 3600; this.hard.value = Math.min(rate / 50, 1.2); this.mesh.visible = on && rate > 0.2 && height < 12; this.geo.instanceCount = Math.round(MOST * Math.min(Math.pow(rate / 60, 0.75), 1)) }
}
