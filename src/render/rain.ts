// Falling rain near the eye: thin streaks in a box that wraps round it. Further off, rain is only the light it takes from the view (haze() in shared.ts).
import * as THREE from 'three/webgpu'
import { attribute, uniform, varying, vec3, vec4, float, cameraPosition, cross, normalize, max, fract, smoothstep, step } from 'three/tsl'
import { U, shared } from './shared.ts'
type N = any
const MOST = 5000, BOX = [15, 9, 15]
export class Rain {
  mesh: THREE.Mesh; private at: N = uniform(new THREE.Vector3()); private fall: N = uniform(new THREE.Vector3(0, -7, 0)); private geo = new THREE.InstancedBufferGeometry()
  constructor() {
    const g = this.geo; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3])
    const s = new Float32Array(MOST * 3); for (let i = 0; i < s.length; i++) s[i] = (i * [0.7548776662, 0.5698402909, 0.8191725134][i % 3] + Math.sin(i * 12.9898) * 43758.5453 % 1 + 2) % 1; g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 3)); g.instanceCount = 0
    const box: N = vec3(...BOX as [number, number, number]), seed: N = attribute('seed', 'vec3'), p: N = attribute('position', 'vec3'), here = fract(seed.sub(this.at)).sub(0.5).mul(box) as N, d = here.length() as N, way = normalize(this.fall) as N
    const side = normalize(cross(way as N, normalize(here) as N)) as N, wide = max(float(0.0007), d.mul(0.0005)) as N, m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide })
    // The eye sees a drop drawn out over about a fortieth of a second.
    m.positionNode = (cameraPosition as N).add(here).add(side.mul(p.x).mul(wide)).add(this.fall.mul(p.y.div(40)))
    // None falls inside her wheelhouse: both ends of a streak and its middle are looked at.
    const top = vec3(here.x, (cameraPosition as N).y.add(here.y), here.z) as N, dry = (shared.boat ? varying([0, 0.5, 1].map(k => shared.boat!.indoors(top.add(this.fall.mul(k / 40)))).reduce((a: N, b: N) => max(a, b))) : float(0)) as N
    m.outputNode = vec4((U.veil as N).mul(1.5), varying(float(0.0007).div(wide).mul(0.42).mul(smoothstep(0.5, 1.6, d)).mul(smoothstep(7.4, 5, d))).mul(step(dry as any, 0.5)) as N)
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 9
  }
  private gone = [0, 0, 0]
  /** rate in mm an hour; wind is where the air is going, m/s; eye in world metres. */
  update(rate: number, wind: [number, number], eye: { x: number; y: number; z: number }, dt: number, on: boolean) {
    this.mesh.visible = on && rate > 0.05; const v = [wind[0] * 0.8, -(4.5 + 2.6 * Math.min(rate / 30, 1)), wind[1] * 0.8], e = [eye.x, eye.y, eye.z]; for (let i = 0; i < 3; i++) this.gone[i] = (this.gone[i] + v[i] * dt) % (BOX[i] * 1000)
    this.fall.value.set(...v as [number, number, number]); this.at.value.set(...e.map((q, i) => { const k = (q - this.gone[i]) / BOX[i]; return k - Math.floor(k) }) as [number, number, number]); this.geo.instanceCount = Math.round(MOST * Math.min(Math.pow(rate / 60, 0.7), 1))
  }
}
