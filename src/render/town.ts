// Redcliffe: houses, larger buildings, jetties, bridges, sea-wall rock and lamps, where the maps have them (tools/build_redcliffe.py). Roofs, colours, windows, which rooms are lit and how strong each lamp is are made up.
import * as THREE from 'three/webgpu'
import { attribute, varying, vec2, vec3, vec4, float, uniform, select, normalize, cross, positionWorld, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, modelWorldMatrix, smoothstep, max, step, fract, floor, sin, cos, mix, dot, fwidth, reflect, log2 } from 'three/tsl'
import { HOUSE, type Town, type TownPlan } from '../sim/town.ts'
import type { Terrain } from '../sim/terrain.ts'
import { Shape, tight, loose, WHITE, CONCRETE, STEEL, TIMBER, type V } from './harbour.ts'
import { share } from './share.ts'
import { U, clearTo, onLand, behindWater, curved, drop, finish, litBy, rainBetween, skyNow, sunHere, townLight, townLamps, trueHeight } from './shared.ts'
type N = any
const CELL = 800, POSTS = 450, ROCKS = 900
/** Candela of a street lamp seen from the side: a few thousand lumens spread downward. Estimated. */
const CANDELA = 1500, SODIUM: V = [1, 0.56, 0.2], PALE: V = [1, 0.88, 0.7], MIXED: V = [1, 0.74, 0.44]
const chance = (a: number, b = 0) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v) }
const pick = <T,>(l: T[], r: number) => l[Math.min(Math.floor(r * l.length), l.length - 1)]
// Reflectances. Queensland houses: pale walls, brick, painted boards; roofs of pale or grey steel and terracotta or brown tiles.
const WALLS: V[] = [[0.6, 0.59, 0.55], [0.62, 0.61, 0.58], [0.55, 0.5, 0.42], [0.5, 0.47, 0.41], [0.3, 0.17, 0.11], [0.36, 0.24, 0.17], [0.4, 0.45, 0.47], [0.44, 0.45, 0.43], [0.52, 0.44, 0.33]]
const ROOFS: V[] = [[0.5, 0.5, 0.48], [0.42, 0.43, 0.42], [0.19, 0.2, 0.21], [0.11, 0.115, 0.12], [0.27, 0.105, 0.06], [0.23, 0.1, 0.065], [0.13, 0.085, 0.065], [0.3, 0.28, 0.25], [0.1, 0.15, 0.12], [0.33, 0.12, 0.08]]
const TOWERS: V[] = [[0.64, 0.64, 0.62], [0.62, 0.61, 0.57], [0.5, 0.56, 0.6], [0.58, 0.52, 0.43], [0.62, 0.62, 0.6]]
/** thin: draws less of itself the further off it is, metres. */
interface Cell { mesh: THREE.Mesh; x: number; z: number; reach: number; thin?: (d: number) => void }
export class TownView {
  group = new THREE.Group(); near = false; private cx: number; private cz: number; private cells: Cell[] = []
  private lamp: N = uniform(0); /** Share of rooms with a light on. */ private awake: N = uniform(0.5); private thin: N = uniform(0.0005); private power: N = uniform(1); private glow: THREE.Mesh;
  private town: Town; private terrain: Terrain
  constructor(town: Town, plan: TownPlan, terrain: Terrain) {
    this.town = town; this.terrain = terrain; const b = town.box; this.cx = Math.round((b[0] + b[2]) / 2); this.cz = Math.round((b[1] + b[3]) / 2)
    this.homes(); this.larger(plan); this.stones(); const extra = this.works(plan), lamps = this.lampList(plan, extra); this.light(lamps); this.posts(lamps); this.glow = this.shine(lamps); this.group.add(this.glow)
  }
  private put(g: THREE.BufferGeometry, m: THREE.Material, x: number, z: number, y: number, r: number, reach = 1e9) { g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x - this.cx, y, z - this.cz), r); const mesh = new THREE.Mesh(g, m); this.group.add(mesh); this.cells.push({ mesh, x, z, reach }); return mesh }
  private bins<T>(list: T[], at: (t: T) => [number, number], size = CELL) { const m = new Map<string, T[]>(); for (const t of list) { const [x, z] = at(t), k = `${Math.floor(x / size)}/${Math.floor(z / size)}`; let l = m.get(k); if (!l) m.set(k, l = []); l.push(t) } return m }
  /** Walls and roofs in one: paint, windows, wet weather's shine left out. at: metres along the wall and up from its foot. wide, tall: spacing of windows. */
  private look(o: { local: N; n: N; wall: N; roof: N; isRoof: N; at: N; wide: N; tall: N; seed: N; glassy: N; metal: N }) {
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); const land = onLand(o.local); m.positionNode = land.at; m.vertexNode = land.clip
    const h = trueHeight(o.local) as N, n = normalize(varying(o.n)) as N, view = normalize(positionWorld.sub(cameraPosition)) as N, face = select(dot(view, n).greaterThan(0), n.negate(), n) as N, uv = varying(o.at) as N, roof = varying(o.isRoof) as N, wide = varying(o.wide) as N, tall = varying(o.tall) as N, seed = varying(o.seed) as N, glassy = varying(o.glassy) as N
    const cell = vec2(uv.x.div(wide), uv.y.div(tall)) as N, q = cell.fract() as N, room = cell.floor() as N, fx = fwidth(cell.x).max(1e-4) as N, fy = fwidth(cell.y).max(1e-4) as N, coarse = max(smoothstep(0.25, 0.8, fx), smoothstep(0.25, 0.8, fy)) as N
    // A pane covers this much of each cell's width; the share a pixel sees of it is kept as it shrinks.
    const lo = float(0.5).sub(glassy.mul(0.5)) as N, slot = (v: N, a: N, b: N, f: N): N => smoothstep(a.sub(f.mul(0.5)), a.add(f.mul(0.5)), v).mul(smoothstep(b.add(f.mul(0.5)), b.sub(f.mul(0.5)), v)), walls = roof.oneMinus() as N
    const rnd = fract(sin(dot(room.add(floor(seed.mul(9).add(0.5)).mul(1.7)), vec2(12.9898, 78.233))).mul(43758.5453)) as N, there = step(0.22, fract(rnd.mul(17.31))) as N, sharp = slot(q.x, lo, lo.oneMinus(), fx).mul(slot(q.y, float(0.32), float(0.78), fy)).mul(max(there, step(0.6, glassy))) as N
    const pane = mix(sharp, glassy.mul(0.46).mul(0.8), coarse).mul(walls).mul(step(0, uv.y)) as N, slab = slot(q.y, float(-0.2), float(0.07), fy).mul(step(0.6, glassy)).mul(walls).mul(coarse.oneMinus()) as N
    const rib = sin(uv.x.mul(Math.PI * 2 / 0.35)).mul(smoothstep(0.16, 0.06, fwidth(uv.x))).mul(roof) as N, dirt = float(1).sub(smoothstep(1.2, 0, uv.y).mul(walls).mul(0.22)) as N
    const paint = mix(mix(varying(o.wall) as N, varying(o.roof) as N, roof).mul(rib.mul(0.07).add(1)).mul(dirt).mul(slab.mul(0.35).add(1).min(1.3)), vec3(0.02, 0.025, 0.03), pane) as N
    const r = reflect(view, face) as N, F = float(0.04).add(float(0.96).mul(float(1).sub(dot(view, face).abs()).pow(5))).mul(pane.add(roof.mul(varying(o.metal)).mul(0.35))) as N, mirror = skyNow(normalize(vec3(r.x, r.y.abs().max(0.02), r.z)), float(3)) as N, spark = sunHere.mul(max(dot(r, U.sun), 0).pow(180)).mul(9) as N
    const on = mix(step(rnd, this.awake), this.awake, coarse) as N, warm = mix(vec3(1, 0.72, 0.42), vec3(0.95, 0.95, 0.9), step(0.72, fract(rnd.mul(31.7)))) as N, inside = warm.mul(this.lamp).mul(pane).mul(on).mul(fract(rnd.mul(5.13)).mul(0.5).add(0.15)) as N
    m.outputNode = finish(h, U.tide)(litBy(paint, face, float(1)).add(townLight(paint, (varying(o.local) as N).xz.add(vec2(this.cx, this.cz))).mul(face.y.mul(0.3).add(0.5))).mul(F.oneMinus()).add(mirror.add(spark).mul(F)).add(inside)); return m
  }
  /** Every house is one or more turned boxes under a hipped or gabled roof, all from one shape. */
  private homes() {
    // sx, what (0 foot, 1 wall head, 2 eave, 3 ridge), sz; and the way it faces, y above 0 for a roof.
    const p: number[] = [], f: number[] = [], quad = (c: number[][], n: number[]) => { for (const i of [0, 1, 2, 0, 2, 3]) { p.push(...c[i]); f.push(...n) } }
    for (const s of [-1, 1]) { quad([[-1, 0, s], [1, 0, s], [1, 1, s], [-1, 1, s]], [0, 0, s]); quad([[s, 0, -1], [s, 0, 1], [s, 1, 1], [s, 1, -1]], [s, 0, 0]); quad([[-1, 2, s], [1, 2, s], [1, 3, s], [-1, 3, s]], [0, 1, s]); for (const v of [[s, 2, -1], [s, 2, 1], [s, 3, 0]]) { p.push(...v); f.push(s, 1, 0) } }
    const g: N = attribute('position', 'vec3'), w: N = attribute('normal', 'vec3'), A: N = attribute('spot', 'vec4'), B: N = attribute('size', 'vec4'), D: N = attribute('dye', 'vec3'), l = B.x.mul(0.5) as N, k = B.y.mul(0.5) as N, up = B.z, hip = B.w as N        // hip above 0: rise of a hipped roof; below: of a gable
    const rise = hip.abs() as N, gable = step(hip, 0) as N, over = float(0.55), what = g.y as N, ridge = step(2.5, what) as N, eave = step(1.5, what).mul(ridge.oneMinus()) as N, top = mix(max(l.sub(k), 0.05), l.add(0.35), gable) as N
    const x = g.x.mul(mix(mix(l, l.add(over), eave), top, ridge)) as N, z = g.z.mul(mix(k, k.add(over), eave)) as N, y = mix(mix(step(0.5, what).mul(up), up.sub(0.12), eave), up.add(rise), ridge) as N, isRoof = w.y as N, end = w.x.abs() as N
    const nr = mix(vec3(0, k.add(over), w.z.mul(rise)), mix(vec3(w.x.mul(rise), k.add(over), 0), vec3(w.x, 0, 0), gable), end) as N, n0 = normalize(mix(vec3(w.x, 0, w.z), nr, isRoof)) as N, c = cos(A.w) as N, s = sin(A.w) as N, turn = (v: N): N => vec3(v.x.mul(c).sub(v.z.mul(s)), v.y, v.x.mul(s).add(v.z.mul(c)))
    const local = A.xyz.add(turn(vec3(x, y, z))) as N, along = mix(x.add(l), z.add(k), end) as N, painted = isRoof.mul(end.mul(gable).oneMinus()) as N
    const m = this.look({ local, n: turn(n0), wall: loose(D.x), roof: loose(D.y), isRoof: painted, at: vec2(mix(along, x.add(l), isRoof), y.sub(up.sub(floor(up.div(2.85)).max(1).mul(2.85)))), wide: float(3.3), tall: float(2.85), seed: D.z, glassy: select(D.z.lessThan(0), float(0), float(0.46)), metal: step(0.5, D.z.abs().mul(9.7).fract()) })
    const H = this.town.houses, list = Array.from({ length: H.length / HOUSE }, (_, i) => i)
    for (const cell of this.bins(list, i => [H[i * HOUSE], H[i * HOUSE + 1]]).values()) {
      cell.sort((a, b) => H[b * HOUSE + 2] * H[b * HOUSE + 3] - H[a * HOUSE + 2] * H[a * HOUSE + 3]); const spot = new Float32Array(cell.length * 4), size = new Float32Array(cell.length * 4), dye = new Float32Array(cell.length * 3); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9
      cell.forEach((i, j) => {
        const o = i * HOUSE, [hx, hz, L, W, a, y0, tall, seed, kind] = H.subarray(o, o + HOUSE), r = (n: number) => chance(seed + 1, n), steep = kind === 1 ? 0.08 : kind === 2 ? 0.12 : 0.36 + r(1) * 0.12, tin = r(4) < 0.55
        spot.set([hx - this.cx, y0 - 0.1, hz - this.cz, a], j * 4); size.set([L, W, tall + 0.1, W / 2 * steep * (r(2) < 0.72 && kind === 0 ? 1 : -1)], j * 4); const wall = pick(WALLS, r(3)), roof = tin ? pick(ROOFS.slice(0, 4), r(5) ** 1.3) : pick(ROOFS.slice(4), r(5)); dye.set([tight(...wall), tight(...roof), (seed + 1) / 40 * (kind ? -1 : 1)], j * 3)
        x0 = Math.min(x0, hx); x1 = Math.max(x1, hx); z0 = Math.min(z0, hz); z1 = Math.max(z1, hz)
      })
      const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); q.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(f), 3)); q.setAttribute('spot', new THREE.InstancedBufferAttribute(spot, 4)); q.setAttribute('size', new THREE.InstancedBufferAttribute(size, 4)); q.setAttribute('dye', new THREE.InstancedBufferAttribute(dye, 3)); q.instanceCount = cell.length
      this.put(q, m, (x0 + x1) / 2, (z0 + z1) / 2, 12, Math.hypot(x1 - x0, z1 - z0) / 2 + 40, 9000)
      // Big parts first: from 2 km off the smallest wings and sheds, under two dots across, are left out.
      this.cells.at(-1)!.thin = d => { q.instanceCount = Math.ceil(cell.length * Math.min(Math.max(1 - (d - 2000) / 9000, 0.5), 1)) }
    }
  }
  /** Flats, shops, schools, sheds: the mapped outline raised to its height, under a flat roof with a low wall round it. */
  private larger(plan: TownPlan) {
    const g: N = attribute('position', 'vec3'), D: N = attribute('dye', 'vec4'), E: N = attribute('uv', 'vec2'), F: N = attribute('grid', 'vec4'), paint = loose(D.x) as N, m = this.look({ local: g, n: attribute('normal', 'vec3'), wall: paint, roof: paint, isRoof: D.y, at: E, wide: F.x, tall: F.y, seed: D.z, glassy: F.z, metal: D.w })
    for (const cell of this.bins(plan.blocks, b => b.p[0]).values()) {
      const pos: number[] = [], nor: number[] = [], dye: number[] = [], uv: number[] = [], grid: number[] = []; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, high = 0
      const small = { pos: [] as number[], nor: [] as number[], dye: [] as number[], uv: [] as number[], grid: [] as number[] }; let fine = false
      const tri = (a: V, b: V, c: V, n: V, d: number[], t: number[], w: number[]) => { if (fine) { small.pos.push(...a, ...b, ...c); small.nor.push(...n, ...n, ...n); small.uv.push(...t); for (let i = 0; i < 3; i++) { small.dye.push(...d); small.grid.push(...w) } return } pos.push(...a, ...b, ...c); nor.push(...n, ...n, ...n); uv.push(...t); for (let i = 0; i < 3; i++) { dye.push(...d); grid.push(...w) } }
      for (const was of cell) {
        // Low, wide buildings on the front are shops and halls, not factories, unless the map says otherwise. A guess.
        const at = was.p[0], front = was.k === 'shed' && was.e && [[1, 0], [0.7, 0.7], [0.7, -0.7], [0, 1]].some(([a, c]) => this.terrain.survey(at[0] + a * 350, at[1] + c * 350) < 0), b = front ? { ...was, k: 'shop' as const } : was
        let p = b.p.map(([x, z]) => [x - this.cx, z - this.cz] as [number, number]); if (p.reduce((s, a, i) => { const c = p[(i + 1) % p.length]; return s + a[0] * c[1] - c[0] * a[1] }, 0) < 0) p = p.reverse()
        const r = (n: number) => chance(b.s + b.p[0][0] % 97, n), flats = b.k === 'flats', wall = b.k === 'shed' ? pick([[0.5, 0.5, 0.48], [0.42, 0.44, 0.45], [0.55, 0.52, 0.45]] as V[], r(1)) : pick(flats ? TOWERS : WALLS, r(1)), top = b.t + b.h, rim = b.k === 'roof' ? 0 : flats ? 0.9 : 0.6, foot = b.k === 'roof' ? top - 0.35 : b.g - 0.4, storey = flats ? 3.05 : 3.4, seed = r(3) * 6 + 0.1
        const look = flats ? [4.2 + r(4) * 2.4, storey, 0.74, 0] : b.k === 'shop' ? [3.6, storey, 0.62, 0] : [7, 5, 0.12, 0], from = b.t, w = tight(...wall), roof = tight(...(b.k === 'shed' || b.k === 'roof' ? pick(ROOFS.slice(0, 3), r(5)) : ([0.34, 0.33, 0.31] as V))), ring = (y0: number, y1: number, k: number, q = p, plain = false) => q.forEach((a, i) => {
          const c = q[(i + 1) % q.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l < 0.05) return; const n: V = [(c[1] - a[1]) / l * k, 0, -(c[0] - a[0]) / l * k], A: V = [a[0], y0, a[1]], B: V = [c[0], y0, c[1]], C: V = [c[0], y1, c[1]], T: V = [a[0], y1, a[1]], G = plain || l < 2.5 ? [look[0], look[1], 0, 0] : [l / Math.max(Math.round(l / look[0]), 1), look[1], look[2], 0], d = [w, 0, seed + i * 0.37, 0]
          tri(A, B, C, n, d, [0, y0 - from, l, y0 - from, l, y1 - from], G); tri(A, C, T, n, d, [0, y0 - from, l, y1 - from, 0, y1 - from], G)
        }), lid = (y: number, q = p, c = roof) => { for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(q.map(a => new THREE.Vector2(a[0], a[1])), [])) tri([q[i][0], y, q[i][1]], [q[j][0], y, q[j][1]], [q[k][0], y, q[k][1]], [0, 1, 0], [c, 1, seed, b.k === 'shed' ? 1 : 0], [q[i][0], 0, q[j][0], 0, q[k][0], 0], [9, 9, 0, 0]) }
        ring(foot, top, 1); lid(top); fine = true; if (rim) ring(top, top + rim, 1, p, true); for (const [x, z] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z) } high = Math.max(high, top)
        // The lift and tank room on top, and pale bands of balcony on tall flats.
        const mid = p.reduce((s, a) => [s[0] + a[0] / p.length, s[1] + a[1] / p.length], [0, 0]); if (flats && b.h > 11) { const small = p.map(a => [mid[0] + (a[0] - mid[0]) * 0.32, mid[1] + (a[1] - mid[1]) * 0.32] as [number, number]); ring(top, top + 3, 1, small, true); lid(top + 3, small) }
        if (flats) for (let y = from + storey; y < top - 1; y += storey) { const out = p.map(a => { const l = Math.hypot(a[0] - mid[0], a[1] - mid[1]) || 1; return [a[0] + (a[0] - mid[0]) / l * 1.1, a[1] + (a[1] - mid[1]) / l * 1.1] as [number, number] }); ring(y - 0.28, y + 0.55, 1, out, true); lid(y + 0.02, out, w) }
        if (b.k === 'roof') for (const a of p) { const e = 0.09; ring(b.g - 0.3, top, 1, [[a[0] - e, a[1] - e], [a[0] + e, a[1] - e], [a[0] + e, a[1] + e], [a[0] - e, a[1] + e]], true) }
        fine = false
      }
      const main = pos.length / 3; for (const [a, b] of [[pos, small.pos], [nor, small.nor], [dye, small.dye], [uv, small.uv], [grid, small.grid]]) for (const v of b) a.push(v)
      const q = new THREE.BufferGeometry(), set = (k: string, d: number[], n: number) => q.setAttribute(k, new THREE.BufferAttribute(new Float32Array(d), n)); set('position', pos, 3); set('normal', nor, 3); set('dye', dye, 4); set('uv', uv, 2); set('grid', grid, 4); this.put(share(q), m, (x0 + x1) / 2 + this.cx, (z0 + z1) / 2 + this.cz, 15, Math.hypot(x1 - x0, z1 - z0) / 2 + high + 10, 20000); const g = this.cells.at(-1)!; g.thin = d => g.mesh.geometry.setDrawRange(0, d > 1800 ? main : Infinity)        // balconies, low walls and lift rooms are under a dot high from there
    }
  }
  /** Rough stone along sea walls, groynes and the breakwater, and loose rock on the reef flats. */
  private stones() {
    const geo = new THREE.IcosahedronGeometry(1, 1), at = geo.attributes.position as THREE.BufferAttribute; for (let i = 0; i < at.count; i++) { const x = at.getX(i), y = at.getY(i), z = at.getZ(i), k = 0.78 + 0.34 * chance(Math.round(x * 50) + Math.round(y * 50) * 3, Math.round(z * 50)); at.setXYZ(i, x * k, y * k * 0.78, z * k) } geo.computeVertexNormals()
    const S: N = attribute('spot', 'vec4'), g: N = attribute('position', 'vec3'), n0: N = attribute('normal', 'vec3'), r = fract(sin(S.x.mul(3.17).add(S.z.mul(7.7))).mul(4375.5)) as N, a = r.mul(6.283) as N, turn = (v: N): N => vec3(v.x.mul(cos(a)).sub(v.z.mul(sin(a))), v.y, v.x.mul(sin(a)).add(v.z.mul(cos(a)))), local = S.xyz.add(turn(g.mul(vec3(1.15, 0.9, 0.95))).mul(S.w)) as N
    const m = new THREE.MeshBasicNodeMaterial(); m.positionNode = curved(local); m.vertexNode = behindWater(local); const h = trueHeight(local) as N, n = normalize(varying(turn(n0) as N) as N) as N, wet = smoothstep(0.9, 0.1, h.sub(U.tide)) as N, weed = smoothstep(0.7, -0.2, h) as N, paint = mix(mix(vec3(0.12, 0.1, 0.085), vec3(0.2, 0.17, 0.145), varying(r) as N), vec3(0.05, 0.05, 0.03), weed.mul(0.75)).mul(wet.mul(0.45).oneMinus()) as N
    m.outputNode = finish(h, U.tide)(litBy(paint, n as N, float(0.8)).add(townLight(paint, (varying(local) as N).xz.add(vec2(this.cx, this.cz))).mul(0.6))); const R = this.town.rocks, list = Array.from({ length: R.length / 4 }, (_, i) => i)
    for (const cell of this.bins(list, i => [R[i * 4], R[i * 4 + 2]], 400).values()) {
      const d = new Float32Array(cell.length * 4); let x = 0, z = 0; cell.forEach((i, j) => { d.set([R[i * 4] - this.cx, R[i * 4 + 1] + R[i * 4 + 3] * 0.15, R[i * 4 + 2] - this.cz, R[i * 4 + 3]], j * 4); x += R[i * 4] / cell.length; z += R[i * 4 + 2] / cell.length })
      const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', geo.attributes.position); q.setAttribute('normal', geo.attributes.normal); q.setAttribute('spot', new THREE.InstancedBufferAttribute(d, 4)); q.instanceCount = cell.length; this.put(q, m, x, z, 0, 420, ROCKS)
    }
  }
  /** Jetties, private pontoons, bridges, the water tower and the hospital chimney. Returns places for lamps on them: x, height, z. */
  private works(plan: TownPlan) {
    const lamps: V[] = [], X = (x: number) => x - this.cx, Z = (z: number) => z - this.cz, y0 = (x: number, z: number) => this.terrain.survey(x, z), s = new Shape(), walk = (l: [number, number][], every: number, f: (x: number, z: number, ux: number, uz: number, i: number) => void) => { let left = every / 2, i = 0; for (let k = 0; k + 1 < l.length; k++) { const [a, b] = [l[k], l[k + 1]], n = Math.hypot(b[0] - a[0], b[1] - a[1]); if (n < 1e-3) continue; const ux = (b[0] - a[0]) / n, uz = (b[1] - a[1]) / n; let d = left; for (; d < n; d += every) f(a[0] + ux * d, a[1] + uz * d, ux, uz, i++); left = d - n } }
    const strip = (l: [number, number][], w: number, up: (i: number) => number, thick: number, side: V, top: V, kind: number) => { for (let i = 0; i + 1 < l.length; i++) { const [a, b] = [l[i], l[i + 1]], n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = (b[1] - a[1]) / n * w / 2, v = -(b[0] - a[0]) / n * w / 2, P = (p: [number, number], k: number, y: number): V => [X(p[0] + u * k), y, Z(p[1] + v * k)], ya = up(i), yb = up(i + 1); s.quad(P(a, -1, ya), P(b, -1, yb), P(b, 1, yb), P(a, 1, ya), top, kind, [0, 0, n, 0, n, w, 0, w], [[0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]]); for (const k of [-1, 1]) { const o: V = [u * k * 2 / w, 0, v * k * 2 / w]; s.quad(P(a, k, ya - thick), P(b, k, yb - thick), P(b, k, yb), P(a, k, ya), side, 0, undefined, [o, o, o, o]) } } }
    for (const p of plan.piers) {
      const grand = !p.f && (p.n === 'Redcliffe Jetty' || p.n === 'Woody Point Jetty'); s.afloat = p.f ? 1 : 0; const top = p.f ? 0.42 : grand ? 3.6 : 2, q = p.l.map(([x, z]) => [X(x), Z(z)] as [number, number])
      if (p.a) { if (p.l.length > 2) s.slab(q, top - (grand ? 0.5 : 0.35), top, p.f ? [0.3, 0.3, 0.29] : CONCRETE, p.f ? [0.33, 0.32, 0.3] : [0.3, 0.27, 0.23], 0, p.f ? 0 : 2) } else strip(p.l, p.w, () => top, 0.35, p.f ? [0.3, 0.3, 0.29] : TIMBER, p.f ? [0.33, 0.32, 0.3] : [0.3, 0.26, 0.21], p.f ? 0 : 2)
      s.afloat = 0; if (p.f) { walk(p.l, 14, (x, z) => s.rod([X(x), y0(x, z) - 1, Z(z)], [X(x), 2.7, Z(z)], 0.15, [0.4, 0.4, 0.38], 0, 6)); continue }
      const sides = p.a ? [0] : [-1, 1]; walk(p.l, grand ? 6 : 5, (x0, z0, ux, uz, i) => { for (const k of sides) { const e = k * (p.w / 2 - 0.2), x = x0 + uz * e, z = z0 - ux * e, g = y0(x, z); if (g < top - 1.2) s.rod([X(x), g - 1, Z(z)], [X(x), top - 0.3, Z(z)], grand ? 0.24 : 0.14, [0.27, 0.26, 0.23], 0, 7); if (!grand || p.a && p.n !== 'Woody Point Jetty') continue; for (let j = 0; j < 3; j++) { const a = j * 2 - 3; s.rod([X(x + ux * a), top, Z(z + uz * a)], [X(x + ux * a), top + 1.05, Z(z + uz * a)], 0.05, WHITE, 0, 5) } for (const h of [0.4, 0.72, 1.05]) s.rod([X(x - ux * 3), top + h, Z(z - uz * 3)], [X(x + ux * 3), top + h, Z(z + uz * 3)], 0.032, WHITE, 0, 4); if (i % 3 === 1 && g < 1 && (p.a || k === (i % 2 ? 1 : -1))) { s.rod([X(x), top, Z(z)], [X(x), top + 4.2, Z(z)], 0.07, [0.05, 0.09, 0.075], 0, 6, 0.045); lamps.push([x, top + 4.4, z]) } } })
    }
    // The two round shelters on Redcliffe jetty stand where its outline widens. Their roofs are made up.
    for (const [x, z, r] of [[-12498.5, 2705.6, 11.5], [-12401.5, 2692.3, 8]]) { const y = 3.6, e = y + 3.4, t = y + 6; for (let k = 0; k < 8; k++) { const a = (k + 0.5) * Math.PI / 4, b = a + Math.PI / 4, c = (a + b) / 2, P = (w: number, d: number, h: number): V => [X(x) + Math.cos(w) * d, h, Z(z) + Math.sin(w) * d], n = [0, 1, 2].map(() => { const l = Math.hypot(1, 0.36); return [Math.cos(c) * 0.36 / l, 1 / l, Math.sin(c) * 0.36 / l] as V }); s.rod(P(a, r * 0.78, y), P(a, r * 0.78, e), 0.11, WHITE, 0, 6); s.tri(P(a, r * 0.95, e), [X(x), t, Z(z)], P(b, r * 0.95, e), n, [0.2, 0.26, 0.24], 0); const o: V = [Math.cos(c), 0, Math.sin(c)]; s.quad(P(a, r * 0.95, e - 0.3), P(b, r * 0.95, e - 0.3), P(b, r * 0.95, e), P(a, r * 0.95, e), WHITE, 0, undefined, [o, o, o, o]) } lamps.push([x, e - 0.4, z]) }
    for (const b of plan.bridges) {
      // Heights over the water are estimated: the long road bridges 6 m, the rest a little above the banks.
      const l = b.l, d = [0]; for (let i = 1; i < l.length; i++) d.push(d[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1])); const long = d[d.length - 1], n = Math.max(Math.round(long / 20), 6), pts = Array.from({ length: n + 1 }, (_, k) => { const t = k / n * long; let i = 1; while (i < l.length - 1 && d[i] < t) i++; const u = (t - d[i - 1]) / (d[i] - d[i - 1] || 1); return [l[i - 1][0] + (l[i][0] - l[i - 1][0]) * u, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * u] as [number, number] }), ends = [y0(...pts[0]), y0(...pts[n])].map(v => Math.max(v, 2.2)), full = b.b ? 6 : Math.max(...ends) + (b.w > 5 ? 1.2 : 0.4), ramp = b.b ? 260 : long * 0.35, ease = (t: number) => { const k = Math.min(Math.max(t, 0), 1); return k * k * (3 - 2 * k) }, up = (k: number) => { const t = k / n * long; return t < long / 2 ? ends[0] + (full - ends[0]) * ease(t / ramp) : ends[1] + (full - ends[1]) * ease((long - t) / ramp) }
      strip(pts, b.w, up, b.w > 5 ? 1.1 : 0.4, CONCRETE, b.w > 5 ? [0.1, 0.1, 0.1] : [0.32, 0.31, 0.29], 0); for (const k of [-1, 1]) for (let i = 0; i < n; i++) { const [a, c] = [pts[i], pts[i + 1]], m = Math.hypot(c[0] - a[0], c[1] - a[1]), u = (c[1] - a[1]) / m * b.w / 2 * k, v = -(c[0] - a[0]) / m * b.w / 2 * k, o: V = [u * k * 2 / b.w, 0, v * k * 2 / b.w]; s.quad([X(a[0] + u), up(i), Z(a[1] + v)], [X(c[0] + u), up(i + 1), Z(c[1] + v)], [X(c[0] + u), up(i + 1) + 0.9, Z(c[1] + v)], [X(a[0] + u), up(i) + 0.9, Z(a[1] + v)], [0.4, 0.39, 0.37], 0, undefined, [o, o, o, o]) }
      pts.forEach((p, i) => { const g = y0(...p), t = up(i) - 1; if (i % (b.b ? 2 : 1) || g > t - 0.8) return; const q = pts[Math.min(i + 1, n)], r = pts[Math.max(i - 1, 0)], m = Math.hypot(q[0] - r[0], q[1] - r[1]) || 1, ux = (q[1] - r[1]) / m, uz = -(q[0] - r[0]) / m; for (const k of b.w > 5 ? [-0.32, 0.32] : [0]) s.rod([X(p[0] + ux * b.w * k), g - 1, Z(p[1] + uz * b.w * k)], [X(p[0] + ux * b.w * k), t, Z(p[1] + uz * b.w * k)], b.w > 5 ? 0.6 : 0.2, CONCRETE, 0, 8) })
      if (b.b && b.w > 8) for (let i = 1; i < n; i += 2) lamps.push([pts[i][0], up(i) + 9, pts[i][1]])
    }
    for (const t of plan.towers) { const y = y0(t.x, t.z), at = (h: number): V => [X(t.x), y + h, Z(t.z)]; if (t.k === 'chimney') { s.rod(at(-1), at(t.h), t.r, [0.42, 0.36, 0.3], 0, 16, t.r * 0.72); s.rod(at(t.h - 3), at(t.h), t.r * 0.78, [0.2, 0.18, 0.16], 0, 16) } else { const H = Math.min(t.h, 45); s.rod(at(-1), at(H * 0.72), t.r * 0.45, CONCRETE, 0, 18); s.rod(at(H * 0.7), at(H * 0.82), t.r * 0.45, CONCRETE, 0, 24, t.r * 1.25); s.rod(at(H * 0.82), at(H), t.r * 1.25, WHITE, 0, 24) } }
    const p0: N = attribute('position', 'vec3'), feel: N = attribute('feel', 'vec3'), local = p0.add(vec3(0, feel.z.mul(U.tide), 0)) as N, m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.positionNode = curved(local); m.vertexNode = behindWater(local)
    const h = trueHeight(local) as N, view = normalize(positionWorld.sub(cameraPosition)) as N, n = normalize(varying(attribute('normal', 'vec3'))) as N, face = select(dot(view, n).greaterThan(0), n.negate(), n) as N, uv = varying(attribute('uv', 'vec2')) as N, f = varying(feel) as N, plank = smoothstep(0.02, 0, uv.x.div(0.2).fract().sub(0.5).abs().sub(0.47).negate()).mul(smoothstep(0.12, 0.03, fwidth(uv.x))).mul(step(f.x.sub(2).abs(), 0.1)) as N
    const weed = smoothstep(0.9, 0.1, h.sub(f.z.mul(U.tide.add(-0.3)))).mul(f.z.mul(0.7).oneMinus()) as N, paint = mix((varying(attribute('paint', 'vec3')) as N).mul(plank.mul(0.5).oneMinus()), vec3(0.05, 0.052, 0.03), weed.mul(0.8)) as N
    m.outputNode = finish(h, U.tide)(litBy(paint, face, float(1)).add(townLight(paint, (varying(local) as N).xz.add(vec2(this.cx, this.cz))).mul(face.y.mul(0.35).add(0.6)))); const g = share(s.geometry()), mesh = new THREE.Mesh(g, m); g.computeBoundingSphere(); this.group.add(mesh); return lamps
  }
  /** x, y of the lantern, z, colour (0 mixed, 1 sodium, 2 white), strength, made up or not. */
  private lampList(plan: TownPlan, extra: V[]) {
    const out: number[][] = [], L = this.town.lamps, roads = plan.bridges.filter(b => b.b)
    for (let i = 0; i < L.length; i += 3) { const x = L[i], z = L[i + 1], k = L[i + 2], g = this.terrain.survey(x, z); if (g < 0.9 && roads.some(b => b.l.some((p, j) => j > 0 && Math.abs((b.l[j][0] - p[0]) * (z - p[1])) >= 0 && z > 6700 && x < -15900))) continue; if (g < 0.6) continue; out.push([x, g + (k === 8 ? 7 : 8.5), z, k === 8 ? chance(x, z) < 0.6 ? 2 : 1 : k ? k : chance(x, z) < 0.5 ? 1 : 0, k === 8 ? 0.6 : 1]) }
    for (const [x, y, z] of extra) out.push([x, y, z, 0, z > 6700 && x < -15900 ? 1.2 : 0.35]); return out
  }
  /** Light the lamps throw on the ground and on walls near it: a map with a point every 3 m, warm light in one part, white in the other. */
  private light(lamps: number[][]) {
    const [X0, Z0, , , nx, nz] = this.town.box, sum = new Float32Array(nx * nz * 2); townLamps.box.value.set(X0, Z0, (nx - 1) * 3, (nz - 1) * 3)
    for (const [x, y, z, k, s] of lamps) { const i0 = Math.round((x - X0) / 3), j0 = Math.round((z - Z0) / 3), up = Math.min(y - Math.max(this.terrain.survey(x, z), 0), 9); for (let b = -10; b <= 10; b++) for (let a = -10; a <= 10; a++) { const i = i0 + a, j = j0 + b; if (i < 0 || j < 0 || i >= nx || j >= nz) continue; const d2 = (a * 3) ** 2 + (b * 3) ** 2, e = s * up * up * up / (d2 + up * up) ** 1.5 * Math.max(1 - d2 / 961, 0), o = (j * nx + i) * 2; if (k !== 2) sum[o] += e * (k ? 1 : 0.6); if (k !== 1) sum[o + 1] += e * (k ? 1 : 0.4) } }
    const d = new Uint8Array(sum.length); for (let i = 0; i < d.length; i++) d[i] = Math.min(Math.sqrt(sum[i] * 0.6), 1) * 255
    const t = townLamps.map; t.image = { data: d, width: nx, height: nz } as N; t.needsUpdate = true
  }
  private posts(lamps: number[][]) {
    const s = new Shape(); s.rod([0, -1, 0], [0, 0, 0], 0.075, STEEL, 0, 5, 0.05); s.rod([0, 0, 0], [0.9, 0.12, 0], 0.045, STEEL, 0, 4); const box = s.box(0.6, 1.2, 0.02, 0.14, 0.12, [0.6, 0.58, 0.5], 6); void box
    const g = share(s.geometry()), S: N = attribute('spot', 'vec4'), p: N = attribute('position', 'vec3'), a = fract(S.x.mul(0.377).add(S.z.mul(0.713))).mul(6.283) as N, turn = (v: N): N => vec3(v.x.mul(cos(a)).sub(v.z.mul(sin(a))), v.y, v.x.mul(sin(a)).add(v.z.mul(cos(a)))), q = turn(vec3(p.x, p.y.mul(mix(S.w, float(1), step(0, p.y))), p.z)).add(S.xyz) as N, m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); const land = onLand(q); m.positionNode = land.at; m.vertexNode = land.clip
    const h = trueHeight(q) as N, n = normalize(varying(turn(attribute('normal', 'vec3')))) as N, paint = varying(attribute('paint', 'vec3')) as N, bulb = step(5.5, varying((attribute('feel', 'vec3') as N).x)) as N; m.outputNode = finish(h, U.tide)(litBy(paint as N, n, float(1)).add((vec3(1, 0.8, 0.5) as N).mul(this.lamp).mul(bulb).mul(1.5)))
    for (const cell of this.bins(lamps, l => [l[0], l[2]], 400).values()) { let x = 0, z = 0; const d = new Float32Array(cell.length * 4); cell.forEach((l, i) => { d.set([l[0] - this.cx, l[1], l[2] - this.cz, l[1] - Math.max(this.terrain.survey(l[0], l[2]), l[1] - 9)], i * 4); x += l[0] / cell.length; z += l[2] / cell.length }); const c = new THREE.InstancedBufferGeometry(); c.index = g.index; for (const k in g.attributes) c.setAttribute(k, g.attributes[k]); c.setAttribute('spot', new THREE.InstancedBufferAttribute(d, 4)); c.instanceCount = cell.length; this.put(c, m, x, z, 8, 420, POSTS) }
  }
  /** The lamps themselves from afar. An eye cannot see their true size, so each is a soft dot that grows a little with the light that reaches the eye. */
  private shine(lamps: number[][]) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(lamps.flatMap(l => [l[0] - this.cx, l[1], l[2] - this.cz, l[4]])), 4)); g.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(lamps.flatMap(l => l[3] === 1 ? SODIUM : l[3] === 2 ? PALE : MIXED)), 3)); g.instanceCount = lamps.length
    const S: N = attribute('spot', 'vec4'), p: N = attribute('position', 'vec3'), at = (modelWorldMatrix.mul(vec4(S.xyz, 1)) as N).xyz as N, off = at.sub(cameraPosition) as N, d = off.length() as N, lux = S.w.mul(CANDELA).div(d.mul(d)) as N, bright = log2(lux.div(2e-6)).div(13).clamp(0, 1) as N, size = max(d.mul(this.thin).mul(bright.mul(1.5).add(0.75)), 0.16) as N, right = normalize(cross(off, vec3(0, 1, 0))) as N, up = normalize(cross(right, off)) as N
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), own = at.sub(vec3(0, drop(off.xz), 0)) as N, low = vec3(own.x, U.plane.mul(2).sub(own.y).sub(drop(off.xz).mul(2)), own.z) as N, w = select(U.flip.greaterThan(0.5), low, own).add(right.mul(p.x).add(up.mul(p.y).mul(U.flip.mul(5).add(1))).mul(size)).sub(normalize(off).mul(0.5)) as N; m.vertexNode = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(w, 1)) as N
    const uv = varying(p.xy) as N, soft = smoothstep(1, 0.15, uv.length()) as N; m.outputNode = vec4((varying(attribute('tint', 'vec3')) as N).mul(U.flip.mul(-0.5).add(1)).mul(varying(bright.mul(bright).mul(0.9).add(0.1).mul(rainBetween(at.xz)))).mul(soft).mul(this.power), 1) as N
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6; return mesh
  }
  /** Distance to the nearest of its buildings, metres. */ front = 1e9
  place(ox: number, oz: number, x: number, z: number, hour: number, fov: number, tall: number, exposure: number) {
    this.group.position.set(this.cx - ox, 0, this.cz - oz); const night = (U.gain.value as number) > 1.5, lit = night ? 1 / exposure : 0; this.lamp.value = lit; U.lamps.value = lit; this.power.value = 1.5 / exposure; this.thin.value = Math.tan(fov * Math.PI / 360) / tall * 1.15
    // Rooms lit through the night: most early in the evening, few in the small hours. Estimated.
    const h = (hour + 24 - 17) % 24; this.awake.value = h < 2 ? 0.25 + h * 0.13 : h < 5 ? 0.51 - (h - 2) * 0.07 : h < 8 ? 0.3 - (h - 5) * 0.08 : h < 11 ? 0.05 : 0.2
    const b = this.town.box, off = Math.hypot(Math.max(b[0] - x, x - b[2], 0), Math.max(b[1] - z, z - b[3], 0)); this.glow.visible = night && off < 26000; this.near = off < 3500 || night && off < 6000
    this.front = 1e9; const clear = clearTo(); this.group.visible = off < Math.min(26000, clear * 1.5); for (const c of this.cells) { const d = Math.hypot(c.x - x, c.z - z) - c.mesh.geometry.boundingSphere!.radius; c.mesh.visible = d < Math.min(c.reach, clear); if (c.mesh.visible) c.thin?.(d); this.front = Math.min(this.front, Math.max(d, 0)) }
  }
}
