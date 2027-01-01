import { Live } from './live.ts'
import { Speedo } from './speedo.ts'
import { Instruments } from './instruments.ts'
import { Pilot } from './sim/pilot.ts'
import { Tail } from './sim/tail.ts'
import { REACH, Tinny } from './sim/tinny.ts'
import { Damage, PARTS } from './sim/damage.ts'
import { Line } from './render/line.ts'
import { SailPanel } from './sailpanel.ts'
import * as THREE from 'three/webgpu'
import { positionWorldDirection, cameraPosition, step } from 'three/tsl'
import { Terrain } from './sim/terrain.ts'
import { toWorld, toLonLat } from './sim/geo.ts'
import { sunDirection } from './sim/sun.ts'
import { moon, nextMoon } from './sim/moon.ts'
import { Stars } from './render/stars.ts'
import { planeLevel, turns, type Moment, type Plane } from './sim/tide.ts'
import parts from './sim/tideparts.json'
import { Bay } from './sim/bay.ts'
import { crossing, nearest, DAYS, WEATHERS, carried, felt, heading, hourOf, local, outlook, weatherAt, weatherOver, type Weather } from './sim/weather.ts'
import { TerrainView } from './render/terrain.ts'
import { Water } from './render/water.ts'
import { Waves } from './render/waves.ts'
import { Field } from './render/field.ts'
import { Close } from './render/close.ts'
import { Caustics } from './render/caustics.ts'
import { Forest } from './sim/trees.ts'
import { Trees } from './render/trees.ts'
import { Floor } from './render/floor.ts'
import { Clouds } from './render/clouds.ts'
import { Vessel, type Around } from './sim/vessel.ts'
import { KETCH, breadth as sideAt } from './sim/ketch.ts'
import { Wake } from './render/wake.ts'
import { Gui, type Key } from './gui.ts'
import { Walker, layDeck } from './sim/below.ts'
import { Boat, LAMP } from './render/boat.ts'
import { Rain } from './render/rain.ts'
import { Spray } from './render/spray.ts'
import { Caps } from './render/caps.ts'
import { Splash } from './render/splash.ts'
import { Marks, type Mark } from './render/marks.ts'
import { pass, renderOutput } from 'three/tsl'
import { fxaa } from 'three/addons/tsl/display/FXAANode.js'
import { Mirror } from './render/mirror.ts'
import { Harbour, type Plan } from './render/harbour.ts'
import { Town, type TownPlan } from './sim/town.ts'
import { TownView } from './render/town.ts'
import { makeWrecks } from './render/wrecks.ts'
import { Pots } from './sim/pots.ts'
import { PotView } from './render/pots.ts'
import { Traffic, fendOff } from './sim/traffic.ts'
import { Trains, TrafficView, type Shining } from './render/traffic.ts'
import { COLOURS, KETCH_LAMPS, TINNY_LAMPS, shows, type Lamp } from './sim/navlights.ts'
import { Life, type Scene as Around3 } from './sim/life.ts'
import { LifeView, Rings, type Shown } from './render/life.ts'
import { HIDE } from './render/hide.ts'
import { Fishing, type Place } from './sim/fishing.ts'
import { Tackle } from './render/tackle.ts'
import { FishPanel } from './fishpanel.ts'
import { U, seeTowns, setSky, glare, skyAndSun, openWater, ifWet, shared, setClear, setStirred, setHaze, spumeOver } from './render/shared.ts'
import { spraySight, sprayTop } from './sim/whitecaps.ts'
import { VIEWS } from './views.ts'
import { clearFront } from './sim/foreshore.ts'
import { startUpdates } from './update.ts'
import { Loading, barIn, moment as during } from './loading.ts'
import { prepare, settled } from './render/prepare.ts'

const q = new URLSearchParams(location.search), $ = (s: string) => document.querySelector(s) as HTMLElement
if (q.has('clean')) document.body.classList.add('clean')
const CHARTS = 'Reading the charts', SKY = 'Making clouds', SHORE = 'Building the shore and sea floor', DRAWING = 'Preparing the water and the land', KETCHES = 'Preparing the boat', FIRST = 'Drawing the bay', loading = new Loading([[CHARTS, 5], [SKY, 8], [SHORE, 10], [DRAWING, 50], [KETCHES, 22], [FIRST, 5]])
addEventListener('error', e => loading.fail(`Something went wrong while loading: ${e.message}`), { once: true }); addEventListener('unhandledrejection', e => loading.fail(`Something went wrong while loading: ${e.reason?.message ?? e.reason}`), { once: true })
await loading.part(CHARTS)
// The water reads more textures than the smallest promise every graphics card makes (16), so ask for what this one has.
const card: any = q.has('webgl') ? null : await (navigator as any).gpu?.requestAdapter({ powerPreference: 'high-performance' }), requiredLimits: Record<string, number> = card ? { maxSampledTexturesPerShaderStage: Math.min(card.limits.maxSampledTexturesPerShaderStage, 48), maxSamplersPerShaderStage: card.limits.maxSamplersPerShaderStage } : {}
shared.few = !card; const renderer = new THREE.WebGPURenderer({ requiredLimits, antialias: true, alpha: false, reversedDepthBuffer: true, forceWebGL: q.has('webgl'), powerPreference: 'high-performance' })
renderer.toneMapping = q.has('neutral') ? THREE.NeutralToneMapping : THREE.ACESFilmicToneMapping; 
document.body.prepend(renderer.domElement)
await renderer.init()
const shapes = new Promise<any>(r => { const w = new Worker(new URL('./cloudworker.ts', import.meta.url), { type: 'module' }); w.onmessage = e => { r(e.data); w.terminate() } })
const [buf, colour, habitat, silt] = await Promise.all([fetch('/data/heights.bin').then(r => r.arrayBuffer()), ...['colour.jpg', 'habitat.png', 'water.png'].map(f => new THREE.TextureLoader().loadAsync('/data/' + f))])
for (const t of [habitat, silt]) { t.flipY = false; t.colorSpace = THREE.NoColorSpace }
habitat.anisotropy = 8; shared.silt = silt
colour.flipY = false; colour.colorSpace = THREE.NoColorSpace; colour.anisotropy = 8; colour.generateMipmaps = true; colour.minFilter = THREE.LinearMipmapLinearFilter
const raw = new Uint16Array(buf), terrain = new Terrain(raw), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, 1, 0.1, 500000)
const unzip = async (f: string) => new Uint8Array(await new Response((await fetch(f)).body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
const [townPlan, townRaw, streets] = await Promise.all([fetch('/data/redcliffe.json').then(r => r.json() as Promise<TownPlan>), unzip('/data/redcliffe.dat'), new THREE.TextureLoader().loadAsync('/data/redcliffe-ground.jpg')]), town = new Town(townRaw, townPlan.box); clearFront(town, townPlan)
streets.flipY = false; streets.colorSpace = THREE.SRGBColorSpace; streets.minFilter = streets.magFilter = THREE.NearestFilter; streets.generateMipmaps = true; terrain.town = { box: town.box, heights: town.heights }
const [plan, ground, paving] = await Promise.all([fetch('/data/harbour.json').then(r => r.json() as Promise<Plan>), fetch('/data/harbour.bin').then(r => r.arrayBuffer()), new THREE.TextureLoader().loadAsync('/data/harbour-ground.jpg')])
paving.flipY = false; paving.colorSpace = THREE.SRGBColorSpace; paving.minFilter = paving.magFilter = THREE.NearestFilter; paving.generateMipmaps = true; terrain.patch = { box: plan.box, heights: new Uint16Array(ground) }; Harbour.ground = (x, z) => terrain.survey(x, z); const harbour = new Harbour(plan)
await loading.part(SKY); const clouds = new Clouds(renderer, await shapes), waves = new Waves(renderer), field = Object.assign(new Field(waves, raw), { trains: new Trains(), rings: new Rings() }), wake = shared.wake = field.wake = waves.gpu && q.get('wake') !== '0' ? new Wake(renderer, field.land) : undefined, pond = waves.gpu && q.get('close') !== '0' ? field.close = new Close(renderer, field, field.land, terrain.town) : null, caustics = new Caustics(renderer, field)
shared.level = (p: any): any => field.height(p, 0.2, 3).add(U.tide)
shared.line = (near: any): any => step(cameraPosition.y.add(near.y), field.height(near.xz, 0.02, 3).add(U.tide))
scene.backgroundNode = ifWet(positionWorldDirection, spumeOver(skyAndSun(positionWorldDirection), positionWorldDirection), () => openWater(positionWorldDirection)) as any
if (waves.gpu) shared.caustics = caustics   // the WebGL2 fallback allows 16 textures in a material, and the light patterns would go past that
const ship = new Vessel(KETCH), hull = shared.boat = new Boat(); const rain = new Rain(), walk = new Walker(); hull.furnish(await unzip('/data/cabin.dat')); layDeck(new Uint8Array(await (await fetch('/data/deck.dat')).arrayBuffer())); shared.mirror = new Mirror(); wake?.take(ship)
const caps = waves.gpu && q.get('caps') !== '0' ? field.caps = new Caps(renderer, field) : null, splash = new Splash(field), spray = new Spray(field), sea = new Water(field), water = sea.mesh
const bay = new Bay(raw, parts as never, new Int16Array((await unzip('/data/current.dat')).buffer as ArrayBuffer))
const forest = new Forest(await unzip('/data/trees.dat'), terrain, town), trees = new Trees(renderer, forest, colour)
const floor = new Floor(terrain, field, habitat)
await loading.part(SHORE)
const land = new TerrainView(terrain, colour, habitat, forest, paving, plan.box, streets, town.box), city = new TownView(town, townPlan, terrain), wrecks = makeWrecks(terrain), marks = new Marks((await (await fetch('/data/marks.json')).json()).marks as Mark[], terrain, field)
const pots = new Pots((x, z) => terrain.survey(x, z), (x, z) => !harbour.inside(x, z, 150) && !marks.list.some(m => Math.abs(m.x - x) < 130 && Math.abs(m.z - z) < 130), [-16500, -9500, -3500, 9500]), potView = new PotView(pots, field); scene.add(potView.group)
const traffic = new Traffic(), others = new TrafficView(field); scene.add(others.group)
const life = new Life(Math.floor(Math.random() * 1e6)), wild = new LifeView(field, field.rings!); scene.add(wild.group)
/** What the birds and fish know of the place. */
const about: Around3 = { x: 0, z: 0, depth: (x, z) => surface() - terrain.survey(x, z), day: 1, wind: 0, from: 0, rain: 0, boat: null }, boatNow = { x: 0, z: 0, speed: 0 }
function living(dt: number) { Object.assign(about, { x: eye.x, z: eye.z, day: Math.min(Math.max((sunNow.y + 0.07) / 0.17, 0), 1), wind: here.wind, from: here.from, rain: here.rain, boat: state.boat ? Object.assign(boatNow, { x: ship.x, z: ship.z, speed: Math.hypot(ship.u, ship.v), aim: ship.heading }) : null }); life.update(dt, about) }
field.walls.push({ x: -13400, z: -880, reach: 260, left: 0.12 }); scene.add(harbour.group, city.group, land.group, trees.group, floor.group, water, wrecks.mesh, marks.group, rain.mesh, splash.mesh, spray.group, hull.group)
const stars = new Stars(await (await fetch('/data/stars.dat')).arrayBuffer()); scene.add(stars.mesh)

// Position in world metres, double precision. Everything drawn is relative to a nearby origin, so nothing jitters.
const eye = { x: 0, y: 2, z: 0, yaw: 0, pitch: 0 }, origin = { x: 1e9, z: 1e9 }
const state = { view: 0, tide: null as Plane | null, clock: 0, speed: 1, puffs: true, stir: true, near: true, wake: true, traffic: true, city: true, wild: true, boat: 0, caps: true, shade: true, marks: true, clouds: true, rain: true, water: true, curve: true, detail: true, colour: true, depths: false, waves: true, ripples: true, rough: true, bend: true, air: true, types: true, floor: true, caustics: true, glow: true, shafts: true, trees: true, plants: true, sea: 1, time: 20, run: true }
let settle = true, skyJump = true, hazeWas = 1
/** The bay's real weather once it has been asked for, and whether it is the one in use. */
let live: Live | null = null, onLive = false; const LIVE = WEATHERS.length + DAYS.length, note = document.createElement('div'); note.id = 'live'; document.querySelector('#controls')!.after(note); const ahead3 = document.createElement('div'); ahead3.id = 'coming'; note.after(ahead3); const wait = document.createElement('div'); note.after(wait)
/** A line under the controls: what went wrong, or where the live weather comes from. */
let trouble = '', gui: Gui | undefined; const say = (words: string) => { trouble = words; tell() }, tell = () => {
  gui?.say(trouble)
  note.replaceChildren(); if (!onLive || !live) return
  const a = document.createElement('a'); a.href = 'https://open-meteo.com/'; a.target = '_blank'; a.rel = 'noreferrer'; a.textContent = 'Open-Meteo'; note.append(`${new Date(state.clock + 36e6).toUTCString().slice(0, 11)}. Forecast by `, a, live.covers(state.clock) ? ' (CC BY 4.0), a model, not a reading.' : ' (CC BY 4.0). This date is outside it: showing its nearest day.')
}
const surface = () => U.tide.value as number
/** Goes to one of the fixed places. Aboard, the boat goes too, to the nearest water she can float in; views from the air, under water or deep in the forest are seen without her. */
function setView(i: number) {
  const aboard0 = state.boat; state.boat = 0
  const v = VIEWS[state.view = i], a = toWorld(...v.at), b = toWorld(...v.to), ground = terrain.height(a.x, a.z)
  eye.x = a.x; eye.z = a.z; if (!onLive) state.clock = Date.parse(v.time + ':00+10:00'); setLevel(); eye.y = v.depth !== undefined ? surface() - Math.min(v.depth, (surface() - ground) * 0.6) : Math.max(ground, surface()) + v.eye
  eye.yaw = Math.atan2(-(b.x - a.x), -(b.z - a.z)); eye.pitch = v.pitch * Math.PI / 180
  state.depths = v.water === false; state.water = v.water !== false && q.get('water') !== '0'; wide = aboard0 ? 55 : v.fov ?? 55; lens()
  if (aboard0) { const [x, z] = berth(a.x, a.z); if (v.depth === undefined && v.eye < 100 && state.water && Math.hypot(x - a.x, z - a.z) < 1500) board(aboard0); else { say('This view is seen without the boat. Choose Boat to go aboard again.'); setTimeout(() => say(''), 7000) } }
  moveSun(true); jump = fresh = true; sync(); settle = true
}
const goTo = (i: number) => { void during(`Going to ${VIEWS[i].name}`, () => setView(i)) }
let sunNow = { x: 0, y: 1, z: 0 }, moonNow = moon(0, 153, -27), lux = 1e5
/** The sun for the clock's time and the eye's place. The sky is only rebuilt when the sun has moved a fifth of a degree. */
function moveSun(force = false) {
  const p = toLonLat(eye.x, eye.z), s = sunDirection(state.clock, p.lon, p.lat), u = sunNow; if (!force && u.x * s.x + u.y * s.y + u.z * s.z > 0.999994) return
  sunNow = s; moonNow = moon(state.clock, p.lon, p.lat); stars.turn(state.clock, p.lon, p.lat); seeTowns(eye.x, eye.z); if (force) skyJump = true; light()
}
/** Sky, lamps and exposure from the sun and the eye's height. Exposure follows the light falling on level ground, so it is repeatable. */
let skyAt = 0, level = 0.3, seenLevel = 0.3, seenGlare = 0.3
function light() {
  skyAt = eye.y; lux = setSky(sunNow, eye.y, moonNow); const d = U.down.value; level = (0.2126 * d.x + 0.7152 * d.y + 0.0722 * d.z) / Math.PI
  cloudLight(1)
}
/** Light from the sky as it is drawn, clouds and all. part: how much of the way to go towards the newest reading. */
function cloudLight(part: number) {
  const o = state.clouds ? clouds.open() : null, s = U.sunlight.value, up = Math.max(U.sun.value.y, 0), k = U.open.value, y = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b
  if (o) k.lerp(new THREE.Vector3(...o), part); else k.copy(U.clear.value)
  U.mean.value = state.clouds ? 1 - 0.85 * Math.min(base.cloud.cover * 1.05, 1) : 1
  // Rain hangs in the light that comes down through its cloud: about a tenth of open daylight under a shower, a twentieth under a storm. Estimated.
  const thru = (0.12 - 0.045 * Math.min(here.rain / 50, 1)) / Math.PI; U.veil.value.set(s.x * up + U.clear.value.x, s.y * up + U.clear.value.y, s.z * up + U.clear.value.z).lerp(new THREE.Vector3(0.91, 1.01, 1.1).multiplyScalar(level * Math.PI), 0.85).multiplyScalar(thru)
  // A camera opens up under cloud, but not all the way: dull weather should still look dull.
  const now = (y(k.x, k.y, k.z) + y(s.x, s.y, s.z) * up * U.mean.value) / Math.PI, dull = Math.pow(level / Math.max(now, 1e-9), 0.17), g = state.clouds ? clouds.glare(eye.yaw) : null
  seenLevel = now * dull; seenGlare = g === null ? glare(eye.yaw) : g * dull
}
/** Like a camera: exposed for sunlit things, closing down when it faces bright sky. With the sun low the ground gets little light but the sky and the water that mirrors it stay bright, so the sky counts for twice as much then: otherwise the whole sea washes out. */
/** How bright a scene is let to look for the light there is: night stays dark, as it does to an eye that has had time to adapt. By full moon about a sixth of daylight's look, by stars alone almost black. Estimated, and darkened after the user's memory of moonless nights on the bay. */
const SIGHT: [number, number][] = [[-2.8, 0.006], [-0.6, 0.17], [0.5, 0.42], [2, 1]]
const sight = () => { const x = Math.log10(lux), i = Math.min(Math.max(SIGHT.findIndex(s => s[0] >= x), 1), 3), [a, p] = SIGHT[x > 2 ? 3 : i - 1], [b, q] = SIGHT[x > 2 ? 3 : i]; return a === b ? 1 : p * (q / p) ** Math.min(Math.max((x - a) / (b - a), 0), 1) }
// On a moonless night a town's glow does not make the eye close down.
// Looking down at the water there is little sky in the picture, and dark water throws back only a few hundredths of the light: the eye opens up, or it would be a black hole.
/** From outside she is seen from further off through a longer lens: a wide one makes a heavy boat look small and quick. */
let wide = 55; function lens() { camera.fov = [wide, 50, 42, 42, 50, 66, 62][state.boat] ?? wide; camera.updateProjectionMatrix() }
/** The eye gets used to the dim light below, over a second or so. */ let used = 0, usedAt = 0
const exposure = () => { const sky = U.under.value ? 1 : Math.min(Math.max(1 + 2 * eye.pitch * 57.3 / camera.fov, 0), 1); renderer.toneMappingExposure = 2.05 / (seenLevel * 0.85 * (0.62 + 0.38 * sky) + seenGlare * (0.12 + 0.88 * sky) * (2.2 + 2.2 * Math.min(Math.max((0.2 - sunNow.y) / 0.17, 0), 1) * Math.min(Math.max(Math.log10(lux) - 0.3, 0), 1) - 1.7 * Math.min(Math.max(-1.3 - Math.log10(lux), 0), 1))) * sight(); if (belowNow() && hull.cabin) { const [x, y, z] = walkEye(), d = U.down.value as THREE.Vector3, was = renderer.toneMappingExposure, c = Math.cos(look.pitch), wall = hull.cabin.look([x, y, z], [Math.cos(look.yaw) * c, Math.sin(look.pitch), -Math.sin(look.yaw) * c], hull.below ? LAMP / 128000 * (U.gain.value as number) : 0, d.x * 0.2126 + d.y * 0.7152 + d.z * 0.0722) * 0.22, dark = hull.cabin.floorLight.value = wall / 0.22 * 0.055, want = Math.log(Math.min(Math.max(0.43 / (wall + 1e-9), was * 0.002), was * 500)), now = performance.now(), k = settle || now - usedAt > 1000 ? 1 : 1 - Math.exp(-(now - usedAt) / 700); used += (want - used) * k; usedAt = now; renderer.toneMappingExposure = Math.exp(used); hull.cabin.floorLight.value = Math.max(dark, 0.32 / renderer.toneMappingExposure) } else usedAt = 0; sea.cap.value = 3000 * (0.75 / renderer.toneMappingExposure / 3000) ** (U.night.value as number) }
// ---- What changes slowly: tide, current, waves, mud. Worked out in a worker; only a jump to a new place or time waits for it.
let mudMap = new Uint8Array(1), floorMap: Uint8ClampedArray = new Uint8ClampedArray(4), mudN = 1
const worker = new Worker(new URL('./bayworker.ts', import.meta.url), { type: 'module' })
{ const im = habitat.image as HTMLImageElement, c = document.createElement('canvas'); c.width = c.height = im.width; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, im.width, im.height).data, mud = new Uint8Array(im.width * im.height); for (let i = 0; i < mud.length; i++) mud[i] = d[i * 4 + 2]; mudMap = mud; floorMap = d; mudN = im.width; worker.postMessage({ start: true, raw, mud, mn: im.width, parts, flow: Int16Array.from(bay.currents.data, v => Math.round(v * 8000)) }) }
let weather: Weather = WEATHERS[1], day: typeof DAYS[0] | null = null, base: Weather = weather, here = { wind: 6, from: 50, rain: 0 }, moment: Moment = bay.tide.moment(0), jump = true, asked = { sea: 0, map: 0 }, have = { sea: 0, map: 0 }, mapAt = { ms: 0, name: '' }, now0 = '', looked = 0, job = 0
const waiting = () => asked.sea !== have.sea || asked.map !== have.map
worker.onmessage = e => { const d = e.data; if (d.map) { field.setMap(d.map); setStirred(d.silt); have.map = d.id } else { if (d.id === asked.sea) waves.take(d.seeds); have.sea = d.id } }
function setLevel() { moment = bay.tide.moment(state.clock); U.tide.value = state.tide ? planeLevel(state.tide, eye.x) : bay.currents.level(eye.x, eye.z, moment) }
/** Where to read the waves: at the eye, or from the nearest open water when the eye is on land or in the shallows. */
function wet(): [number, number] {
  const deep = (x: number, z: number) => surface() - terrain.survey(x, z); if (deep(eye.x, eye.z) > 3) return [eye.x, eye.z]
  for (const r of [300, 700, 1300]) { let best = 2.5, at: [number, number] | null = null; for (let a = 0; a < 12; a++) { const x = eye.x + Math.cos(a * 0.5236) * r, z = eye.z + Math.sin(a * 0.5236) * r, d = Math.min(deep(x, z), 6); if (d > best) { best = d; at = [x, z] } } if (at) return at }
  return [eye.x, eye.z]
}
const stamp = (w: Weather) => `${w.name} ${Math.round(w.wind * 1.4)} ${Math.round(w.from / 9)}`
/** Wind set by hand, m/s and degrees it blows from, in place of the weather's own. The clouds keep riding the weather's wind, or they would leap across the sky. */
let ownWind: { wind: number; from: number } | null = null
const skyAtHour = (h: number) => day ? weatherAt(day, h) : WEATHERS[Math.min(state.sea, WEATHERS.length - 1)], windAt = (h: number, x = eye.x, z = eye.z): Weather => { const w = day ? weatherOver(day, h, x, z) : skyAtHour(h); return ownWind ? { ...w, ...ownWind } : w }, storms = () => nearest(day?.storms ?? [], hourOf(state.clock), eye.x, eye.z, 5), shift = () => carried(skyAtHour, hourOf(state.clock))
/** The weather of the moment: the day's, the wind and rain at the eye, and the wind the waves have felt. */
function feel() {
  const h = hourOf(state.clock), d = day; base = windAt(h); clouds.front = d?.front && !ownWind ? { way: heading(d.front.to + 180), at: m => { const [a, b] = heading(d.front!.to + 180); return windAt(h, eye.x + a * m, eye.z + b * m) } } : null; here = local(base, storms(), h, eye.x, eye.z); here.rain = state.clouds ? here.rain + clouds.shower(base, shift(), eye.x, eye.z) : 0
  weather = d ? { ...base, ...felt(k => local(windAt(k), d.storms, k, eye.x, eye.z), h) } : base; field.setWeather(base, weather.wind); caps?.set(weather.wind, waves.steep); U.wet.value = +(state.rain && state.clouds && (base.cloud.shower > 0.01 || storms().length > 0))
  const soon = d && outlook(k => local(windAt(Math.min(k, 24)), d.storms, k, eye.x, eye.z), h), text = soon ? `⚠ ${soon.text}` : ''; if (ahead3.textContent !== text) ahead3.textContent = text
}
/** Live weather: real hours of the real day under the clock, asked for again every half hour. */
let asking = 0
async function goLive() {
  const mine = ++asking; let got: Live; if (!onLive) { say('Asking for the real weather…'); barIn(wait, null) } try { got = await Live.load() } catch (e) { if (mine !== asking) return false; barIn(wait, undefined); say(`Live weather has not arrived yet (${e instanceof Error ? e.message : e}). Using a made-up day, and trying again every half minute.`); if (!onLive) sync(); setTimeout(() => { if (mine === asking) void goLive() }, 3e4); return false }
  if (mine !== asking) return false; barIn(wait, undefined); live = got       // another weather was picked while this was on its way
  if (!onLive) state.clock = Date.now(); onLive = true; ownWind = null; state.sea = LIVE; follow(true); setLevel(); moveSun(true); jump = skyJump = true; sync(); say(''); return true
}
function follow(now = false) {
  if (!onLive || !live) return; const d = live.day(state.clock); if (d === day && !now) return; day = d; if (d.haze !== hazeWas) { setHaze(hazeWas = d.haze); if (state.clock) light() }
}
setInterval(() => { if (onLive && Math.abs(state.clock - Date.now()) < 7 * 864e5) void Live.load().then(l => { if (onLive) { live = l; follow(true) } }).catch(() => {}) }, 18e5)
function slow() {
  const t = performance.now(); if (!jump && t - looked < 400) return; looked = t; follow(); setLevel(); moveSun(); feel()
  if (asked.map === have.map && (jump || mapAt.name !== stamp(weather) || Math.abs(state.clock - mapAt.ms) > 6e5)) { mapAt = { ms: state.clock, name: stamp(weather) }; worker.postMessage({ map: true, id: asked.map = ++job, weather, ms: state.clock }) }
  const [x, z] = wet(), l = bay.local(weather, moment, x, z, Math.max(surface() - terrain.survey(x, z), 0.4)), sea = bay.sea(weather, l), d = day, was = d && crossing(k => weatherOver(d, k, x, z), hourOf(state.clock), weather.from), old = was && bay.local({ ...weather, ...was }, moment, x, z, Math.max(surface() - terrain.survey(x, z), 0.4)), q = (v: number, s: number) => Math.round(Math.log(Math.max(v, 1e-3)) / s), key = [weather.name, q(sea.chop!.height, 0.05), q(sea.chop!.period, 0.03), q(Math.max(sea.swell.height, 0.02), 0.08), Math.round(sea.swell.from / 6), q(sea.wind, 0.08), Math.round(weather.from / 6), old ? q(Math.max(old.chop * was!.left, 0.03), 0.12) : 0, old ? Math.round(was!.from / 12) : 0].join(); if (old) sea.cross = { height: old.chop * was!.left, period: old.period, from: was!.from }
  if (key !== now0 && (jump || asked.sea === have.sea)) { now0 = key; if (jump) { waves.setSea(sea); asked.sea = have.sea = ++job } else worker.postMessage({ sea, bands: waves.bands, n: waves.n, id: asked.sea = ++job }) }
  jump = false; const a = (weather.from + 180) * Math.PI / 180, f = bay.currents.flow(eye.x, eye.z, moment); if (pond) { pond.way.value.set(Math.sin(a), -Math.cos(a)); pond.stream.value.set(...f) }
}
function setSea(i: number) {
  if (i === LIVE) { void goLive(); return } asking++; onLive = false; barIn(wait, undefined); say('')
  ownWind = null; state.sea = i; day = DAYS[i - WEATHERS.length] ?? null; base = day ? weatherAt(day, hourOf(state.clock)) : WEATHERS[i]; const h = base.cloud.haze
  if (h !== hazeWas) { setHaze(hazeWas = h); if (state.clock) light() } feel(); jump = skyJump = true
}
const setTide = (p: Plane | null) => { state.tide = p; setLevel() }
/** Sets the clock to the next high or low water, or the hardest run of the tide, after now. */
function setClock(k: number) {
  if (k === 1) { state.clock = Date.now(); setLevel(); moveSun(true); jump = skyJump = true; return } if (k) k--
  const next = turns(bay.tide, state.clock + 6e4, 5); if (k === 1 || k === 2) state.clock = next.find(t => t.high === (k === 1))!.ms
  if (k > 4) state.clock = nextMoon(state.clock, k === 5)
  if (k > 2 && k < 5) { const i = next.findIndex((t, n) => n < 4 && t.high === (k === 4)); state.clock = (next[i].ms + next[i + 1].ms) / 2 }
  if (!k) state.clock = Date.parse(VIEWS[state.view].time + ':00+10:00'); setLevel(); moveSun(true); jump = true
}

startUpdates($('#update'), $('#version'), $('#renew') as HTMLButtonElement)
const rows = $('#controls'), switches = $('#switches')
// Panels fold away by their headings; the check boxes and the numbers are for development, so they stay shut until asked for. The browser remembers which were left open.
const remember = (name: string, open?: boolean): boolean | null => { try { if (open !== undefined) localStorage.setItem(`bay-${name}`, open ? '1' : '0'); const v = localStorage.getItem(`bay-${name}`); return v === null ? null : v === '1' } catch { return null } }
const folds = (button: HTMLElement, name: string, start: boolean, show: (open: boolean) => void) => { const set = (open: boolean) => { button.setAttribute('aria-expanded', `${open}`); show(open) }; set(remember(name) ?? start); button.onclick = () => { const open = button.getAttribute('aria-expanded') !== 'true'; remember(name, open); set(open); button.blur() } }
folds($('#debug'), 'debug', false, open => { $('#extra').hidden = !open })
const pick = (label: string, opts: string[], on: (i: number) => void) => { const l = document.createElement('label'), s = document.createElement('select'); l.textContent = label; opts.forEach(o => s.add(new Option(o))); s.onchange = () => { on(s.selectedIndex); s.blur() }; l.append(s); rows.append(l); return s }
const tick = (label: string, key: 'water' | 'curve' | 'detail' | 'colour' | 'depths' | 'waves' | 'ripples' | 'rough' | 'bend' | 'air' | 'types' | 'floor' | 'caustics' | 'glow' | 'shafts' | 'trees' | 'plants' | 'run' | 'puffs' | 'stir' | 'near' | 'wake' | 'caps' | 'shade' | 'marks' | 'clouds' | 'rain' | 'city' | 'traffic' | 'wild') => { const l = document.createElement('label'), c = document.createElement('input'); c.type = 'checkbox'; l.textContent = label; c.onchange = () => { state[key] = c.checked; apply(key) }; l.append(c); switches.append(l); return c }
const planes: (Plane | null)[] = [null, 'HAT', 'MHWS', 'MSL', 'MLWS', 'LAT']
const viewBox = pick('View', VIEWS.map(v => v.name), i => goTo(i)), tideBox = pick('Tide', ['Real, by the clock', 'Highest', 'High springs', 'Mean', 'Low springs', 'Lowest'], i => { setTide(planes[i]) }), seaBox = pick('Weather', [...[...WEATHERS, ...DAYS].map(s => s.name), 'Live: the real bay'], i => { if (i === LIVE) setSea(i); else void during('Changing the weather', () => setSea(i)) }); pick('Clock', ['Time of the view', 'Right now', 'Next high water', 'Next low water', 'Tide running in', 'Tide running out', 'Full moon, 9 pm', 'New moon, 9 pm'], i => { void during('Moving the clock', () => setClock(i)) }); pick('Clock speed', ['Real', 'A day in 24 minutes', 'A day in 2½ minutes'], i => { state.speed = [1, 60, 600][i] }); pick('Water', ['Typical', 'Between', 'Clear day'], i => setClear(i / 2)).selectedIndex = +(q.get('clear') ?? 0)
// The whole picture drawn larger and shrunk to the screen: finer ripples far off, for 2 to 7 ms more on the graphics card. Remembered.
const sharpBox = pick('Picture', ['Normal', 'Sharper', 'Sharpest'], i => { sharp = [1, 1.25, 1.5][i]; try { localStorage.setItem('bay-sharp', `${i}`) } catch { /* not remembered */ } resize() }); let sharp = 1; try { const i = Math.min(Math.max(Math.floor(+(localStorage.getItem('bay-sharp') ?? 0)) || 0, 0), 2); sharpBox.selectedIndex = i; sharp = [1, 1.25, 1.5][i] } catch { /* the usual size */ }
// Time of day: drag it through day and night. The date stays.
const sun = document.createElement('label'), sunAt = document.createElement('input'), sunText = document.createElement('span'); sunAt.type = 'range'; sunAt.min = '0'; sunAt.max = '23.95'; sunAt.step = '0.05'; sunAt.setAttribute('aria-label', 'Time of day'); sun.append(sunText, sunAt); rows.append(sun)
sunAt.oninput = () => { state.clock += (+sunAt.value - hourOf(state.clock)) * 3.6e6; setLevel(); moveSun(true); jump = skyJump = true }; sunAt.onchange = () => sunAt.blur()
const showTime = () => { const h = hourOf(state.clock), m = Math.floor(h * 60); if (document.activeElement !== sunAt) sunAt.value = `${h}`; sunText.textContent = `Time ${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` }
const boatBox = pick('Boat', ['None', 'At the wheel', 'From astern', 'From above', 'At the rod', 'Below deck', 'In the tinny', 'Walking on deck'], i => board(i))
const boxes = { water: tick('Water', 'water'), curve: tick('Curve of the Earth', 'curve'), detail: tick('Invented sand waves', 'detail'), colour: tick('Satellite colour', 'colour'), depths: tick('Depth colours, 5 m lines', 'depths'), run: tick('Waves moving', 'run'), city: tick('Redcliffe city', 'city'), traffic: tick('Other vessels and aircraft', 'traffic'), wild: tick('Birds and fish', 'wild'), waves: tick('Waves', 'waves'), ripples: tick('Fine ripples', 'ripples'), puffs: tick('Wind patches', 'puffs'), stir: tick('Stirred mud', 'stir'), near: tick('Flowing water near the eye', 'near'), wake: tick('Wake and wash', 'wake'), caps: tick('White horses and spray', 'caps'), shade: tick('Shading in the foam', 'shade'), marks: tick('Shipping marks', 'marks'), clouds: tick('Clouds', 'clouds'), rain: tick('Rain', 'rain'), rough: tick('Roughness from tiny waves', 'rough'), bend: tick('Refraction', 'bend'), air: tick('Air haze', 'air'), types: tick('Measured water types', 'types'), floor: tick('Seagrass and reef', 'floor'), caustics: tick('Light patterns', 'caustics'), glow: tick('Glow through crests', 'glow'), shafts: tick('Light shafts', 'shafts'), trees: tick('Trees', 'trees'), plants: tick('Seagrass and reef shapes', 'plants') }
/** The dinghy off the davits, her painter and the two falls she is lowered on. */
const tinny = new Tinny(), painter = new Line(0.007, [0.42, 0.4, 0.34]), falls = [new Line(0.006, [0.42, 0.4, 0.34]), new Line(0.006, [0.42, 0.4, 0.34])], inTinny = () => state.boat === 6, tinnySea = new Float32Array(30), hers: [number, number, number, number] = [0, 0, 0, 0]; for (const l of [painter, ...falls]) scene.add(l.mesh)
const tail = new Tail(2.5, 1.24)
const hint = (words: string, ms = 6000) => { say(words); setTimeout(() => { if (trouble === words) say('') }, ms) }
/** Lowers the tinny and climbs in; or, back alongside, climbs aboard and leaves her on her painter. */
function useTinny() {
  if (!inTinny()) { if (tinny.place === 'up') return; if (tinny.place === 'hung' && Math.hypot(ship.u, ship.v) > 1.6) { hint('Too fast to lower the tinny: slow right down first.'); return } if (tinny.place === 'hung' && Math.abs(ship.roll) > 0.35) { hint('She is rolling too far to lower the tinny.'); return } board(6); return }
  board(1)
}
/** Winds the tinny up under the davits. */
function hoistTinny() { if (tinny.place === 'tow' || tinny.place === 'left') { if (tinny.away(ship) > REACH) hint(`The tinny is ${Math.round(tinny.away(ship))} m away: too far off to hoist. Bring the ketch to her, or take the tinny (J) and come alongside.`); else { tinny.hoist(ship); hint('Hoisting the tinny.', 4000) } } else if (inTinny()) hint('Climb aboard first (J), then hoist her (U).') }
function runTinny(dt: number, time: number, flow: readonly [number, number], wind: [number, number]) {
  if (tinny.place === 'hung') return; const t = tinny, bed = terrain.height(t.x, t.z), k = field.calmAt(t.x, t.z, Math.max(surface() - bed, 0)); waves.patch(t.x - field.drift.x, t.z - field.drift.z, t.heading, 0.5, 0.55, time, tinnySea, 700); const at = (o: number) => surface() + k * tinnySea[o * 2]; hers[0] = at(9); hers[1] = at(5); hers[2] = at(2); hers[3] = at(12)
  t.run(dt, ship, { water: hers, bed: (x, z) => terrain.height(x, z), flow: t.out ? bay.currents.flow(t.x, t.z, moment) as [number, number] : flow, wind }, inTinny() ? 'manned' : 'tow'); { const f = bay.currents.flow(t.x, t.z, moment) as [number, number]; if (t.out) tail.run(dt, t.x, t.z, t.heading, t.aground ? 0 : (t.u - f[0] * Math.cos(t.heading) - f[1] * Math.sin(t.heading)), Math.abs(t.throttle) * +(t.place === 'manned'), f); else tail.clear() } t.fend(ship, x => sideAt(x)); if (t.out && harbour.near) harbour.fend(t, 2.4, () => 0.6); if (state.caps && t.out) spray.tinny(t, dt, time)
}
/** What is broken aboard, and the work of putting it right. */
const damage = new Damage(); let plugging = 0
function hurtNow(dt: number) {
  const g = gripAt(ship.x, ship.z); damage.run(dt, ship, g[2]); hull.break(damage, ship); while (damage.news.length) hint(damage.news.shift()!, 9000)
  if (ship.flood > 5 && state.boat === 5) { board(1); hint('Water over the cabin floor: back up on deck!') } if (damage.sunk && pilot.mode !== 'off') pilot.off()
  if (plugging > 0 && (plugging -= dt) <= 0) { plugging = 0; damage.hole = 0; hint('The hole is plugged with wedges and canvas. The pump is winning.') }
}
/** Wedges and canvas in the hole: half a minute's work. */
function plug() { if (damage.hole > 0 && !plugging && !damage.sunk) { plugging = 30; hint('Below with wedges and canvas, stopping the leak. About 30 seconds.') } }
/** Everything as new, and up off the bottom if she is there. */
function mendAll() { const up = damage.sunk || ship.sit[0] > 0.8; damage.mend(ship); plugging = 0; hull.break(damage, ship); if (up) { const h = ship.heading; launch(...berth(ship.x, ship.z), h); settle = true } hint('Everything is mended.') }
/** How she is, for the panel: empty when nothing is wrong. */
const wounds = () => [...damage.rip.map((r, i) => r > 0 && !damage.masts[i === 1 ? 1 : 0].broken ? `${PARTS[i]} torn` : ''), damage.masts[0].broken ? 'Main mast gone' : '', damage.masts[1].broken ? 'Mizzen mast gone' : '', damage.sunk ? 'Sunk' : ship.flood > 0.3 ? `${ship.flood.toFixed(0)} t of water in her${damage.hole ? ', holed' : ''}` : damage.hole ? 'Holed' : ''].filter(Boolean).join('\n')
/** What can be done just now, for the corner of the screen. Never more than six lines. */
const doable = (): Key[] => {
  const b = state.boat, a = ship.anchor, under = hull.set.value as number, out: Key[] = [], more: Key = ['Tab', 'Sails, anchor, tinny, chart', () => gui!.open('Sails')]
  if (!b) return [['W A S D', 'Move, drag to look'], ['', 'Go aboard the ketch', () => board(2)]]
  if (fishing.state === 'landed') return [...(fishing.caught?.keep ? [['Enter', 'Keep it', () => fishing.keep()] as Key] : []), ['Backspace', 'Let it go', () => fishing.release(spotNow)]]
  if (inTinny()) { out.push(['W S', 'Outboard'], ['A D', 'Steer'], ['Space', rodOut ? 'Cast, hold to reel' : 'Get the rod out'], ['J', 'Climb back aboard', useTinny]); return out }
  if (b === 4) return [['Space', !rodOut ? 'Get the rod out' : fishing.state === 'away' ? 'Cast' : fishing.state === 'take' ? 'Strike' : 'Hold to reel'], ['', 'Back to the wheel', () => fishPanel.leave()], ['Tab', 'Bait, depth and the esky', () => gui!.open('Fishing')]]
  if (b === 5) return [...(atWheel() ? [['N', 'Take the wheel', () => board(1)] as Key] : []), ['W A S D', 'Walk'], ['O', 'Open what is in front', () => touch()], walk.below ? ['K', 'Cabin lights', () => { hull.below = !hull.below }] : ['Shift', 'Hurry'], ...(walk.below ? [['N', 'Up on deck', () => board(7)] as Key] : []), ...(atWheel() ? [] : [[walk.below ? 'B' : 'N', 'Back to the wheel', () => board(1)] as Key])]
  if (ship.fouled) out.push(['C', 'Cut the line off the propeller', cutFree]); if (damage.hole > 0 || damage.sunk) out.push(['', damage.sunk ? 'Raise and mend her' : 'Stop the leak', damage.sunk ? mendAll : plug])
  if (ship.ropes.length) out.push(['T', 'Cast off', tieUp]); else if (harbour.near && Math.hypot(ship.u, ship.v) < 1.2) out.push(['T', 'Tie up', tieUp])
  if (a.out > 0) out.push(['G', a.want ? 'Raise the anchor' : 'Anchor coming up', useAnchor]); if (a.want) out.push(['R', 'Let out more chain'])
  if (!a.out && !ship.ropes.length) { if (under) out.push(['Q E', 'Haul in, let out'], ['F', 'Furl the sails', () => panel.hoist()]); else out.push(['W S', 'Engine'], ['F', 'Set the sails', () => panel.hoist()]); out.push(['P', pilot.mode === 'off' ? 'Hold this course' : 'Autopilot off', () => { instruments.toggle(); setTimeout(() => say(''), 5000) }]) }
  out.splice(b === 1 ? 4 : 5); if (b === 1) out.push(['N', 'Leave the wheel, walk about', () => board(7)]); out.push(more); return out
}
/** A word of advice for whoever trims her by hand: once a sail has been wrong for five seconds, and then not again for a while. */
let wrongFor = 0, advice = '', adviceTill = 0
const advise = () => {
  const now = performance.now() / 1000; if (state.boat === 0 || state.boat > 3 || ship.crewTrims || !hull.set.value) { wrongFor = 0; return advice = '' } if (advice) return now < adviceTill ? advice : (wrongFor = now + 40, advice = ''); if (wrongFor > now) return ''
  const tight = panel.doing.indexOf('too tight'), slack = ship.airFrom && Math.abs(ship.airFrom) > 0.8 ? panel.doing.indexOf('shaking') : -1, i = tight >= 0 ? tight : slack; if (i < 0) { wrongFor = 0; return '' } if (!wrongFor) wrongFor = now; if (now - wrongFor < 5) return ''
  adviceTill = now + 7; const which = `The ${PARTS[i].toLowerCase()}`; return advice = tight >= 0 ? `${which} is hauled in too tight. Let the ropes out with E.` : `${which} is shaking. Haul the ropes in with Q.`
}
/** The tide in words. Heights are above the lowest tide, as tide tables give them. */
let tideWas = 0, tideRise = 0
const skyWords = () => { const w = here.wind * 1.944, g = state.boat ? blows() * 1.944 : 0, from = ['North', 'North-east', 'East', 'South-east', 'South', 'South-west', 'West', 'North-west'][Math.round(((here.from % 360 + 360) % 360) / 45) % 8]; return w < 1 ? 'Calm' : `${from} wind ${Math.round(w)} kn${g > w * 1.15 + 1 ? `, ${Math.round(g)} in this gust` : ''}` }
const tideWords = () => {
  if (state.tide) return `Tide ${(surface() + 1.16).toFixed(1)} m, held there`
  if (Math.abs(state.clock - tideWas) > 6e4) { tideWas = state.clock; const x = state.boat ? ship.x : eye.x, z = state.boat ? ship.z : eye.z, at = (ms: number) => bay.currents.level(x, z, bay.tide.moment(ms)); tideRise = at(state.clock + 9e5) - at(state.clock - 9e5) }
  return `Tide ${(surface() + 1.16).toFixed(1)} m, ${Math.abs(tideRise) < 0.04 ? 'on the turn' : tideRise > 0 ? 'rising' : 'falling'}`
}
$('#panel').hidden = false; gui = new Gui({ time: () => hourOf(state.clock), words: () => ({ sky: skyWords(), tide: tideWords() }), keys: doable, tip: () => advise() }, $('#panel'))
const pilot = new Pilot(), panel = new SailPanel(ship, { wind: () => here, blows: () => blows(), setWind: w => { ownWind = w }, own: () => ownWind !== null, set: () => hull.set.value as number, setSails: v => { hull.set.value = v }, lamp: () => hull.lit, setLamp: v => { hull.lit = v }, cabin: () => hull.below, setCabin: v => { hull.below = v }, tied: () => ship.ropes.length > 0, tie: () => tieUp(), anchor: () => useAnchor(), cut: () => cutFree(), cutting: () => cutting, tinny: () => tinny.place === 'hung' ? 'Lower the tinny (J)' : tinny.place === 'tow' ? 'Get in the tinny (J)' : tinny.place === 'left' ? 'Back to the tinny (J)' : '', useTinny: () => useTinny(), hoist: () => hoistTinny(), wounds, holed: () => damage.hole > 0 && !plugging && !damage.sunk, plug, mend: mendAll }, { sails: gui.sheets.Sails, anchor: gui.sheets.Anchor, tinny: gui.sheets.Tinny, lights: gui.sheets.Lights, wind: gui.wind, hurt: gui.hurt })
// ---- Fishing over the starboard quarter.
const fishing = new Fishing(Math.floor(Math.random() * 1e9)), tackle = new Tackle(), hookAt: [number, number, number] = [0, 0, 0], spotNow: Place = { tip: [0, 2, 0], out: [0, 1], depth: (x, z) => surface() - terrain.height(x, z), flow: [0, 0], ground: (x, z) => gripAt(x, z), month: 0, date: 101, sun: 0, rise: 0 }; scene.add(tackle.group); let tideAt = 0
const shownFish: Shown = { kind: 'bream', x: 0, y: 0, z: 0, aim: 0, roll: 0, pitch: 0, long: 0.3, hangs: false }
/** The rod lives below until it is called for. */ let rodOut = false
/** Which of the two boats the rod is in. */ const holder = () => inTinny() ? tinny : ship
function castFrom(dt: number): Place {
  const h = holder(); tackle.small = inTinny()
  const p = spotNow, d = new Date(state.clock + 36e6), f = fishing, up = f.state === 'landed', out = f.state !== 'away'; hookAt[0] = up ? h.x + tackle.tip.x : f.hook.x; hookAt[1] = up ? tackle.tip.y - 0.55 : surface() + f.hook.y; hookAt[2] = up ? h.z + tackle.tip.z : f.hook.z
  tackle.flex(h, out ? hookAt : null, f.pull, dt); if (up) { hookAt[0] = h.x + tackle.tip.x; hookAt[1] = tackle.tip.y - 0.55; hookAt[2] = h.z + tackle.tip.z } p.tip[0] = h.x + tackle.tip.x; p.tip[1] = tackle.tip.y - surface(); p.tip[2] = h.z + tackle.tip.z; const c = Math.cos(h.heading), s = Math.sin(h.heading); p.out[0] = -s * 0.94 - c * 0.34; p.out[1] = c * 0.94 - s * 0.34
  p.flow = bay.currents.flow(p.tip[0], p.tip[2], moment) as [number, number]; p.month = d.getUTCMonth(); p.date = (p.month + 1) * 100 + d.getUTCDate(); p.sun = sunNow.y; if (Math.abs(state.clock - tideAt) > 6e4) { tideAt = state.clock; const at = (ms: number) => bay.currents.level(ship.x, ship.z, bay.tide.moment(ms)); p.rise = state.tide ? 0 : Math.min(Math.max((at(state.clock + 9e5) - at(state.clock - 9e5)) / 0.18, -1), 1) } return p
}
const fishPanel = new FishPanel(fishing, () => spotNow, gui.sheets.Fishing, { on: () => state.boat === 4 || inTinny() && rodOut, go: at => { if (inTinny()) { rodOut = at; if (!at) fishing.stow(); else look.yaw = -1.35 } else { if (at) rodOut = true; board(at ? 4 : 1) } }, out: () => rodOut, stow: () => { fishing.stow(); rodOut = false; if (state.boat === 4) board(1) } })
function fish(dt: number) {
  if (!state.boat) { fishing.stow(); return } const f = fishing; castFrom(dt); if (Math.hypot(holder().u, holder().v) > 4.2 && f.state !== 'away' && f.state !== 'landed') f.stow('Too fast to fish: line wound in.'); f.update(dt, spotNow, fishPanel.held); for (const s of f.splashes) life.splash(s.x, s.z, s.size, Math.min(0.15 + s.size, 0.7), 0, 0); f.splashes.length = 0
}
/** The fish to draw: on the line under water, or hanging from the rod once it is landed. */
function fishSeen(time: number): Shown | null {
  const f = fishing, s = shownFish; if (!state.boat) return null
  if (f.state === 'landed' && f.caught) { const c = f.caught, l = c.long / 100; return Object.assign(s, { kind: c.kind, x: hookAt[0], y: hookAt[1] - surface() - 0.47 * l, z: hookAt[2], aim: holder().heading + 1 + 0.35 * Math.sin(time * 1.3), roll: 0, pitch: Math.PI / 2 + 0.07 * Math.sin(time * 9) * Math.max(Math.sin(time * 1.7), 0), long: l, hangs: true }) }
  if (f.state === 'fight' && f.fish) { const h = f.hook, v = Math.hypot(h.vx, h.vz), tx = spotNow.tip[0] - h.x, tz = spotNow.tip[2] - h.z, away = f.fish.run > 0; return Object.assign(s, { kind: f.fish.kind, x: h.x, y: h.y, z: h.z, aim: (away && v > 0.2 ? Math.atan2(h.vz, h.vx) : Math.atan2(tz, tx)) + 0.18 * Math.sin(time * 11), roll: 0.5 * Math.sin(time * 5), pitch: Math.max(Math.min(h.vy * 0.5, 0.6), -0.6), long: f.fish.long / 100, hangs: false }) } return null
}
const speedo = new Speedo(ship, () => bay.currents.flow(ship.x, ship.z, moment) as [number, number], panel.dial, () => { const b = holder(); return surface() - terrain.height(b.x, b.z) - (inTinny() ? 0.25 : KETCH.draft) }); gui.add(speedo.box)
const instruments = new Instruments(ship, pilot, { surface: () => surface(), bed: (x, z) => terrain.height(x, z), marks: () => marks.list, where: (x, z) => toLonLat(x, z), say: t => { say(t); setTimeout(() => say(''), 5000) }, draught: 1.6 }, gui.sheets.Chart, gui.mini, () => gui!.seen('Chart'))
speedo.job = () => plugging > 0 ? { words: `Stopping the leak: ${Math.ceil(plugging)} seconds`, k: 1 - plugging / 30 } : ship.flood > 1 && state.boat ? { words: damage.sunk ? 'She has sunk' : `${ship.flood.toFixed(0)} tonnes of water in her${damage.hole ? ', and rising' : ', pumping out'}`, k: ship.flood / 40, hot: damage.hole > 0 } : cutting <= 0 ? fishPanel.job() : { words: `Cutting the line away: ${Math.ceil(cutting)} seconds`, k: 1 - cutting / 25 }
function apply(key?: string) { U.clouds.value = +state.clouds; if (key === 'clouds') { skyJump = true; light() } U.water.value = +state.water; water.visible = state.water; U.curve.value = +state.curve; U.colour.value = +state.colour; U.depths.value = +state.depths; field.puffs.value = +state.puffs; U.stir.value = +state.stir; if (pond) pond.on.value = +state.near; if (caps) caps.on.value = +state.caps; sea.shade.value = +state.shade; for (const k of ['air', 'types', 'floor', 'caustics', 'glow', 'shafts', 'trees', 'plants'] as const) U[k].value = +state[k]; for (const k of ['waves', 'ripples', 'rough', 'bend'] as const) sea[k].value = +state[k]; if (key === 'detail') { terrain.invented = state.detail; land.clear() } }
function sync() { viewBox.selectedIndex = state.view; boatBox.selectedIndex = state.boat; tideBox.selectedIndex = planes.indexOf(state.tide); seaBox.selectedIndex = state.sea; for (const k in boxes) boxes[k as keyof typeof boxes].checked = state[k as keyof typeof boxes]; apply() }

let fresh = true
const solids = (x: number, z: number, r: number) => [...floor.boulders(x, z, r), ...marks.near(x, z, r), ...wrecks.solids.filter(s => Math.hypot(s.x - x, s.z - z) < r + 30)]
const keys = new Set<string>()
/** Makes her fast to the pontoon beside her, or lets go. */
function tieUp() { if (ship.ropes.length) { const side = ship.ropes[0].z; ship.ropes = []; ship.v -= Math.sign(side) * 0.3; say('Cast off: lines let go, and a shove clear of the pontoon.') } else { const n = harbour.tie(ship, KETCH.length * 0.94, t => KETCH.plan(t) * KETCH.beam / 2, t => KETCH.sheer(t) + 0.05); if (n) ship.throttle = 0; say(n ? `Made fast with ${n} lines. T casts off.` : 'No cleats within reach: bring her alongside a pontoon first.') } setTimeout(() => say(''), 5000) }
/** Lets the anchor go, with chain to reach the bottom, or brings it home. The rest of the chain is let out by hand: R, or the buttons. */
function useAnchor() {
  const a = ship.anchor, most = KETCH.tackle!.long; if (a.want === 0 && a.out > 0) say(`The anchor is already coming up: ${Math.ceil(a.out)} m of chain to go. The Chain out slider lets it down again.`); else if (a.want > 0) { a.want = 0; say(`Raising the anchor: ${Math.ceil(a.out)} m of chain to bring in, about ${Math.max(Math.round(a.out / 6) * 10, 10)} seconds. Ease up to it with the engine if the windlass stalls.`) } else { const deep = Math.max(surface() - terrain.height(ship.x, ship.z), 0.5) + 1.8; a.want = Math.min(deep + 2, most); ship.throttle = 0; say(deep > most / 2.5 ? `Letting go, but ${most} m of chain is little for this depth.` : `Letting go. Hold R to let out more chain as she falls back: about ${Math.min(Math.max(Math.round(deep * 5), 18), most)} m holds well here.`) } setTimeout(() => say(''), 6000)
}
/** Over the side with a knife: half a minute's work, with the way off her. */
let cutting = 0
function cutFree() { if (!ship.fouled || cutting) return; if (Math.hypot(ship.u - 0, ship.v) > 1.3) { say('Too much way on to go over the side. Stop or anchor her first.'); setTimeout(() => say(''), 5000); return } cutting = 25; ship.throttle = 0; say('Over the side with a knife, cutting the line away. About 25 seconds.') }
function potWatch(dt: number, flow: [number, number]) {
  if (pots.snag(ship, surface(), flow)) { ship.throttle = 0; say('A crab pot line is round the propeller. The engine is no use until it is cut away: C, once she is nearly stopped.') }
  if (cutting > 0 && (cutting -= dt) <= 0) { cutting = 0; pots.free(ship); say('The propeller is clear. That pot is lost.'); setTimeout(() => say(''), 6000) }
}
// ---- The boat. Off, she is not there at all.
const look = { yaw: 0, pitch: 0, far: 32 }; let behind = 0       // the way the camera astern faces: it swings round after her, so her own turning shows
/** A place she can float, near here. */
function berth(x: number, z: number): [number, number] {
  const deep = (a: number, b: number) => surface() - terrain.height(a, b) > KETCH.draft + 1
  for (let r = 0; r < 6000; r = r * 1.25 + 12) for (let k = 0; k < 16; k++) { const a = k * 0.3927 + Math.atan2(-Math.cos(eye.yaw), -Math.sin(eye.yaw)), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (deep(px, pz) && deep(px + 25, pz) && deep(px - 25, pz) && deep(px, pz + 25) && deep(px, pz - 25)) return [px, pz] } return [x, z]
}
function launch(x: number, z: number, heading: number) { [x, z] = harbour.berth(x, z, heading, KETCH.length + 3, KETCH.beam / 2 + 0.3, (a, b) => surface() - terrain.height(a, b)); ship.put(x, z, heading, surface(), bay.currents.flow(x, z, moment)); pots.free(ship); fishing.stow(); cutting = 0; pilot.off(); tinny.stow(); damage.mend(ship); hull.break(damage, ship); if (inTinny()) { state.boat = 1; boatBox.selectedIndex = 1; lens() } wake?.fresh(); hull.dry() }
function board(i: number) {
  const topside = i === 7; if (topside) i = 5
  if (i && state.depths && !state.water) { state.depths = false; state.water = true; sync() }       // from the drained bay: fill it first
  if (inTinny() && i !== 6 && i) { const off = tinny.away(ship); tinny.leave(ship); if (tinny.place === 'left') hint(`Back aboard the ketch. The tinny lies to her own small anchor, ${Math.round(off)} m away. J takes you back to her.`, 9000); fishing.stow(); rodOut = false }
  const was = state.boat, stay = was === 1 && topside || was === 5 && i === 1 && atWheel() ? { yaw: look.yaw, pitch: look.pitch } : null; state.boat = i; if (!was && i) { const f = [-Math.sin(eye.yaw), -Math.cos(eye.yaw)]; launch(...berth(eye.x + f[0] * 18, eye.z + f[1] * 18), Math.atan2(f[1], f[0])) }
  Object.assign(look, [{}, { yaw: 0, pitch: -0.06 }, { yaw: 0.35, pitch: -0.24, far: 32 }, { yaw: 0, pitch: -1.05, far: 57 }, { yaw: -2, pitch: -0.42 }, { yaw: 2.85, pitch: -0.12 }, { yaw: 0, pitch: -0.12 }][i], stay); shifted.set(0, 0, 0); if (stay && i === 1) shifted.set(walk.s - 6.7 - WHEEL[0], walk.eye - WHEEL[1], walk.z - WHEEL[2]); if (i === 6 && was !== 6) { fishing.stow(); rodOut = false; if (tinny.place === 'tow' || tinny.place === 'left') tinny.place = 'manned'; else tinny.lower(); if (!ship.anchor.down && !ship.ropes.length) hint('In the tinny. Mind that the ketch will drift: she is not anchored. J climbs back aboard.', 9000); else hint('In the tinny. W S throttle, A D steer, Space fishes, J climbs back aboard.', 9000) }; if (topside) { gait.vs = gait.vz = gait.sway = 0; if (was === 5 && walk.below) walk.put('Deck'); else if (was !== 5) { const from = was === 4 ? BY_ROD : WHEEL; walk.stand(from === WHEEL ? 4.95 : from[0] + 6.7, from === WHEEL ? -0.2 : from[2], from[1]); if (was === 1 || was === 4) shifted.set(from[0] + 6.7 - walk.s, from[1] - walk.eye, from[2] - walk.z) } tellDeck() } else if (i === 5 && (was !== 5 || !walk.below)) { walk.put('Saloon'); walk.s = 8.7; if (lux < 400) hull.below = true; tellBelow() } hull.inside = belowNow(); hull.climbing = walk.room.name === 'Stairs'; hull.manned.value = +(i === 6); lens(); if (i) { ride(); if (!was) settle = true } boatBox.selectedIndex = topside ? 7 : i
}
const mudAt = (x: number, z: number) => mudMap[Math.floor((z / terrainSize + 0.5) * mudN) * mudN + Math.floor((x / terrainSize + 0.5) * mudN)] / 255, terrainSize = 51200, sea5 = new Float32Array(30), ground3: [number, number, number] = [0, 0, 0]
const gripAt = (x: number, z: number): readonly [number, number, number] => { const o = (Math.floor((z / terrainSize + 0.5) * mudN) * mudN + Math.floor((x / terrainSize + 0.5) * mudN)) * 4; ground3[0] = floorMap[o + 2] / 255; ground3[1] = floorMap[o] / 255; ground3[2] = floorMap[o + 1] / 255; return ground3 }
/** Moves her on, with the tide, wind, waves and ground where she is, then the water she disturbs. */
/** The wind at her this moment, m/s: the steady wind with the gust that is passing over her. */
const blows = () => here.wind * field.puffAt(ship.x, ship.z)
function sail(dt: number, time: number) {
  if (!state.boat || dt <= 0) return
  const L = KETCH.waterline / 4.4, W = KETCH.beam * 0.42, ground = terrain.height(ship.x, ship.z), depth = surface() - ground, flow = bay.currents.flow(ship.x, ship.z, moment), [wx, wz] = heading(here.from), ch = Math.cos(ship.heading), sh = Math.sin(ship.heading), x0 = ship.x, z0 = ship.z, k = field.calmAt(x0, z0, depth), mud = mudAt(x0, z0)
  waves.patch(x0 - field.drift.x, z0 - field.drift.z, ship.heading, L, W, time, sea5); let late = 0
  const around: Around = { start: s => { late = -s }, tick: s => { late += s }, flow, wind: [wx * blows(), wz * blows()], bed: (x, z) => terrain.height(x, z), mud: mudAt, grip: gripAt, surface: (x, z) => {
    const dx = x - x0, dz = z - z0, a = Math.min(Math.max((dx * ch + dz * sh) / L + 2, 0), 3.999), b = Math.min(Math.max((-dx * sh + dz * ch) / W + 1, 0), 1.999), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, h = (p: number, q: number) => { const o = (q * 5 + p) * 2; return sea5[o] + sea5[o + 1] * late }
    return surface() + (state.traffic ? traffic.lift(x, z) : 0) + k * ((h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v) } }
  if (pilot.steer(ship, dt)) { ship.throttle = 0; say('The autopilot has brought her to the mark. Engine in neutral.'); setTimeout(() => say(''), 7000) }
  const hung = ship.anchor.y - surface(), slack = ship.anchor.out; ship.hoist = hull.set.value; ship.run(dt, around); hurtNow(dt); runTinny(dt, time, flow as [number, number], around.wind as [number, number]); { const a = ship.anchor, now = a.y - surface(); if (a.out > 0 && slack > 0 && !a.down && hung > 0 !== now > 0) life.splash(a.x, a.z, now < 0 ? 0.55 : 0.2, now < 0 ? 0.75 : 0.2, 0, 0) } if (harbour.near) damage.strike(harbour.fend(ship, KETCH.length * 0.94, t => KETCH.plan(t) * KETCH.beam * 0.47) * 0.8, ship); if (state.traffic) meet(); potWatch(dt, flow as [number, number]); hull.trim(ship, around.wind, time, dt); hull.soak(ship, dt, here.rain, here.wind, time); if (state.caps) { spray.sail(ship, dt, time); spray.drain(ship, hull.washed.holes, dt, time); spray.exhaust(ship, dt, time, ship.ropes.length || ship.anchor.down && !ship.throttle ? 0 : 0.18 + 0.82 * Math.abs(ship.throttle)) } if (wake && state.wake) wake.run(ship, dt, time, flow, depth, mud, state.caps ? spray.landed(time) : [])
}
/** Other vessels: a warning when a ship is coming down on her, and a thump if they touch. */
let warned = 0
function meet() {
  // The wrecks are iron: anything of hers that reaches down to one hits it. The drowned ones lie in wait at low tide.
  if (Math.hypot(ship.x - wrecks.x, ship.z - wrecks.z) < 500) for (const w of wrecks.hulls) {
    if (surface() - 1.6 < w.top) { const met = fendOff(w, ship, KETCH.length, KETCH.beam); damage.strike(met * 1.25, ship, 1); if (met > 0.6) { say(`She has struck the wreck of the ${w.name}!`); setTimeout(() => say(''), 6000) } }
    if (tinny.out && surface() - 0.3 < w.top) fendOff(w, tinny, 3, 1.4)
  }
  const hit = traffic.fend(ship, KETCH.length, KETCH.beam); damage.strike(hit, ship, 1); if (hit > 0.6) say('That was another boat! Fenders out, and stand clear.'); const m = traffic.bearing(ship.x, ship.z)
  if (m !== null && state.time - warned > 90) { warned = state.time; say(`A ship is coming down on you: about ${Math.max(Math.round(m), 1)} minute${m >= 1.5 ? 's' : ''} away. She cannot turn or stop in the channel, so keep clear.`); setTimeout(() => say(''), 9000) }
}
/** The lamps she and her tinny must show just now, those that can be seen from here. Under way: red, green and white astern, and a white one ahead while the engine drives her. Her light at anchor is part of the mast; tied up she needs none. */
const lampsOn: Shining[] = Array.from({ length: 7 }, () => ({ x: 0, y: 0, z: 0, size: 0.3, colour: COLOURS.round }))
function ownLamps() {
  if (!state.boat || (U.gain.value as number) <= 1.5 || !state.water || state.depths || damage.sunk) return 0; let n = 0
  const put = (on: { heading: number; world: (x: number, y: number, z: number) => [number, number, number] }, lamp: Lamp, at: [number, number, number], size: number) => { const [x, y, z] = on.world(...at), dx = eye.x - x, dy = eye.y - y, dz = eye.z - z, off = 0.07 / Math.max(Math.hypot(dx, dy, dz), 0.1); if (!shows(lamp, (Math.atan2(eye.z - z, eye.x - x) - on.heading) * 57.2958)) return; const l = lampsOn[n++]; l.x = x + dx * off; l.y = y + dy * off; l.z = z + dz * off; l.size = size; l.colour = COLOURS[lamp] }
  if (!ship.anchor.down && !ship.ropes.length) for (const k of KETCH_LAMPS) if (k.lamp !== 'steaming' || Math.abs(ship.throttle) > 0.02) put(ship, k.lamp, k.at, 0.33)
  if (tinny.out) for (const k of TINNY_LAMPS) if (k.lamp === 'round' || tinny.place === 'manned') put(tinny, k.lamp, k.at, 0.2); return n
}
/** Puts the eye on board or behind her. Aboard, it leans and turns with her, right over if need be. */
const aboard = new THREE.Quaternion(), glance = new THREE.Quaternion(), turnBy = new THREE.Euler(), ahead = new THREE.Vector3()
const onDeck = () => state.boat === 1 || state.boat >= 4, belowNow = () => state.boat === 5 && walk.below, WHEEL: [number, number, number] = [-1.8, 2.1, -0.54], BY_ROD: [number, number, number] = [-3.95, 2.45, 1.28]
function ride(dt = 0) {
  if (!state.boat) return; const off = ship.heading - behind; behind = dt ? behind + off * (1 - Math.exp(-dt / 1.6)) : ship.heading; const way = onDeck() ? ship.heading : behind
  if (inTinny()) { const [x, y, z] = tinny.world(-0.62, 1.06, 0.06); aboard.setFromEuler(turnBy.set(tinny.roll * 0.6, -tinny.heading, tinny.pitch * 0.6, 'YZX')).multiply(glance.setFromEuler(turnBy.set(look.pitch, look.yaw - Math.PI / 2, 0, 'YXZ'))); const d = ahead.set(0, 0, -1).applyQuaternion(aboard); eye.yaw = Math.atan2(-d.x, -d.z); eye.pitch = Math.asin(Math.min(Math.max(d.y, -1), 1)); eye.x = x; eye.y = y; eye.z = z; return }
  if (onDeck()) { aboard.setFromEuler(turnBy.set(ship.roll, -ship.heading, ship.pitch, 'YZX')).multiply(glance.setFromEuler(turnBy.set(look.pitch, look.yaw - Math.PI / 2, 0, 'YXZ'))); const d = ahead.set(0, 0, -1).applyQuaternion(aboard); eye.yaw = Math.atan2(-d.x, -d.z); eye.pitch = Math.asin(Math.min(Math.max(d.y, -1), 1)) } else { eye.yaw = -way - Math.PI / 2 + look.yaw; eye.pitch = look.pitch }
  if (onDeck()) { const [x, y, z] = ship.world(...(state.boat === 5 ? walkEye()   : state.boat === 4 ? BY_ROD : atHelm())); eye.x = x; eye.y = y; eye.z = z } else { const c = Math.cos(eye.pitch), mid = state.boat === 3 ? 12 : 3; eye.x = ship.x - Math.cos(way) * mid + Math.sin(eye.yaw) * c * look.far; eye.z = ship.z - Math.sin(way) * mid + Math.cos(eye.yaw) * c * look.far; eye.y = Math.max(surface() + 1.5 - Math.sin(eye.pitch) * look.far, surface() + 0.8) }
}
/** Where the eye is as she is walked through, in her own axes. */
const walkEye = (): [number, number, number] => { const up = Math.cos(gait.phase * 2 * Math.PI) * 0.021 * gait.sway, out = Math.sin(gait.phase * Math.PI) * 0.016 * gait.sway; return [walk.s - 6.7 + shifted.x + Math.sin(look.yaw) * out, walk.eye + shifted.y + up, walk.z + shifted.z + Math.cos(look.yaw) * out] }
/** A person on their feet: speed along and across her, how far through a step (each about 0.7 m), and how much the head moves with it. */
const gait = { vs: 0, vz: 0, phase: 0, sway: 0 }, /** What is left of the move from one stand to the next, in her own axes. */ shifted = new THREE.Vector3(), atHelm = (): [number, number, number] => [WHEEL[0] + shifted.x, WHEEL[1] + shifted.y, WHEEL[2] + shifted.z]
const atWheel = () => state.boat === 5 && walk.room.name === 'Cockpit' && Math.hypot(walk.s - 4.95, walk.z + 0.3) < 0.75
const tellBelow = () => { say('W A S D walk, drag to look. Click a door, a lid or a locker to open it, or press O. K lights the lamps, N takes you up on deck, B goes back to the wheel.'); setTimeout(() => say(''), 9000) }
const tellDeck = () => { say('W A S D walk, Shift hurries, drag to look. Behind the wheel the seats step up to the side decks; ahead of it the stairs go below. N takes the wheel again.'); setTimeout(() => say(''), 9000) }
walk.over = (s, z) => hull.over(s - 6.7, z)
let barred = 0
function stroll(dt: number) {
  const on = (k: string) => +keys.has(k), f = on('KeyW') - on('KeyS') + on('ArrowUp') - on('ArrowDown'), s = on('KeyD') - on('KeyA') + on('ArrowRight') - on('ArrowLeft'), l = Math.hypot(f, s) || 1, climb = Math.abs(walk.rise), v = (keys.has('ShiftLeft') ? 1.8 : 1.1) * (climb > 0.06 ? Math.max(1 - climb * 2.6, 0.3) : 1) / l, c = Math.cos(look.yaw), q = Math.sin(look.yaw)
  // Weight: it takes a moment to get going and to stop, a step up or down slows one, and the head goes with the feet.
  const get = 1 - Math.exp(-dt * (f || s ? 6 : 9)), s0 = walk.s, z0 = walk.z; gait.vs += ((f * c + s * q) * v - gait.vs) * get; gait.vz += ((s * c - f * q) * v - gait.vz) * get; if (Math.hypot(gait.vs, gait.vz) < 0.02 && !f && !s) gait.vs = gait.vz = 0
  walk.go(gait.vs * dt, gait.vz * dt, dt, n => (hull.cabin?.uses.find(u => u.name === n)?.open ?? 1) > 0.6); hull.inside = belowNow(); hull.climbing = walk.room.name === 'Stairs'; const now = walk.below ? 5 : 7; if (boatBox.selectedIndex !== now) boatBox.selectedIndex = now
  if (dt > 0) { const went = Math.hypot(walk.s - s0, walk.z - z0), pace = went / dt; if (pace < Math.hypot(gait.vs, gait.vz) * 0.5) { gait.vs = (walk.s - s0) / dt; gait.vz = (walk.z - z0) / dt } gait.phase = (gait.phase + went / 0.7) % 2; gait.sway += (Math.min(pace / 1.1, 1.5) - gait.sway) * (1 - Math.exp(-dt * 6)) }
  if (walk.shut && state.time - barred > 1.5) { barred = state.time; const u = hull.cabin?.uses.find(u => u.name === walk.shut); if (u && !u.want) u.want = 1 }        // a shut door in the way opens
}
/** Opens or shuts what the eye is on. */
function touch(dx = 0, dy = 0) {
  if (state.boat !== 5 || !hull.cabin) return; const t = Math.tan(camera.fov * Math.PI / 360), y = look.yaw, p = look.pitch, d = new THREE.Vector3(dx * t * camera.aspect, dy * t, -1).normalize().applyEuler(new THREE.Euler(p, y - Math.PI / 2, 0, 'YXZ')), u = hull.cabin.reach(walkEye(), [d.x, d.y, d.z]); if (!u) return
  u.want = u.want ? 0 : 1; say(`${u.want ? 'Opening' : 'Shutting'} ${u.name}.`); setTimeout(() => say(''), 2500)
}
function steer(dt: number) {
  shifted.multiplyScalar(Math.exp(-dt * 4))
  if (state.boat === 5) { stroll(dt); return }
  if (inTinny()) { const on = (k: string) => +keys.has(k), t = tinny, h = on('KeyD') - on('KeyA') + on('ArrowRight') - on('ArrowLeft'); if (t.place !== 'manned') return; t.throttle = Math.min(Math.max(t.throttle + (on('KeyW') - on('KeyS')) * dt * 0.8, -1), 1); if (on('KeyX')) t.throttle = 0; if (h) { const was = t.helm; t.helm = Math.min(Math.max(was + h * dt * 1.4, -1), 1); if (was * t.helm < 0) t.helm = 0 } else if (on('KeyV')) t.helm -= Math.sign(t.helm) * Math.min(Math.abs(t.helm), dt * 2.4); return }
  const on = (k: string) => +keys.has(k); ship.throttle = Math.min(Math.max(ship.throttle + (on('KeyW') - on('KeyS')) * dt * 0.6, -1), 1); if (on('KeyX')) ship.throttle = 0; panel.ease((on('KeyE') - on('KeyQ')) * dt * 0.25)
  { const a = ship.anchor, d = panel.pay || on('KeyR') * (keys.has('ShiftLeft') || keys.has('ShiftRight') ? -1 : 1); if (d > 0) { if (a.out <= 0 && a.want <= 0) useAnchor(); else a.want = Math.min(Math.max(a.want, a.out) + 1.1 * dt, KETCH.tackle!.long) } else if (d < 0 && a.out > 0) a.want = Math.max(a.out - 0.3, 0) }
  const h = on('KeyD') - on('KeyA') + on('ArrowRight') - on('ArrowLeft'); if (h && pilot.mode !== 'off') { pilot.off(); say('Autopilot off: you have the wheel.'); setTimeout(() => say(''), 4000) } if (h) { const was = ship.helm; ship.helm = Math.min(Math.max(was + h * dt * 0.7, -1), 1); if (was * ship.helm < 0) ship.helm = 0; } else if (on('KeyV')) ship.helm -= Math.sign(ship.helm) * Math.min(Math.abs(ship.helm), dt * 1.2)        // the wheel stays where it is put; V brings it back to the middle
}
renderer.domElement.addEventListener('wheel', e => { look.far = Math.min(Math.max(look.far * (1 + Math.sign(e.deltaY) * 0.1), 12), 200) }, { passive: true })
addEventListener('keydown', e => { if (!(e.target instanceof HTMLSelectElement)) keys.add(e.code); if (e.code === 'KeyL' && state.boat && !e.repeat) hull.lit = !hull.lit; if (e.code === 'KeyK' && state.boat && !e.repeat) hull.below = !hull.below; if (e.code === 'KeyT' && state.boat && !inTinny() && !e.repeat) tieUp(); if (e.code === 'KeyF' && state.boat && !e.repeat) panel.hoist(); if (e.code === 'KeyG' && state.boat && !inTinny() && !e.repeat) useAnchor(); if (e.code === 'KeyJ' && state.boat && !e.repeat) useTinny(); if (e.code === 'KeyU' && state.boat && !e.repeat) hoistTinny(); if (e.code === 'KeyP' && state.boat && !inTinny() && !e.repeat) { instruments.toggle(); setTimeout(() => say(''), 5000) } if (e.code === 'KeyC' && state.boat && !e.repeat) cutFree(); if (e.code === 'Space' && state.boat && !(e.target instanceof HTMLSelectElement)) { e.preventDefault(); if (!e.repeat) fishPanel.down() } if ((e.code === 'Enter' || e.code === 'Backspace') && state.boat && fishing.state === 'landed') { e.preventDefault(); if (e.code === 'Enter') fishing.keep(); else fishing.release(spotNow) } if (e.code === 'KeyO' && !e.repeat) touch(); if (e.code === 'KeyB' && state.boat && !inTinny() && !e.repeat) board(state.boat === 5 ? 1 : 5); if (e.code === 'KeyN' && state.boat && !inTinny() && !e.repeat) board(state.boat === 5 && !walk.below ? 1 : 7); if (e.code === 'F2') { e.preventDefault(); $('#debug').click() } if (e.code === 'KeyH') document.body.classList.toggle('clean'); const n = +e.key; if (n >= 1 && n <= VIEWS.length && !e.repeat) goTo(n - 1) })
addEventListener('keyup', e => { keys.delete(e.code); if (e.code === 'Space') fishPanel.held = false }); addEventListener('blur', () => { keys.clear(); fishPanel.held = false })
let pressed = [0, 0]; renderer.domElement.addEventListener('pointerdown', e => { pressed = [e.clientX, e.clientY] }); renderer.domElement.addEventListener('pointerup', e => { if (Math.hypot(e.clientX - pressed[0], e.clientY - pressed[1]) < 5) touch(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2) })
renderer.domElement.onpointermove = e => { if (e.buttons) { const o = state.boat ? look : eye; o.yaw += e.movementX * 0.003; o.pitch = Math.min(Math.max(o.pitch + e.movementY * 0.003, -1.5), state.boat && !onDeck() ? 0.1 : 1.5) } }
const resize = () => { renderer.setPixelRatio(Math.max(Math.min(devicePixelRatio * sharp, 2), Math.min(devicePixelRatio, 2))); renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix() }
addEventListener('resize', resize); resize()

setTide((q.get('tide')?.toUpperCase() as Plane) || null); if (q.get('detail') === '0') { state.detail = terrain.invented = false }
// With no weather named in the address, she opens on the real bay as it is now. The made-up day shows until the answer comes, and stays if it does not.
const first = Math.min(Math.max(+(q.get('sea') ?? LIVE + 1) - 1, 0), LIVE); setSea(first === LIVE ? 1 : first); if (first === LIVE) void goLive()
setView(Math.min(Math.max(+(q.get('view') ?? 1) - 1, 0), VIEWS.length - 1))
const mirror = shared.mirror!
// Edges are smoothed twice: four samples a pixel while drawing, then once over the finished picture for what those miss, such as wires against a bright sky.
const view3 = pass(scene, camera, { samples: 4 }), film = new THREE.RenderPipeline(renderer); film.outputColorTransform = false; film.outputNode = fxaa(renderOutput(view3)) as any; const smooth = !q.has('rough'), show = () => { if (smooth) film.render(); else renderer.render(scene, camera) }
/** On glassy or nearly calm water the whole front is mirrored: the town, the land it stands on and its trees. In a breeze the waves break that picture up into nothing much, and it is left out. */
const skyline = () => { const on = city.near && !harbour.near && eye.y < 60 && waves.steep < 0.075; mirror.beyond.value = on ? 250 : 18; return [land.group, city.group, trees.group].map(group => ({ group, on, level: surface(), within: city.front + 700 })) }
const lights = (time = state.time) => { field.trains.paint(renderer); hull.cast(renderer, !state.clouds || base.cloud.cover < 0.97); mirror.draw(renderer, camera, state.water && !U.under.value && !belowNow(), [{ group: hull.group, on: state.boat > 0, level: ship.y + ship.sit[0], at: hull.at.value, reach: 10, high: 18 }, { group: hull.group, on: state.boat > 0 && tinny.out && tinny.away(ship) > 8, level: surface(), at: hull.tinnyBy.value, reach: 2, high: 3 }, { group: harbour.group, on: harbour.near, level: surface() }, { group: others.hulls, on: others.near && state.traffic, level: surface() }, { group: wild.bodies, on: wild.near && (state.wild || state.boat > 0), level: surface() }, ...skyline()]); if (shared.caustics && (state.caustics || state.shafts) && U.sun.value.y > 0.08 && (U.mean.value as number) > 0.01) caustics.draw(state.shafts && eye.y - surface() < 15, time) }
setClear(+(q.get('clear') ?? 0) / 2)
/** Clouds, rain and the light under them, each frame. */
let seenWas: unknown = null, hourWas = 0
function weatherNow(dt: number, hurry = 1) {
  const h = hourOf(state.clock), first = seenWas === null; if (h < hourWas - 0.01) skyJump = true; hourWas = h
  if (state.clouds) { clouds.pace = Math.max(state.speed > 100 ? 12 : state.speed > 1 ? 4 : 1, hurry); clouds.update(base, storms(), h, shift(), eye, skyJump); clouds.flash(state.time, eye, renderer.toneMappingExposure) } else (U.flash.value as THREE.Vector4).w = 0
  cloudLight(first ? 1 : Math.min(dt * 1.5 * Math.min(state.speed, 4), 1)); skyJump = false; seenWas = clouds.seen
  const [x, z] = heading(here.from); rain.update(here.rain, [x * here.wind, z * here.wind], eye, dt, state.rain && !U.under.value); splash.update(here.rain, state.time, state.rain && state.water && !U.under.value, eye.y - surface())
}
/** With the real weather the clock keeps real time: it stands still neither while the window is hidden nor when a frame takes long. */ let lastClock = Date.now()
let last = performance.now(), frames = 0, since = last, cpu = 0, gpu: number | null = null, busy = false, ready = false
const timer = new THREE.GPUTimer(renderer)
/** Draws the tinny where she is, with the ropes that hold her. */
function rig() {
  const t = tinny, tall = renderer.domElement.height; hull.carry(t, ship, eye.x, eye.z); painter.mesh.visible = falls[0].mesh.visible = falls[1].mesh.visible = false; if (!state.boat || t.place === 'hung' || t.place === 'manned') return
  if (t.place === 'tow') { const a = ship.world(-6.45, 1.75, 0.5), b = t.world(1.2, 0.5, 0), far = Math.hypot(a[0] - b[0], a[2] - b[2]); painter.show(a, b, Math.sqrt(Math.max(5.2 - far, 0.02)) * 0.7, surface() - 0.05, origin.x, origin.z, camera.fov, tall) }
  else if (t.place === 'left') { const [ax, az] = t.rope; painter.show(t.world(1.2, 0.5, 0), [ax, surface() - 1.2, az], 0.05, -99, origin.x, origin.z, camera.fov, tall) }
  else falls.forEach((l, i) => { const s = i ? 1 : -1; l.show(ship.world(-7.1, 2.6, s * 0.71), t.world(s * 0.6, 0.4, 0), 0, -99, origin.x, origin.z, camera.fov, tall) })
}
function place(budget: number) {
  if (Math.hypot(eye.x - origin.x, eye.z - origin.z) > 500) { origin.x = Math.round(eye.x); origin.z = Math.round(eye.z); U.origin.value.set(origin.x, origin.z) }
  camera.position.set(eye.x - origin.x, eye.y, eye.z - origin.z); if (onDeck()) camera.quaternion.copy(aboard); else camera.rotation.set(eye.pitch, eye.yaw, 0, 'YXZ'); hull.place(ship, origin.x, origin.z, eye.x, eye.z, state.boat > 0, camera.fov, renderer.domElement.height); rig(); if (wake) { wake.place(ship, eye.x, eye.z, origin.x, origin.z); wake.on.value = +(state.boat > 0 && state.wake) }
  water.position.set(camera.position.x, surface(), camera.position.z); field.place(eye.x, eye.z); if (pond && eye.y < 60) { pond.place(eye.x, eye.z, solids, fresh); fresh = false } harbour.showRopes(ship); potView.group.visible = state.water && !state.depths; if (potView.group.visible) potView.place(eye.x, eye.y, eye.z, origin.x, origin.z, surface(), bay.currents.flow(eye.x, eye.z, moment) as [number, number], camera.fov, renderer.domElement.height, pots.caught ? ship.world(-5.6, 0, 0) : null); harbour.place(eye.x, eye.z, eye.y, origin.x, origin.z, state.time, camera.fov, renderer.domElement.height, renderer.toneMappingExposure, here.wind); if (pond) pond.on.value = +(state.near && eye.y < 60 && !harbour.inside(eye.x, eye.z)); caustics.place(eye.x, eye.z, eye.yaw); sea.place(eye.yaw, eye.pitch, camera.aspect, camera.fov, onDeck() || inTinny() ? aboard : undefined, eye.y - surface()); if (Math.abs(eye.y - skyAt) > Math.max(20, skyAt * 0.15)) light()
  if (state.traffic) traffic.update(state.clock, eye, windAt); else traffic.trains = []; field.trains?.follow(tail, state.boat && state.wake && state.water && !state.depths && tinny.out ? tail.lay(tinny.x, tinny.z, tinny.heading, eye.x, eye.z) : 0); others.place(traffic.list, traffic.trains, traffic.planes, eye.x, eye.y, eye.z, origin.x, origin.z, state.time, camera.fov, renderer.domElement.height, renderer.toneMappingExposure, surface(), base.cloud.base, base.cloud.cover, state.traffic && state.water && !state.depths, lampsOn, ownLamps())
  wild.place(life, eye.x, eye.z, origin.x, origin.z, state.time, camera.fov, renderer.domElement.height, (state.wild || state.boat > 0) && state.water && !state.depths && eye.y < 600, fishSeen(state.time)); tackle.place(holder(), origin.x, origin.z, fishing.state === 'away' ? null : hookAt, fishing.state === 'landed' ? 0 : fishing.line - Math.hypot(tackle.tip.x + holder().x - hookAt[0], tackle.tip.y - hookAt[1], tackle.tip.z + holder().z - hookAt[2]), camera.fov, renderer.domElement.height, state.boat > 0 && rodOut)
  city.place(origin.x, origin.z, eye.x, eye.z, hourOf(state.clock), camera.fov, renderer.domElement.height, renderer.toneMappingExposure); if (state.depths || !state.city) city.group.visible = false
  stars.look(camera.fov, renderer.domElement.height, state.time); marks.place(origin.x, origin.z, state.time, renderer.toneMappingExposure, lux); marks.group.visible = state.marks && !state.depths; wrecks.mesh.position.set(wrecks.x - origin.x, 0, wrecks.z - origin.z)
  { const on = +(state.caps && state.water), [x, z] = heading(here.from); U.spume.value = on * 3.9 / spraySight(weather.wind); U.spumeTop.value = sprayTop(here.wind); U.blown.value.set(x * here.wind * 0.8 * (state.time % 4000) - origin.x % 1e4, z * here.wind * 0.8 * (state.time % 4000) - origin.z % 1e4) }
  if (state.caps && state.water && state.run && eye.y < surface() + 40) { const s = field.seaAt(eye.x, eye.z); spray.shore(eye.x, eye.z, s[0], s[1], surface(), (x, z) => terrain.height(x, z), state.time) }
  spray.update(eye.x, eye.z, field, here.wind, here.from, state.time, state.caps && state.water && !U.under.value, 2 * Math.tan(camera.fov * Math.PI / 360) / renderer.domElement.height); exposure(); hull.shine(renderer.toneMappingExposure); const off = eye.y - surface(), close = state.water && Math.abs(off) < 2.5, swell = close && state.waves ? waves.at(eye.x - field.drift.x, eye.z - field.drift.z, state.time) : 0
  camera.getWorldDirection(U.ahead.value); U.close.value = +(close && Math.abs(off - swell) < 0.35); U.under.value = +(state.water && off < swell); /* Drawn up to its refracted place, a shallow sea floor would come through the cabin's. */ U.bend.value = +(state.bend && !belowNow()); if (belowNow()) U.close.value = U.under.value = 0
  ready = land.update(eye.x, eye.y, eye.z, origin.x, origin.z, budget)
  floor.group.visible = state.plants && state.floor && !state.depths; if (floor.group.visible) floor.update(eye.x, eye.y, eye.z, origin.x, origin.z)
  trees.group.visible = state.trees && !state.depths; if (trees.group.visible) ready = trees.update(eye.x, eye.y, eye.z, origin.x, origin.z, state.time, budget) && ready
}
const frame = () => {
  const now = performance.now(), dt = Math.min((now - last) / 1000, 0.1); last = now; const clockNow = Date.now(), gone = clockNow - lastClock; lastClock = clockNow
  if (state.boat) steer(dt); panel.update(now, state.boat > 0 && !inTinny()); fishPanel.update(now, state.boat > 0); speedo.other = inTinny() ? tinny : null; speedo.update(now, state.boat > 0); instruments.update(now, state.boat > 0 && !inTinny()); speedo.box.classList.toggle('bare', belowNow()); gui!.update(now, state.boat > 0, state.boat > 0 && !inTinny() && !belowNow())
  const v = state.boat ? 0 : (keys.has('ShiftLeft') ? 12 : 1) * Math.max(6, eye.y * 0.8) * dt, f = +keys.has('KeyW') - +keys.has('KeyS'), s = +keys.has('KeyD') - +keys.has('KeyA')
  eye.x += (-Math.sin(eye.yaw) * f + Math.cos(eye.yaw) * s) * v; eye.z += (-Math.cos(eye.yaw) * f - Math.sin(eye.yaw) * s) * v; eye.y += (+keys.has('KeyE') - +keys.has('KeyQ')) * v
  eye.y = Math.max(eye.y, terrain.height(eye.x, eye.z) + 0.4)
  const time = !busy; if (time) timer.begin()
  try {       // the timer must stop even if a frame goes wrong, or every later frame fails too
    if (state.run) { state.time += dt; if (onLive && state.speed === 1) { state.clock += gone; if (gone > 6e4) { setLevel(); moveSun(true); jump = skyJump = true; if (gone > 18e5) void goLive() } } else state.clock += dt * 1000 * state.speed; const f = bay.currents.flow(eye.x, eye.z, moment); field.drift.x += f[0] * dt; field.drift.z += f[1] * dt; field.blow(dt); sail(dt, state.time); fish(dt); if (state.wild) living(dt) }
    if (state.boat) castFrom(0); ride(state.run ? dt : 0); place(settle ? 1e9 : 5); settle = false       // a jump builds everything at once; moving streams tiles in
    slow(); weatherNow(dt, v > 300 ? 8 : 1); sea.time.value = state.time
    if (state.water) { waves.update(state.time); if (caps && state.caps && state.run) caps.run(dt); if (pond && state.near && state.run && eye.y < 60) pond.run(dt); lights() }
    show()
  } finally { if (time) { busy = true; timer.end().then((r: any) => { gpu = r ? r.delta : null }).catch(() => {}).finally(() => { busy = false }) } }
  cpu += performance.now() - now; frames++
  if (now - since > 500) {
    const h = terrain.survey(eye.x, eye.z)
    showTime(); if (!trouble) tell(); $('#stats').textContent = `${Math.round(frames / (now - since) * 1000)} fps   main ${(cpu / frames).toFixed(1)} ms   GPU ${gpu === null ? 'n/a' : gpu.toFixed(2) + ' ms'}\n${land.count} tiles, ${renderer.info.render.drawCalls} draws\n${h < surface() ? `Depth ${(surface() - h).toFixed(1)} m` : `Land ${h.toFixed(1)} m`}\n${new Date(state.clock + 36e6).toISOString().slice(0, 16).replace('T', ' ')}, tide ${(surface() + bay.tide.mean).toFixed(2)} m, current ${(Math.hypot(...bay.currents.flow(eye.x, eye.z, moment)) * 1.944).toFixed(1)} knots\nWaves ${waves.height.value.toFixed(2)} m, wind ${(here.wind * 1.944).toFixed(0)} knots${state.boat ? `, now ${(blows() * 1.944).toFixed(0)},` : ''} from ${Math.round(here.from)}${here.rain > 0.1 ? `, rain ${here.rain.toFixed(0)} mm/h` : ''}${state.boat ? `\n${(ship.u * 1.944).toFixed(1)} knots, engine ${Math.round(ship.throttle * 100)}%, rudder ${Math.round(ship.rudder * 57.3)}\n${ship.aground > 0.005 ? `AGROUND, ${Math.round(ship.aground * 100)}% of her weight` : `${ship.under.toFixed(1)} m under the keel`}\nW S engine, A D rudder, X neutral, T ties up or casts off, G anchor\nQ E haul in, let out sails, H hides the menus\nDrag to look, wheel to zoom` : '\nW A S D move, Q E down and up, drag to look'}`
    frames = 0; cpu = 0; since = now
  }
}
/** Behind the loading bar: builds what is in sight, then gets every kind of thing ready to draw, the boat too, so that going aboard or round the bay does not freeze. Anything that fails here is only drawn later than it could have been. */
async function makeReady() {
  place(1e9); settle = false; slow(); weatherNow(0); await settled(renderer)
  try {
    await loading.part(DRAWING, true); const steps = [waves, caps, pond, wake].flatMap(o => Object.values(o ?? {}).flat().filter((n: any) => n?.isComputeNode)) as any[]; let a = 0, b = 0, of = 1; const tell = () => loading.count(a + b, of + steps.length)
    // The programs that move the water and those that draw things are made side by side.
    await Promise.all([steps.length ? (renderer as any).compileComputeAsync(steps, () => { a++; tell() }) : null, (async () => { (view3 as any)._setupRenderTarget(renderer); await prepare(renderer, scene, camera, smooth ? (view3 as any).renderTarget : null, (n, t) => { b = n; of = t; tell() }) })()])
    await loading.part(KETCHES, true); const things = [hull.group, harbour.group, others.hulls, wild.bodies, land.group, city.group, trees.group]; let n = 0; for (const g of things) { await prepare(renderer, g, camera, mirror.target, (d, t) => loading.count(n + d / t, things.length + 1)); n++ }
    const was = hull.group.visible; hull.group.visible = true; hull.cast(renderer, !state.clouds || base.cloud.cover < 0.97); hull.group.visible = was; await settled(renderer)
  } catch (e) { console.warn('Not everything could be prepared:', e) }
  await loading.part(FIRST); last = performance.now(); frame(); await settled(renderer); console.info('Loading took', JSON.stringify(await loading.done())); last = since = performance.now(); frames = 0; cpu = 0
}
await makeReady(); renderer.setAnimationLoop(frame)
/** Development only: draws one view and saves it as docs/<name>.jpg through the dev server. */
async function capture(name: string, at = 20, warm = 12) {
  slow(); for (let i = 0; i < 100 && waiting(); i++) await new Promise(r => setTimeout(r, 50))
  skyJump = true; weatherNow(0); for (let i = 0; i < 90 && (i < 5 || clouds.busy); i++) await new Promise(requestAnimationFrame); cloudLight(1)
  const was = state.time; if (pond && state.near && eye.y < 60 && state.water) { state.run = false; place(1e9); for (let i = 0; i < warm * 60; i++) { waves.update(at - warm + i / 60); if (state.boat) { sail(1 / 60, at - warm + i / 60); ride(); if (i % 10 === 0) place(20); else wake?.place(ship, eye.x, eye.z, origin.x, origin.z) } pond.run(1 / 60); caps?.run(1 / 60); if (i > (warm - 1.5) * 60) lights(at - warm + i / 60); if (i % 20 === 19) await new Promise(requestAnimationFrame) } }
  state.time = at; place(1e9); state.time = was; waves.update(at); if (state.water) lights(); show(); await new Promise(requestAnimationFrame)       // the first frame after a jump still uploads
  state.time = at; place(1e9); state.time = was; waves.update(at); if (state.water) lights(); show()
  const b = await new Promise<Blob | null>(r => renderer.domElement.toBlob(r, 'image/jpeg', 0.9))
  state.run = true; return (await fetch('/capture/' + name, { method: 'POST', body: b })).text()
}
Object.assign(window, { bay: { spray, day: () => day, storms: () => storms(), HIDE, gui, water, damage, plug, mendAll, tinny, useTinny, hoistTinny, pilot, walk, fishing, fishPanel, tackle, spot: () => spotNow, life, wild, traffic, others, pots, potView, useAnchor, cutFree, mirror, film, tieUp, harbour, city, town, ship, hull, wake, sail, launch, board, look, stars, clouds, rain, here: () => here, weather: () => weather, marks, pond, solids, model: bay, setClock, waiting, slow, moment: () => moment, capture, toWorld, floor, trees, forest, waves, field, caustics, U, setClear, sea, setSea, apply, sync, light, eye, state, setView, setTide, terrain, land, renderer, scene, camera, place, stats: () => ({ gpu, ready, tiles: land.count, draws: renderer.info.render.drawCalls, tris: renderer.info.render.triangles }) } })
