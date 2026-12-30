// The outside of fish and birds: relief of scales, feathers and fin rays, and how wet and dry ones shine. All worked out from a surface coordinate, no pictures.
import { Fn, dFdx, dFdy, cross, dot, float, floor, fract, max, abs, mix as tslMix, normalize, positionWorld, reflect, select, sign, sin, smoothstep, sqrt, step, vec2 as tslVec2, vec3, uniform } from 'three/tsl'
import { U, downHere, rainHere, skyNow, sunHere } from './shared.ts'
type N = any
/** What a surface is made of. */
export const BARE = 0, SCALES = 1, DOWN = 2, VANES = 3, FIN = 4
/** Off switches, to see what each part does. */
export const HIDE: Record<'relief' | 'shade' | 'shine' | 'wet', N> = { relief: uniform(1), shade: uniform(1), shine: uniform(1), wet: uniform(1) }
const mix = tslMix as (...a: N[]) => N, vec2 = tslVec2 as (...a: N[]) => N
const hash = (p: N): N => fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453))
/** Rows of rounded plates, each lying over the one behind it like roof tiles. uv counts plates; x runs toward the tail. Gives slope along x and y, how deep in a gap (0 to 1), and a number of its own for each plate. */
const tiles = (uv: N): { slope: N; gap: N; own: N; across: N } => {
  const row = floor(uv.x) as N, f = fract(uv.x) as N, place = (r: N) => { const y = uv.y.add(fract(r.mul(0.5))) as N, a = fract(y).sub(0.5) as N; return { a, y: floor(y) as N, edge: sqrt(max(float(1).sub(a.mul(a).mul(4)), 0)).mul(0.55) as N } }
  const over = place(row.sub(1)), own = place(row), top = f.lessThan(over.edge) as N, a = select(top, over.a, own.a) as N, left = select(top, over.edge.sub(f), own.edge.add(1).sub(f)) as N, past = select(top, float(1), f.sub(over.edge)) as N
  const lip = smoothstep(0.2, 0.02, left) as N
  return { slope: vec2(float(0.22).sub(lip.mul(1.1)), a.mul(-0.75)), gap: smoothstep(0.3, 0, past), own: hash(vec2(select(top, row.sub(1), row), select(top, over.y, own.y))), across: a }
}
export interface Hide { /** Local place on the animal, and the smooth normal there, both before it is turned. */ p: N; up: N; uv: N; kind: N; ao: N; colour: N; view: N; /** Smooth normal in the world, toward the eye. */ n: N; /** How wet, 0 to 1. */ wet: N; /** Metres above the water. */ high: N }
/** Light leaving the skin of a fish, or of a bird. */
export const hide = (h: Hide, fish: boolean): N => (Fn(() => {
  const is = (k: number): N => step(k - 0.5, h.kind).mul(step(h.kind, k + 0.5)), uv = h.uv as N, ux = dFdx(uv) as N, uy = dFdy(uv) as N, px = dFdx(positionWorld) as N, py = dFdy(positionWorld) as N
  // Which way the pattern runs over the surface, from how it changes between neighbouring pixels.
  const a = cross(py, h.n) as N, b = cross(h.n, px) as N, turn = sign(dot(px, a)) as N, T = normalize(a.mul(ux.x).add(b.mul(uy.x)).mul(turn).add(1e-9)) as N, B = normalize(a.mul(ux.y).add(b.mul(uy.y)).mul(turn).add(1e-9)) as N
  const coarse = max(ux.length(), uy.length()) as N, seen = (cells: number): N => smoothstep(0.75, 0.25, coarse.mul(cells)).mul(HIDE.relief)
  const n0 = h.n as N, view = h.view as N, col = vec3(h.colour).toVar() as N, slope = vec2(0).toVar() as N, gap = float(0).toVar() as N, glint = float(0.5).toVar() as N, t = tiles(uv), wet = h.wet.mul(HIDE.wet).toVar() as N, ao = mix(float(1), (h.ao as N).pow(1.8).mul(smoothstep(-0.02, 0.07, h.high).mul(0.35).add(0.65)), HIDE.shade).toVar() as N
  if (fish) {
    col.assign(col.mul(col.mul(0.75).add(0.42)))
    // The head has smooth plates with a gill cover, not scales; a line of pores runs down each side.
    const cy = h.up.y as N, x = h.p.x as N, edge = cy.mul(cy).mul(0.08).add(0.222) as N, body = is(SCALES) as N, scaly = body.mul(smoothstep(edge.add(0.012), edge.sub(0.012), x)) as N, flank = abs(h.up.z) as N, cheek = body.mul(smoothstep(edge.add(0.015), edge.add(0.035), x)).mul(smoothstep(0.35, 0.31, x)).mul(0.4) as N, k = scaly.add(cheek).mul(seen(1)) as N
    const gill = x.sub(edge).div(0.013) as N, cover = body.mul(flank).mul(smoothstep(0, 0.4, flank)) as N, inner = x.sub(edge.add(0.066)).div(0.009) as N, crease = max(gill.mul(gill).negate().exp(), inner.mul(inner).negate().exp().mul(0.45).mul(smoothstep(0.55, 0.25, cy))).mul(cover) as N, mouth = smoothstep(0.012, 0.003, abs(h.p.y.add(0.012).add(float(0.48).sub(x).mul(0.22)))).mul(smoothstep(0.395, 0.41, x)).mul(body).mul(HIDE.relief) as N, pores = smoothstep(0.05, 0.015, abs(cy.sub(0.3))).mul(scaly) as N
    slope.assign(t.slope.mul(k).add(vec2(gill.mul(crease).mul(-1.1).mul(HIDE.relief), 0))); gap.assign(max(max(t.gap.mul(k).mul(0.55), crease.mul(0.55).mul(HIDE.relief)), max(mouth.mul(0.85), pores.mul(0.22).mul(HIDE.relief)))); glint.assign(mix(float(0.5), t.own, k))
    // Fins: stiff rays with thin skin between.
    const f = is(FIN) as N, ray = fract(uv.y).sub(0.5) as N, stiff = smoothstep(0.3, 0.05, abs(ray)) as N; slope.addAssign(vec2(0, sin(ray.mul(2 * Math.PI)).mul(-0.4)).mul(f).mul(seen(1))); col.mulAssign(mix(float(1), mix(float(1.08), float(0.74), stiff), f.mul(seen(1))))
  } else {
    // Body feathers: soft, long tiles. Wings: small ones over the front, then long vanes with a shaft each, one over the next.
    const d = is(DOWN) as N, v = is(VANES) as N, small = tiles(vec2(uv.x.mul(9), uv.y.mul(1.5))), front = smoothstep(0.47, 0.43, uv.x) as N, a1 = fract(uv.y).sub(0.5) as N, fine = seen(14) as N
    const barbs = sin(abs(t.across).mul(38).add(uv.x.mul(30))).mul(0.12).mul(fine).mul(d) as N, comb = sin(abs(a1.add(0.18)).mul(30).add(uv.x.mul(160))).mul(0.1).mul(fine) as N, shaft = smoothstep(0.05, 0.01, abs(a1.add(0.18))) as N, seam = smoothstep(0.38, 0.5, a1) as N
    const long = vec2(comb, float(0.3).sub(seam.mul(0.75)).add(sign(a1.add(0.18)).mul(shaft).mul(-0.5))) as N, k = d.mul(seen(1)) as N, w = v.mul(seen(1.6)) as N
    slope.assign(t.slope.mul(vec2(0.17, 0.26)).add(vec2(0, barbs)).mul(k).add(mix(long, small.slope.mul(0.3), front).mul(w))); gap.assign(t.gap.mul(0.13).mul(k).add(mix(max(seam.mul(0.5), smoothstep(-0.5, -0.38, a1).oneMinus().mul(0.35)), small.gap.mul(0.24), front).mul(w))); glint.assign(mix(float(0.5), t.own, k.mul(0.45)))
    // Wet feathers cling together in points and go dark.
    const soaked = wet.mul(max(d, v)) as N, clump = sin(uv.y.mul(9.4).add(sin(uv.x.mul(1.3)).mul(1.4))) as N; slope.y.addAssign(clump.mul(0.3).mul(soaked).mul(seen(1.5))); gap.assign(max(gap, clump.mul(-0.5).sub(0.1).max(0).mul(soaked).mul(seen(1.5)))); col.mulAssign(mix(vec3(1), col.mul(0.38).add(0.42), soaked.mul(0.85)))
  }
  col.mulAssign(glint.sub(0.5).mul(0.22).add(1)); ao.mulAssign(gap.oneMinus())
  const n = normalize(n0.sub(T.mul(slope.x).add(B.mul(slope.y)).mul(fish ? 0.55 : 0.6))) as N, sun = U.sun as N, light = sunHere as N, open = U.open as N, facing = dot(n, sun) as N
  // Daylight: the sun with the edge of its own shadow, the open sky above, and what the water sends back up. Shade from its own shape takes the sky light, and only deep folds take sun.
  const soft = smoothstep(-0.05, 0.6, ao) as N, below = (downHere as N).mul(vec3(0.045, 0.075, 0.07)) as N, sky = n.y.mul(0.5).add(0.5) as N, even = open.mul(sky).add(below.mul(sky.oneMinus()).mul(Math.PI / 2)).mul(ao) as N
  const thin = fish ? is(FIN) : is(VANES).mul(smoothstep(0.35, 0.6, uv.x)), direct = light.mul(facing.max(0)).mul(soft) as N, through = light.mul(facing.negate().max(0)).mul(thin).mul(fish ? 0.3 : 0.35) as N
  // Fluffed body feathers scatter light round the edge of the shadow.
  const fluff = fish ? vec3(0) : light.mul(smoothstep(-0.35, 0.2, facing).sub(smoothstep(-0.05, 0.2, facing)).max(0)).mul(0.12).mul(is(DOWN)).mul(soft) as N
  const matt = col.div(Math.PI).mul(direct.add(even).add(through.mul(col.add(0.4))).add(fluff)) as N
  // Mirrored: the sky above, the dark of the water below.
  const seenBy = (m: N, blur: N): N => { const r = reflect(view, m) as N; return { r, c: mix((downHere as N).mul(0.02).mul(vec3(0.6, 1, 0.95)), skyNow(normalize(vec3(r.x, r.y.max(0.02), r.z)), blur), smoothstep(-0.12, 0.1, r.y)) } }
  const edge = (m: N): N => dot(view, m).abs().oneMinus().clamp(0, 1).pow(5), lobe = (r: N, p: N): N => dot(r, sun).max(0).pow(p).mul(p.add(1).div(2 * Math.PI)).mul(light).mul(smoothstep(-0.05, 0.1, dot(n0, sun))) as N, dry = smoothstep(-0.03, 0.03, h.high) as N, hollow = ao.mul(ao).mul(0.8).add(0.2) as N
  if (fish) {
    // Two layers: silver plates inside the scales, each tipped its own way, and a film of water over everything.
    const lum = dot(col, vec3(0.21, 0.72, 0.07)) as N, scales = is(SCALES) as N, tip = glint.sub(0.5).mul(0.35).mul(scales) as N, plate = seenBy(normalize(n.add(T.mul(tip)).add(B.mul(tip.mul(0.6)))), float(4)), F = lum.mul(0.85).min(0.34).mul(scales) as N, tilt = dot(view, n0).abs() as N
    const pearl = mix(vec3(1), (vec3(sin(tilt.mul(9)).mul(0.1).add(1), sin(tilt.mul(9).add(2.1)).mul(0.08).add(1), sin(tilt.mul(9).add(4.2)).mul(0.12).add(1)) as N), scales) as N, tint = mix(vec3(1), col.div(lum.max(0.02)), 0.6) as N
    const silver = plate.c.add(lobe(plate.r, float(22)).mul(0.5)).mul(F).mul(tint).mul(pearl).mul(hollow) as N, film = normalize(mix(n0, n, float(0.3))) as N, coat = seenBy(film, float(2)), C = edge(film).mul(0.9).add(0.03) as N
    return mix(matt.mul(F.oneMinus()).add(silver), coat.c.mul(hollow).add(lobe(coat.r, float(420)).min(light.mul(mix(float(60), float(2), U.flip)))), C.mul(dry).mul(HIDE.shine))
  }
  // Dry feathers have a dull sheen that takes the colour of dark plumage; bills, eyes and wet feathers shine.
  const bare = is(BARE) as N, most = max(col.x, max(col.y, col.z)) as N, sheen = mix(vec3(1) as N, col.div(most.max(1e-3)), smoothstep(0.12, 0.03, most).mul(smoothstep(1.2, 2.6, most.div(max(col.x, 1e-3)))).mul(0.8)) as N, gloss = max(bare, wet.mul(0.75)) as N, m = seenBy(normalize(mix(n, n0, gloss.mul(0.4))), mix(float(5.5), float(2.5), gloss)), power = mix(float(12), float(260), gloss.mul(gloss)) as N
  const F = edge(n).mul(mix(float(0.22), float(0.85), gloss)).add(mix(float(0.022), float(0.04), gloss)).mul(hollow).mul(dry).mul(HIDE.shine) as N
  return matt.mul(F.oneMinus()).add(m.c.mul(sheen).add(lobe(m.r, power).mul(sheen).min(light.mul(mix(float(40), float(2), U.flip)))).mul(F))
}) as N)()
/** Water on a bird: what it carried up from a dive, rain, and the soaked edge where it floats. */
export const wetness = (carried: N, high: N): N => max(max(carried, smoothstep(0.035, 0, high)), smoothstep(0, 3, rainHere).mul(0.7)).clamp(0, 1)
