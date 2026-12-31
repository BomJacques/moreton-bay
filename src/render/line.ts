// A rope between two places, sagging when it is slack: the tinny's painter and the falls she is lowered on. Worked out afresh each frame it shows.
import * as THREE from 'three/webgpu'
import { attribute, varying, vec4, float, normalize, max, uniform, modelWorldMatrix, cameraPosition } from 'three/tsl'
import { behindWater, curved, finish, litBy, trueHeight } from './shared.ts'
type N = any
type V = readonly [number, number, number]
const RINGS = 22, SIDES = 5
export class Line {
  mesh: THREE.Mesh; private pos = new THREE.BufferAttribute(new Float32Array(RINGS * SIDES * 3), 3); private nor = new THREE.BufferAttribute(new Float32Array(RINGS * SIDES * 3), 3); private thin: N = uniform(0.0005); private P = new Float32Array(RINGS * 3)
  constructor(radius: number, colour: V) {
    const g = new THREE.BufferGeometry(), index: number[] = []; for (let i = 0; i < RINGS - 1; i++) for (let k = 0; k < SIDES; k++) { const a = i * SIDES + k, b = i * SIDES + (k + 1) % SIDES; index.push(a, b, a + SIDES, b, b + SIDES, a + SIDES) }
    this.pos.setUsage(THREE.DynamicDrawUsage); this.nor.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setIndex(index)
    const p: N = attribute('position', 'vec3'), n: N = attribute('normal', 'vec3'), away = (modelWorldMatrix as N).mul(vec4(p, 1)).xyz.sub(cameraPosition).length() as N, at = p.add(n.mul(max(float(radius), away.mul(this.thin)))) as N, m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide })
    m.positionNode = curved(at); m.vertexNode = behindWater(at); m.outputNode = finish(trueHeight(at))(litBy(vec4(...colour, 1).xyz, normalize(varying(n)) as N, float(1))) as N; this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.visible = false
  }
  /** a, b: its ends, world metres. sag: how far the middle hangs below the straight line, but never below `least`. */
  show(a: V, b: V, sag: number, least: number, ox: number, oz: number, fov: number, tall: number) {
    this.mesh.visible = true; this.mesh.position.set(a[0] - ox, 0, a[2] - oz); this.thin.value = Math.tan(fov * Math.PI / 360) / tall * 0.8; const P = this.P; for (let i = 0; i < RINGS; i++) { const t = i / (RINGS - 1), o = i * 3, y = a[1] + (b[1] - a[1]) * t; P[o] = (b[0] - a[0]) * t; P[o + 1] = Math.max(y - sag * 4 * t * (1 - t), Math.min(least, y)); P[o + 2] = (b[2] - a[2]) * t }
    for (let i = 0; i < RINGS; i++) { const u = Math.min(i + 1, RINGS - 1) * 3, v = Math.max(i - 1, 0) * 3; let x = P[u] - P[v], y = P[u + 1] - P[v + 1], z = P[u + 2] - P[v + 2]; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; let sx = -z, sz = x; const m = Math.hypot(sx, sz); if (m < 0.01) { sx = 1; sz = 0 } else { sx /= m; sz /= m } const ux = -y * sz, uy = x * sz - z * sx, uz = y * sx
      for (let k = 0; k < SIDES; k++) { const r = k / SIDES * 6.2832, c = Math.cos(r), s = Math.sin(r), o = i * SIDES + k; this.pos.setXYZ(o, P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); this.nor.setXYZ(o, sx * c + ux * s, uy * s, sz * c + uz * s) } } this.pos.needsUpdate = this.nor.needsUpdate = true
  }
}
