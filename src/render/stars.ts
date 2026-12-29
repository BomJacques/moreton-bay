// Every star the eye can see, in its true place (Yale Bright Star Catalogue). Each is a dot of about a pixel holding the light that star really sends, so moonlight, dusk and haze hide the faint ones by themselves.
// They twinkle: moving air bends the light, a little overhead and a lot near the horizon, where red and blue also part company. Each star keeps its own time.
import * as THREE from 'three/webgpu'
import { attribute, uniform, varying, vec3, vec4, float, cameraPosition, cross, normalize, exp, dot, smoothstep, mix, sin, instanceIndex } from 'three/tsl'
import { SUN_LUX, readStars, skyTurn } from '../sim/moon.ts'
import { U, dome, domeUV } from './shared.ts'
type N = any
const FAR = 400000
export class Stars {
  mesh: THREE.Mesh; turned = uniform(new THREE.Matrix3()); stars: ReturnType<typeof readStars>; private pixel = uniform(0.0009); private time = uniform(0)
  constructor(file: ArrayBuffer) {
    const { n, way: ways, mag, warm } = this.stars = readStars(file)
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.instanceCount = n
    g.setAttribute('way', new THREE.InstancedBufferAttribute(ways, 3))
    g.setAttribute('light', new THREE.InstancedBufferAttribute(new Float32Array(Array.from(mag).flatMap((m, i) => { const bv = warm[i], e = 2.54e-6 * 10 ** (-0.4 * m) / SUN_LUX * 1e9, w = Math.min(Math.max(bv, -0.2), 1.6); return [e * (0.86 + w * 0.32), e, e * (1.2 - w * 0.42)] })), 3))
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), p: N = attribute('position', 'vec3'), way: N = (this.turned as N).mul(attribute('way', 'vec3')), side = normalize(cross(vec3(0, 1, 0), way)) as N, up = cross(way, side) as N, r = this.pixel.mul(2.4) as N
    m.positionNode = cameraPosition.add(way.add(side.mul(p.x).add(up.mul(p.y)).mul(r)).mul(FAR)) as N
    // Light lost in the air: a fifth of a magnitude overhead, more low down. Cloud takes the rest.
    const c = dome.sample(domeUV(way)).level(0) as N, high = way.y.max(0.01), thru = exp(float(-0.18).div(high.add(0.03))).mul(smoothstep(0, 0.02, way.y)).mul(mix(float(1), smoothstep(0.02, 1, c.a), U.clouds)) as N
    // Strength grows with the depth of air looked through, to the power 1.75 (Young's law for twinkling, from memory); overhead value, and the spread between stars, estimated.
    const own = (k: number): N => sin(float(instanceIndex).mul(k).add(k)).mul(43758.5).fract() as N, deep = float(1).div(high.add(0.08)) as N, strong = deep.pow(1.75).mul(0.07).mul(own(12.9).mul(0.9).add(0.55)).min(0.75) as N
    const wave = (shift: number): N => { const t = this.time.mul(own(7.7).mul(0.7).add(0.65)).add(shift) as N; let s: N = float(0); for (const [f, a, k] of [[13.1, 0.42, 3.1], [21.7, 0.33, 5.3], [34.9, 0.25, 9.7]]) s = s.add(sin(t.mul(f).add(own(k).mul(6.28))).mul(a)); return s }
    const twinkle = exp(vec3(wave(0), wave(0.012), wave(0.03)).mul(strong).mul(1.5).sub(strong.mul(strong).mul(0.3))) as N
    const q: N = varying(p.xy), spread = 0.8 / 2.4, peak = float(1 / (2 * Math.PI * 0.8 * 0.8)).div(this.pixel.mul(this.pixel)).mul(1e-9)
    m.outputNode = vec4((varying((attribute('light', 'vec3') as N).mul(thru).mul(twinkle)) as N).mul(exp(dot(q, q).div(2 * spread * spread).negate())).mul(peak).mul(U.gain), 1) as N
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1
  }
  turn(ms: number, lon: number, lat: number) { const [a, b, c] = skyTurn(ms, lon, lat); this.turned.value.set(a.x, b.x, c.x, a.y, b.y, c.y, a.z, b.z, c.z) }
  /** Angle of one pixel, and nothing to draw by day. */
  look(fov: number, rows: number, time: number) { this.time.value = time % 3600; this.pixel.value = 2 * Math.tan(fov * Math.PI / 360) / rows; this.mesh.visible = (U.gain.value as number) > 1.5 && !U.under.value }
}
