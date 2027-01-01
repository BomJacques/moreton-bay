// Light, air and stand-in water optics that every material shares. The sky and air come from tables made by sim/atmosphere.ts.
import * as THREE from 'three/webgpu'
import { Fn, If, ivec2, textureLoad, uniform, vec2, vec3, vec4, float, texture, texture3D, positionWorld, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, modelViewMatrix, modelWorldMatrix, positionLocal, positionGeometry, mix, smoothstep, exp, sqrt, min, max, log, dot, normalize, clamp, select, varying, acos, asin, sign, refract, step, screenCoordinate, interleavedGradientNoise, atan, sin, cos, floor, mx_noise_float } from 'three/tsl'
import { SIGHT_RADIUS } from '../sim/geo.ts'
import { SIZE } from '../sim/terrain.ts'
import { COLS, ROWS, SILT_LOW, SILT_HIGH, waterTable } from '../sim/water.ts'
import { MN } from '../sim/silt.ts'
import type { Caustics } from './caustics.ts'
import type { Wake } from './wake.ts'
import type { Boat } from './boat.ts'
import type { Mirror } from './mirror.ts'
import { AIR, AIR_A, AIR_D, AIR_E, AIR_FAR, Atmosphere, SKY_H, SKY_W, SUN_RADIUS, tableRow } from '../sim/atmosphere.ts'
import { SUN_LUX, dusk } from '../sim/moon.ts'

export const U = {
  origin: uniform(new THREE.Vector2()),        // where the floating origin sits in the world (x, z)
  sun: uniform(new THREE.Vector3(0, 1, 0)),    // the light that casts shadows: the sun, or the moon once the sun is 3 degrees down
  halo: uniform(new THREE.Vector2(1, 0)), moon: uniform(new THREE.Vector4()), towns: uniform(0), gain: uniform(1), night: uniform(0), disc: uniform(SUN_RADIUS),   // where the sky is brightest; the moon's lit side and strength (0: it is the sun); brightness of one cd/m2 of town glow; how much night light is scaled up; 1 by moonlight
  sunlight: uniform(new THREE.Vector3(1, 1, 1)),   // direct sun on a surface facing it, outside the atmosphere = 1
  down: uniform(new THREE.Vector3(1, 1, 1)),       // all light falling on level ground under a clear sky
  open: uniform(new THREE.Vector3(1, 1, 1)),       // light from the sky and its clouds on level ground, without the direct sun
  clear: uniform(new THREE.Vector3(1, 1, 1)), sunHigh: uniform(new THREE.Vector3(1, 1, 1)),   // clear sky light, and the sun at the height of the clouds: what lights them
  /** Spray in the air: light it takes per km at the water, height it reaches, how far it has blown. */ spume: uniform(0), spumeTop: uniform(10), blown: uniform(new THREE.Vector2()),
  clouds: uniform(0), over: uniform(0), slide: uniform(new THREE.Vector2()), mean: uniform(1), mie: uniform(1), wet: uniform(0), veil: uniform(new THREE.Vector3()), flash: uniform(new THREE.Vector4(0, 1, 0, 0)),   // over: the eye is above the cloud base; slide: how far shadows have moved since they were drawn; mean: usual share of sun; wet: there is rain about; veil: brightness of a curtain of rain
  depths: uniform(0), tide: uniform(0), water: uniform(1), curve: uniform(1), under: uniform(0), colour: uniform(1), air: uniform(1), bend: uniform(1),
  types: uniform(1), floor: uniform(1), caustics: uniform(1), glow: uniform(1), shafts: uniform(1), trees: uniform(1), plants: uniform(1), stir: uniform(1),
  flip: uniform(0), plane: uniform(0),        // 1 while things are drawn upside down for the water to mirror, and the height of the water they stand in
  lamps: uniform(0),
  close: uniform(0), ahead: uniform(new THREE.Vector3(0, 0, -1)),   // the eye is within reach of the waves; where it looks
}
type N = any
/** The sea bends away from the eye: 13 m at 14 km, 45 m at 26 km. Applied to everything, in world space. */
export const drop = (d: N): N => dot(d, d).div(2 * SIGHT_RADIUS).mul(U.curve)
export const curved = (p: N = positionLocal, level: N = U.tide): N => {
  const w: N = modelWorldMatrix.mul(vec4(p, 1)), flat = w.xz.sub(cameraPosition.xz), D = flat.length().max(0.01), E = max(cameraPosition.y.sub(level), 0.05) as N, z = (level as N).sub(w.y) as N
  // Seen from above, a sunken point appears higher than it is: light bends at the surface. Find where its ray comes out.
  let s: N = min(z.mul(0.5), D.mul(0.5))
  for (let i = 0; i < 4; i++) { const a = D.sub(s), sinA = a.div(sqrt(a.mul(a).add(E.mul(E)))).div(1.34); s = min(z.mul(sinA).div(sqrt(float(1).sub(sinA.mul(sinA)))), D.mul(0.98)) }
  const lift = z.sub(s.mul(E).div(D.sub(s))).max(0), on = z.greaterThan(0).and(U.under.lessThan(0.5)).and(cameraPosition.y.greaterThan(level))
  return p.add(vec3(0, (select as N)(on, lift, float(0)).mul(U.bend).mul(U.water).sub(drop(flat)), 0))
}
/** Sunken things are pushed back in the depth order only, so a wave trough is never hidden by the sea floor drawn up to its refracted place. */
export const behindWater = (raw: N = positionGeometry, level: N = U.tide): N => {
  const deepBy = (level as N).sub((modelWorldMatrix.mul(vec4(raw, 1)) as N).y).clamp(0, 1).mul(U.water).mul(U.under.oneMinus()), c: N = cameraProjectionMatrix.mul(modelViewMatrix).mul(vec4(positionLocal, 1))
  // Mirrored: the same place as far below the water as it is above. What is under water goes behind everything else.
  const w: N = modelWorldMatrix.mul(vec4(raw, 1)), m: N = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(w.x, (U.plane as N).mul(2).sub(w.y).sub(drop(w.xz.sub(cameraPosition.xz))), w.z, 1))
  return (select as N)(U.flip.greaterThan(0.5), vec4(m.x, m.y, (select as N)(w.y.lessThan((U.plane as N).sub(0.02)), m.z.mul(1e-3), m.z), m.w), vec4(c.x, c.y, c.z.div(deepBy.mul(2).add(1)), c.w))
}
/** The same two steps for things that are never under water, houses and trees: no bent rays to follow, so far less work. */
export const onLand = (raw: N): { at: N; clip: N } => { const w = (modelWorldMatrix.mul(vec4(raw, 1)) as N).xyz as N, low = drop(w.xz.sub(cameraPosition.xz)) as N; return { at: (raw as N).sub(vec3(0, low, 0)), clip: cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(w.x, (select as N)(U.flip.greaterThan(0.5), (U.plane as N).mul(2).sub(w.y), w.y).sub(low), w.z, 1)) } }
/** Height above mean sea level before bending. positionLocal is already bent by the time this runs, so use the raw geometry. */
export const trueHeight = (raw: N = positionGeometry): N => varying((modelWorldMatrix.mul(vec4(raw, 1)) as N).y)
/** Sun and sky on something with this colour, facing n. shade: 1 in the open, 0 deep inside a crown or under a rock. */
export const litBy = (albedo: N, n: N, shade: N): N => {
  const open = U.open as N
  return albedo.div(Math.PI).mul(sunHere.mul(max(dot(n, U.sun), 0)).mul(shade).add(open.mul(n.y.mul(0.5).add(0.5)).mul(shade.mul(0.75).add(0.25))).add(downHere.mul(float(0.5).sub(n.y.mul(0.5))).mul(0.08)))
}

/** Reads a small table smoothly by hand from its four nearest values. Such a table needs none of the 16 samplers a material may have. Its filters must be NearestFilter. */
export const byHand = (t: THREE.Texture, uv: N, w: number, h: number): N => { const q = uv.mul(vec2(w, h)).sub(0.5) as N, i = floor(q) as N, f = q.sub(i) as N, at = (x: number, y: number): N => (texture(t, i.add(vec2(x + 0.5, y + 0.5)).div(vec2(w, h)).clamp(0.5 / Math.max(w, h), 1 - 0.5 / Math.max(w, h))) as N).level(0); return (mix as N)((mix as N)(at(0, 0), at(1, 0), f.x), (mix as N)(at(0, 1), at(1, 1), f.x), f.y) }
// ---- Clouds: a map of the whole sky (light in rgb, what still shows through in alpha) and a map of the bay (share of sun, rain in mm an hour, squall wind). render/clouds.ts draws both.
const blank = (v: number[]) => { const t = new THREE.DataTexture(new Float32Array(v), 1, 1, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t }
export const dome: N = texture(blank([0, 0, 0, 1])), ground: N = texture(blank([1, 0, 1, 1]))
const DIP = 0.02, QUARTER = Math.PI / 2
/** Place on the sky map for a direction. From below the clouds the whole height of the map is sky; from above them half of it looks down. */
export const domeUV = (d: N): N => { const el = asin(clamp(d.y, -1, 1)) as N; return vec2((atan as N)(d.x, d.z).div(2 * Math.PI).add(0.5), (mix as N)(sqrt(max(el.add(DIP), 0).div(QUARTER + DIP)), sign(el).mul(sqrt(el.abs().div(QUARTER))).mul(0.5).add(0.5), U.over)) }
export const domeRay = (uv: N): N => { const a = uv.x.sub(0.5).mul(2 * Math.PI) as N, k = uv.y.mul(2).sub(1) as N, el = (mix as N)(uv.y.mul(uv.y).mul(QUARTER + DIP).sub(DIP), sign(k).mul(k).mul(k).mul(QUARTER), U.over); return vec3(sin(a).mul(cos(el)), sin(el), cos(a).mul(cos(el))) }
/** Share of sun, rain and squall wind at a place given in metres from the floating origin. */
export const groundAt = (xz: N, level: N = float(0)): N => { const q = xz.add(U.origin).sub(U.slide).div(SIZE) as N, e = max(q.x.abs(), q.y.abs()); return (mix as N)(vec3(1, 0, 1), (mix as N)(ground.sample(q.add(0.5)).level(level).rgb, vec3(U.mean, 0, 1), smoothstep(0.47, 0.5, e)), U.clouds) }
const over: N = groundAt(positionWorld.xz)
/** Direct sun, and all light on level ground, where this pixel is. */
export const sunHere: N = (U.sunlight as N).mul(over.x)
export const rainHere: N = over.y.max(0)
export const downHere: N = sunHere.mul(max(U.sun.y, 0)).add(U.open)

const half = (a: Float32Array, out: Uint16Array) => { for (let i = 0; i < a.length; i++) out[i] = THREE.DataUtils.toHalfFloat(a[i]); return out }
const skyF = new Float32Array(SKY_W * SKY_H * 4), airF = new Float32Array(AIR_A * AIR_E * AIR_D * 4)
const skyTex = new THREE.DataTexture(new Uint16Array(skyF.length), SKY_W, SKY_H, THREE.RGBAFormat, THREE.HalfFloatType), airTex = new THREE.Data3DTexture(new Uint16Array(airF.length), AIR_A, AIR_E, AIR_D)
airTex.format = THREE.RGBAFormat; airTex.type = THREE.HalfFloatType
for (const t of [skyTex, airTex]) { t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.colorSpace = THREE.NoColorSpace; t.unpackAlignment = 1 }
let physics: Atmosphere | undefined, thickAir = 1
const MIE = [AIR.mieScatter, AIR.mieExtinct]
/** More or less salt and moisture in the air than on a clear day. */
/** How far off a thing still shows through the haze, metres: beyond this under 2% of its contrast is left. */
export const clearTo = () => 3900 / (MIE[1] * thickAir)
export function setHaze(h: number) { if (h === thickAir) return; thickAir = h; AIR.mieScatter = MIE[0] * h; AIR.mieExtinct = MIE[1] * h; U.mie.value = h; if (physics) physics = new Atmosphere() }
/** Daylight white balance, as a camera has it: a white thing under a 45 degree sun comes out white. */
const white = [1, 1, 1]
/** Light from all the sky on a clear moonless night far from towns, cd/m2: starlight and airglow. Measured at dark places, from memory. */
const NIGHT = 0.00025, RAD = Math.PI / 180
/** Night sight sees little colour, and that bluish. 0 by day, 1 by moonlight. */
const pale = (v: number[], n: number) => { const y = 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2], w = 0.75 * n; v[0] += (y * 0.78 - v[0]) * w; v[1] += (y * 1.0 - v[1]) * w; v[2] += (y * 1.42 - v[2]) * w; return v }
const skyM = new Float32Array(skyF.length), airM = new Float32Array(airF.length)
/** Evens a table out around the sky by a share, 1 being the same all round. */
const even = (a: Float32Array, w: number, share: number) => { if (share <= 0) return; for (let o = 0; o < a.length; o += w * 4) for (let c = 0; c < 3; c++) { let m = 0; for (let i = 0; i < w; i++) m += a[o + i * 4 + c] / w; for (let i = 0; i < w; i++) a[o + i * 4 + c] += (m - a[o + i * 4 + c]) * share } }
type Way = { x: number; y: number; z: number }
/** Rebuilds the sky for the sun, the moon and the eye's height in metres. Returns the true light on level ground, lux.
 *  At night everything is scaled up by U.gain, because the light is ten million times weaker than numbers kept in half precision can hold; the exposure takes it out again. */
export function setSky(sun: Way, eyeHeight: number, moon?: Way & { light: number; lit: number }): number {
  if (!physics) { const was = thickAir; setHaze(1); physics = new Atmosphere(); const g = physics.irradiance(0.002, Math.PI / 4), d = g.sun.map((s, i) => s * Math.SQRT1_2 + g.sky[i]), m = (d[0] + d[1] + d[2]) / 3; d.forEach((v, i) => white[i] = m / v); setHaze(was) }
  const P = physics, es = Math.asin(sun.y), deg = es / RAD, h = Math.max(eyeHeight, 1) / 1000, luma = (v: number[]) => 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]
  const S = deg > -19.5 ? P.irradiance(0.002, es) : { sun: [0, 0, 0], sky: [0, 0, 0] }, em = moon ? Math.asin(moon.y) : -1, on = !!moon && deg < -3 && em > -0.2, M = on ? P.irradiance(0.002, em) : null, ml = on ? moon!.light : 0
  // Below the horizon the model is right to within three times or so; from there on it is held to the standard twilight tables.
  // Its colour comes out too red as well: dusk light is measured at 10,000 kelvin and more. Colour target estimated from that.
  const late = Math.min(Math.max(-deg / 4, 0), 1), k = [0, 1, 2].map(c => late && deg > -19.5 ? (dusk(deg) * [0.88, 1, 1.75][c] / Math.max(S.sky[c] * white[c] * SUN_LUX, 1e-12)) ** late : 1), dark = NIGHT / SUN_LUX * (1 - smooth(-6, 0, deg))
  const town = TOWNS.reduce((t, w, i) => t + w.colour[1] * glows[i].value.z * 0.2, 0) / SUN_LUX * (1 - smooth(-9, -3, deg)), skyLight = [0, 1, 2].map(c => (S.sky[c] * k[c] + (M ? M.sky[c] * ml : 0)) * white[c] + dark * Math.PI + town), beam = [0, 1, 2].map(c => (on ? M!.sun[c] * ml : S.sun[c]) * white[c]), up = on ? moon!.y : sun.y
  const lux = luma(skyLight.map((v, c) => v + beam[c] * Math.max(up, 0))) * SUN_LUX, G = Math.max(1, 0.02 / (lux / SUN_LUX / Math.PI)), n = 1 - smooth(-1.3, 0.6, Math.log10(lux)); U.gain.value = G; U.night.value = n
  // The brightness of dusk lies round the sun and that of moonlight round the moon, but the table has room for one centre: change over while each in turn is evened out.
  const toMoon = deg < -11, evenSun = smooth(9, 11, -deg), evenMoon = 1 - smooth(11, 13, -deg), lay = (out: Float32Array<ArrayBuffer>, spare: Float32Array<ArrayBuffer>, w: number, fill: (el: number, a: Float32Array<ArrayBuffer>) => void, base: number) => {
    if (deg > -19.5) { fill(es, out); even(out, w, evenSun) } else out.fill(0)
    if (M) { fill(em, spare); even(spare, w, evenMoon) }
    const v = [0, 0, 0]; for (let i = 0; i < out.length; i += 4) { for (let c = 0; c < 3; c++) v[c] = ((out[i + c] * k[c] + (M ? spare[i + c] * ml : 0)) * white[c] + base) * G; if (n > 0) pale(v, n); out[i] = v[0]; out[i + 1] = v[1]; out[i + 2] = v[2]; out[i + 3] = 1 }
  }
  lay(skyF, skyM, SKY_W, (e, a) => P.skyTable(h, e, a), dark); lay(airF, airM, AIR_A, (e, a) => P.airTable(h, e, a), 0)
  half(skyF, skyTex.image.data as N); half(airF, airTex.image.data as N); skyTex.needsUpdate = airTex.needsUpdate = true
  const from = toMoon && moon ? moon : sun; U.halo.value.set(from.x, from.z); if (on) U.sun.value.set(moon!.x, moon!.y, moon!.z); else U.sun.value.set(sun.x, sun.y, sun.z)
  // Sun and moon look far larger to people than the half degree they measure, most of all low down. Drawn at twice the size, three times on the horizon, with the same light spread over it. A visual choice, asked for by the user.
  U.disc.value = SUN_RADIUS * (2 + smooth(0.35, 0, U.sun.value.y))
  // The moon's disc: which way its lit side faces, and how much brighter that side is than an evenly lit disc.
  if (on) { const m = moon!, a = m.x * sun.x + m.y * sun.y + m.z * sun.z, s = Math.sqrt(Math.max(1 - a * a, 1e-9)), phase = Math.acos(Math.min(Math.max(-a, -1), 1)); U.moon.value.set(...[0, 1, 2].map(i => { const u = [m.x, m.y, m.z][i], t = ([sun.x, sun.y, sun.z][i] - a * u) / s; return t * Math.sin(phase) - u * Math.cos(phase) }) as [number, number, number], 1 / Math.max(m.lit, 0.03)) } else U.moon.value.w = 0
  const put = (u: { value: THREE.Vector3 }, v: number[]) => u.value.fromArray(pale(v.map(x => x * G), n))
  put(U.sunlight as N, beam); put(U.down as N, skyLight.map((v, c) => v + beam[c] * Math.max(up, 0))); put(U.clear as N, skyLight); put(U.sunHigh as N, P.transmittance(1.6, up).map((v, c) => v * white[c] * (on ? ml : 1))); if (!U.clouds.value) U.open.value.copy(U.clear.value)
  U.towns.value = n * G / SUN_LUX
  return lux
}
const smooth = (a: number, b: number, x: number) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t) }
/** Brightness of the sky where the eye is looking, for the exposure. */
export const glare = (yaw: number) => { const s = U.halo.value, az0 = Math.atan2(s.x, s.y); let t = 0; for (const e of [0.06, 0.2, 0.4]) for (const a of [-0.45, 0, 0.45]) { const d = Math.atan2(-Math.sin(yaw + a), -Math.cos(yaw + a)) - az0, o = (Math.min(Math.floor(tableRow(e) * SKY_H), SKY_H - 1) * SKY_W + Math.round(Math.acos(Math.cos(d)) / Math.PI * (SKY_W - 1))) * 4; t += (0.2126 * skyF[o] + 0.7152 * skyF[o + 1] + 0.0722 * skyF[o + 2]) / 9 } return t }
const row = (y: N): N => { const el = asin(clamp(y, -1, 1)); return sign(el).mul(sqrt(el.abs().div(Math.PI / 2))).mul(0.5).add(0.5) }
const around = (d: N): N => { const a = d.xz, b = U.halo as N; return acos(clamp(dot(a, b).div(max(sqrt(dot(a, a).mul(dot(b, b))), 1e-6)), -1, 1)).div(Math.PI) }
/** Towns and works that light the night sky: place in world metres, people (for the port, as many as would give its light: estimated), size in metres, colour of their lamps, and brightness of low cloud right above, cd/m2. Cloud over cities: a few hundredths, measured abroad, from memory. */
export const TOWNS = [
  { name: 'Brisbane', x: -21500, z: 29700, people: 2000000, size: 12000, colour: [1.25, 0.95, 0.62], cloud: 0.05 },
  { name: 'Port of Brisbane and the works at the river mouth', x: -8800, z: 19500, people: 90000, size: 3500, colour: [1.5, 0.92, 0.42], cloud: 0.035 },
  { name: 'Redcliffe', x: -12400, z: 2300, people: 65000, size: 3000, colour: [1.2, 0.97, 0.68], cloud: 0.012 },
  { name: 'Caboolture and the northern suburbs', x: -27000, z: 2000, people: 350000, size: 9000, colour: [1.25, 0.95, 0.62], cloud: 0.015 },
  { name: 'Bribie Island', x: -8100, z: -13900, people: 20000, size: 2500, colour: [1.2, 0.97, 0.68], cloud: 0.006 },
  { name: 'Gold Coast', x: 16000, z: 86000, people: 650000, size: 12000, colour: [1.15, 0.98, 0.75], cloud: 0.04 },
  { name: 'Sunshine Coast', x: -14000, z: -62000, people: 350000, size: 12000, colour: [1.2, 0.97, 0.68], cloud: 0.015 },
]
/** The towns' light turned down from the sums, at the user's request: on the bay the nights are darker than they work out. */ const TOWN_GLOW = 0.4, TOWN_CLOUD = 0.35
const spreads = TOWNS.map(() => uniform(2))       // how quickly each glow fades to the sides
const glows = TOWNS.map(() => uniform(new THREE.Vector4(0, 1, 0, 5)))      // way there (x, z), brightness at the horizon in cd/m2, how tightly it hugs the horizon
/** How strongly each town glows from here. Walker's law: 45 degrees up towards a town, its glow against a natural sky is 0.01 x people x km^-2.5 (1977, from memory). The shape around that is estimated. */
export function seeTowns(x: number, z: number) {
  TOWNS.forEach((t, i) => { const dx = t.x - x, dz = t.z - z, d = Math.max(Math.hypot(dx, dz), 1), km = Math.hypot(d, t.size) / 1000, tight = 2.5 + km / 8, up = Math.exp(-0.707 * tight) + 0.12 * Math.exp(-0.85); { const w = Math.min(Math.atan2(t.size, d) * 0.7 + 0.1, 2); spreads[i].value = 1 / (w * w) } glows[i].value.set(dx / d, dz / d, TOWN_GLOW * 0.01 * t.people * km ** -2.5 * NIGHT / up, tight * 1.6 + 1) })
}
const townGlow = (dir: N): N => { let g: N = vec3(0); const y = dir.y.max(0), len = dir.xz.length().max(1e-4), wide = exp(y.mul(-1.2)).mul(0.05) as N; TOWNS.forEach((t, i) => { const q = glows[i] as N; g = g.add((vec3(...t.colour as [number, number, number]) as N).mul(q.z).mul(exp(y.negate().mul(q.w)).add(wide)).mul(exp(dot(dir.xz, q.xy).div(len).oneMinus().mul((spreads[i] as N).negate().mul(1.6)).mul(len)).mul(0.97).add(0.03))) }); return g.mul(U.towns) }
/** Light that towns throw up on a cloud over this place, world metres. */
export const underTowns = (xz: N): N => { let g: N = vec3(0); for (const t of TOWNS) { const d = xz.sub(vec2(t.x, t.z)).div(t.size) as N; g = g.add((vec3(...t.colour as [number, number, number]) as N).mul(t.cloud * TOWN_CLOUD).mul(dot(d, d).add(1).pow(-1.5))) } return g.mul(U.towns) }
/** Sky brightness in a direction, without the sun's disc. */
export const sky = (dir: N): N => (texture(skyTex, vec2(around(dir).mul(SKY_W - 1).add(0.5).div(SKY_W), row(dir.y))) as N).level(0).rgb.add(townGlow(dir))
/** Lightning lighting a cloud from within: over a patch as wide as the storm looks (the length of U.flash's direction, against 0.16), brighter where the cloud is thin or bulges towards us, dark in its folds. With no storm about there is no direction, and a direction of nothing would turn the whole sky black. */
const bolt = (dir: N, c: N): N => { const wide = U.flash.xyz.length().max(0.01).mul(0.16) as N, to = U.flash.xyz.add(vec3(0, 1e-5, 0)).normalize() as N, near = dot(dir, to).sub(1).mul(2).div(wide.mul(wide)) as N, about = dome.sample(domeUV(to)).level(6).rgb as N, lum = (v: N): N => dot(v, vec3(0.3, 0.6, 0.1)), folds = lum(c.rgb).div(lum(about).max(1e-7)).clamp(0.15, 2.6) as N; return (vec3(0.75, 0.8, 1) as N).mul(exp(near)).mul(folds.mul(folds).mul(0.6).add(0.2)).mul(U.flash.w).mul(c.a.oneMinus()).mul(U.clouds) }
/** The sky with its clouds. blur: how many times to halve the sharpness. */
export const skyNow = (dir: N, blur: N = float(0)): N => { const c = dome.sample(domeUV(dir)).level(blur) as N; return (mix as N)(sky(dir), sky(dir).mul(c.a).add(c.rgb), U.clouds).add(bolt(normalize(dir), c)) }
/** The sky with its clouds and the sun's disc, at the size U.disc and its true light. */
export const skyAndSun = (dir: N): N => {
  const off = acos(clamp(dot(normalize(dir), U.sun), -1, 1)) as N
  const c = (mix as N)(vec4(0, 0, 0, 1), dome.sample(domeUV(normalize(dir))).level(0), U.clouds) as N
  // Deep cloud, storm and heavy rain scatter the beam so thoroughly that no disc is left, only a glow.
  const pour = groundAt(cameraPosition.xz).y as N, clear = c.a.mul(smoothstep(0.03, 0.14, c.a)).mul(smoothstep(3, 14, pour).oneMinus()) as N
  // The moon is a ball lit from the side: find its surface under this point of the disc.
  const lean = dir.normalize().sub(U.sun).div(U.disc) as N, ball = lean.sub((U.sun as N).mul(sqrt(max(float(1).sub(dot(lean, lean)), 0)))) as N, face = (mix as N)(float(1), smoothstep(-0.04, 0.14, dot(ball, U.moon.xyz)).mul(U.moon.w), step(0.001, U.moon.w)) as N
  return sky(dir).mul(c.a).add((U.sunlight as N).div((U.disc as N).mul(U.disc).mul(Math.PI)).mul((smoothstep as N)((U.disc as N).mul(1.06), (U.disc as N).mul(0.94), off)).mul(face).mul(clear)).add((U.sunlight as N).mul(U.night).mul(exp(off.div(-0.011)).mul(13).add(exp(off.div(-0.05)).mul(1))).mul(clear).mul(U.moon.w.max(1).pow(-0.5))).add(c.rgb).add(bolt(normalize(dir), c))
}
/** Share of light that gets through the air between two heights in metres, km kilometres apart. */
export const airThrough = (from: N, to: N, km: N): N => {
  const thin = (H: number): N => { const a = max(from, 0).div(H), b: N = max(to, 0).div(H), d = b.sub(a); return select(d.abs().lessThan(0.001), exp(a.negate()), exp(a.negate()).sub(exp(b.negate())).div(d)) }
  return exp((vec3(...AIR.rayleigh) as N).mul(thin(AIR.rayleighH * 1000)).add(thin(AIR.mieH * 1000).mul(U.mie).mul(MIE[1])).mul(km).negate())
}
/** Light the air adds over km kilometres. lit: share of that air in sunshine; the rest glows only with light from the sky. */
export const airBetween = (dir: N, km: N, lit: N): N => { const w = sqrt(km.div(AIR_FAR)).min(1); return (texture3D(airTex, vec3(around(dir).mul(AIR_A - 1).add(0.5).div(AIR_A), row(dir.y), w.sub(0.5 / AIR_D))) as N).level(0).rgb.mul(w.mul(w)).mul(lit.mul(0.8).add(0.2)) }
/** Share of light that gets through the rain between the eye and a place in metres from the floating origin. */
export const rainBetween = (xz: N): N => { const v = xz.sub(cameraPosition.xz) as N; let t: N = float(0); for (let i = 0; i < 4; i++) t = t.add(groundAt(cameraPosition.xz.add(v.mul((i + 0.5) / 4))).y.max(0).pow(0.63).mul(0.25)); return exp(t.mul(v.length()).mul(-0.365 / 1000).mul(U.wet)) }
/** Colour of a thick bank of blown spray, brighter towards the sun. */
const spumeLight = (dir: N): N => (U.open as N).add((U.sunlight as N).mul(U.mean).mul(max(U.sun.y, 0.05)).mul(dot(dir, U.sun).max(0).pow(6).mul(0.9).add(0.5))).mul(0.62 / Math.PI)
/** Share of light that gets through the blown spray up to a height y, km away. It lies in a low layer and comes in drifts. */
const spumeThrough = (y: N, km: N, drift: N): N => { const a = cameraPosition.y.sub(U.tide).max(0).div(U.spumeTop) as N, b = y.sub(U.tide).max(0).div(U.spumeTop) as N, d = b.sub(a) as N, mean = select(d.abs().lessThan(0.01), exp(a.negate()), exp(a.negate()).sub(exp(b.negate())).div(select(d.abs().lessThan(0.01), float(1), d))) as N; return exp((U.spume as N).mul(km).mul(mean).mul(drift).negate()) }
/** The same veil in front of the open sky, thickest at the horizon. */
export const spumeOver = (c: N, dir: N): N => (mix as N)(spumeLight(dir), c, exp((U.spume as N).mul(U.spumeTop).div(1000).mul(exp(cameraPosition.y.sub(U.tide).max(0).div(U.spumeTop).negate())).div(dir.y.max(0).add((U.spumeTop as N).div(30000))).negate()))
/** Light from the harbour's lamps on what lies near them: a map of the harbour, one dot a metre. */
export const lamps: { map: THREE.DataTexture; box: N } = { map: new THREE.DataTexture(new Uint8Array(880 * 780), 880, 780, THREE.RedFormat), box: uniform(new THREE.Vector4(-13860, -1300, 880, 780)) }
/** The same for the streets of Redcliffe: a point every 3 m, warm light in red and white in green. Costs nothing by day. */
export const townLamps: { map: THREE.DataTexture; box: N } = { map: new THREE.DataTexture(new Uint8Array(2), 1, 1, THREE.RGFormat), box: uniform(new THREE.Vector4(0, 0, 1, 1)) }
townLamps.map.minFilter = townLamps.map.magFilter = THREE.NearestFilter
export const townLight = (albedo: N, xz: N): N => (Fn(() => {
  const out = vec3(0).toVar() as N, q = xz.sub(townLamps.box.xy) as N, size = townLamps.box.zw as N
  If(U.lamps.greaterThan(0).and(q.x.greaterThan(0)).and(q.y.greaterThan(0)).and(q.x.lessThan(size.x)).and(q.y.lessThan(size.y)), () => {
    const p = q.div(3) as N, i = floor(p) as N, f = p.sub(i) as N, at = (x: number, y: number): N => (textureLoad(townLamps.map, ivec2(i.add(vec2(x, y)))) as N).rg, s = mix(mix(at(0, 0), at(1, 0), f.x), mix(at(0, 1), at(1, 1), f.x), f.y) as N, e = s.mul(s) as N
    out.assign(albedo.mul(vec3(1, 0.56, 0.2).mul(e.x).add(vec3(1, 0.9, 0.74).mul(e.y))).mul(U.lamps).mul(1.3))
  }); return out
}) as N)()
export const lampLight = (albedo: N, xz: N): N => { const q = xz.sub(lamps.box.xy) as N, size = lamps.box.zw as N, inside = step(1, q.x).mul(step(1, q.y)).mul(step(q.x, size.x.sub(1))).mul(step(q.y, size.y.sub(1))) as N, s = byHand(lamps.map, q.div(size), 880, 780).r as N; return albedo.mul(vec3(1, 0.72, 0.42)).mul(s.mul(s)).mul(inside).mul(U.lamps) }
/** What the air, rain and any cloud below the eye take away and add between the eye and this point. */
export const haze = (c: N): N => {
  const v: N = positionWorld.sub(cameraPosition), l = v.length(), dir = v.div(l), km = l.div(1000)
  // Rain and sunlight along the way. The map of them has cells of hundreds of metres, so one reading does for anything near.
  const way = (Fn(() => {
    const o = vec2(0).toVar() as N, g = (a: number): N => groundAt(cameraPosition.xz.add(v.xz.mul(a))).toVar() as N
    If(l.lessThan(300), () => { const m = g(0.5); o.assign(vec2(m.y.max(0).pow(0.63), m.x)) }).Else(() => { for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6, m = g(a * a); o.addAssign(vec2(m.y.max(0).pow(0.63), m.x).mul(a * 2 / 6)) } })
    return o
  }) as N)().toVar() as N, tau = way.x as N, lit = way.y as N
  const clear = (mix as N)(c, c.mul(airThrough(cameraPosition.y, positionWorld.y, km)).add(airBetween(dir, km, lit)), U.air)
  const misty = (Fn(() => {       // spray in the air: only in a blow
    const o = vec3(clear).toVar() as N; If(U.spume.greaterThan(0), () => { const puffs = mx_noise_float(vec3(positionWorld.xz.sub(U.blown).mul(0.009), 0)).mul(0.9).add(1).max(0.15) as N; o.assign((mix as N)(spumeLight(dir), o, spumeThrough(positionWorld.y, km, puffs))) }); return o
  }) as N)() as N
  const rain = exp(tau.mul(km).mul(-0.365).mul(U.wet)), damp = (mix as N)(U.veil, misty, rain), veil = dome.sample(domeUV(dir)).level(0) as N      // light lost in rain: 0.365 R^0.63 per km (Atlas 1953, from memory)
  return (mix as N)(damp, damp.mul(veil.a).add(veil.rgb), U.over.mul(U.clouds).mul(step(dir.y, 0)))
}

// ---- Inside the water. Amounts come from sim/water.ts through a small table; the kind of water comes from the silt map.
const tableData = new Uint16Array(ROWS * COLS * 4)
const table = new THREE.DataTexture(half(waterTable(), tableData), COLS, ROWS, THREE.RGBAFormat, THREE.HalfFloatType); table.minFilter = table.magFilter = THREE.LinearFilter; table.needsUpdate = true
/** 0 is typical water, matched to years of Secchi readings; 1 is the clear day the satellite saw. */
export const setClear = (t: number) => { half(waterTable(t), tableData); table.needsUpdate = true }
/** Filled in by main.ts before any material is made. */
export const shared: { /** True where a surface may look into no more than 16 pictures: WebGL2. */ few?: boolean; silt: THREE.Texture; caustics: Caustics | null; line: ((near: N) => N) | null; /** Height of the drawn water, at a place in metres from the eye. */ level?: (p: N) => N; wake?: Wake; boat?: Boat; mirror?: Mirror; stirred: THREE.DataTexture } = { stirred: new THREE.DataTexture(new Uint16Array(MN * MN), MN, MN, THREE.RedFormat, THREE.HalfFloatType), silt: new THREE.Texture(), caustics: null, line: null }
shared.stirred.minFilter = shared.stirred.magFilter = THREE.NearestFilter; shared.stirred.unpackAlignment = 1; shared.stirred.needsUpdate = true
/** Mud lifted by waves and current, mg/L. */
export const setStirred = (m: Float32Array) => { half(m, shared.stirred.image.data as N); shared.stirred.needsUpdate = true }
export interface Mix { kd: N; c: N; above: N; a: N; b: N }
/** The water at a place given in metres from the floating origin. */
export const waterAt = (xz: N, mud?: N): Mix => {
  const q = xz.add(U.origin).div(SIZE).add(0.5), v = mix(float(0.42), (texture(shared.silt, q) as N).level(0).r, U.types) as N, col = (t: N): N => t.mul(COLS - 1).add(0.5).div(COLS), row = (t: N, k: number): N => (texture(table, vec2(t, (k + 0.5) / ROWS)) as N).level(0)
  // Stirred mud is added to what the water already holds, then looked up as the kind of water with that much silt.
  const all = exp(row(col(v), 0).a).add((shared.wake ? byHand(shared.stirred, q, MN, MN).r : float(0)).add(mud ?? (shared.wake ? shared.wake.washAt(xz.sub(shared.wake.eye)).z : 0)).mul(U.stir)), u = col(row(col(log(all.div(SILT_LOW)).div(Math.log(SILT_HIGH / SILT_LOW)).clamp(0, 1)), 1).a), r = (k: number) => row(u, k).rgb
  return { kd: r(0), c: r(1), above: r(2), a: r(3), b: r(4) }
}
/** Light that deep water sends back, as seen from the air. */
export const deep = (w: Mix): N => w.above.mul(downHere).div(Math.PI)
const hg = (g: number, cos: N): N => float((1 - g * g) / (4 * Math.PI)).div(float(1 + g * g).sub(cos.mul(2 * g)).pow(1.5))
/** Same shape as phase() in sim/water.ts. */
export const phase = (cos: N): N => hg(0.92, cos).mul(0.965).add(hg(-0.2, cos).mul(0.035))
/** Direction sunlight travels inside level water, and how much of it gets in. */
export const sunInWater = (): N => refract(U.sun.negate(), vec3(0, 1, 0), 1 / 1.34)
/** What the water between the eye and a point l metres away adds, seen from below. Sunlight scattered once with its forward peak, and light scattered many times spread evenly. */
export const inWater = (w: Mix, dir: N, l: N): N => {
  const t = sunInWater(), z = max(U.tide.sub(cameraPosition.y), 0) as N, share = groundAt(cameraPosition.xz).x, direct = U.sunlight.mul(max(U.sun.y, 0)).mul(share) as N, all0 = direct.add(U.open) as N
  const k = max(w.c.sub(w.kd.mul(dir.y)), w.a) as N
  let shaft: N = float(1)
  if (shared.caustics) {                       // shafts: the same light pattern, followed down through the water in front of the eye
    const jitter = interleavedGradientNoise(screenCoordinate.xy) as N; let s: N = float(0), all: N = float(0)
    for (let i = 0; i < 8; i++) { const r = float(i).add(jitter).div(8), d = r.mul(r).mul(9).add(0.3) as N, p = dir.mul(d), g = exp(w.c.g.mul(d).negate()).mul(r).mul(step(d, l)); s = s.add(shared.caustics.inside(p.xz, z.sub(p.y).max(0.05)).mul(g)); all = all.add(g) }
    shaft = mix(float(1), s.add(0.001).div(all.add(0.001)), exp(w.b.g.mul(z).mul(-0.5)).mul(U.shafts).mul(U.night.oneMinus()))
  }
  const sun = direct.div(max(t.y.negate(), 0.3)).mul(phase(dot(dir, t.negate()))).mul(w.b).mul(shaft).div(k).mul(exp(k.mul(l).negate()).oneMinus())
  // Light scattered many times: straight down it is what deep water sends back; sideways about 3 times that, upwards about 30 (shape measured in clear lakes and sea, Tyler 1960).
  const even = w.above.div(0.52 * Math.PI).mul(all0).mul(exp(dir.y.mul(1.7).add(dir.y.mul(dir.y).mul(0.54)).add(1.16))).mul(exp(k.mul(l).negate()).oneMinus())
  return sun.add(even).mul(exp(w.kd.mul(z).negate()))
}
/** Seen from below: something fades with distance into the water's own light. */
export const fade = (w: Mix, c: N, dir: N, l: N): N => c.mul(exp(w.c.mul(l).negate())).add(inWater(w, dir, l))
/** Water with no end, behind everything. */
export const openWater = (dir: N): N => inWater(waterAt(cameraPosition.xz), dir, float(200))
/** Lit sand on the bottom, for the mirror under the surface. */
export const sandBelow = (w: Mix, depth: N): N => (vec3(0.5, 0.43, 0.32) as N).mul(downHere).div(Math.PI).mul(exp(w.kd.mul(depth).negate()))
/** Which side of the surface this pixel looks from: near the waterline it changes across the picture. */
export const wetEye = (dir: N): N => shared.line ? (Fn(() => { const wet = U.under.toVar() as N; If(U.close.greaterThan(0.5), () => { wet.assign(shared.line!(dir.mul(float(0.1).div(max(dot(dir, U.ahead), 0.2))))) }); return wet }) as N)() : U.under
/** What shows from the air, and what shows instead where the eye is under water. The second is worked out only there: it is slow, and hardly ever wanted. */
export const ifWet = (dir: N, air: N, water: () => N): N => (Fn(() => { const o = vec3(air).toVar() as N; If(wetEye(dir).greaterThan(0.5), () => { o.assign(water()) }); return o }) as N)()
/** Direct sun on the floor gathered and spread by the waves. Fades where silt scatters the light on the way down. */
const pattern = (w: Mix, depth: N): N => {
  if (!shared.caustics) return vec3(1)
  const sunny = clamp(sunHere.mul(U.sun.y).div(downHere), 0, 1) as N, sharp = exp(w.b.mul(depth).mul(-0.5)).mul(smoothstep(0.02, 0.25, depth)).mul(smoothstep(0.08, 0.3, U.sun.y))
  return shared.caustics.floor(depth).sub(1).mul(sharp).mul(sunny).mul(U.caustics).add(1)
}
/** Last step for land, sea floor and boat. level: height of the water there. The tide does for what stands still; the boat needs the waves too, or a side left dry by a trough is painted as though it were under water. */
export const finish = (h: N, level: N = U.tide) => (c: N): N => {
  const depth = max((level as N).sub(h), 0).mul(U.water) as N, w = waterAt(positionWorld.xz), v: N = positionWorld.sub(cameraPosition), l = v.length(), dir = v.div(l)
  const lit = c.mul(pattern(w, depth)).mul(exp(w.kd.mul(depth).negate()))
  const cosAir = clamp(dir.y.negate(), 0.02, 1), cosWater = sqrt(float(1).sub(float(1).sub(cosAir.mul(cosAir)).div(1.34 * 1.34))), up = exp(w.kd.mul(depth.div(cosWater)).negate())
  const from = lit.mul(up).add(deep(w).mul(float(1).sub(up.mul(exp(w.kd.mul(depth).negate())))))
  // Wet floor colours are as seen from the air, which loses light at the surface; from below they are half as bright again.
  // Alpha marks what is under water (0.99 there, 1 elsewhere), so the surface never shows dry things through a wave.
  return (vec4 as N)(ifWet(dir, select(depth.greaterThan(0), from, haze(c)), () => fade(waterAt(cameraPosition.xz), lit.mul(1.5), dir, l)), (select as N)(U.flip.greaterThan(0.5), step(U.plane, h), float(1).sub(smoothstep(0, 0.02, depth).mul(0.01))))
}
