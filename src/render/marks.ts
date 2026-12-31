// Shipping marks: every beacon and buoy where the map says it stands. Shapes and colours follow the IALA rules for region A, which Australia uses: red to port and green to starboard coming in.
// Positions, colours, top marks and light rhythms come from OpenStreetMap. Pile thickness, heights and buoy sizes are typical ones: estimated.
import * as THREE from 'three/webgpu'
import { dot, attribute, varying, vec3, vec4, float, uniform, positionWorld, cameraPosition, modelWorldMatrix, normalize, smoothstep, max, step, fract, floor, sin, mx_noise_float, mix } from 'three/tsl'
import type { Terrain } from '../sim/terrain.ts'
import type { Solid } from './close.ts'
import type { Field } from './field.ts'
import { makeStreaks } from './streaks.ts'
import { U, curved, finish, litBy, behindWater, trueHeight, rainBetween } from './shared.ts'
type N = any
export interface Mark { x: number; z: number; kind: string; float: boolean; colour: string; category?: string; shape?: string; top?: string; name?: string; light?: { character: string; colour?: string; group?: string; period?: string; height?: string } }
const RGB: Record<string, [number, number, number]> = { red: [0.42, 0.018, 0.016], green: [0.012, 0.2, 0.065], yellow: [0.6, 0.38, 0.015], black: [0.014, 0.014, 0.016], white: [0.62, 0.62, 0.6], blue: [0.02, 0.09, 0.36], orange: [0.55, 0.14, 0.01], grey: [0.22, 0.22, 0.21], wood: [0.115, 0.095, 0.075] }
const rgb = (n: string) => RGB[n] ?? RGB.grey
interface Shape { pos: number[]; nor: number[]; col: number[]; base: number[]; bob: number[] }
export class Marks {
  group = new THREE.Group(); list: Mark[]; solids: Solid[] = []; private lamps: { mark: Mark; at: THREE.Vector3; colour: [number, number, number] }[] = []; time = uniform(0); power = uniform(1); /** How well a small lamp shows against the light of day: 1 at night, 0 in full daylight. */ private dim: N = uniform(1)
  private streaks: THREE.Mesh; private middle = { x: 0, z: 0 }
  constructor(marks: Mark[], terrain: Terrain, field: Field) {
    this.list = marks; const s: Shape = { pos: [], nor: [], col: [], base: [], bob: [] }, tip: [number, number, number][] = []
    marks.forEach((m, k) => {
      const bed = terrain.height(m.x, m.z), afloat = m.float && bed < -0.6, put = (g: THREE.BufferGeometry, c: [number, number, number], y: number, dx = 0, dz = 0) => {
        const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position, n = q.attributes.normal; for (let i = 0; i < p.count; i++) { s.pos.push(p.getX(i) + dx, p.getY(i) + y, p.getZ(i) + dz); s.nor.push(n.getX(i), n.getY(i), n.getZ(i)); s.col.push(...c); s.base.push(m.x, afloat ? 0 : 0, m.z); s.bob.push(afloat ? 1 : 0) } }
      const tube = (r0: number, r1: number, h: number, seg = 12, rings = 1) => new THREE.CylinderGeometry(r1, r0, h, seg, rings), bands = m.colour.split(';'), main = rgb(bands[0]), big = m.shape === 'tower' || m.shape === 'pillar'
      let y = 0                                                          // top of the body
      if (afloat) {
        const r = m.shape === 'spar' ? 0.22 : m.category === 'mooring' ? 0.45 : big ? 1.3 : 0.75, h = m.shape === 'spar' ? 2.6 : m.category === 'mooring' ? 0.4 : big ? 3.4 : 1.7
        put(tube(r * 0.9, r, 0.8, 18), main, 0.05); bands.forEach((_, i) => put(m.shape === 'conical' ? tube(r * 0.75 * (1 - i / bands.length * 0.9), Math.max(r * 0.75 * (1 - (i + 1) / bands.length * 0.9), 0.05), h / bands.length, 16) : tube(r * (big ? 0.5 : 0.62), r * (big ? 0.36 : 0.62), h / bands.length, 16), rgb(bands[bands.length - 1 - i]), 0.45 + h * (i + 0.5) / bands.length)); y = 0.45 + h
      } else {
        const ground = Math.min(bed, 6), head = Math.max(ground, 0) + (m.kind === 'pile' ? 2.4 : m.category === 'leading' ? 6.5 : big ? 5.5 : 4.2), r = m.kind === 'pile' ? 0.17 : big ? 0.4 : 0.21
        put(tube(r, r * 0.92, head - ground + 1.5, 12, 16), m.kind === 'pile' ? rgb('wood') : rgb('grey'), (head + ground - 1.5) / 2); y = head
        if (m.kind !== 'pile') { const h = 1.5, w = big ? 1.1 : 0.55; bands.forEach((_, i) => put(tube(w * 0.62, w * 0.62, h / bands.length, 14), rgb(bands[bands.length - 1 - i]), head + h * (i + 0.5) / bands.length)); if (m.category === 'leading') { const t = new THREE.ConeGeometry(1.1, 1.9, 3); t.rotateX(Math.PI * (this.back(m) ? 1 : 0)); put(t, rgb('white'), head + 1) } y = head + h }
        this.solids.push({ x: m.x, z: m.z, size: Math.max(r * 2.3, 0.85), top: head })
      }
      // Top marks: can to port, cone to starboard, two cones for the compass marks, two balls for danger, a cross for special.
      const cone = (up: boolean, at: number, c = rgb('black')) => { const g = new THREE.ConeGeometry(0.3, 0.55, 12); if (!up) g.rotateX(Math.PI); put(g, c, at) }
      const rod = y; if (m.kind === 'lateral') { if (m.category === 'port') put(tube(0.24, 0.24, 0.5), rgb('red'), y + 0.45); else cone(true, y + 0.48, rgb('green')); y += 0.78 }
      if (m.kind === 'cardinal') { const [low, high] = ({ north: [true, true], south: [false, false], east: [false, true], west: [true, false] } as Record<string, [boolean, boolean]>)[m.category ?? 'north'] ?? [true, true]; cone(low, y + 0.45); cone(high, y + 1.1); y += 1.45 }
      if (m.kind === 'danger') { for (const a of [0.4, 0.95]) put(new THREE.SphereGeometry(0.24, 12, 8), rgb('black'), y + a); y += 1.25 }
      if (m.kind === 'special' && (m.top ?? '').startsWith('x')) { for (const a of [-0.785, 0.785]) { const g = new THREE.BoxGeometry(0.75, 0.11, 0.07); g.rotateZ(a); put(g, rgb('yellow'), y + 0.42) } y += 0.72 }
      if (y > rod) put(tube(0.035, 0.035, y - rod + 0.05, 6), rgb('grey'), (y + rod) / 2)
      if (m.light) { put(tube(0.09, 0.09, 0.22, 10), rgb('grey'), y + 0.1); tip.push([m.x, y + 0.26, m.z]); this.lamps.push({ mark: m, at: new THREE.Vector3(m.x, y + 0.26, m.z), colour: rgb((m.light.colour ?? 'white').split(';')[0]).map(v => Math.min(v * 2.4, 1)) as [number, number, number] }) }
      void k
    })
    const g = new THREE.BufferGeometry(), set = (g: THREE.BufferGeometry, k: string, d: number[], n: number) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(d), n)); set(g, 'position', s.pos, 3); set(g, 'normal', s.nor, 3); set(g, 'paint', s.col, 3); set(g, 'stand', s.base, 3); set(g, 'bob', s.bob, 1)
    const m = new THREE.MeshBasicNodeMaterial(), p: N = attribute('position', 'vec3'), n0: N = attribute('normal', 'vec3'), at: N = attribute('stand', 'vec3'), bob: N = attribute('bob', 'float'), eye: N = field.eye
    // A buoy rides the long waves, leans with their slope and a little with the current's push; a pile stays put.
    const here = at.xz.sub(eye), lift = field.height(here, 1.2), tilt = field.slope(here, 2.5, 2).mul(0.75) as N, leaned = vec3(p.x.sub(tilt.x.mul(p.y)), p.y.add(p.x.mul(tilt.x)).add(p.z.mul(tilt.y)), p.z.sub(tilt.y.mul(p.y)))
    const q: N = mix(p, leaned.add(vec3(0, lift.add(U.tide), 0)), bob), local: N = q.add(vec3(at.x, 0, at.z)), h = trueHeight(local); m.positionNode = curved(local); m.vertexNode = behindWater(local)
    const low = h.sub(mix(U.tide, U.tide.mul(0), bob.oneMinus())), w: N = varying(local), rust = mx_noise_float(w.mul(vec3(2.1, 0.8, 2.1))).mul(0.5).add(0.5), paint: N = varying(attribute('paint', 'vec3')), wet = float(1).sub(smoothstep(0.35, 0.95, h.add(mx_noise_float(w.mul(3)).mul(0.25)))).mul((varying(bob) as N).oneMinus())
    m.outputNode = finish(h)(litBy(mix(paint.mul(rust.mul(0.3).add(0.78)), vec3(0.045, 0.05, 0.026), wet.mul(0.9)), normalize(varying(n0)), float(1)) as N); void low; void step; void max
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; this.group.add(mesh)
    // Lights: a small lamp that never shrinks below about a pixel and a half, seen only while it flashes. Its brightness on screen is held steady against the exposure, so that its colour can be read: a real lamp's strength is not modelled.
    const lg = new THREE.InstancedBufferGeometry(), sp = new THREE.IcosahedronGeometry(1, 1); lg.setAttribute('position', sp.attributes.position); const L = this.lamps, inst = (k: string, d: number[], n: number) => lg.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(d), n))
    inst('spot', L.flatMap(l => [l.at.x, l.at.y, l.at.z]), 3); inst('glow', L.flatMap(l => l.colour), 3); inst('beat', L.flatMap((l, i) => rhythm(l.mark, i)), 4); lg.instanceCount = L.length
    const lm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), spot: N = attribute('spot', 'vec3'), beat: N = attribute('beat', 'vec4'), P: N = attribute('position', 'vec3'), away = (modelWorldMatrix.mul(vec4(spot, 1)) as N).xyz.sub(cameraPosition).length(), size = max(float(0.09), away.mul((U.night as N).mul(0.0009).add(0.0011))) as N
    lm.positionNode = curved(spot.add(P.mul(size))); const ph = fract((this.time as N).div(beat.x).add(beat.w)).mul(beat.x), k = floor(ph.div(beat.z)), round = smoothstep(0, 0.75, dot(normalize(varying(P)), normalize(cameraPosition.sub(positionWorld)))) as N, onNow = step(k, beat.y.sub(0.5)).mul(step(ph.sub(k.mul(beat.z)), beat.z.mul(0.4)))
    lm.outputNode = vec4((varying(attribute("glow", "vec3")) as N).mul(this.power), varying(onNow.mul(rainBetween((modelWorldMatrix.mul(vec4(spot, 1)) as N).xz)).mul(max(this.dim, smoothstep(140, 25, away).mul(0.55)))).mul(round)); void sin; void positionWorld
    const lamp = new THREE.Mesh(lg, lm); lamp.frustumCulled = false; lamp.renderOrder = 6; this.group.add(lamp)
    this.streaks = makeStreaks(L.map((l, i) => ({ at: l.at, colour: l.colour, beat: rhythm(l.mark, i) })), field, this.time, this.power); this.group.add(this.streaks)
  }
  private back(m: Mark) { return /rear/i.test(m.name ?? '') }
  /** Everything here is kept in world metres near the middle of the map; the origin is taken off as it is drawn. */
  place(ox: number, oz: number, t: number, exposure: number, lux: number) { this.dim.value = Math.min(Math.max((3.3 - Math.log10(lux)) / 1.8, 0), 1); this.group.position.set(this.middle.x - ox, 0, this.middle.z - oz); this.time.value = t; this.power.value = 1.8 / exposure; this.streaks.visible = (U.gain.value as number) > 1.5 && !!U.water.value && !U.under.value }
  near(x: number, z: number, r: number) { return this.solids.filter(s => Math.abs(s.x - x) < r && Math.abs(s.z - z) < r) }
}
/** Period in seconds, flashes in a group, seconds from one to the next, and a head start so that they do not all blink together. */
export function rhythm(m: Mark, i: number): [number, number, number, number] {
  const l = m.light!, c = l.character, quick = /Q/.test(c), period = parseFloat(l.period ?? '') || (quick ? 1 : 4), group = parseInt(l.group ?? '') || 1
  return [Math.max(period, 0.5), c === 'F' ? 1 : quick && period <= 1.2 ? 1 : group, c === 'F' ? period * 3 : /VQ/.test(c) ? 0.5 : quick ? 1 : Math.min(period / group * 0.6, 1.5), i * 0.381966 % 1]
}
