// The promo film: which shots, which words, what sound. In the page's console: (await import('/tools/promo.js')).go(bay). Files go to docs/promo-*.jpg by the page's picture saver and are renamed .mp4.
import { Reel, film } from './film.js'
const sail = { sea: 2, clock: '2026-12-29T14:00:00', sails: 1, engine: 0.5, knots: 7, heading: -0.785, settle: 14 }
/** A pod before her bow, already in step with her. */
const pod = n => b => { const l = b.life, s = b.ship; l.dolphins.clear(); l.dolphins.come({ x: s.x, z: s.z, depth: () => 12, boat: null }, 30, n); const p = l.dolphins.pod; if (!p) return; Object.assign(p, { riding: true, tired: 200, left: 400, lively: 1 }); l.dolphins.all.forEach((d, i) => { d.kind = 'bottlenose'; d.aim = s.heading; d.speed = 3.5; const on = 8.4 - (i >> 1) * 3.4, out = (i % 2 ? 1 : -1) * (i > 1 ? 4 : 1.6), c = Math.cos(s.heading), q = Math.sin(s.heading); d.x = s.x + c * on - q * out; d.z = s.z + q * on + c * out }) }
const shots = moon => [
  { sea: 0, clock: '2026-12-29T05:12:00', heading: 1.5, yaw: [1.18, 0.96], pitch: -0.05, far: [31, 26], fov: 38, engine: 0.7, knots: 5, secs: 5, title: 1, sea_: 0.25, wind: 0.05 },
  { sea: 1, at: [-12040, 2850], clock: '2026-12-29T08:40:00', heading: -1.45, yaw: [0.95, 0.6], pitch: -0.05, far: [27, 23], fov: 46, engine: 0.6, knots: 5, secs: 4.5, words: 'Redcliffe, street by street', sea_: 0.45, wind: 0.1 },
  { sea: 1, board: 5, clock: '2026-12-29T09:30:00', heading: 1.75, yaw: [3.45, 2.85], pitch: [-0.16, -0.12], fov: 64, engine: 0.3, knots: 3, lamps: 1, secs: 3.5, words: 'Step below', sea_: 0.25, wind: 0.03 },
  { ...sail, yaw: [1.35, 1.1], pitch: -0.05, far: [28, 24], fov: 44, secs: 4.5, words: 'Wind that fills the sails', sea_: 0.9, wind: 0.6 },
  { sea: 1, at: [10200, -6900], clock: '2026-12-29T10:30:00', heading: -0.9, yaw: [2.6, 2.35], pitch: -0.3, far: [29, 25], fov: 44, sails: 1, engine: 0.6, knots: 6.5, ready: b => { pod(6)(b); const l = b.life.dolphins; if (l.pod) l.pod.lively = 2.2; l.all.forEach((d, i) => { if (d.doing === 'under') d.left = 0.9 + ((i * 5) % 6) * 0.6; d.long = Math.max(d.long, 2.3) }) }, peek: 0.5, secs: 5.5, words: 'Dolphins at the bow', sea_: 0.6, wind: 0.2 },
  { sea: 0, at: [12572, -4040], clock: '2026-12-29T18:15:00', heading: -1.75, yaw: [0.28, 0.12], pitch: -0.05, far: [24, 21], fov: 48, engine: 0.35, knots: 3.5, settle: 8, secs: 5, words: 'The Tangalooma Wrecks', sea_: 0.3, wind: 0.05 },
  { sea: 1, at: [12575, -4020], clock: '2026-12-29T10:00:00', heading: -1.85, yaw: [0.12, -0.12], pitch: -0.06, fov: 60, engine: 0, knots: 0, settle: 16, start: b => { b.useTinny() }, ready: b => { b.tinny.throttle = 1; b.tinny.heading = -1.8 }, frame: b => { b.tinny.throttle = 1 }, after: b => { b.tinny.x = b.ship.x; b.tinny.z = b.ship.z; b.board(2); b.tinny.place = 'hung' }, secs: 3.5, words: 'Take the tinny', sea_: 0.5, wind: 0.2 },
  { sea: 8, clock: '2026-12-29T15:40:00', heading: 2.2, yaw: [1.45, 1.25], pitch: -0.05, far: [30, 27], fov: 48, sails: 1, engine: 0.3, knots: 5, settle: 8, start: b => b.mendAll(), frame: (b, t) => { const d = b.damage; if (t > 0.5) d.going[3] = 1; if (t > 1.6 && !d.masts[0].broken) d.break(0, b.ship, 'Squall') }, after: b => b.mendAll(), secs: 5, words: 'Sails tear. Masts fall.', sea_: 1.2, wind: 1 },
  { sea: 0, clock: moon, heading: 0.65, yaw: [1.22, 1.08], pitch: -0.02, far: [26, 29], fov: 44, lamps: 1, engine: 0.4, knots: 3, secs: 7, end: 1, sea_: 0.2, wind: 0.04 },
]
const fade = (t, a, b, c, d) => Math.max(0, Math.min((t - a) / (b - a), 1, (d - t) / (d - c)))
const line = (g, text, y, size, a, space = 0, weight = 400) => { if (a <= 0) return; g.save(); g.globalAlpha = a; g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = size * 0.45; g.font = `${weight} ${size}px Georgia, serif`; g.letterSpacing = space + 'px'; g.textAlign = 'center'; g.fillText(text, 960 + space / 2, y); g.restore() }
function draw(g, s, t, at, total) {
  if (s.title) { const a = fade(t, 0.9, 1.9, 4.6, 5.3); line(g, 'MORETON BAY', 890, 104, a, 26); line(g, 'Redcliffe to Tangalooma, Queensland', 965, 38, a, 2) }
  if (s.words) line(g, s.words, 965, 52, fade(t, 0.5, 1.1, s.secs - 0.8, s.secs - 0.25), 2)
  if (s.end) { const k = Math.min(Math.max((t - 1.6) / 1.4, 0), 1), a = fade(t, 2, 3, 6.3, 6.9); g.fillStyle = `rgba(0,0,0,${k * 0.45})`; g.fillRect(0, 0, 1920, 1080); line(g, 'MORETON BAY', 470, 104, a, 26); line(g, 'An ocean made on a computer, from real charts, tides and stars', 555, 40, a, 1)
    line(g, 'Data: Geoscience Australia, Digital Earth Australia, James Cook University, State of Queensland (CC BY and CC BY-NC), Meta and WRI, Microsoft; adapted', 985, 22, a * 0.85); line(g, 'Map data © OpenStreetMap contributors', 1018, 22, a * 0.85) }
  const dark = Math.max(1 - at / 0.9, (at - total + 0.7) / 0.65, 0); if (dark > 0) { g.fillStyle = `rgba(0,0,0,${Math.min(dark, 1)})`; g.fillRect(0, 0, 1920, 1080) }
}
/** Sea, wind and a slow soft chord or two, all worked out here. */
const sound = list => total => {
  const R = 48000, n = Math.round(total * R), out = [new Float32Array(n), new Float32Array(n)], ends = []; let e = 0; for (const s of list) ends.push(e += s.secs)
  let seed = 7; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2147483648 - 1, chords = [[110, 164.81, 220, 277.18], [92.5, 138.59, 220, 277.18], [73.42, 146.83, 220, 293.66], [82.41, 164.81, 246.94, 329.63]], long = total / 5
  for (let c = 0; c < 2; c++) { let a = 0, b = 0, h = 0, w1 = 0, w2 = 0, S = 0, W = 0; const o = out[c]
    for (let i = 0; i < n; i++) { const t = i / R, k = Math.min(ends.findIndex(x => t < x), list.length - 1), s = list[k < 0 ? list.length - 1 : k]; S += (s.sea_ - S) * 0.00005; W += (s.wind - W) * 0.00005; const x = rnd()
      const swell = 0.45 + 0.35 * Math.sin(t * 1.35 + c * 0.7) + 0.2 * Math.sin(t * 2.17 + 1 + c); a += (x - a) * 0.035; b += (a - b) * 0.035; h += (x - h) * 0.3; const wash = b * 2.6 * (0.6 + 0.4 * swell) + (h - a) * 0.13 * swell * swell
      const f = 2 * Math.sin(Math.PI * (330 + 120 * Math.sin(t * 0.7 + c) + 70 * Math.sin(t * 1.9)) / R); w1 += f * w2; w2 += f * (x - w1 - 0.18 * w2)
      let pad = 0; for (let q = 0; q < 6; q++) { const u = t - q * long; if (u < -1.5 || u > long + 1.5) continue; const g = Math.min((u + 1.5) / 3, (long + 1.5 - u) / 3, 1), v = chords[q % 4 === 0 ? 0 : q % 4], z = Math.sin(g * Math.PI / 2); for (let j = 0; j < 4; j++) { const p = 2 * Math.PI * v[j] * (1 + (c ? 0.0012 : -0.0012) * (j + 1) / 2) * t; pad += z * (Math.sin(p) + 0.25 * Math.sin(2 * p + j) + 0.08 * Math.sin(3 * p)) * (0.8 + 0.2 * Math.sin(t * 0.9 + j * 1.7)) * [1, 0.7, 0.5, 0.35][j] } }
      o[i] = Math.tanh((wash * S * 1.5 + w2 * 0.09 * W + pad * 0.055) * 1.3) * Math.min(t / 1.2, (total - t) / 1.6, 1) } }
  return out
}
/** Every shot as a still, to look at before filming. */
export async function stills(bay, only) { bay.setSea(0); bay.setClock(6); const list = shots(bay.state.clock - 36e5), out = {}, reel = new Reel(bay); try { for (const [i, s] of list.entries()) { if (only && !only.includes(i)) continue; await reel.scene(s); const N = Math.round(s.secs * 30); for (let k = 0; k < N * (s.peek ?? 0.8); k++) { reel.aim(s, k / N); s.frame?.(bay, k / 30); reel.step(); await reel.ready(); if (k % 5 === 0) await new Promise(r => setTimeout(r, 0)) } draw(reel.ink, s, s.secs * 0.6, 20, 60); out[i] = await reel.still(); s.after?.(bay) } } finally { reel.put() } return out }
export async function go(bay, say = () => {}) {
  bay.setSea(0); bay.setClock(6); const list = shots(bay.state.clock - 36e5), reel = new Reel(bay)
  try { const r = await film(reel, list, { sizes: [{ w: 1280, h: 720, rate: 2e6 }, { w: 1920, h: 1080, rate: 9e6 }], draw, sound: sound(list), say }); for (const [i, f] of r.files.entries()) await fetch('/capture/promo-' + ['email', 'full'][i], { method: 'POST', body: f }); say(`done: ${r.frames} frames, ${r.files.map(f => (f.length / 1e6).toFixed(1) + ' MB').join(', ')}`) }
  catch (e) { say('ERR ' + e.stack) } finally { reel.put() }
}
