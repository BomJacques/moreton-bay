// Reflections of the beacons. From the eye to each lamp runs a ribbon laid on the water, wide enough to hold every wave that could throw its light this way.
// Each point of it asks, as the sea does for the sun and moon, how much of the water there is tilted just so. Glass gives a sharp mirrored point, a breeze a long broken streak.
import * as THREE from 'three/webgpu'
import { attribute, varying, vec2, vec3, vec4, float, cameraPosition, cameraProjectionMatrix, modelViewMatrix, modelWorldMatrix, positionLocal, dFdx, dFdy, dot, max, min, sqrt, exp, log2, normalize, clamp, step, fract, floor, select } from 'three/tsl'
import { SUN_LUX } from '../sim/moon.ts'
import { U, drop, rainBetween, groundAt } from './shared.ts'
import type { Field } from './field.ts'
type N = any
/** Strength of each lamp in candela: a small channel light seen 4 to 5 miles off. The map gives no strengths, so this is estimated. */
const CANDELA = 40, REACH = 5000, STEPS = 28
export function makeStreaks(lamps: { at: THREE.Vector3; colour: [number, number, number]; beat: number[]; candela?: number }[], f: Field, time: N, power: N): THREE.Mesh {
  const g = new THREE.InstancedBufferGeometry(), pos: number[] = [], idx: number[] = []; for (let i = 0; i <= STEPS; i++) pos.push(i / STEPS, -1, 0, i / STEPS, 1, 0); for (let i = 0; i < STEPS; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3)
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.instanceCount = lamps.length
  const inst = (k: string, d: number[], n: number) => g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(d), n)); inst('spot', lamps.flatMap(l => l.at.toArray()), 3); inst('glow', lamps.flatMap(l => l.colour), 3); inst('beat', lamps.flatMap(l => l.beat), 4); inst('strong', lamps.map(l => (l.candela ?? CANDELA) / SUN_LUX), 1)
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), w = f.w
  const a: N = attribute('position', 'vec3'), beat: N = attribute('beat', 'vec4'), base = (modelWorldMatrix.mul(vec4(0, 0, 0, 1)) as N).xyz, lamp0 = (modelWorldMatrix.mul(vec4(attribute('spot', 'vec3') as N, 1)) as N).xyz.sub(cameraPosition) as N
  const D = lamp0.xz.length() as N, E = cameraPosition.y.sub(U.tide).max(0.2) as N, H = lamp0.y.add(E).sub(drop(lamp0.xz)).max(0.3) as N, dir = lamp0.xz.div(D) as N
  const ph = fract(time.div(beat.x).add(beat.w)).mul(beat.x) as N, k = floor(ph.div(beat.z)) as N, lit = step(k, beat.y.sub(0.5)).mul(step(ph.sub(k.mul(beat.z)), beat.z.mul(0.4))).mul(step(D, REACH)).mul(step(D, E.mul(60).add(1500))) as N
  // Nearer than this the water would have to stand steeper than waves do.
  const s0 = min(E.mul(0.9), D.mul(0.3)), s = s0.mul((D.mul(0.997).div(s0) as N).pow(a.x)) as N, wide = E.mul(D.sub(s)).add(H.mul(s)).div(D).mul(0.4).add(s.mul(0.004)).mul(lit) as N
  const flat = dir.mul(s).add(vec2(dir.y.negate(), dir.x).mul(a.y.mul(wide))) as N
  m.positionNode = vec3(flat.x, U.tide.add(f.move(flat, max(float(0.4), s.mul(0.01)), 2).y).sub(drop(flat)), flat.y).add(vec3(cameraPosition.x, 0, cameraPosition.z)).sub(base) as N
  const c = cameraProjectionMatrix.mul(modelViewMatrix).mul(vec4(positionLocal, 1)) as N; m.vertexNode = vec4(c.xy, c.z.mul(1.06), c.w)           // drawn a little nearer than it is, so that it lies on the waves and not inside them
  const p: N = varying(flat), lamp: N = varying(vec3(lamp0.x, H, lamp0.z)), eye: N = varying(E), glow: N = varying((attribute('glow', 'vec3') as N).mul(lit).mul(rainBetween((modelWorldMatrix.mul(vec4(attribute('spot', 'vec3') as N, 1)) as N).xz)))
  const dx = dFdx(p) as N, dy = dFdy(p) as N, A = max(dot(dx, dx), dot(dy, dy)), B = min(dot(dx, dx), dot(dy, dy)), foot = max(sqrt(A).div(8), sqrt(B)).max(1e-5) as N, lods = vec4(...f.texel.map((t: N) => log2(foot.div(t)).max(0)) as [N, N, N, N])
  const cm = f.calm(p), rp = f.ripple(p, foot), gain = [cm, cm, rp, rp]; let sl: N = vec2(0); w.bands.forEach((_, i) => { sl = sl.add(f.two((v: N) => w.slope(i, v), p, i).xy.mul(gain[i])) })
  const wet = groundAt(p.add(cameraPosition.xz)).y.max(0).mul(U.wet), slope = sl.clamp(-1.6, 1.6) as N, sv = w.lost(lods, vec4(cm, cm, rp, rp)).add((w.fine as N).mul(rp.mul(rp))).add(wet.div(40).min(1).mul(0.009)).add(1.5e-5) as N
  const P = vec3(p.x, 0, p.y), v = normalize(P.sub(vec3(0, eye, 0))) as N, to = lamp.sub(P) as N, r2 = dot(to, to), l = to.div(sqrt(r2)) as N, hv = normalize(l.sub(v)) as N, n = normalize(vec3(slope.x.negate(), 1, slope.y.negate())) as N, hs = hv.xz.negate().div(hv.y.max(0.02)).sub(slope) as N
  const pr = exp(hs.x.mul(hs.x).div(sv.x).add(hs.y.mul(hs.y).div(sv.y)).mul(-0.5)).div(sqrt(sv.x.mul(sv.y)).mul(2 * Math.PI)), sigma = sqrt(sv.x.add(sv.y).mul(0.5)), hide = (q: N): N => { const t = q.div(sqrt(float(1).sub(q.mul(q)).max(1e-6))).div(sigma.mul(1.4142)); return select(t.lessThan(1.6), float(1).sub(t.mul(1.259)).add(t.mul(t).mul(0.396)).div(t.mul(3.535).add(t.mul(t).mul(2.181)).max(1e-4)), float(0)) }
  const cv = max(dot(v.negate(), n), 0.004), cl = max(dot(l, n), 0.004), F = float(0.02).add(float(1).sub(clamp(dot(hv, l), 0, 1)).pow(5).mul(0.98))
  const E0 = U.gain.mul(varying(attribute('strong', 'float'))).div(r2), out = E0.mul(F).mul(pr).div(hv.y.max(0.02).pow(4)).div(cv.mul(4).mul(hide(cv).add(hide(cl)).add(1))) as N
  // Turned down a little from the sum, at the user's request.
  m.outputNode = vec4(glow.mul(min(out.mul(0.7), power.mul(0.4))), 1) as N
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5.5; return mesh
}
