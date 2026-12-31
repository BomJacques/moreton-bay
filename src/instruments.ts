// The instruments: a depth sounder with its trace, a GPS with a small chart, and the autopilot. Made-up set, not a copy of hers: her photos show a sounder and a radio under the wheelhouse roof.
// Depths come from the same sea floor she grounds on. The chart is drawn from the survey and is not for navigation.
import type { Vessel } from './sim/vessel.ts'
import type { Pilot } from './sim/pilot.ts'
const KN = 1.944, W = 224, H = 62, CH = 224, SPANS = [1000, 4000, 16000, 51200]
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', to?: HTMLElement) => { const e = document.createElement(tag); if (text) e.textContent = text; to?.append(e); return e }
interface Links { surface: () => number; bed: (x: number, z: number) => number; marks: () => { x: number; z: number; colour: string }[]; where: (x: number, z: number) => { lon: number; lat: number }; say: (t: string) => void; draught: number }
/** Degrees and minutes, as a GPS shows them. */
export const degrees = (v: number, a: string, b: string) => { const d = Math.floor(Math.abs(v)), m = (Math.abs(v) - d) * 60; return `${d}° ${m.toFixed(3).padStart(6, '0')}′ ${v < 0 ? b : a}` }
export class Instruments {
  private deep: HTMLElement; private under: HTMLElement; private trace = el('canvas'); private chart = el('canvas'); private map = el('canvas'); private fix: HTMLElement; private pilotWord: HTMLElement; private holdButton: HTMLButtonElement; private goButton: HTMLButtonElement
  private span = 1; private centre = { x: 1e9, z: 0, span: 0, tide: 0 }; private was = 0; private pinged = 0; private echoes = new Float32Array(W).fill(NaN); private warned = 0; private track: number[] = []; private ship: Vessel; private pilot: Pilot; private link: Links
  constructor(ship: Vessel, pilot: Pilot, link: Links, b: HTMLElement, private mini: HTMLCanvasElement, private open: () => boolean) {
    this.ship = ship; this.pilot = pilot; this.link = link;
    const top = el('div', '', b); top.className = 'deep'; this.deep = el('b', '', top); this.under = el('span', '', top); this.trace.width = W; this.trace.height = H; this.trace.setAttribute('aria-label', 'Depth over the last minutes'); b.append(this.trace)
    this.chart.width = this.chart.height = CH; this.map.width = this.map.height = CH; this.chart.setAttribute('aria-label', 'Chart. Click to set where the autopilot goes'); b.append(this.chart); this.chart.onclick = e => { const r = this.chart.getBoundingClientRect(), s = SPANS[this.span] / r.width; pilot.goal = { x: ship.x + (e.clientX - r.left - r.width / 2) * s, z: ship.z + (e.clientY - r.top - r.height / 2) * s }; if (pilot.mode === 'go') pilot.go(ship, pilot.goal.x, pilot.goal.z) }
    const z = el('div', '', b); z.className = 'pair'; for (const [t, d, l] of [['−', 1, 'Chart: show more'], ['+', -1, 'Chart: show less']] as const) { const k = el('button', t, z); k.type = 'button'; k.setAttribute('aria-label', l); k.onclick = () => { this.span = Math.min(Math.max(this.span + d, 0), SPANS.length - 1); k.blur() } } this.fix = el('p', '', b)
    const p = el('div', '', b); p.className = 'pair'; this.holdButton = el('button', 'Hold course (P)', p); this.goButton = el('button', 'Go to the mark', p); for (const k of [this.holdButton, this.goButton]) k.type = 'button'; this.holdButton.onclick = () => { this.toggle(); this.holdButton.blur() }; this.goButton.onclick = () => { if (pilot.mode === 'go') pilot.off(); else if (pilot.goal) { pilot.go(ship, pilot.goal.x, pilot.goal.z); if (ship.throttle < 0.2) ship.throttle = 0.6 } this.goButton.blur() }
    this.pilotWord = el('p', '', b)
  }
  /** Autopilot on, holding the way she points now, or off. */
  toggle() { if (this.pilot.mode === 'off') { this.pilot.hold(this.ship); this.link.say('Autopilot on, holding this course. Steer to take over.') } else { this.pilot.off(); this.link.say('Autopilot off: she is yours.') } }
  private paint(tide: number) {
    const c = this.centre, s = SPANS[this.span], b = this.ship; if (c.span === s && Math.hypot(c.x - b.x, c.z - b.z) < s * 0.004 && Math.abs(c.tide - tide) < 0.1) return; Object.assign(c, { x: b.x, z: b.z, span: s, tide })
    const g = this.map.getContext('2d')!, im = g.createImageData(CH, CH), d = im.data, step = s / CH
    // Colours as charts have them: land buff, drying ground green, shallow water blue, deep water white.
    for (let j = 0; j < CH; j++) for (let i = 0; i < CH; i++) { const y = this.link.bed(b.x + (i - CH / 2) * step, b.z + (j - CH / 2) * step), w = tide - y, o = (j * CH + i) * 4, q = y > 1.3 ? [226, 205, 150] : w < 0.2 ? [150, 185, 140] : w < 2 ? [110, 165, 205] : w < 5 ? [150, 195, 225] : w < 10 ? [195, 222, 238] : [236, 243, 246]; d[o] = q[0]; d[o + 1] = q[1]; d[o + 2] = q[2]; d[o + 3] = 255 } g.putImageData(im, 0, 0)
  }
  update(ms: number, aboard: boolean) {
    if (!aboard || ms - this.was < 200) return; this.was = ms
    const b = this.ship, tide = this.link.surface(), depth = Math.max(tide - this.link.bed(b.x, b.z), 0), clear = depth - this.link.draught, put = (e: HTMLElement, t: string) => { if (e.textContent !== t) e.textContent = t }, shallow = clear < 1
    if (shallow && Math.hypot(b.u, b.v) > 0.5 && ms - this.warned > 25000) { this.warned = ms; this.link.say(clear < 0.1 ? 'Sounder: no water under the keel!' : `Sounder: ${clear.toFixed(1)} m under the keel.`) }
    if (ms - this.pinged > 700) { this.pinged = ms; this.echoes.copyWithin(0, 1); this.echoes[W - 1] = depth; this.track.push(b.x, b.z); if (this.track.length > 1600) this.track.splice(0, 2) }
    const open = this.open()
    put(this.deep, `${depth.toFixed(1)} m`); this.deep.style.color = shallow ? '#ff7d6b' : ''; put(this.under, `${Math.max(clear, 0).toFixed(1)} m under the keel\n${(depth * 3.281).toFixed(0)} ft of water`)
    if (open) { const g = this.trace.getContext('2d')!, E = this.echoes; let most = 4; for (const v of E) if (v > most) most = v; const scale = [5, 10, 20, 40, 80].find(v => v > most * 1.15) ?? 80; g.fillStyle = '#04121a'; g.fillRect(0, 0, W, H); for (let i = 0; i < W; i++) { const y = E[i] / scale * H; if (!(y >= 0)) continue; g.fillStyle = '#ffb24d'; g.fillRect(i, y, 1, 3); g.fillStyle = '#7a3d1c'; g.fillRect(i, y + 3, 1, H - y) } g.strokeStyle = '#ff7d6b90'; g.beginPath(); g.moveTo(0, this.link.draught / scale * H); g.lineTo(W, this.link.draught / scale * H); g.stroke(); g.fillStyle = '#c5d6de'; g.font = '10px sans-serif'; g.fillText(`${scale} m`, 3, H - 4) }
    this.paint(tide); const g = this.chart.getContext('2d')!, s = SPANS[this.span], k = CH / s, X = (x: number) => CH / 2 + (x - b.x) * k, Y = (z: number) => CH / 2 + (z - b.z) * k; g.drawImage(this.map, (this.centre.x - b.x) * k, (this.centre.z - b.z) * k)
    for (const m of this.link.marks()) { const x = X(m.x), y = Y(m.z); if (x < 0 || y < 0 || x > CH || y > CH) continue; g.fillStyle = ({ red: '#c22', green: '#0a7a3a', yellow: '#c90' } as Record<string, string>)[m.colour.split(';')[0]] ?? '#333'; g.fillRect(x - 1.5, y - 1.5, 3, 3) }
    g.strokeStyle = '#0c1a2280'; g.setLineDash([2, 2]); g.beginPath(); for (let i = 0; i < this.track.length; i += 2) g[i ? 'lineTo' : 'moveTo'](X(this.track[i]), Y(this.track[i + 1])); g.stroke(); g.setLineDash([])
    const p = this.pilot, on = p.mode === 'go'; if (p.goal) { const x = X(p.goal.x), y = Y(p.goal.z); g.strokeStyle = on ? '#c2185b' : '#c2185b90'; g.lineWidth = 1.5; g.beginPath(); if (on) { g.moveTo(CH / 2, CH / 2); g.lineTo(x, y) } g.moveTo(x + 5, y); g.arc(x, y, 5, 0, 7); g.stroke(); g.lineWidth = 1 }
    g.save(); g.translate(CH / 2, CH / 2); g.rotate(b.heading); g.fillStyle = '#0c1a22'; g.beginPath(); g.moveTo(8, 0); g.lineTo(-5, 4.5); g.lineTo(-3, 0); g.lineTo(-5, -4.5); g.fill(); g.restore(); g.fillStyle = '#0c1a22'; g.font = '600 11px sans-serif'; g.fillText(`${s >= 1852 ? `${(s / 1852).toFixed(1)} nm` : `${s} m`} across`, 6, 42)
    { const m = this.mini, o = m.getContext('2d')!; o.drawImage(this.chart, 0, (m.height - CH) / 2) } if (!open) return
    const at = this.link.where(b.x, b.z), vx = b.u * Math.cos(b.heading) - b.v * Math.sin(b.heading), vz = b.u * Math.sin(b.heading) + b.v * Math.cos(b.heading), sog = Math.hypot(vx, vz), cog = (Math.atan2(vz, vx) * 57.2958 + 450) % 360
    put(this.fix, `${degrees(at.lat, 'N', 'S')}\n${degrees(at.lon, 'E', 'W')}\nOver the ground ${(sog * KN).toFixed(1)} kn${sog > 0.15 ? `, ${`${Math.round(cog) % 360}`.padStart(3, '0')}°` : ''}`)
    const deg = `${Math.round((p.course * 57.2958 + 450) % 360) % 360}`.padStart(3, '0'), left = p.left(b)
    put(this.holdButton, p.mode === 'hold' ? 'Autopilot off (P)' : 'Hold course (P)'); put(this.goButton, on ? 'Stop going there' : 'Go to the mark'); this.goButton.disabled = !p.goal; put(this.pilotWord, p.mode === 'off' ? p.goal ? `Mark set ${(left / 1852).toFixed(2)} nm away.` : 'Autopilot off. Click the chart to set a mark.' : p.mode === 'hold' ? `Holding ${deg}°` : `Making for the mark: ${(left / 1852).toFixed(2)} nm${sog > 0.3 ? `, about ${Math.max(Math.round(left / sog / 60), 1)} min` : ''}. It does not see shallows or ships: you do.`)
  }
}
