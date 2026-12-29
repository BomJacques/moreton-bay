// The speedo: a dial of her speed through the water, with her speed over the ground under it. The tide makes the two differ. Beside it, where the engine lever is set, and a steering compass: the card stays with the world and turns behind the mark, as a real one does. Bearings are from true north, like the rest of the program.
import type { Vessel } from './sim/vessel.ts'
const KN = 1.944, TOP = 14, turn = (kn: number) => -130 + 260 * Math.min(Math.max(kn, 0), TOP) / TOP
export class Speedo {
  private box = document.createElement('div'); private needle: SVGElement; private big: SVGElement; private small: SVGElement; private card: SVGElement; private bearing: SVGElement; private lever: SVGElement; private fill: SVGElement; private gear: SVGElement; private much: SVGElement; private was = 0; private shown = 0
  private ship: Vessel; private flow: () => [number, number]
  constructor(ship: Vessel, flow: () => [number, number]) {
    this.ship = ship; this.flow = flow; this.box.id = 'speedo'
    const svg = (tag: string, a: Record<string, string | number>, to: Element, text = '') => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in a) e.setAttribute(k, `${a[k]}`); if (text) e.textContent = text; to.append(e); return e }
    const s = svg('svg', { viewBox: '-80 -80 160 160', width: 160, height: 160, role: 'img', 'aria-label': 'Speed in knots' }, this.box); svg('circle', { r: 78, fill: '#0c1a22d9', stroke: '#ffffff40' }, s)
    for (let k = 0; k <= TOP; k++) { const a = (turn(k) - 90) * Math.PI / 180, c = Math.cos(a), d = Math.sin(a), long = k % 2 ? 66 : 62; svg('line', { x1: c * long, y1: d * long, x2: c * 71, y2: d * 71, stroke: '#ffffffb0', 'stroke-width': k % 2 ? 1 : 2 }, s); if (k % 2 === 0) svg('text', { x: c * 51, y: d * 51 + 4, 'text-anchor': 'middle', 'font-size': 12, fill: '#c5d6de' }, s, `${k}`) }
    this.needle = svg('path', { d: 'M-2.5 8L0 -60L2.5 8Z', fill: '#ff7d6b' }, s); svg('circle', { r: 5, fill: '#ff7d6b' }, s)
    this.big = svg('text', { y: 35, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 600, fill: '#fff' }, s); svg('text', { y: 47, 'text-anchor': 'middle', 'font-size': 9, fill: '#c5d6de' }, s, 'knots'); this.small = svg('text', { y: 64, 'text-anchor': 'middle', 'font-size': 10, fill: '#c5d6de' }, s)
    const e = svg('svg', { viewBox: '-32 -80 64 160', width: 64, height: 160, role: 'img', 'aria-label': 'Throttle' }, this.box); svg('rect', { x: -31, y: -78, width: 62, height: 156, rx: 10, fill: '#0c1a22d9', stroke: '#ffffff40' }, e)
    svg('rect', { x: -4, y: -56, width: 8, height: 84, rx: 4, fill: '#ffffff26' }, e); this.fill = svg('rect', { x: -4, y: -14, width: 8, height: 0, fill: '#7fd0a0' }, e); for (let k = -4; k <= 4; k++) for (const d of [-1, 1]) svg('line', { x1: d * 8, x2: d * (k % 4 ? 12 : 16), y1: -14 - k * 10.5, y2: -14 - k * 10.5, stroke: '#ffffffb0', 'stroke-width': k % 4 ? 1 : 2 }, e)
    svg('text', { y: -63, 'text-anchor': 'middle', 'font-size': 9, fill: '#c5d6de' }, e, 'ahead'); svg('text', { y: 40, 'text-anchor': 'middle', 'font-size': 9, fill: '#c5d6de' }, e, 'astern'); this.lever = svg('rect', { x: -14, y: -18, width: 28, height: 8, rx: 3, fill: '#fff' }, e)
    this.much = svg('text', { y: 59, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 600, fill: '#fff' }, e); this.gear = svg('text', { y: 71, 'text-anchor': 'middle', 'font-size': 9, fill: '#c5d6de' }, e)
    const o = svg('svg', { viewBox: '-80 -80 160 160', width: 160, height: 160, role: 'img', 'aria-label': 'Compass' }, this.box); svg('circle', { r: 78, fill: '#0c1a22d9', stroke: '#ffffff40' }, o); this.card = svg('g', {}, o)
    for (let a = 0; a < 360; a += 10) { const g = svg('g', { transform: `rotate(${a})` }, this.card), big = a % 30 === 0; svg('line', { y1: -70, y2: big ? -61 : -65, stroke: '#ffffffb0', 'stroke-width': big ? 2 : 1 }, g); if (big) svg('text', { y: a % 90 ? -48 : -45, 'text-anchor': 'middle', 'font-size': a % 90 ? 11 : 17, 'font-weight': a % 90 ? 400 : 600, fill: a ? a % 90 ? '#c5d6de' : '#fff' : '#ff7d6b' }, g, a % 90 ? `${a}` : 'NESW'[a / 90]) }
    svg('path', { d: 'M0 -62L-6 -78L6 -78Z', fill: '#ff7d6b' }, o); this.bearing = svg('text', { y: 7, 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 600, fill: '#fff' }, o); svg('text', { y: 20, 'text-anchor': 'middle', 'font-size': 9, fill: '#c5d6de' }, o, 'true')
    document.body.append(this.box)
  }
  update(ms: number, aboard: boolean) {
    this.box.classList.toggle('on', aboard); if (!aboard || ms - this.was < 100) return; this.was = ms
    const b = this.ship, [fx, fz] = this.flow(), kn = (b.u - fx * Math.cos(b.heading) - fz * Math.sin(b.heading)) * KN; this.shown += (kn - this.shown) * 0.3
    const deg = ((b.heading * 180 / Math.PI + 90) % 360 + 360) % 360; this.card.setAttribute('transform', `rotate(${(-deg).toFixed(1)})`); this.bearing.textContent = `${`${Math.round(deg) % 360}`.padStart(3, '0')}°`
    const t = Math.abs(b.throttle) < 0.01 ? 0 : b.throttle, y = -14 - t * 42, c = t < 0 ? '#ffb066' : '#7fd0a0'; this.lever.setAttribute('y', `${(y - 4).toFixed(1)}`); this.lever.setAttribute('fill', t ? c : '#fff'); this.fill.setAttribute('fill', c); this.fill.setAttribute('y', `${Math.min(y, -14).toFixed(1)}`); this.fill.setAttribute('height', `${Math.abs(t * 42).toFixed(1)}`); this.much.textContent = t ? `${Math.round(Math.abs(t) * 100)}%` : 'N'; this.gear.textContent = t > 0 ? 'ahead' : t < 0 ? 'astern' : 'neutral'
    this.needle.setAttribute('transform', `rotate(${turn(Math.abs(this.shown)).toFixed(1)})`); this.big.textContent = `${Math.abs(this.shown).toFixed(1)}${this.shown < -0.1 ? ' astern' : ''}`; this.small.textContent = `ground ${(Math.hypot(b.u, b.v) * KN).toFixed(1)}`
  }
}
