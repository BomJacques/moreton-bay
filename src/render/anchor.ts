// The anchor chain from her bow roller to the bottom, hanging in the curve the forces give it, and the anchor where it lies. Links are drawn one by one for the first metres; the rest is a plain line.
import * as THREE from 'three/webgpu'
import { attribute, varying, vec3, vec4, float, normalize, cross, mix, positionWorld, cameraPosition, reflect, dot, max, uniform, modelWorldMatrix } from 'three/tsl'
import { onChain } from '../sim/chain.ts'
import type { Vessel } from '../sim/vessel.ts'
import { anchorShape } from './ketch.ts'
import { behindWater, curved, finish, litBy, skyNow, sunHere, trueHeight, U } from './shared.ts'
type N = any
const LINKS = 110, PITCH = 0.043, RINGS = 40, SIDES = 5
/** Its positions are metres from her middle, level with the sea's own zero, so it belongs in her group. */
export class AnchorView {
  group = new THREE.Group(); private spot = new THREE.InstancedBufferAttribute(new Float32Array(LINKS * 3), 3); private way = new THREE.InstancedBufferAttribute(new Float32Array(LINKS * 4), 4); private pos = new THREE.BufferAttribute(new Float32Array(RINGS * SIDES * 3), 3); private nor = new THREE.BufferAttribute(new Float32Array(RINGS * SIDES * 3), 3); private links = new THREE.InstancedBufferGeometry(); private line: THREE.Mesh; private hook: THREE.Mesh; private thin: N = uniform(0.0005)
  private at: [number, number] = [0, 0]; private pts = new Float32Array(RINGS * 3)
  constructor() {
    const look = (n0: N, paint: N): N => { const v = normalize(positionWorld.sub(cameraPosition)) as N, n = normalize(n0) as N, r = reflect(v, n) as N; return litBy(paint, n, float(1)).add(skyNow(normalize(vec3(r.x, r.y.abs().max(0.02), r.z)), float(4)).mul(0.1)).add(sunHere.mul(max(dot(r, U.sun), 0).pow(40)).mul(0.4)) as N }, p: N = attribute('position', 'vec3'), n: N = attribute('normal', 'vec3')
    const mesh = (g: THREE.BufferGeometry, at: N, normal: N, paint: N) => { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.positionNode = curved(at); m.vertexNode = behindWater(at); m.outputNode = finish(trueHeight(at))(look(varying(normal), paint)) as N; const o = new THREE.Mesh(g, m); o.frustumCulled = false; this.group.add(o); return o }
    // Galvanised links, dull and stained with rust, every second one on edge.
    const t = new THREE.TorusGeometry(0.0195, 0.0063, 6, 14), q = t.attributes.position; for (let i = 0; i < q.count; i++) q.setX(i, q.getX(i) * 1 + Math.sign(q.getX(i)) * 0.01 * Math.min(Math.abs(q.getX(i)) / 0.01, 1)); const g = this.links; g.setAttribute('position', q); g.setAttribute('normal', t.attributes.normal); g.setIndex(t.index); this.spot.setUsage(THREE.DynamicDrawUsage); this.way.setUsage(THREE.DynamicDrawUsage); g.setAttribute('spot', this.spot); g.setAttribute('way', this.way); g.instanceCount = 0
    const w: N = attribute('way', 'vec4'), x = w.xyz as N, side = normalize(cross(x, vec3(0.31, 0.2, 0.93))) as N, up = cross(side, x) as N, y = mix(side, up, w.w) as N, z = cross(x, y) as N, turn = (v: N): N => x.mul(v.x).add(y.mul(v.y)).add(z.mul(v.z)) as N
    mesh(g, turn(p).add(attribute('spot', 'vec3')), turn(n), mix(vec3(0.25, 0.245, 0.23), vec3(0.15, 0.07, 0.035), 0.35))
    const l = new THREE.BufferGeometry(), index: number[] = []; for (let i = 0; i < RINGS - 1; i++) for (let k = 0; k < SIDES; k++) { const a = i * SIDES + k, b = i * SIDES + (k + 1) % SIDES; index.push(a, b, a + SIDES, b, b + SIDES, a + SIDES) } this.pos.setUsage(THREE.DynamicDrawUsage); this.nor.setUsage(THREE.DynamicDrawUsage); l.setAttribute('position', this.pos); l.setAttribute('normal', this.nor); l.setIndex(index)
    const away = (modelWorldMatrix as N).mul(vec4(p, 1)).xyz.sub(cameraPosition).length() as N; this.line = mesh(l, p.add(n.mul(max(float(0.013), away.mul(this.thin)))), n, vec3(0.17, 0.13, 0.1))
    const s = anchorShape(), h = new THREE.BufferGeometry(); for (const [k, d] of [['position', s.pos], ['normal', s.nor], ['paint', s.col]] as const) h.setAttribute(k, new THREE.Float32BufferAttribute(d, 3)); this.hook = mesh(h, p, (modelWorldMatrix as N).mul(vec4(n, 0)).xyz, varying(attribute('paint', 'vec3'))); this.group.visible = false
  }
  place(b: Vessel, fov: number, tall: number) {
    const a = b.anchor, T = b.def.tackle; this.group.visible = !!T && a.out > 0; if (!T || a.out <= 0) return; this.thin.value = Math.tan(fov * Math.PI / 360) / tall * 0.8
    const [bx, by, bz] = b.world(T.x, T.y, T.z), dx = bx - a.x, dz = bz - a.z, far = Math.max(Math.hypot(dx, dz), 1e-3), ex = dx / far, ez = dz / far, weight = T.chain * 9.81 * 0.87, hangs = !a.down, P = this.pts, at = this.at
    /** The place d metres down the chain from the roller. */
    const put = (d: number, o: number, to: { [n: number]: number }) => { if (hangs) { const t = Math.min(d / a.out, 1); to[o] = bx - b.x - dx * t; to[o + 1] = by + (a.y - by) * t; to[o + 2] = bz - b.z - dz * t } else { onChain(a.hang, weight, far, Math.max(a.out - d, 0), at); to[o] = a.x + ex * at[0] - b.x; to[o + 1] = a.y + at[1]; to[o + 2] = a.z + ez * at[0] - b.z } }
    const shown = Math.min(LINKS, Math.floor(a.out / PITCH)), end = shown * PITCH, S = this.spot.array as Float32Array, W = this.way.array as Float32Array; let px = bx - b.x, py = by, pz = bz - b.z
    for (let i = 0; i < shown; i++) { put((i + 1) * PITCH, 0, P); const vx = P[0] - px, vy = P[1] - py, vz = P[2] - pz, l = Math.hypot(vx, vy, vz) || 1; S[i * 3] = (P[0] + px) / 2; S[i * 3 + 1] = (P[1] + py) / 2; S[i * 3 + 2] = (P[2] + pz) / 2; W[i * 4] = vx / l; W[i * 4 + 1] = vy / l; W[i * 4 + 2] = vz / l; W[i * 4 + 3] = i & 1; px = P[0]; py = P[1]; pz = P[2] }
    this.links.instanceCount = shown; this.spot.needsUpdate = this.way.needsUpdate = true; this.line.visible = a.out > end + 0.1
    if (this.line.visible) {
      for (let i = 0; i < RINGS; i++) put(end + (a.out - end) * (i / (RINGS - 1)) ** 1.4, i * 3, P)
      for (let i = 0; i < RINGS; i++) { const u = Math.min(i + 1, RINGS - 1) * 3, v = Math.max(i - 1, 0) * 3; let tx = P[u] - P[v], ty = P[u + 1] - P[v + 1], tz = P[u + 2] - P[v + 2]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; let sx = -tz, sz = tx; const m = Math.hypot(sx, sz); if (m < 0.01) { sx = 1; sz = 0 } else { sx /= m; sz /= m } const ux = -ty * sz, uy = tx * sz - tz * sx, uz = ty * sx
        for (let k = 0; k < SIDES; k++) { const r = k / SIDES * 2 * Math.PI, c = Math.cos(r), s = Math.sin(r), o = i * SIDES + k; this.pos.setXYZ(o, P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); this.nor.setXYZ(o, sx * c + ux * s, uy * s, sz * c + uz * s) } }
      this.pos.needsUpdate = this.nor.needsUpdate = true
    }
    // Hanging, it dangles ring up. On the bottom it lies along the pull, dug in as far as it has set.
    const h = this.hook; h.position.set(a.x - b.x, a.y + (hangs ? 0 : 0.14 - 0.12 * a.set), a.z - b.z); if (hangs) h.rotation.set(0, -b.heading, -Math.PI / 2, 'YXZ'); else h.rotation.set(0, Math.atan2(-ez, ex) + Math.PI, 0.1 * a.set, 'YXZ')
  }
}
