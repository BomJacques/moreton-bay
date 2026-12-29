// The Tangalooma Wrecks as simple shapes. The line they lie on is measured from satellite (Sentinel-2, 10 m).
// Each hull's size, lean and upperworks are invented to suit: visual only.
import * as THREE from 'three/webgpu'
import { mx_noise_float, positionWorld, vec3, mix, normalWorld, normalize, float, smoothstep } from 'three/tsl'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { ORIGIN } from '../sim/geo.ts'
import type { Solid } from './close.ts'
import type { Terrain } from '../sim/terrain.ts'
import { U, curved, trueHeight, finish, behindWater, litBy } from './shared.ts'

const LINE: [number, number][] = [[180, 140], [180, 168], [190, 192], [199, 215], [195, 238], [199, 266], [207, 293]]
  .map(([px, py]) => [536656.4 + (px - 256) * 2.734 - ORIGIN.e, ORIGIN.n - (6995346 + (256 - py) * 2.734)])
export const WRECKS_AT = LINE[3]
let seed = 1963
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }

function hull(len: number, beam: number, deep: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(len, deep, beam, 14, 12, 4).toNonIndexed(), p = g.attributes.position
  const jag = new Map<string, number>()
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = x / len * 2, k = `${x.toFixed(1)},${z.toFixed(1)}`
    if (!jag.has(k)) jag.set(k, rnd() < 0.3 ? rnd() * deep * 0.5 : rnd() * 0.3)
    const taper = (1 - Math.max(t, 0) ** 3 * 0.92) * (1 - Math.max(-t, 0) ** 4 * 0.45) * (0.72 + 0.28 * (y / deep + 0.5))
    p.setXYZ(i, x + Math.max(t, 0) * (y / deep) * 2, y + (y > deep * 0.49 ? t * t * 1.1 - jag.get(k)! : 0), z * taper)
  }
  return g
}
export function makeWrecks(terrain: Terrain): { mesh: THREE.Mesh; x: number; z: number; solids: Solid[] } {
  const solids: Solid[] = []
  const parts: THREE.BufferGeometry[] = [], M = new THREE.Matrix4(), q = new THREE.Quaternion(), [ox, oz] = WRECKS_AT, count = 15
  for (let k = 0; k < count; k++) {
    const t = (k + 0.5) / count * (LINE.length - 1), i = Math.floor(t), u = t - i, a = LINE[i], b = LINE[i + 1]
    const x = a[0] + (b[0] - a[0]) * u + (rnd() - 0.5) * 9, z = a[1] + (b[1] - a[1]) * u, along = Math.atan2(-(b[1] - a[1]), b[0] - a[0])
    const len = 24 + rnd() * 22, beam = len * (0.2 + rnd() * 0.05), top = 1.6 + rnd() * 2.6, bed = terrain.height(x, z), deep = Math.max(top - bed + 0.8, 3)
    const g = [hull(len, beam, deep)]
    const box = (l: number, h: number, w: number, px: number, py: number) => { const e = new THREE.BoxGeometry(l, h, w).toNonIndexed(); e.rotateZ((rnd() - 0.5) * 0.25); e.translate(px, deep / 2 + py + h / 2 - 0.7, 0); g.push(e) }
    if (rnd() < 0.62) { const l = len * (0.16 + rnd() * 0.16), h = 2.4 + rnd() * 2.2, px = (rnd() - 0.6) * len * 0.4; box(l, h, beam * 0.62, px, 0); if (rnd() < 0.55) box(l * 0.55, 2.2, beam * 0.42, px, h - 0.3) }
    if (rnd() < 0.5) { const r = 0.7 + rnd() * 0.5, h = 4 + rnd() * 3.5, c = new THREE.CylinderGeometry(r, r, h, 12).toNonIndexed(); c.rotateZ((rnd() - 0.5) * 0.6); c.translate((rnd() - 0.5) * len * 0.35, deep / 2 + h / 2, 0); g.push(c) }
    const tip = (rnd() - 0.5) * 0.3, yaw = along + (rnd() - 0.5) * 0.5; solids.push({ x, z, size: beam * 0.8, long: len, turn: -yaw, top: top - 0.4 })
    q.setFromEuler(new THREE.Euler(tip, yaw, (rnd() - 0.5) * 0.1, 'YXZ'))
    M.compose(new THREE.Vector3(x - ox, top - deep / 2, z - oz), q, new THREE.Vector3(1, 1, 1))
    for (const e of g) { e.computeVertexNormals(); parts.push(e.applyMatrix4(M)) }
  }
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), h: any = trueHeight(), w: any = positionWorld.add(vec3(U.origin.x, 0, U.origin.y))
  const n = mx_noise_float(w.mul(vec3(0.9, 0.35, 0.9))).mul(0.5).add(0.5)
  const paint = mix(mix(vec3(0.1, 0.06, 0.045), vec3(0.3, 0.14, 0.07), n), vec3(0.035, 0.036, 0.02), smoothstep(1, 0.2, h))   // weed below high water
  m.positionNode = curved(); m.vertexNode = behindWater(); m.outputNode = finish(h)(litBy(paint, normalize(normalWorld), float(1)))
  const mesh = new THREE.Mesh(mergeGeometries(parts), m); mesh.frustumCulled = false
  return { mesh, x: ox, z: oz, solids }
}
