// The one weather state everything reads: waves, wind patches, cloud, rain, light, later the sails. No graphics.
// A weather is either steady, or a day whose wind and cloud follow the clock, with storms that cross the bay.
/** cover: share of the sky under low cloud. base and top: metres, top of the tallest. high: thin ice cloud, 0 to 1. shower: heaviest rain under the tallest ordinary cloud, mm an hour. haze: salt and moisture in the air against a clear day. */
export interface Cloud { cover: number; base: number; top: number; high: number; shower: number; haze: number }
export interface Weather { name: string; wind: number; from: number; gust: number; patch: number; swell: { height: number; period: number; from: number }; cloud: Cloud }   // m/s at 10 m, degrees it blows from, gust strength as a share of the wind, metres across a typical gust
/** Estimated from the bay's usual weather; not records. For comparison, December averages at Brisbane Airport (Bureau of Meteorology): 3 pm wind 6.9 m/s, sky about half covered. */
export const WEATHERS: Weather[] = [
  { name: 'Calm morning', wind: 1.5, from: 240, gust: 0.42, patch: 190, swell: { height: 0.9, period: 9, from: 60 }, cloud: { cover: 0.1, base: 900, top: 1500, high: 0.35, shower: 0, haze: 1 } },
  { name: 'Afternoon sea breeze', wind: 6.5, from: 50, gust: 0.26, patch: 330, swell: { height: 1.1, period: 9, from: 70 }, cloud: { cover: 0.3, base: 900, top: 2000, high: 0.2, shower: 0, haze: 1.2 } },
  { name: 'Strong south-easterly', wind: 12, from: 135, gust: 0.3, patch: 420, swell: { height: 1.8, period: 9.5, from: 100 }, cloud: { cover: 0.6, base: 700, top: 1900, high: 0.1, shower: 1.5, haze: 1.6 } },
  { name: 'Trade-wind showers', wind: 8, from: 130, gust: 0.32, patch: 380, swell: { height: 1.5, period: 9, from: 100 }, cloud: { cover: 0.5, base: 650, top: 3600, high: 0.1, shower: 22, haze: 1.5 } },
  { name: 'Layered cloud, light air', wind: 2.6, from: 200, gust: 0.3, patch: 300, swell: { height: 0.9, period: 9, from: 70 }, cloud: { cover: 0.7, base: 900, top: 1500, high: 0.6, shower: 0, haze: 1.1 } },      // after two of the user's photos
]
/** A thunderstorm: where its middle is when, which way it goes, and how hard. passes: hour of the day it is at (x, z). seed and towers (1 to 3): its own arrangement; anvil: how far its ice spreads, 0 for none; lean: how far the wind aloft tips it, in radii; age: hours it is ahead of the others in its life; life: how long it lasts against the usual six hours. */
export interface Storm { passes: number; x: number; z: number; to: number; speed: number; radius: number; top: number; rain: number; blast: number; seed: number; towers: number; anvil: number; lean: number; age?: number; life?: number }
type Hour = [hour: number, wind: number, from: number, gust: number, cover: number, base: number, top: number, high: number, shower: number]
/** front: the day's changes do not come everywhere at once. They cross the bay this way (degrees they go to) at this speed (m/s); the hours hold for the middle of the map. swellEnd: height of the swell at midnight, when it builds through the day. */
export interface Day { name: string; hours: Hour[]; storms: Storm[]; patch: number; haze: number; swell: Weather['swell']; swellEnd?: number; front?: { to: number; speed: number } }
/** Days the clock moves through. Shapes from what the Bureau, CASA's Brisbane guide and storm studies describe in words: sea breeze in the afternoon, changes from the south to south-east, storms coming off the land from the south-west in the middle and late afternoon. The numbers are estimated. */
export const DAYS: Day[] = [
  { name: 'Fine summer day', front: { to: 235, speed: 6 }, patch: 300, haze: 1.2, swell: { height: 1, period: 9, from: 70 }, storms: [], hours: [
    [0, 2, 235, 0.35, 0.1, 800, 1300, 0.2, 0], [6, 1.6, 240, 0.42, 0.12, 700, 1200, 0.35, 0], [9, 2, 330, 0.4, 0.22, 800, 1500, 0.3, 0], [11, 4.2, 40, 0.3, 0.32, 900, 1900, 0.2, 0], [14, 7, 48, 0.26, 0.3, 1000, 2100, 0.15, 0], [17, 6.6, 50, 0.25, 0.2, 950, 1800, 0.3, 0], [20, 3.6, 60, 0.28, 0.12, 850, 1400, 0.3, 0], [24, 2, 235, 0.35, 0.1, 800, 1300, 0.2, 0]] },
  { name: 'Southerly change', front: { to: 345, speed: 13 }, patch: 380, haze: 1.5, swell: { height: 1.4, period: 9, from: 110 },
    // A line of heavy cloud right across the bay, coming up from the south with the wind behind it.
    storms: [[0, 15.7, 6200, 5600, 16], [12500, 15.75, 5600, 4700, 10], [-12500, 15.65, 6000, 5200, 13], [24500, 15.8, 5200, 4300, 8], [-24500, 15.7, 5600, 4900, 9]].map(([side, passes, radius, top, rain], i) => ({ passes, x: side * 0.966, z: side * -0.259, to: 345, speed: 13, radius, top, rain, blast: 3, seed: 41 + i * 7, towers: 3, anvil: 0, lean: 0.25, age: i * 0.13 })), hours: [
    [0, 3, 300, 0.3, 0.1, 900, 1400, 0.5, 0], [9, 5, 330, 0.3, 0.12, 1200, 1900, 0.6, 0], [14, 7.5, 345, 0.3, 0.2, 1400, 2400, 0.75, 0], [15.4, 5.5, 330, 0.35, 0.45, 1000, 2800, 0.6, 2], [15.8, 12.5, 170, 0.42, 0.88, 450, 2800, 0.3, 9], [18, 11, 155, 0.36, 0.85, 550, 2400, 0.2, 6], [24, 9, 145, 0.32, 0.7, 650, 2200, 0.1, 3]] },
  { name: 'Summer thunderstorms', patch: 320, haze: 1.9, swell: { height: 1, period: 9, from: 70 }, hours: [
    [0, 2, 300, 0.35, 0.1, 800, 1500, 0.3, 0], [9, 3, 340, 0.35, 0.2, 900, 1900, 0.3, 0], [13, 6, 35, 0.28, 0.35, 1100, 3000, 0.3, 0], [15.5, 6, 25, 0.3, 0.4, 1000, 3800, 0.5, 1], [17, 5, 215, 0.4, 0.6, 900, 2800, 0.8, 2], [19, 3, 190, 0.35, 0.35, 900, 2000, 0.8, 0], [24, 2, 230, 0.35, 0.2, 800, 1500, 0.4, 0]],
    storms: [{ passes: 16.25, x: 1000, z: -3000, to: 48, speed: 10, radius: 7500, top: 13500, rain: 75, blast: 19, seed: 3, towers: 3, anvil: 1.25, lean: 0.35 }, { passes: 16.6, x: -13000, z: -17000, to: 45, speed: 10, radius: 6000, top: 12000, rain: 55, blast: 14, seed: 8, towers: 2, anvil: 0.7, lean: 0.8 }, { passes: 16.9, x: 13000, z: 17000, to: 50, speed: 10, radius: 5500, top: 9500, rain: 35, blast: 9, seed: 14, towers: 3, anvil: 0, lean: 0.15, age: -1 }, { passes: 15.9, x: -30000, z: 9000, to: 52, speed: 9, radius: 5000, top: 11000, rain: 25, blast: 6, seed: 21, towers: 1, anvil: 1.7, lean: 0.5, age: 1.9 }, { passes: 16.4, x: 24000, z: -26000, to: 40, speed: 8, radius: 3800, top: 7800, rain: 20, blast: 5, seed: 33, towers: 2, anvil: 0, lean: 0.6, age: -0.6 }] },
]
// After the user's photos of a cyclone coming in, taken from the beach at Redcliffe, and what the Bureau describes: wind freshening from the south-east for a day, bands of rain between brighter gaps, long swell ahead of it. The numbers are estimated.
DAYS.push({ name: 'Cyclone approaching', front: { to: 225, speed: 7 }, patch: 460, haze: 2.4, swell: { height: 2.4, period: 12.5, from: 65 }, swellEnd: 4.6, hours: [
    [0, 9, 135, 0.32, 0.55, 700, 2600, 0.7, 4], [6, 11.5, 130, 0.34, 0.65, 600, 3000, 0.85, 7], [12, 15, 122, 0.36, 0.78, 520, 3600, 0.95, 12], [16, 19, 114, 0.38, 0.86, 450, 4000, 0.9, 18], [20, 23.5, 106, 0.4, 0.93, 380, 4200, 0.6, 24], [24, 28, 98, 0.42, 0.96, 330, 4400, 0.3, 30]],
    storms: [[6, 5500, 7000, 22, 3], [11, 6000, 8000, 30, 4], [15, 6800, 8800, 38, 5], [18.6, 7500, 9500, 46, 6], [22, 8500, 10500, 60, 7]].map(([passes, radius, top, rain, blast], i) => ({ passes, x: (i % 2 ? 1 : -1) * 2500, z: (i % 3 - 1) * 4000, to: 285, speed: 13, radius, top, rain, blast, seed: 71 + i * 9, towers: 3, anvil: 0, lean: 0.5 })) })
const smooth = (a: number, b: number, v: number) => { const t = Math.min(Math.max((v - a) / (b - a), 0), 1); return t * t * (3 - 2 * t) }
/** Hour of the day in Queensland, which keeps no summer time. */
export const hourOf = (ms: number) => ((ms / 3.6e6 + 10) % 24 + 24) % 24
/** The day's own weather at an hour, away from any storm. Wind is blended as a vector, so a change swings round and does not jump. */
export function weatherAt(d: Day, hour: number): Weather {
  let i = 0; while (i + 2 < d.hours.length && d.hours[i + 1][0] <= hour) i++
  const a = d.hours[i], b = d.hours[i + 1], t = smooth(a[0], b[0], hour), m = (k: number) => a[k] + (b[k] - a[k]) * t, turn = ((b[2] - a[2] + 540) % 360) - 180
  return { name: d.name, wind: m(1), from: (a[2] + turn * t + 360) % 360, gust: m(3), patch: d.patch, swell: d.swellEnd ? { ...d.swell, height: d.swell.height + (d.swellEnd - d.swell.height) * smooth(0, 24, hour) } : d.swell, cloud: { cover: m(4), base: m(5), top: m(6), high: m(7), shower: m(8), haze: d.haze } }
}
/** Hours by which the day's changes reach a place after the middle of the map. */
export const lagAt = (d: Day, x: number, z: number) => { if (!d.front) return 0; const [fx, fz] = heading(d.front.to + 180); return (x * fx + z * fz) / d.front.speed / 3600 }
/** The day's own weather at a place. */
export const weatherOver = (d: Day, hour: number, x: number, z: number) => weatherAt(d, Math.min(Math.max(hour - lagAt(d, x, z), 0), 24))
const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']
/** Looks three hours ahead at one place and says what is coming, or nothing. It reads the same weather that will arrive, so it is never wrong, which real warnings can be. */
export function outlook(at: (hour: number) => { wind: number; from: number; rain: number }, hour: number): { minutes: number; text: string } | null {
  const now = at(hour); let when = 0, blows = false, wind = 0, from = 0, rain = 0
  for (let k = 1; k <= 36; k++) {
    const w = at(hour + k / 12), rises = w.wind > 10 && w.wind > Math.max(now.wind * 1.35, now.wind + 3.5), pours = w.rain > 6 && now.rain < 2; if (!when && (rises || pours)) when = k * 5; if (when && k * 5 <= when + 60 && rises) blows = true
    if (when && k * 5 <= when + 60) { if (w.wind > wind) { wind = w.wind; from = w.from } rain = Math.max(rain, w.rain) }
  }
  if (!when) return null; const soon = when < 60 ? `in about ${when} minutes` : `in about ${Math.round(when / 30) / 2} hour${when >= 75 ? 's' : ''}`; if (!blows) return { minutes: when, text: `${rain > 25 ? 'Very heavy' : 'Heavy'} rain ${soon}` }
  const kn = Math.round(wind * 1.944 / 5) * 5, name = wind > 24.4 ? 'Storm force wind' : wind > 17.2 ? 'Gale' : 'Strong wind', wet = rain > 25 ? 'very heavy rain' : rain > 6 ? 'heavy rain' : ''
  return { minutes: when, text: `${name} from the ${COMPASS[Math.round(from / 45) % 8]}, about ${kn} knots${wet ? `, with ${wet}` : ''}, ${soon}` }
}
/** A storm at an hour: its middle, and its strength from 0 to 1 as it grows and dies. */
export function stormAt(s: Storm, hour: number): { x: number; z: number; strength: number } {
  const t = hour - s.passes, [x, z] = heading(s.to + 180), far = t * 3600 * s.speed, h = t / (s.life ?? 1)
  return { x: s.x + x * far, z: s.z + z * far, strength: smooth(-3.2, -1.2, h) * (1 - smooth(1.2, 3, h)) }
}
/** The few storms worth drawing at an hour: those alive then, nearest first. */
export function nearest(all: Storm[], hour: number, x: number, z: number, most: number): Storm[] {
  if (all.length <= most) return all; const live: [number, Storm][] = []
  for (const s of all) { if (Math.abs(hour - s.passes) / (s.life ?? 1) > 3.2) continue; const k = stormAt(s, hour); if (k.strength > 0.01) live.push([Math.hypot(k.x - x, k.z - z) / (0.3 + k.strength), s]) }
  return live.sort((a, b) => a[0] - b[0]).slice(0, most).map(l => l[1])
}
/** The shape of a storm at an hour. Towers rise one after another, each to its own height, and rain themselves out from the bottom; the anvil starts only once a tower has hit the top of the weather, and outlives them. Places in metres, anvil in radii of the storm. */
export interface Tower { x: number; z: number; radius: number; top: number; foot: number }
export function shapeAt(s: Storm, hour: number): { towers: Tower[]; anvil: { along: number; long: number; wide: number; thick: number } } {
  const k = stormAt(s, hour), h = (hour - s.passes) / (s.life ?? 1) + (s.age ?? 0), [fx, fz] = heading(s.to + 180), rnd = (i: number) => { const v = Math.sin(s.seed * 78.233 + i * 12.9898) * 43758.5453; return v - Math.floor(v) }, towers: Tower[] = []
  for (let i = 0; i < 3; i++) {
    const main = i === 0, a = rnd(i) * 6.283, r = main ? 0.12 : 0.55 + 0.35 * rnd(i + 5), late = main ? 0 : (rnd(i + 9) - 0.35) * 1.6, up = smooth(-2.6, -0.7, h - late), gone = smooth(0.7, 2.4, h - late), on = i < s.towers ? k.strength : 0
    towers.push({ x: k.x + (Math.cos(a) * r - fx * late * 0.25) * s.radius, z: k.z + (Math.sin(a) * r - fz * late * 0.25) * s.radius, radius: on < 0.01 ? 0 : s.radius * (main ? 0.72 : 0.36 + 0.24 * rnd(i + 13)) * (0.55 + 0.45 * up) * (1 - 0.35 * gone), top: 1500 + (s.top * (main ? 1 : 0.5 + 0.42 * rnd(i + 17)) - 1500) * up, foot: gone * s.top * 0.55 })
  }
  const spread = smooth(-1.2, 1.6, h); return { towers, anvil: { along: 0.25 + spread * s.anvil * 0.9, long: 0.7 + spread * s.anvil * 1.5, wide: 0.6 + spread * s.anvil * (0.7 + 0.5 * rnd(30)), thick: s.anvil > 0 ? k.strength * smooth(-1.3, -0.5, h) * Math.min(0.55 + s.anvil * 0.3, 1) : 0 } }
}
/** Cold air pours out under a storm and runs ahead of it: extra wind at a distance of r radii from the middle, as a share of the storm's blast. ahead: 1 in front, -1 behind. */
export const blast = (r: number, ahead: number) => Math.exp(-(((r - 0.85) / 0.55) ** 2)) * (0.62 + 0.38 * ahead)
/** Rain at r radii from the middle, as a share of the heaviest. */
export const stormRain = (r: number) => 1 - smooth(0.25, 0.85, r)
/** The weather at one place: the day's, with the wind and rain of storms near it. */
export function local(w: Weather, storms: Storm[], hour: number, x: number, z: number): { wind: number; from: number; rain: number } {
  const [hx, hz] = heading(w.from); let u = hx * w.wind, v = hz * w.wind, rain = 0
  for (const s of storms) { const since = Math.abs(hour - s.passes) / (s.life ?? 1); if (since > 3.2) continue; const k = stormAt(s, hour), dx = x - k.x, dz = z - k.z, D = Math.max(Math.hypot(dx, dz), 1), [fx, fz] = heading(s.to + 180), r = D / s.radius, b = blast(r, (dx * fx + dz * fz) / D) * s.blast * k.strength, keep = 1 - 0.75 * Math.min(b / s.blast, 1); u = u * keep + (dx / D * 0.6 + fx * 0.4) * b; v = v * keep + (dz / D * 0.6 + fz * 0.4) * b; rain += stormRain(r) * s.rain * k.strength }
  return { wind: Math.hypot(u, v), from: (Math.atan2(u, -v) * 180 / Math.PI + 180 + 360) % 360, rain }
}
/** Hours that waves take to answer the wind in water this enclosed. Estimated from how fast a 15 km fetch fills: tens of minutes. */
export const WAVE_LAG = 0.45
/** The wind the waves have felt: the last hours' wind, fading into the past. Worked out from the clock alone, so a jump in time gives the same sea as waiting. */
export function felt(at: (hour: number) => { wind: number; from: number }, hour: number): { wind: number; from: number } {
  let u = 0, v = 0, e = 0, all = 0; for (let i = 0; i < 16; i++) { const back = (i + 0.5) * 0.12, k = Math.exp(-back / WAVE_LAG), w = at(Math.max(hour - back, 0)), [x, z] = heading(w.from); u += x * w.wind * k; v += z * w.wind * k; e += w.wind ** 2 * k; all += k }
  return { wind: Math.sqrt(e / all), from: (Math.atan2(u, -v) * 180 / Math.PI + 180 + 360) % 360 }
}
/** The strongest wind of the last hours that blew from well to one side of the one now, and how much of its sea is left. On 1 January 2027 the Woorim buoy still showed a 0.5 m sea from the north-east as a southerly arrived; how fast such a sea dies is estimated. */
export function crossing(at: (hour: number) => { wind: number; from: number }, hour: number, from: number): { wind: number; from: number; left: number } | null {
  let best = null, most = 0; for (let back = 1; back <= 8 && hour - back >= 0; back++) { const w = at(hour - back), off = Math.abs(((w.from - from) % 360 + 540) % 360 - 180), left = 0.7 * Math.exp(-(back - 1) / 5) * Math.min(Math.max((off - 30) / 40, 0), 1); if (w.wind * left > most) { most = w.wind * left; best = { ...w, left } } } return best
}
/** How far the clouds have been carried since midnight, metres. They ride a somewhat stronger wind than the one at the water: estimated at 1.25 times, at least 2.5 m/s. */
export function carried(at: (hour: number) => { wind: number; from: number }, hour: number): [number, number] {
  let x = 0, z = 0; const n = Math.max(Math.ceil(hour * 6), 1); for (let i = 0; i < n; i++) { const w = at((i + 0.5) / n * hour), [u, v] = heading(w.from), q = Math.max(w.wind * 1.25, 2.5) * 3600 * hour / n; x += u * q; z += v * q } return [x, z]
}
/** Where the wind is going, x east and z south. */
export const heading = (from: number): [number, number] => { const a = (from + 180) * Math.PI / 180; return [Math.sin(a), -Math.cos(a)] }
/** Below about 2 m/s the wind cannot start ripples and the water stays glass; above it they grow with the wind. The threshold is measured in many tanks and lakes, between 1.5 and 3. */
export const RIPPLES_FROM = 1.7, RIPPLES_FULL = 2.2
/** Gusts are a pattern carried along by the wind: a tile of smooth noise, average 0, spread 1. The same numbers feed the picture and, later, the sails. */
export const GN = 256, GUST_CELLS = 12
export function gustTile(seed = 5): Float32Array {
  const out = new Float32Array(GN * GN), rnd = (i: number, j: number, k: number) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k + seed * 31, 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
  let c = GUST_CELLS, size = 1; for (let o = 0; o < 5; o++, c *= 2, size *= 0.52) for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
    const x = i / GN * c, z = j / GN * c, a = Math.floor(x), b = Math.floor(z), f = (t: number) => t * t * t * (t * (t * 6 - 15) + 10), u = f(x - a), v = f(z - b), g = (p: number, q: number) => rnd((a + p) % c, (b + q) % c, o)
    out[j * GN + i] += size * ((g(0, 0) * (1 - u) + g(1, 0) * u) * (1 - v) + (g(0, 1) * (1 - u) + g(1, 1) * u) * v)
  }
  let m = 0, s = 0; for (const v of out) m += v / out.length; for (const v of out) s += (v - m) ** 2 / out.length; s = Math.sqrt(s); return out.map(v => (v - m) / s)
}
/** How deep the lulls between gusts go, against how high the gusts do. In light air the wind dies away altogether and leaves glassy patches; a strong wind never lets go like that. Estimated. */
export const lullAt = (wind: number) => 1 - 0.6 * smooth(3, 7, wind)
/** The gust at a place as a share of the steady wind, from the tile: patches of T / 12 metres and finer ones across them, each carried along by so much. */
export function puff(noise: Float32Array, T: number, strength: number, lull: number, x: number, z: number, ax: number, az: number, bx: number, bz: number): number {
  const read = (u: number, v: number) => { const a = (u - Math.floor(u)) * GN - 0.5, b = (v - Math.floor(v)) * GN - 0.5, i = Math.floor(a), j = Math.floor(b), f = a - i, g = b - j, at = (p: number, q: number) => noise[((j + q + GN) % GN) * GN + (i + p + GN) % GN]; return (at(0, 0) * (1 - f) + at(1, 0) * f) * (1 - g) + (at(0, 1) * (1 - f) + at(1, 1) * f) * g }
  const g = read((x - ax) / T, (z - az) / T) * 0.8 + read((z - bx) * 3.7 / T, (-x - bz) * 3.7 / T) * 0.45; return Math.max(1 + Math.max(g, g * lull) * strength, 0.05)
}
/** Where low cloud sits: a repeating tile of lumps in clusters. Values are evenly spread from 0 to 1, so the part above (1 - cover) covers exactly that share of the sky. */
export const CN = 512, CLOUD_TILE = 46000
export function cloudTile(seed = 11): Float32Array {
  const n = CN, a = new Float32Array(n * n), rnd = (i: number, j: number, k: number) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k + seed * 31, 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
  // Lumps: distance to scattered middles, as puffs of cumulus stand apart. Clusters and streets come from smooth noise.
  const lumps = (c: number, x: number, z: number, k: number) => { const i = Math.floor(x * c), j = Math.floor(z * c); let m = 9; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const I = (i + p + c) % c, J = (j + q + c) % c, dx = i + p + rnd(I, J, k) - x * c, dz = j + q + rnd(I, J, k + 50) - z * c; m = Math.min(m, dx * dx + dz * dz) } return 1 - Math.min(m, 1) }
  // Smooth noise from slopes at the corners of a grid, read at places pushed about by more of the same. Heights at the corners alone left square clouds in straight rows (user).
  const wavy = (c: number, x: number, z: number, k: number) => { const X = x * c, Z = z * c, i = Math.floor(X), j = Math.floor(Z), f = (t: number) => t * t * t * (t * (t * 6 - 15) + 10), u = f(X - i), v = f(Z - j), g = (p: number, q: number) => { const a = rnd((((i + p) % c) + c) % c, (((j + q) % c) + c) % c, k) * 2 * Math.PI; return Math.cos(a) * (X - i - p) + Math.sin(a) * (Z - j - q) }; return (g(0, 0) * (1 - u) + g(1, 0) * u) * (1 - v) + (g(0, 1) * (1 - u) + g(1, 1) * u) * v }
  const soft = (c: number, x: number, z: number, k: number) => { const X = x + 0.8 / c * wavy(c, x, z, k + 20), Z = z + 0.8 / c * wavy(c, x, z, k + 21); return 0.5 + 0.85 * wavy(c, X, Z, k) + 0.3 * wavy(c * 2, X, Z, k + 22) }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + 0.5) / n, z = (j + 0.5) / n; a[j * n + i] = lumps(17, x, z, 0) * 0.55 + lumps(43, x, z, 1) * 0.34 + lumps(97, x, z, 4) * 0.12 + soft(5, x, z, 2) * 0.62 + soft(11, x, z, 3) * 0.3 }
  const rank = Uint32Array.from(a, (_, i) => i).sort((p, q) => a[p] - a[q]), out = new Float32Array(n * n); rank.forEach((q, i) => { out[q] = (i + 0.5) / rank.length }); return out
}
