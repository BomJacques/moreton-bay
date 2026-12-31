// Where her sides are wet. A map of each side is kept on the graphics card, and every frame the drawn sea paints it: what lies below the water beside her is wet, and a wave that rises fast runs up the plate past its own level. The film then thins, slips down a little and dries, thin places first, leaving a trace of salt.
// Painted: from the same water height the picture uses, so the wet edge is the shape the wave had. Estimated: how far water runs up, how fast it thins and dries, how much salt it leaves.
import * as THREE from 'three/webgpu'
import { attribute, uniform, uniformArray, varying, vec2, vec4, float, exp, max, mix, select, smoothstep, step, texture, mx_noise_float } from 'three/tsl'
import { breadth, BOW, BULWARK, DRAINS, STERN, sheer } from '../sim/ketch.ts'
import { DX, DZ, NX, NZ, X0, Z0 } from '../sim/deckwater.ts'
import { shared, U } from './shared.ts'
type N = any
const WIDE = 768, ROWS = 96, LOW = -0.35, TALL = 2.1, LENGTH = BOW - STERN, STEPS = 128, RUN = 0.12
export class HullWet {
  private maps = [0, 1].map(() => new THREE.RenderTarget(WIDE, ROWS * 3, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false })); private scene = new THREE.Scene(); private lens = new THREE.OrthographicCamera(); private now = 0; private owed = 0; private fresh = true
  private last: N = texture(this.maps[0].texture); private shown: N = texture(this.maps[1].texture); private dt: N = uniform(0); private start: N = uniform(1); private speed: N = uniform(0); private rain: N = uniform(0); private wind: N = uniform(0); private clock: N = uniform(0); /** Water running out of each hole through her bulwark, 0 to 1: port in x, starboard in y, and the hole's place along her in z. */ holes: N = uniformArray(DRAINS.map(d => new THREE.Vector4(0, 0, (d[0] + d[1]) / 2, (d[1] - d[0]) / 2)), 'vec4')
  private spot = (x: N, y: N, star: N): N => vec2(x.sub(STERN).div(LENGTH), y.sub(LOW).div(TALL).clamp(0.5 / ROWS, 1 - 0.5 / ROWS).add(star).div(3)) as N
  /** At a place on her side, in her own axes: how thick the film of water is (0 to 1), and salt left behind. */
  read = (own: N): N => this.shown.sample(this.spot(own.x, own.y, step(0, own.z))) as N
  /** Water on deck shares the map, in a third strip, because the boat's paint has no place left for another picture: depth, froth, height of the deck there. */
  deck = (() => { const t = new THREE.DataTexture(new Uint16Array(NX * NZ * 4), NX, NZ, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t })()
  readDeck = (own: N): N => this.shown.sample(vec2(own.x.sub(X0).div(NX * DX), own.z.sub(Z0).div(NZ * DZ).clamp(0.5 / ROWS, 1 - 0.5 / ROWS).add(2).div(3))) as N
  constructor(pose: N, at: N, way: N) {
    const p: number[] = [], side: number[] = [], index: number[] = []
    for (const s of [0, 1]) for (let i = 0; i <= STEPS; i++) for (const t of [0, 1]) { p.push(i / STEPS, t, 0); side.push(s) }
    for (const s of [0, 1]) for (let i = 0; i < STEPS; i++) { const o = (s * (STEPS + 1) + i) * 2; index.push(o, o + 1, o + 2, o + 2, o + 1, o + 3) }
    const beam = p.filter((_, i) => i % 3 === 0).map(u => breadth(STERN + 0.02 + (LENGTH - 0.04) * u)), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('star', new THREE.Float32BufferAttribute(side, 1)); g.setAttribute('beam', new THREE.Float32BufferAttribute(beam, 1)); g.setIndex(index)
    const q: N = attribute('position', 'vec3'), star: N = attribute('star', 'float'), out = star.mul(2).sub(1) as N, m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false })
    // The water beside each frame of her, read a little way out from the plate, as a height in her own axes.
    const foot = pose.mul(vec4(q.x.mul(LENGTH).add(STERN), 0, out.mul(attribute('beam', 'float')), 1)).xyz as N, there = foot.xz.add(at.xz).add(vec2(way.y.negate(), way.x).mul(out).mul(0.45)) as N, stand = pose.mul(vec4(0, 1, 0, 0)).y as N
    const sea = varying((shared.level ? shared.level(there) : U.tide).sub(foot.y).div(max(stand, 0.35)).clamp(-3, 4)) as N
    m.vertexNode = vec4(q.x.mul(2).sub(1), q.y.add(star).mul(-2 / 3).add(1), 0.5, 1)
    const u = varying(q.x) as N, v = varying(q.y) as N, s = varying(star) as N, x = u.mul(LENGTH).add(STERN) as N, y = v.mul(TALL).add(LOW) as N, dt = this.dt
    const here = this.last.sample(vec2(u, v.clamp(0.5 / ROWS, 1 - 0.5 / ROWS).add(s).div(3))) as N, lag = mix(here.z, sea, this.start) as N
    // Thick water slides down the plate, and slows as it thins.
    const slip = here.x.mul(here.x).mul(0.22).mul(dt) as N, above = this.last.sample(this.spot(x, y.add(slip), s)) as N, film0 = max(above.x, 0).mul(this.start.oneMinus()) as N
    // A wave rising against steel climbs it by about the height its speed would carry it, further at the bow as she drives into it. The top breaks into tongues, different for each wave.
    const rise = sea.sub(lag).div(RUN).clamp(0, 4) as N, drive = max(x.div(BOW), 0).pow(2).mul(this.speed) as N, tongue = mx_noise_float(vec2(x.mul(2.1).add(s.mul(40)), this.clock.mul(0.9))).mul(0.55).add(mx_noise_float(vec2(x.mul(7.5).add(s.mul(17)), this.clock.mul(1.7))).mul(0.35)).add(0.75).max(0.1) as N
    const thrown = rise.add(drive.mul(smoothstep(0.1, 0.8, rise)).mul(0.45)) as N, up = thrown.mul(thrown).div(19.6).mul(1.5).mul(tongue).min(1.1) as N, top = sea.add(up) as N, sheet = smoothstep(top.add(0.012), top.sub(0.012), y).mul(mix(float(1), float(0.6), y.sub(sea).div(max(up, 0.02)).clamp(0, 1))) as N
    // Draining is quick while the film is thick. What clings after that goes at a steady rate, sooner in wind, hardly at all in rain.
    const thin = film0.pow(3).mul(0.55).add(mix(this.wind.mul(0.0011).add(0.011), float(0.001), this.rain.mul(0.5).clamp(0, 1))) as N, wander = mx_noise_float(vec2(x.mul(2.3), y.mul(3.1).add(this.clock.mul(0.5)))).mul(0.05).add(mx_noise_float(vec2(x.mul(9), y.mul(4).add(this.clock.mul(1.1)))).mul(0.03)) as N, spill = DRAINS.reduce((all: N, d, i) => { const h = this.holes.element(i) as N, q = mix(h.x, h.y, s) as N, low = sheer((d[0] + d[1]) / 2) - BULWARK, drop = float(low).sub(y).max(0) as N; return max(all, smoothstep(0.02, 0.25, q).mul(smoothstep(h.w.mul(q.mul(0.7).add(0.3)).mul(exp(drop.mul(-2.2)).mul(0.65).add(0.35)).add(0.025), h.w.mul(q.mul(0.6).add(0.2)).mul(exp(drop.mul(-2.2)).mul(0.65).add(0.35)), x.sub(h.z).add(wander).add(drop.mul(this.speed).mul(0.05)).abs())).mul(smoothstep(low + 0.02, low, y))) as N }, float(0)) as N, film = max(max(max(film0.sub(thin.mul(dt)), sheet), spill), this.rain.mul(0.12).clamp(0, 0.45)).clamp(0, 1) as N
    const salt = here.y.mul(this.start.oneMinus()).add(select(film0.greaterThan(0.004).and(film.lessThan(0.05)), dt.mul(0.05), float(0))).sub(dt.mul(this.rain.mul(0.004).add(smoothstep(0.8, 1, film).mul(0.12)))).clamp(0, 1) as N
    m.outputNode = vec4(film, salt, mix(lag, sea, dt.div(RUN).clamp(0, 1)), 1)
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; this.scene.add(mesh)
    const flat = new THREE.PlaneGeometry(1, 1), fm = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false }), c = attribute('position', 'vec3').add(0.5) as N; fm.vertexNode = vec4(c.x.mul(2).sub(1), c.y.add(2).mul(-2 / 3).add(1), 0.5, 1); fm.outputNode = vec4((texture(this.deck, varying(c.xy)) as N).xyz, 1); const third = new THREE.Mesh(flat, fm); third.frustumCulled = false; this.scene.add(third)
  }
  /** Forgets everything: she has just been put somewhere else. */
  reset() { this.fresh = true }
  /** Time passes: speed ahead (m/s), rain (mm an hour), wind (m/s). */
  tick(dt: number, speed: number, rain: number, wind: number, time: number) { this.owed = Math.min(this.owed + dt, 0.2); this.speed.value = Math.min(Math.max(speed, 0), 6); this.rain.value = rain; this.wind.value = wind; this.clock.value = time % 1000 }
  /** Lets the sea of this frame paint the map. */
  paint(r: THREE.WebGPURenderer) {
    if (this.owed <= 0 && !this.fresh) return; const from = this.maps[this.now], to = this.maps[1 - this.now], was = r.getRenderTarget(), auto = r.autoClear
    this.last.value = from.texture; this.dt.value = this.owed; this.start.value = +this.fresh; r.autoClear = false; r.setRenderTarget(to); r.render(this.scene, this.lens); r.setRenderTarget(was); r.autoClear = auto; this.shown.value = to.texture; this.now = 1 - this.now; this.owed = 0; this.fresh = false
  }
}
