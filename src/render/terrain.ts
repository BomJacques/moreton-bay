// Land and seabed as square tiles that split as you get near. Built on demand from the real heights.
import * as THREE from 'three/webgpu'
import { Fn, If, texture, textureLoad, ivec2, int, exp2, floor, vec2, vec3, vec4, float, mix, smoothstep, positionWorld, normalWorld, normalize, dot, fwidth, mx_noise_float, log2, max, cameraPosition, modelWorldMatrix, positionLocal } from 'three/tsl'
import { SIZE, HALF, Terrain } from '../sim/terrain.ts'
import { FAR } from './trees.ts'
import type { Forest } from '../sim/trees.ts'
import { U, shared, waterAt, curved, trueHeight, finish, behindWater, litBy, lampLight, townLight } from './shared.ts'

const Q = 64, W = Q + 1, MAXL = 9                      // 1.6 m between points at the finest level
const COUNT = W * W + 4 * W
interface Tile { mesh: THREE.Mesh; x: number; z: number; used: number }

function sharedIndex(): THREE.BufferAttribute {
  const a: number[] = []
  for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { const p = j * W + i; a.push(p, p + W, p + 1, p + 1, p + W, p + W + 1) }
  const edge = (e: number, at: (k: number) => number, flip: boolean) => {      // skirts hide the joins between levels
    for (let k = 0; k < Q; k++) { const p = at(k), q = at(k + 1), r = W * W + e * W + k, s = r + 1; flip ? a.push(p, q, r, q, s, r) : a.push(p, r, q, q, r, s) }
  }
  edge(0, k => k, true); edge(1, k => Q * W + k, false); edge(2, k => k * W, false); edge(3, k => k * W + Q, true)
  return new THREE.BufferAttribute(new Uint16Array(a), 1)
}
/** Where weed and rock grow at a place in world metres. The amount is measured, the shape of each patch is invented. Used by the floor's colour and by the plants on it. */
export function growth(habitat: THREE.Texture, w: any, dist: any): { weed: any; rock: any; mud: any } {
  const kind: any = (texture(habitat, w.div(SIZE).add(0.5)) as any).level(0).toVar(), close: any = float(1).sub(smoothstep(60, 400, dist)).toVar(), even = (n: any): any => smoothstep(-0.55, 0.55, n)
  const patch = (amount: any, noise: () => any): any => (Fn(() => { const o: any = float(amount).toVar(); If(amount.greaterThan(0).and(close.greaterThan(0)), () => { o.assign(mix(amount, smoothstep(-0.2, 0.2, amount.sub(even(noise()))).mul(smoothstep(0, 0.05, amount)), close)) }); return o }) as any)().toVar()       // the shapes only where something grows
  return { mud: kind.b, weed: patch(kind.r, () => mx_noise_float(w.div(7)).mul(0.55).add(mx_noise_float(w.div(1.7).add(9)).mul(0.4)).add(mx_noise_float(w.div(0.45)).mul(0.3)).add(mx_noise_float(w.div(0.13)).mul(0.22))), rock: patch(kind.g, () => mx_noise_float(w.div(5)).mul(0.5).add(mx_noise_float(w.div(1.3).add(5)).mul(0.45)).add(mx_noise_float(w.div(0.35)).mul(0.35))) }
}
/** The harbour's ground picture, blended by hand between dots: the land already uses all 16 samplers a surface may have. */
const smooth = (t: THREE.Texture, at: any, box: number[], dist: any, dots = 2): any => {
  const W0 = Math.floor((box[2] - box[0]) * dots), H0 = Math.floor((box[3] - box[1]) * dots), level: any = floor(log2(max(dist.div(900 / dots), 1)).min(6)), k: any = exp2(level), size: any = vec2(floor(float(W0).div(k)), floor(float(H0).div(k))), p: any = at.clamp(0, 1).mul(size).sub(0.5), c: any = floor(p), f: any = p.sub(c)
  const get = (x: number, y: number): any => (textureLoad(t, ivec2(c.add(vec2(x, y)).clamp(vec2(0), size.sub(1))), int(level)) as any).rgb
  return mix(mix(get(0, 0), get(1, 0), f.x), mix(get(0, 1), get(1, 1), f.x), f.y)
}
export class TerrainView {
  group = new THREE.Group()
  private tiles = new Map<string, Tile>()
  private index = sharedIndex()
  private grid = new Float32Array((W + 2) * (W + 2))
  private frame = 0
  private terrain: Terrain
  material: THREE.MeshBasicNodeMaterial
  constructor(terrain: Terrain, colour: THREE.Texture, habitat: THREE.Texture, forest: Forest, harbour: THREE.Texture, box: number[], town: THREE.Texture, around: number[]) { this.terrain = terrain; this.material = this.makeMaterial(colour, habitat, forest, harbour, box, town, around) }
  get count() { return this.tiles.size }
  clear() { for (const t of this.tiles.values()) { this.group.remove(t.mesh); t.mesh.geometry.dispose() } this.tiles.clear() }

  private makeMaterial(tex: THREE.Texture, habitat: THREE.Texture, forest: Forest, harbour: THREE.Texture, box: number[], town: THREE.Texture, around: number[]) {
    const m = new THREE.MeshBasicNodeMaterial()
    const h: any = (trueHeight() as any).toVar(), w: any = positionWorld.xz.add(U.origin).toVar(), dist: any = positionWorld.sub(cameraPosition).length().toVar()
    // Satellite values are reflectance: 255 means 0.3. Bright sand is clipped there, so it is lifted to a dry-sand value.
    const s: any = (texture(tex, w.div(SIZE).add(0.5)) as any).toVar(), green = smoothstep(0.42, 0.2, s.r), refl = s.rgb.mul(0.3), white = smoothstep(0.8, 1, s.r.min(s.g))
    const near = float(1).sub(smoothstep(300, 2500, dist))
    // Tree tops from the maps: red is height (1/8 m), green the share of ground covered.
    const M = 2048, data = new Uint8Array(M * M * 2); for (let i = 0; i < M * M; i++) { data[i * 2] = forest.tall[i]; if (forest.inTown((i % M) >> 4, Math.floor(i / M) >> 4) && forest.cover[i] < 150) data[i * 2] = 0; data[i * 2 + 1] = forest.cover[i] }
    const tops = new THREE.DataTexture(data, M, M, THREE.RGFormat); tops.minFilter = THREE.LinearMipmapLinearFilter; tops.magFilter = THREE.LinearFilter; tops.generateMipmaps = true; tops.needsUpdate = true; const crowns: any = (texture(tops, w.div(SIZE).add(0.5)) as any).g.toVar()
    const drySand = vec3(0.56, 0.49, 0.38), wetSand = vec3(0.36, 0.31, 0.23), mud = vec3(0.13, 0.12, 0.085)
    // Pixels that still show sea at beach height are shoreline mismatches: use sand there.
    const dry = (n1: any, n2: any, n3: any): any => {
    const sea = smoothstep(0.95, 1.25, s.b.div(s.r.add(0.02))).mul(float(1).sub(smoothstep(1.5, 4, h))).max((smoothstep(0.76, 0.98, s.b.div(s.r.add(0.02))) as any).mul(smoothstep(1.05, 1.2, s.g.div(s.r.add(0.01)))).mul(float(1).sub(smoothstep(1.5, 3, h))))
    const under: any = crowns.mul(U.trees).mul(float(1).sub(smoothstep(500, FAR, dist)))          // leaf litter in the shade of the crowns
    const land0 = mix(mix(refl.mul(mix(n1.mul(0.2), n1.mul(0.95).add(n2.mul(0.5)), green).mul(near).add(1)), drySand, white.max(sea)), vec3(0.4), U.colour.oneMinus()), land1 = mix(land0, (vec3(0.1, 0.075, 0.048) as any).mul(n1.mul(0.35).add(mx_noise_float(w.div(0.09)).mul(0.5)).add(n3.mul(0.35)).add(1)), under.mul(0.85)) as any
    const spots = smoothstep(0.05, 0.4, mx_noise_float(w.div(1.1)).mul(0.6).add(mx_noise_float(w.div(0.37)).mul(0.45))), wild = land1.mul(mix(float(1), mix(float(0.34), float(0.26).add(spots.mul(0.85)), smoothstep(120, 30, dist)), under)) as any
    // Redcliffe's ground is painted from the map as well, a metre and a half to a dot.
    const known: any = wild.toVar(), tq: any = w.sub(vec2(around[0], around[1])).div(vec2(around[2] - around[0], around[3] - around[1])), te: any = tq.sub(0.5).abs(), city: any = smoothstep(0.5, 0.47, te.x.max(te.y)); If(city.greaterThan(0).and(U.colour.greaterThan(0)), () => { known.assign(mix(known, smooth(town, tq, around, dist, 1 / 1.5).mul(mix(float(1), n1.mul(0.1).add(n3.mul(0.14)).add(1).add(mx_noise_float(w.div(0.11)).mul(0.3).add(mx_noise_float(w.div(0.035)).mul(0.35)).mul(smoothstep(25, 3, dist))), near)), city)) })
    const       // the harbour's own ground is painted from the map: roads, car parks, grass and yards
      hq: any = w.sub(vec2(box[0], box[1])).div(vec2(box[2] - box[0], box[3] - box[1])), he: any = hq.sub(0.5).abs(), made: any = smoothstep(0.5, 0.46, he.x.max(he.y)), land = mix(known, smooth(harbour, hq, box, dist).mul(n3.mul(0.12).add(1)).mul(mx_noise_float(w.div(0.11)).mul(0.3).add(mx_noise_float(w.div(0.035)).mul(0.35)).mul(smoothstep(25, 3, dist)).add(1)), made) as any       // sun that gets through the crowns
    return land }
    // Sea floor from the habitat maps: how much is seagrass, reef and mud. Near the eye the cover is broken into patches; the amount is measured, the patch shapes are invented.
    const wet = (n1: any, n2: any, n3: any): any => {
    const even = (n: any): any => smoothstep(-0.55, 0.55, n), { weed, rock, mud: muddy } = growth(habitat, w, dist)
    const grass = (vec3(0.045, 0.062, 0.026) as any).mul(n3.mul(0.5).add(1)), reef = mix(vec3(0.07, 0.065, 0.04), vec3(0.15, 0.13, 0.09), even(n3)) as any
    const bare = mix(wetSand, mud, muddy).mul(n1.mul(0.1).add(n2.mul(0.12)).add(1)), bed = mix(mix(bare, reef, rock.mul(U.floor)), grass, weed.mul(U.floor)) as any
    return bed }
    // Each is worked out only where it shows: the land above the lowest beach, the floor below the highest, and nothing where the water over it lets less than 1 part in 400 of the light down and back.
    const paint: any = (Fn(() => {
      const out: any = vec3(0.1).toVar(), k: any = smoothstep(-0.5, 0.7, h).toVar(), kd: any = waterAt(positionWorld.xz).kd, least: any = kd.x.min(kd.y).min(kd.z), lost: any = max((U.tide as any).sub(h).sub(0.5), 0).mul(least).mul(U.water).mul(2)
      If(lost.lessThan(6).or(U.under.add(U.close).greaterThan(0.5)).or(U.depths.greaterThan(0)), () => {
        const n1: any = (mx_noise_float(w.div(4.5)) as any).toVar(), n2: any = (mx_noise_float(w.div(17)) as any).toVar(), n3: any = (mx_noise_float(w.div(0.6)) as any).toVar()
        If(k.lessThan(1), () => { out.assign(wet(n1, n2, n3)) }); If(k.greaterThan(0), () => { out.assign(mix(out, dry(n1, n2, n3), k)) })
        out.assign(out.mul(n3.mul(0.1).mul(float(1).sub(smoothstep(4, 40, dist))).add(1)).max(0.005))
      }); return out
    }) as any)()
    const far: any = modelWorldMatrix.mul(vec4(positionLocal, 1)), away = far.xyz.sub(cameraPosition).length(), jag: any = mx_noise_float(far.xz.add(U.origin).div(31)).mul(0.5).add(0.85)
    const lift = (texture(tops, far.xz.add(U.origin).div(SIZE).add(0.5)) as any).level(log2(away.div(1500).max(1))).r.mul(255 / 8).mul(jag).mul(smoothstep(FAR - 250, FAR + 350, away)).mul(U.trees)
    m.positionNode = (curved() as any).add(vec3(0, lift, 0)); m.vertexNode = behindWater()
    // Survey view: colour by depth below mean sea level, with a line every 5 m. Lit, so the shape still reads.
    const d = h.negate(), ramp = mix(mix(mix(vec3(0.75, 0.62, 0.34), vec3(0.2, 0.55, 0.42), smoothstep(0, 6, d)), vec3(0.06, 0.3, 0.55), smoothstep(6, 16, d)), vec3(0.09, 0.05, 0.3), smoothstep(16, 32, d)) as any
    const f = d.div(5), line = smoothstep(0, 1.3, f.sub(0.5).fract().sub(0.5).abs().div(fwidth(f).max(1e-5)))
    const lit = smoothstep(0.93, 1, dot(normalWorld, normalize(vec3(-0.35, 1, -0.25)))).mul(0.5).add(0.5)
    const survey = ramp.mul(lit).mul(line.mul(0.45).add(0.55)).mul((U.sunlight as any).mul(U.mean).mul(max(U.sun.y, 0)).add(U.open).dot(vec3(0.2126, 0.7152, 0.0722)).div(Math.PI))        // as bright as painted ground in the light of the moment, without cloud shadows
    m.outputNode = mix(finish(h)(litBy(paint, normalize(normalWorld), float(1)).add(lampLight(paint, w)).add(shared.few ? vec3(0) : townLight(paint, w))), vec4(survey, 1), U.depths.mul(smoothstep(0.3, 0, h)))
    return m
  }
  private build(level: number, i: number, j: number): Tile {
    const size = SIZE / 2 ** level, step = size / Q, x0 = i * size - HALF, z0 = j * size - HALF, cx = x0 + size / 2, cz = z0 + size / 2
    const g = this.grid, G = W + 2
    let lo = 1e9, hi = -1e9
    for (let b = 0; b < G; b++) for (let a = 0; a < G; a++) { const y = this.terrain.height(x0 + (a - 1) * step, z0 + (b - 1) * step); g[b * G + a] = y; if (y < lo) lo = y; if (y > hi) hi = y }
    const pos = new Float32Array(COUNT * 3), nor = new Float32Array(COUNT * 3), drop = Math.max(step * 0.6, 1.5)
    const put = (o: number, a: number, b: number, d: number) => {
      const k = (b + 1) * G + a + 1, nx = g[k - 1] - g[k + 1], nz = g[k - G] - g[k + G], l = 1 / Math.hypot(nx, 2 * step, nz)
      pos[o * 3] = a * step - size / 2; pos[o * 3 + 1] = g[k] - d; pos[o * 3 + 2] = b * step - size / 2
      nor[o * 3] = nx * l; nor[o * 3 + 1] = 2 * step * l; nor[o * 3 + 2] = nz * l
    }
    for (let b = 0; b < W; b++) for (let a = 0; a < W; a++) put(b * W + a, a, b, 0)
    for (let k = 0; k < W; k++) { const o = W * W; put(o + k, k, 0, drop); put(o + W + k, k, Q, drop); put(o + 2 * W + k, 0, k, drop); put(o + 3 * W + k, Q, k, drop) }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setIndex(this.index)
    // Room for the bending of the sea, so far tiles are not culled by mistake.
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, (lo + hi) / 2 - 40, 0), Math.hypot(size * 0.7072, (hi - lo) / 2 + 60)); geo.userData = { top: hi, wide: size * 0.7072 }
    const mesh = new THREE.Mesh(geo, this.material); mesh.matrixAutoUpdate = false
    this.group.add(mesh)
    return { mesh, x: cx, z: cz, used: 0 }
  }
  /** Camera and floating origin are in world metres, kept in double precision. Returns true when nothing is left to build. */
  update(cx: number, cy: number, cz: number, ox: number, oz: number, budgetMs: number): boolean {
    const t0 = performance.now(); let done = true; this.frame++
    for (const t of this.tiles.values()) t.mesh.visible = false
    const get = (l: number, i: number, j: number): Tile | null => {
      const key = `${l}/${i}/${j}`; let t = this.tiles.get(key)
      if (!t) { if (l > 0 && performance.now() - t0 > budgetMs) { done = false; return null } t = this.build(l, i, j); this.tiles.set(key, t) }
      t.used = this.frame; return t
    }
    const visit = (l: number, i: number, j: number) => {
      const self = get(l, i, j)!, size = SIZE / 2 ** l
      const d = Math.hypot(Math.max(Math.abs(cx - self.x) - size / 2, 0), Math.max(Math.abs(cz - self.z) - size / 2, 0), Math.max(Math.abs(cy) - 30, 0))
      if (l < MAXL && d < size * 1.6) {
        const k = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => get(l + 1, i * 2 + a, j * 2 + b))
        if (k.every(Boolean)) { visit(l + 1, i * 2, j * 2); visit(l + 1, i * 2 + 1, j * 2); visit(l + 1, i * 2, j * 2 + 1); visit(l + 1, i * 2 + 1, j * 2 + 1); return }
      }
      self.mesh.visible = true; self.mesh.matrix.makeTranslation(self.x - ox, 0, self.z - oz); self.mesh.matrixWorldNeedsUpdate = true
    }
    visit(0, 0, 0)
    if (this.tiles.size > 900) for (const [k, t] of this.tiles) if (this.frame - t.used > 240) { this.group.remove(t.mesh); t.mesh.geometry.dispose(); this.tiles.delete(k) }
    return done
  }
}
