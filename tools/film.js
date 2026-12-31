// Films the bay in the browser, one frame at a time, so the picture is smooth however slow the computer is, and writes an MP4 with sound. Development only: loaded by hand from the page.
const FPS = 30, W = 1920, H = 1080, wait = ms => new Promise(r => setTimeout(r, ms)), ease = t => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t
/** Takes over the page's clock and its frames. */
export class Reel {
  constructor(bay) { this.bay = bay; this.now = performance.now(); this.real = performance.now.bind(performance); this.next = null; const raf = window.requestAnimationFrame.bind(window); this.put = () => { performance.now = this.real; window.requestAnimationFrame = raf; for (const k of this.stops) window.removeEventListener(k, this.stop, true); delete bay.renderer.toneMappingExposure; bay.renderer.toneMappingExposure = this.want; const f = this.next; this.next = null; if (f) raf(f) }
    performance.now = () => this.now; window.requestAnimationFrame = f => { this.next = f; return 1 }; this.stops = ['keydown', 'pointerdown', 'pointermove', 'mousedown', 'mousemove', 'wheel']; this.stop = e => { e.stopImmediatePropagation() }; for (const k of this.stops) window.addEventListener(k, this.stop, true)
    // The page's exposure moves in small steps as readings of the sky come in. A film shows them as flicker, so ease between them like a camera.
    this.want = this.seen = bay.renderer.toneMappingExposure; this.quick = true; Object.defineProperty(bay.renderer, 'toneMappingExposure', { configurable: true, get: () => this.seen, set: v => { this.want = v; if (this.quick) this.seen = v } })
    this.page = document.createElement('canvas'); this.page.width = W; this.page.height = H; this.ink = this.page.getContext('2d') }
  async ready() { for (let i = 0; i < 200 && !this.next; i++) await wait(10); if (!this.next) throw new Error('the page is not drawing') }
  /** One frame, drawn on the page's canvas. */
  step(dt = 1 / FPS) { this.now += dt * 1000; if (!this.quick) this.seen *= (this.want / this.seen) ** 0.05; const f = this.next; this.next = null; f(this.now); this.ink.globalAlpha = 1; this.ink.drawImage(this.bay.renderer.domElement, 0, 0, W, H) }
  aim(s, t) { const b = this.bay, k = s.smooth === false ? t : ease(t), v = n => Array.isArray(s[n]) ? mix(s[n][0], s[n][1], k) : s[n]; Object.assign(b.look, { yaw: v('yaw'), pitch: v('pitch'), far: v('far') ?? 20 }); b.camera.fov = v('fov') ?? 45; b.camera.updateProjectionMatrix(); if (s.engine !== undefined) b.ship.throttle = s.engine }
  /** Sets the scene and lets sea, sky and boat settle. */
  async scene(s) {
    const b = this.bay; this.quick = true; b.state.run = true; b.setSea(s.sea); b.state.clock = typeof s.clock === 'number' ? s.clock : Date.parse(s.clock + '+10:00'); b.light(); if (!b.state.boat) b.board(2); b.board(s.board ?? 2); b.hull.set.value = s.sails ? 1 : 0; b.hull.lit = b.hull.below = !!s.lamps
    const at = s.at ?? [this.x0 ??= b.ship.x, this.z0 ??= b.ship.z]; b.launch(at[0], at[1], s.heading); b.ship.u = (s.knots ?? 0) / 1.944; s.start?.(b); await this.ready(); for (let i = 0; i < (s.settle ?? 14) * 30; i++) { this.aim(s, 0); if (s.hold !== false) b.ship.heading += Math.atan2(Math.sin(s.heading - b.ship.heading), Math.cos(s.heading - b.ship.heading)) * 0.02; this.step(1 / 30); await this.ready(); if (i % 3 === 0) await wait(0); if (i < 4) await wait(700) }
    if (s.ready) { s.ready(b); for (let i = 0; i < 24; i++) { this.aim(s, 0); this.step(1 / 30); await this.ready() } }
    this.quick = false
  }
  still() { return new Promise(r => this.page.toBlob(r, 'image/jpeg', 0.85)) }
}
/** Whole number of bytes, big end first. */
const n4 = v => [v >>> 24 & 255, v >>> 16 & 255, v >>> 8 & 255, v & 255], n2 = v => [v >> 8 & 255, v & 255], flat = a => { let n = 0; for (const x of a) n += x.length; const o = new Uint8Array(n); let i = 0; for (const x of a) { o.set(x, i); i += x.length } return o }
const box = (name, ...parts) => { const b = flat(parts); return flat([n4(b.length + 8), [...name].map(c => c.charCodeAt(0)), b]) }, full = (name, f, ...p) => box(name, [0, ...n4(f).slice(1)], ...p)
/** Puts encoded pictures and sound into one MP4, index first so that it plays while it loads. tracks: {kind, rate, each, setup, items: [{data, key}], w, h} */
export function mp4(tracks) {
  const M = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].flatMap(n4), secs = t => t.items.length * t.each / t.rate, long = Math.max(...tracks.map(secs)), ftyp = box('ftyp', [...'isom'].map(c => c.charCodeAt(0)), n4(512), [...'isomiso2avc1mp41'].map(c => c.charCodeAt(0)))
  for (const t of tracks) { t.chunks = []; const per = Math.round(t.rate / t.each); for (let i = 0; i < t.items.length; i += per) t.chunks.push(t.items.slice(i, i + per)) }
  const order = []; for (let i = 0; i < Math.max(...tracks.map(t => t.chunks.length)); i++) for (const t of tracks) if (t.chunks[i]) order.push([t, i])
  const moov = start => { let p = start; for (const t of tracks) t.where = []; for (const [t, i] of order) { t.where[i] = p; for (const x of t.chunks[i]) p += x.data.length }
    return box('moov', full('mvhd', 0, n4(0), n4(0), n4(1000), n4(Math.round(long * 1000)), n4(0x10000), n2(0x100), n2(0), n4(0), n4(0), M, new Uint8Array(24), n4(tracks.length + 1)), ...tracks.map((t, k) => { const v = t.kind === 'video', dur = t.items.length * t.each, per = t.chunks[0].length, last = t.chunks.at(-1).length
      const entry = v ? box('avc1', [0, 0, 0, 0, 0, 0], n2(1), new Uint8Array(16), n2(t.w), n2(t.h), n4(0x480000), n4(0x480000), n4(0), n2(1), new Uint8Array(32), n2(24), n2(0xffff), box('avcC', t.setup), box('colr', [...'nclx'].map(c => c.charCodeAt(0)), n2(1), n2(1), n2(1), [0])) : (() => { const d = (tag, ...b) => { const x = flat(b); return flat([[tag, x.length], x]) }; return box('mp4a', [0, 0, 0, 0, 0, 0], n2(1), new Uint8Array(8), n2(2), n2(16), n4(0), n4(t.rate * 65536), full('esds', 0, d(3, n2(1), [0], d(4, [0x40, 0x15, 0, 0, 0], n4(160000), n4(128000), d(5, t.setup)), d(6, [2])))) })()
      const stbl = box('stbl', full('stsd', 0, n4(1), entry), full('stts', 0, n4(1), n4(t.items.length), n4(t.each)), ...(v ? [full('stss', 0, n4(t.items.filter(x => x.key).length), t.items.flatMap((x, i) => x.key ? n4(i + 1) : []))] : []), full('stsc', 0, n4(last === per ? 1 : 2), n4(1), n4(per), n4(1), last === per ? [] : [...n4(t.chunks.length), ...n4(last), ...n4(1)]), full('stsz', 0, n4(0), n4(t.items.length), t.items.flatMap(x => n4(x.data.length))), full('stco', 0, n4(t.where.length), t.where.flatMap(n4)))
      return box('trak', full('tkhd', 3, n4(0), n4(0), n4(k + 1), n4(0), n4(Math.round(dur / t.rate * 1000)), new Uint8Array(8), n2(0), n2(0), n2(v ? 0 : 0x100), n2(0), M, n4(v ? t.w * 65536 : 0), n4(v ? t.h * 65536 : 0)), box('mdia', full('mdhd', 0, n4(0), n4(0), n4(t.rate), n4(dur), n2(0x55c4), n2(0)), full('hdlr', 0, n4(0), [...(v ? 'vide' : 'soun')].map(c => c.charCodeAt(0)), new Uint8Array(12), [0]), box('minf', v ? full('vmhd', 1, new Uint8Array(8)) : full('smhd', 0, new Uint8Array(4)), box('dinf', full('dref', 0, n4(1), full('url ', 1))), stbl))) })) }
  const size = ftyp.length + moov(0).length + 8, data = flat(order.flatMap(([t, i]) => t.chunks[i].map(x => x.data))); return flat([ftyp, moov(size), n4(data.length + 8), [...'mdat'].map(c => c.charCodeAt(0)), data])
}
const take = c => { const d = new Uint8Array(c.byteLength); c.copyTo(d); return { data: d, key: c.type === 'key' } }
/** Films a list of shots once and writes one file for each size: {w, h, rate}. draw(ink, shot, seconds in it, seconds in the film, film's length) lays words over the picture. sound(length): two channels at 48 kHz. */
export async function film(reel, shots, { sizes, draw, sound, say = () => {} }) {
  let bad = null; const error = e => { bad = e }, desc = m => m.decoderConfig?.description && new Uint8Array(m.decoderConfig.description.slice?.(0) ?? m.decoderConfig.description)
  const outs = sizes.map(z => { const o = { ...z, setup: null, items: [], page: document.createElement('canvas') }; o.page.width = z.w; o.page.height = z.h; o.ink = o.page.getContext('2d'); o.ink.imageSmoothingQuality = 'high'
    o.enc = new VideoEncoder({ output: (c, m) => { o.setup ??= desc(m) || null; o.items.push(take(c)) }, error }); o.enc.configure({ codec: 'avc1.640028', width: z.w, height: z.h, bitrate: z.rate, bitrateMode: 'variable', framerate: FPS, latencyMode: 'quality', avc: { format: 'avc' } }); return o })
  const total = shots.reduce((a, s) => a + s.secs, 0), before = document.createElement('canvas'); before.width = W; before.height = H; const old = before.getContext('2d'); let n = 0
  for (const [i, s] of shots.entries()) { say(`shot ${i + 1}: settling`); await reel.scene(s); const N = Math.round(s.secs * FPS)
    for (let k = 0; k < N; k++) { reel.aim(s, k / N); s.frame?.(reel.bay, k / FPS); reel.step(); if (i && k < 12) { reel.ink.globalAlpha = 1 - (k + 1) / 13; reel.ink.drawImage(before, 0, 0); reel.ink.globalAlpha = 1 } if (k === N - 1) old.drawImage(reel.page, 0, 0); draw?.(reel.ink, s, k / FPS, n / FPS, total)
      for (const o of outs) { o.ink.drawImage(reel.page, 0, 0, o.w, o.h); const f = new VideoFrame(o.page, { timestamp: Math.round(n * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); o.enc.encode(f, { keyFrame: k % 150 === (i ? 12 : 0) || !n }); f.close() }
      if (k === N - 1) s.after?.(reel.bay); n++; if (bad) throw bad; while (outs.some(o => o.enc.encodeQueueSize > 4)) await wait(4); await reel.ready(); await wait(0); if (k % 30 === 0) say(`shot ${i + 1}: ${k} of ${N}`) } }
  let voice = null
  if (sound) { voice = { kind: 'audio', rate: 48000, each: 1024, setup: null, items: [] }; const ae = new AudioEncoder({ output: (c, m) => { voice.setup ??= desc(m) || null; voice.items.push(take(c)) }, error }); ae.configure({ codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 }); const [l, r] = sound(total)
    for (let i = 0; i < l.length; i += 48000) { const m = Math.min(48000, l.length - i), d = new Float32Array(m * 2); d.set(l.subarray(i, i + m)); d.set(r.subarray(i, i + m), m); const x = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: m, numberOfChannels: 2, timestamp: Math.round(i / 48000 * 1e6), data: d }); ae.encode(x); x.close() } await ae.flush(); ae.close() }
  const files = []; for (const o of outs) { await o.enc.flush(); o.enc.close(); files.push(mp4([{ kind: 'video', rate: FPS * 512, each: 512, setup: o.setup, items: o.items, w: o.w, h: o.h }, ...(voice ? [{ ...voice }] : [])])) } if (bad) throw bad
  return { files, total, frames: n }
}
