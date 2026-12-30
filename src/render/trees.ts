// Draws the trees: full shapes close by, pictures of those same shapes further out, and beyond that the land itself is raised to the tree tops (terrain.ts).
import * as THREE from 'three/webgpu'
import { attribute, texture, varying, uv, vec2, vec3, vec4, float, cameraPosition, positionWorld, modelWorldMatrix, normalize, dot, cross, max, mix, sin, cos, atan, floor, step, uniform, log2, fwidth, mx_noise_float } from 'three/tsl'
import { HALF, SIZE } from '../sim/terrain.ts'
import { PLOT, STRIDE, type Forest } from '../sim/trees.ts'
import { U, clearTo, onLand, drop, finish, litBy, sunHere } from './shared.ts'
import { SHAPES, VARIANTS, leafSheet, treeShape } from './treeshapes.ts'
type N = any
export const NEAR = 60, FAR = 1700, FARTHER = 7000                                     // metres: full shapes up to about NEAR, pictures up to about FAR
const FRAME = 0.8, TURNS = 4, TILTS = [6, 48], ACROSS = TURNS * TILTS.length, CELL = 224
interface Plot { list: Float32Array; mesh: THREE.Mesh<THREE.InstancedBufferGeometry> | null; i: number; j: number; used: number }
export class Trees {
  group = new THREE.Group(); seen = 0
  private forest: Forest; private plots = new Map<string, Plot>(); private near: { mesh: THREE.Mesh<THREE.InstancedBufferGeometry>; a: Float32Array; b: Float32Array; n: number }[] = []
  private quad = new THREE.PlaneGeometry(2, 2); private card: THREE.NodeMaterial; private at = { x: 1e9, z: 1e9 }; private frame = 0; private time: N = uniform(0)
  constructor(renderer: THREE.WebGPURenderer, forest: Forest, colour: THREE.Texture) {
    this.forest = forest; const leaves = leafSheet(), shapes = Array.from({ length: SHAPES }, (_, i) => treeShape(Math.floor(i / VARIANTS), i % VARIANTS)), atlas = this.pictures(renderer, shapes, leaves)
    const ground = (base: N): N => { const c = (texture(colour, base.xz.add(U.origin).div(SIZE).add(0.5)) as N).level(1).rgb; return clampTint(c.dot(vec3(0.3, 0.5, 0.2)).div(0.16)) }, clampTint = (t: N): N => t.clamp(0.7, 1.45)
    const shine = (c: N, n: N, o: N, leaf: N): N => {                   // sun through thin leaves, seen when looking towards the light
      const v: N = normalize(positionWorld.sub(cameraPosition)), glow = (max(dot(v, U.sun), 0) as N).pow(3).mul(0.34).add(0.05).mul(o).mul(leaf)
      return litBy(c, n, o).add(c.mul(vec3(1.25, 1.35, 0.5)).mul(sunHere).div(Math.PI).mul(glow))
    }
    const A: N = attribute('treeA', 'vec4'), B: N = attribute('treeB', 'vec4'), base: N = (modelWorldMatrix.mul(vec4(A.xyz, 1)) as N).xyz, off = base.sub(cameraPosition), d = off.length(), turn = (p: N, a: N): N => vec3(p.x.mul(cos(a)).add(p.z.mul(sin(a))), p.y, p.z.mul(cos(a)).sub(p.x.mul(sin(a))))
    const swap = float(NEAR).add(B.z.mul(20)), tint: N = varying(ground(base).mul(B.z.mul(0.35).add(0.82)))
    { // close: the whole shape
      const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), g: N = attribute('position', 'vec3'), t: N = attribute('tone', 'vec4'), h = A.w, on = step(d, swap)
      const p = turn(g, B.x).mul(h), sway: N = (sin(this.time.mul(1.1).add(base.x.mul(0.13)).add(g.y.mul(3)).add(g.x.mul(9))).mul(g.y).mul(g.y).mul(h) as N).mul(0.006), leaf = step(0, uv().x)
      m.positionNode = A.xyz.add(p.add(vec3(sway, 0, sway.mul(0.6)) as N).mul(on)).sub(vec3(0, drop(base.xz.sub(cameraPosition.xz)), 0)) as N
      const n: N = normalize(varying(turn(attribute('normal', 'vec3'), B.x))), tx: N = texture(leaves, vec2(max(uv().x, 0), uv().y))
      m.maskNode = mix(float(1), tx.a, leaf).greaterThan(0.35) as N
      const s: N = varying(vec3(g.x, g.y, g.z).mul(h)), bark = mx_noise_float(s.mul(vec3(14, 2.2, 14))).mul(0.45).add(mx_noise_float(s.mul(vec3(5, 0.7, 5))).mul(0.4)).add(mx_noise_float(s.mul(vec3(45, 9, 45))).mul(0.25)).add(1) as N
      const c = t.rgb.mul(mix(bark, tx.r, leaf)).mul(mix(float(1), tint, leaf)); m.outputNode = finish(float(9))(shine(c, n, t.a, leaf))
      for (const s of shapes) { const geo = this.copy(s), mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.visible = false; this.group.add(mesh); this.near.push({ mesh, a: new Float32Array(0), b: new Float32Array(0), n: 0 }) }
    }
    { // further out: a picture facing the eye
      const m = this.card = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), g: N = attribute('position', 'vec3'), flat = normalize(off.xz) as N, high = step(0.45, off.y.negate().div(d)), reach = mix(float(FAR), float(FARTHER), B.w)
      const right = vec3(flat.y.negate(), 0, flat.x), up = mix(vec3(0, 1, 0), normalize(cross(right, off)), high), size = A.w.mul(FRAME).mul(step(swap, d)).mul(step(d, reach.add(B.z.mul(400))))
      m.positionNode = A.xyz.add(vec3(0, A.w.mul(0.5), 0)).add(right.mul(g.x).add(up.mul(g.y)).mul(size)).sub(vec3(0, drop(off.xz), 0)); m.vertexNode = onLand(A.xyz.add(vec3(0, A.w.mul(0.5), 0)).add(right.mul(g.x).add(up.mul(g.y)).mul(size))).clip
      const side = floor(atan(flat.x.negate(), flat.y.negate()).sub(B.x).div(Math.PI * 2 / TURNS).add(0.5).add(TURNS * 4)).mod(TURNS), cell = vec2(side.add(high.mul(TURNS)), B.y)
      const at = varying(cell.add(vec2(g.x.mul(0.5).add(0.5), float(0.5).sub(g.y.mul(0.5)))).div(vec2(ACROSS, SHAPES))) as N, c: N = texture(atlas.tone, at), e: N = texture(atlas.face, at), soft = log2(max((fwidth(at) as N).y.mul(SHAPES * CELL), 1))
      m.maskNode = c.a.mul(soft.mul(0.22).add(1)).greaterThan(0.42) as N
      const spin: N = varying(B.x), raw = e.xyz.div(max(e.a, 0.01)).mul(2).sub(1), n = normalize(turn(raw, spin)), full = c.rgb.div(max(c.a, 0.01)), open = texture(atlas.open, at) as N, o = open.r.div(max(open.a, 0.01)), leaf = open.g.div(max(open.a, 0.01))
      m.outputNode = finish(float(9))(shine(full.mul(mix(float(1), tint, leaf)), n, o, leaf))
    }
  }
  private copy(s: THREE.BufferGeometry) { const g = new THREE.InstancedBufferGeometry(); g.index = s.index; for (const k in s.attributes) g.setAttribute(k, s.attributes[k]); g.instanceCount = 0; return g }
  /** Pictures of every shape from four sides and two heights: colour, which way it faces, and how open it is to the sky. */
  private pictures(r: THREE.WebGPURenderer, shapes: THREE.BufferGeometry[], leaves: THREE.Texture) {
    const W = ACROSS * CELL, H = SHAPES * CELL, cam = new THREE.OrthographicCamera(0, ACROSS * 2, 0, -SHAPES * 2, -5, 5), t: N = attribute('tone', 'vec4'), leaf = step(0, uv().x), tx: N = texture(leaves, vec2(max(uv().x, 0), uv().y))
    const shoot = (out: N) => {
      const m = new THREE.NodeMaterial(), scene = new THREE.Scene(), rt = new THREE.RenderTarget(W, H, { type: THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.NoColorSpace, anisotropy: 4 })
      m.side = THREE.DoubleSide; m.toneMapped = false; m.maskNode = mix(float(1), tx.a, leaf).greaterThan(0.35) as N; m.fragmentNode = vec4(out, 1) as N
      shapes.forEach((g, row) => { for (let c = 0; c < ACROSS; c++) {
        const mesh = new THREE.Mesh(g, m), a = Math.PI * 2 / TURNS * (c % TURNS), e = TILTS[Math.floor(c / TURNS)] * Math.PI / 180
        mesh.matrixAutoUpdate = false; mesh.matrix.makeTranslation(c * 2 + 1, -row * 2 - 1, 0).multiply(new THREE.Matrix4().makeRotationX(e)).multiply(new THREE.Matrix4().makeRotationY(-a)).multiply(new THREE.Matrix4().makeScale(1 / FRAME, 1 / FRAME, 1 / FRAME)).multiply(new THREE.Matrix4().makeTranslation(0, -0.5, 0)); mesh.frustumCulled = false; scene.add(mesh)
      } })
      const old = r.getRenderTarget(), was = new THREE.Color(); r.getClearColor(was as N); const alpha = r.getClearAlpha(); r.setClearColor(0, 0); r.setRenderTarget(rt); r.render(scene, cam); r.setRenderTarget(old); r.setClearColor(was, alpha); return rt.texture
    }
    return { tone: shoot(t.rgb.mul(mix(float(1), tx.r, leaf))), face: shoot(attribute('normal', 'vec3').mul(0.5).add(0.5)), open: shoot(vec3(t.a, leaf, 0)) }
  }
  private plot(i: number, j: number): Plot {
    const list = this.forest.grow(i, j), n = list.length / STRIDE, town = this.forest.inTown(i, j), p: Plot = { list, mesh: null, i, j, used: 0 }; if (!n) return p
    const g = this.copy(this.quad), a = new Float32Array(n * 4), b = new Float32Array(n * 4); let lo = 1e9, hi = -1e9
    for (let k = 0; k < n; k++) { const o = k * STRIDE; a.set(list.subarray(o, o + 4), k * 4); b[k * 4] = list[o + 4]; b[k * 4 + 1] = list[o + 5] * VARIANTS + (list[o + 6] * 97 % 1 < 0.5 ? 0 : 1); b[k * 4 + 2] = list[o + 6]; b[k * 4 + 3] = +town; lo = Math.min(lo, list[o + 1]); hi = Math.max(hi, list[o + 1] + list[o + 3]) }
    g.setAttribute('treeA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('treeB', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = n
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(PLOT / 2, (lo + hi) / 2, PLOT / 2), Math.hypot(PLOT * 0.72, (hi - lo) / 2 + 5)); p.mesh = new THREE.Mesh(g, this.card); this.group.add(p.mesh); return p
  }
  /** Eye and floating origin in world metres. Returns true when nothing is left to grow. */
  update(x: number, y: number, z: number, ox: number, oz: number, time: number, budgetMs: number): boolean {
    this.time.value = time; const t0 = performance.now(), px = (x + HALF) / PLOT, pz = (z + HALF) / PLOT, R = Math.ceil((FAR + 400) / PLOT); let done = true; this.frame++; this.seen = 0
    for (const p of this.plots.values()) if (p.mesh) p.mesh.visible = false
    const want: [number, number, number][] = []
    for (let j = Math.floor(pz) - R; j <= pz + R; j++) for (let i = Math.floor(px) - R; i <= px + R; i++) { const d = Math.hypot(Math.max(Math.abs(px - i - 0.5) - 0.5, 0) * PLOT, Math.max(Math.abs(pz - j - 0.5) - 0.5, 0) * PLOT, Math.max(y - 60, 0)); if (d < FAR + 400 && this.forest.has(i, j)) want.push([d, i, j]) }
    // Over the houses of Redcliffe the land is not raised to the tree tops, so its trees are drawn from much further off: every one near by, then a fair share of them.
    if (this.forest.town) { const b = this.forest.town.box, at = (v: number) => Math.floor((v + HALF) / PLOT); for (let j = at(b[1]); j <= at(b[3]); j++) for (let i = at(b[0]); i <= at(b[2]); i++) { const d = Math.hypot(px - i - 0.5, pz - j - 0.5) * PLOT; if (d >= FAR + 400 && d < Math.min(FARTHER, clearTo()) && !want.some(w => w[1] === i && w[2] === j) && this.forest.has(i, j) && this.forest.inTown(i, j)) want.push([d, i, j]) } }
    want.sort((a, b) => a[0] - b[0]); let grown = false
    for (const [d, i, j] of want) {
      const key = `${i}/${j}`; let p = this.plots.get(key); if (!p) { if (performance.now() - t0 > budgetMs) { done = false; continue } p = this.plot(i, j); this.plots.set(key, p); if (d < 200) grown = true }
      p.used = this.frame; if (!p.mesh) continue
      const all = p.list.length / STRIDE; p.mesh.geometry.instanceCount = d < FAR + 400 ? all : Math.ceil(all * Math.max(1 - (d - FAR - 400) / 5000, 0.3)); p.mesh.visible = true; p.mesh.position.set(i * PLOT - HALF - ox, 0, j * PLOT - HALF - oz); this.seen += p.mesh.geometry.instanceCount
    }
    if (this.plots.size > 260) for (const [k, p] of this.plots) if (this.frame - p.used > 240) { if (p.mesh) { this.group.remove(p.mesh); p.mesh.geometry.dispose() } this.plots.delete(k) }
    if (grown || Math.hypot(x - this.at.x, z - this.at.z) > 6) this.gather(x, z)
    for (const s of this.near) s.mesh.position.set(this.at.x - ox, 0, this.at.z - oz); return done
  }
  /** Lists the trees that are close enough for their full shape. */
  private gather(x: number, z: number) {
    this.at = { x: Math.round(x), z: Math.round(z) }; const reach = NEAR + 32, found: number[][] = this.near.map(() => [])
    for (const p of this.plots.values()) {
      const dx = p.i * PLOT - HALF - this.at.x, dz = p.j * PLOT - HALF - this.at.z; if (dx > reach || dz > reach || dx < -PLOT - reach || dz < -PLOT - reach) continue
      for (let o = 0; o < p.list.length; o += STRIDE) { const a = p.list[o] + dx, b = p.list[o + 2] + dz; if (a * a + b * b < reach * reach) found[p.list[o + 5] * VARIANTS + (p.list[o + 6] * 97 % 1 < 0.5 ? 0 : 1)].push(a, p.list[o + 1], b, p.list[o + 3], p.list[o + 4], 0, p.list[o + 6], 0) }
    }
    found.forEach((f, k) => {
      const s = this.near[k], n = f.length / 8, g = s.mesh.geometry
      if (n * 4 > s.a.length) { const c = Math.ceil(n * 1.4) + 8; s.a = new Float32Array(c * 4); s.b = new Float32Array(c * 4); const old = g, h = this.copy(g); s.mesh.geometry = h; h.setAttribute('treeA', new THREE.InstancedBufferAttribute(s.a, 4)); h.setAttribute('treeB', new THREE.InstancedBufferAttribute(s.b, 4)); void old }
      for (let i = 0; i < n; i++) for (let q = 0; q < 4; q++) { s.a[i * 4 + q] = f[i * 8 + q]; s.b[i * 4 + q] = f[i * 8 + 4 + q] }
      const h = s.mesh.geometry; if (n) h.attributes.treeA.needsUpdate = h.attributes.treeB.needsUpdate = true; h.instanceCount = n; s.mesh.visible = n > 0
    })
  }
}
