// The fishing rod in its holder on the starboard quarter, bent by the pull on the line, and the line down to the hook. Both are one thin tube, worked out afresh each frame.
import * as THREE from 'three/webgpu'
import { attribute, varying, vec3, vec4, float, normalize, positionWorld, cameraPosition, reflect, dot, max, uniform, modelWorldMatrix } from 'three/tsl'
/** Whatever the rod stands in. */ export interface Holder { x: number; z: number; world: (x: number, y: number, z: number) => [number, number, number] }
import { breadth, sheer } from '../sim/ketch.ts'
import { behindWater, curved, finish, litBy, skyNow, sunHere, trueHeight, U } from './shared.ts'
type N = any
/** Where the rod stands, in her own metres: butt, and the way it points, starboard, up and a little aft. */
const X = -4.5, BUTT: [number, number, number] = [X, sheer(X) - 0.02, breadth(X) - 0.05], WAY: [number, number, number] = [-0.24, 0.62, 0.747], LONG = 2.5, /** The same in the tinny: held over her starboard side. */ BUTT2: [number, number, number] = [-0.25, 0.42, 0.34], WAY2: [number, number, number] = [0.3, 0.6, 0.742], ROD = 18, STRING = 26, SIDES = 6, RINGS = ROD + STRING
export class Tackle {
  /** In the tinny, not on the ketch's quarter. */ small = false; group = new THREE.Group(); /** Its tip, from her middle, m; heights as she has them. */ tip = new THREE.Vector3(); private pos = new THREE.BufferAttribute(new Float32Array(RINGS * SIDES * 3), 3); private nor = new THREE.BufferAttribute(new Float32Array(RINGS * SIDES * 3), 3); private col = new THREE.BufferAttribute(new Float32Array(RINGS * SIDES * 4), 4); private thin: N = uniform(0.0005); private P = new Float32Array(RINGS * 3); private bend = new THREE.Vector3(); /** How far the tip has bent, following the pull a little late: a rod has weight. */ private bent = new THREE.Vector3(); private sag = 0
  private a = new THREE.Vector3(); private b = new THREE.Vector3(); private hook = new THREE.Vector3()
  constructor() {
    const g = new THREE.BufferGeometry(), index: number[] = []; for (let i = 0; i < RINGS - 1; i++) if (i !== ROD - 1) for (let k = 0; k < SIDES; k++) { const a = i * SIDES + k, b = i * SIDES + (k + 1) % SIDES; index.push(a, b, a + SIDES, b, b + SIDES, a + SIDES) }
    for (const x of [this.pos, this.nor, this.col]) x.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setAttribute('skin', this.col); g.setIndex(index)
    const p: N = attribute('position', 'vec3'), n: N = attribute('normal', 'vec3'), c: N = attribute('skin', 'vec4'), away = (modelWorldMatrix as N).mul(vec4(p, 1)).xyz.sub(cameraPosition).length() as N, at = p.add(n.mul(max(c.w, away.mul(this.thin)))) as N, m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), v = normalize(positionWorld.sub(cameraPosition)) as N, q = normalize(varying(n)) as N, r = reflect(v, q) as N
    m.positionNode = curved(at); m.vertexNode = behindWater(at); m.outputNode = finish(trueHeight(at))(litBy(varying(c.xyz), q, float(1)).add(skyNow(normalize(vec3(r.x, r.y.abs().max(0.02), r.z)), float(3)).mul(0.08)).add(sunHere.mul(max(dot(r, U.sun), 0).pow(60)).mul(0.5))) as N
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; this.group.add(mesh); this.group.visible = false
  }
  /** Works out the rod for this pull (N) towards the hook, both in world metres. Call before asking for the tip. */
  flex(b: Holder, hook: [number, number, number] | null, pull: number, dt = 1) {
    const B = this.small ? BUTT2 : BUTT, W = this.small ? WAY2 : WAY, [x, y, z] = b.world(...B), [u, v, w] = b.world(B[0] + W[0] * LONG, B[1] + W[1] * LONG, B[2] + W[2] * LONG); this.a.set(x - b.x, y, z - b.z); this.b.set(u - b.x, v, w - b.z); this.tip.copy(this.b)
    // Bends towards the pull: a light tip at first, the whole rod under a heavy load.
    if (hook) this.bend.set(hook[0] - b.x, hook[1], hook[2] - b.z).sub(this.b).normalize().multiplyScalar(1.35 * (1 - Math.exp(-pull / 28))); else this.bend.set(0, 0, 0)
    this.bent.lerp(this.bend, 1 - Math.exp(-dt * 10)); { this.tip.add(this.bent); const l = this.tip.clone().sub(this.a), over = l.length() / LONG; if (over > 0.98) this.tip.copy(this.a).add(l.multiplyScalar(0.98 / over)) }
  }
  /** hook: where the line ends, or null when it is wound in. slack: how much longer the line is than the way there, m. */
  place(b: Holder, ox: number, oz: number, hook: [number, number, number] | null, slack: number, fov: number, tall: number, on: boolean) {
    this.group.visible = on; if (!on) return; this.group.position.set(b.x - ox, 0, b.z - oz); this.thin.value = Math.tan(fov * Math.PI / 360) / tall * 0.55; const P = this.P, A = this.a, B = this.b, T = this.tip
    for (let i = 0; i < ROD; i++) { const t = i / (ROD - 1), s = t * t * (0.35 + 0.65 * t), o = i * 3; P[o] = A.x + (B.x - A.x) * t + (T.x - B.x) * s; P[o + 1] = A.y + (B.y - A.y) * t + (T.y - B.y) * s; P[o + 2] = A.z + (B.z - A.z) * t + (T.z - B.z) * s }
    if (hook) this.hook.set(hook[0] - b.x, hook[1], hook[2] - b.z); else this.hook.copy(T).setY(T.y - 0.5); const H = this.hook, sag = this.sag += (Math.min(Math.max(slack, 0), 3) * 0.5 - this.sag) * 0.12
    for (let i = 0; i < STRING; i++) { const t = i / (STRING - 1), o = (ROD + i) * 3; P[o] = T.x + (H.x - T.x) * t; P[o + 1] = T.y + (H.y - T.y) * t - sag * 4 * t * (1 - t); P[o + 2] = T.z + (H.z - T.z) * t }
    for (let i = 0; i < RINGS; i++) {
      const lo = i < ROD ? 0 : ROD, hi = i < ROD ? ROD - 1 : RINGS - 1, u = Math.min(i + 1, hi) * 3, v = Math.max(i - 1, lo) * 3; let x = P[u] - P[v], y = P[u + 1] - P[v + 1], z = P[u + 2] - P[v + 2]; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; let sx = -z, sz = x; const m = Math.hypot(sx, sz); if (m < 0.01) { sx = 1; sz = 0 } else { sx /= m; sz /= m } const ux = -y * sz, uy = x * sz - z * sx, uz = y * sx, t = i / (ROD - 1), cup = i < 3, grip = i < 5, ring = i < ROD && i > 5 && i % 3 === 0
      const r = i < ROD ? cup ? 0.027 : grip ? 0.017 : 0.0075 * (1 - t) + 0.0015 + (ring ? 0.004 : 0) : 0.0004, c = i < ROD ? cup ? 0.45 : grip ? 0.02 : ring ? 0.09 : 0.035 : 0.42; for (let k = 0; k < SIDES; k++) { const a = k / SIDES * 6.2832, q = Math.cos(a), s = Math.sin(a), o = i * SIDES + k; this.pos.setXYZ(o, P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); this.nor.setXYZ(o, sx * q + ux * s, uy * s, sz * q + uz * s); this.col.setXYZW(o, c, c * (i < ROD && !grip && !ring ? 0.7 : 1), c, r) }
    } this.pos.needsUpdate = this.nor.needsUpdate = this.col.needsUpdate = true
  }
}
