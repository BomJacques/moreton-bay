// The speedo: a dial of her speed through the water, with her speed over the ground under it. The tide makes the two differ.
import type { Vessel } from './sim/vessel.ts'
const KN = 1.944, TOP = 14, turn = (kn: number) => -130 + 260 * Math.min(Math.max(kn, 0), TOP) / TOP
export class Speedo {
  private box = document.createElement('div'); private needle: SVGElement; private big: SVGElement; private small: SVGElement; private was = 0; private shown = 0
  private ship: Vessel; private flow: () => [number, number]
  constructor(ship: Vessel, flow: () => [number, number]) {
    this.ship = ship; this.flow = flow; this.box.id = 'speedo'
    const svg = (tag: string, a: Record<string, string | number>, to: Element, text = '') => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in a) e.setAttribute(k, `${a[k]}`); if (text) e.textContent = text; to.append(e); return e }
    const s = svg('svg', { viewBox: '-80 -80 160 160', width: 160, height: 160, role: 'img', 'aria-label': 'Speed in knots' }, this.box); svg('circle', { r: 78, fill: '#0c1a22d9', stroke: '#ffffff40' }, s)
    for (let k = 0; k <= TOP; k++) { const a = (turn(k) - 90) * Math.PI / 180, c = Math.cos(a), d = Math.sin(a), long = k % 2 ? 66 : 62; svg('line', { x1: c * long, y1: d * long, x2: c * 71, y2: d * 71, stroke: '#ffffffb0', 'stroke-width': k % 2 ? 1 : 2 }, s); if (k % 2 === 0) svg('text', { x: c * 51, y: d * 51 + 4, 'text-anchor': 'middle', 'font-size': 12, fill: '#c5d6de' }, s, `${k}`) }
    this.needle = svg('path', { d: 'M-2.5 8L0 -60L2.5 8Z', fill: '#ff7d6b' }, s); svg('circle', { r: 5, fill: '#ff7d6b' }, s)
    this.big = svg('text', { y: 35, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 600, fill: '#fff' }, s); svg('text', { y: 47, 'text-anchor': 'middle', 'font-size': 9, fill: '#c5d6de' }, s, 'knots'); this.small = svg('text', { y: 64, 'text-anchor': 'middle', 'font-size': 10, fill: '#c5d6de' }, s)
    document.body.append(this.box)
  }
  update(ms: number, aboard: boolean) {
    this.box.classList.toggle('on', aboard); if (!aboard || ms - this.was < 100) return; this.was = ms
    const b = this.ship, [fx, fz] = this.flow(), kn = (b.u - fx * Math.cos(b.heading) - fz * Math.sin(b.heading)) * KN; this.shown += (kn - this.shown) * 0.3
    this.needle.setAttribute('transform', `rotate(${turn(Math.abs(this.shown)).toFixed(1)})`); this.big.textContent = `${Math.abs(this.shown).toFixed(1)}${this.shown < -0.1 ? ' astern' : ''}`; this.small.textContent = `ground ${(Math.hypot(b.u, b.v) * KN).toFixed(1)}`
  }
}
