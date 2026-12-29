// The Sailing panel: wind, sails and their ropes, with a small picture of her from above. Shown only while someone is aboard.
import type { Vessel } from './sim/vessel.ts'
const NAMES = ['Main', 'Mizzen', 'Staysail', 'Genoa'], KN = 1.944, POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], COLOUR = { down: '#5d7480', shaking: '#ffc457', pulling: '#7fe08a', stalled: '#ff7d6b', pushed: '#b9e08a' }
interface Links { wind: () => { wind: number; from: number }; setWind: (w: { wind: number; from: number } | null) => void; own: () => boolean; set: () => number; setSails: (v: number) => void; lamp: () => boolean; setLamp: (v: boolean) => void; cabin: () => boolean; setCabin: (v: boolean) => void; tied: () => boolean; tie: () => void; anchor: () => void; cut: () => void; cutting: () => number }
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', to?: HTMLElement) => { const e = document.createElement(tag); if (text) e.textContent = text; to?.append(e); return e }
/** What a sail is doing, from the angle it makes to the wind: too small and it shakes, too large and the flow lets go of it. Let right out with the wind behind, it can only be pushed. */
export const doing = (up: number, bite: number, sheet: number): keyof typeof COLOUR => up < 0.03 ? 'down' : bite < 0.14 ? 'shaking' : bite < 0.6 ? 'pulling' : sheet > 0.98 ? 'pushed' : 'stalled'
export class SailPanel {
  private box = el('div'); private speed: HTMLInputElement; private from: HTMLInputElement; private speedText: HTMLElement; private fromText: HTMLElement; private weather: HTMLButtonElement; private sails: HTMLButtonElement; private haul: HTMLButtonElement; private out: HTMLButtonElement
  private trims: HTMLInputElement; private reefs: HTMLInputElement; private lamp: HTMLInputElement; private cabin: HTMLInputElement; private ropes: HTMLInputElement[] = []; private ups: HTMLInputElement[] = []; private words: HTMLElement[] = []; private lines: SVGLineElement[] = []; private arrow: SVGGElement; private now: HTMLElement; private up: HTMLButtonElement; private was = 0
  private ship: Vessel; private link: Links; private moor: HTMLButtonElement
  constructor(ship: Vessel, link: Links) {
    this.ship = ship; this.link = link; this.box.id = 'sailing'; const fold = el('button', 'Sailing', el('h1', '', this.box)); fold.type = 'button'; const b = el('div', '', this.box); b.className = 'body'; fold.setAttribute('aria-expanded', 'true'); fold.onclick = () => { fold.setAttribute('aria-expanded', `${!this.box.classList.toggle('folded')}`); fold.blur() }
    // The sails come first: up or down, and their ropes all together. Each rope button moves them a tenth of the way.
    const l = el('div', '', b); l.className = 'pair'; this.sails = el('button', 'Set the sails', l); this.sails.type = 'button'; this.sails.onclick = () => { this.hoist(); this.sails.blur() }
    const h = el('div', '', b); h.className = 'pair'; this.haul = el('button', 'Haul in  (Q)', h); this.out = el('button', 'Let out  (E)', h); for (const [k, by] of [[this.haul, -0.1], [this.out, 0.1]] as [HTMLButtonElement, number][]) { k.type = 'button'; k.onclick = () => { this.ease(by); k.blur() } }
    const slide = (name: string, max: number, by: number, on: () => void): [HTMLInputElement, HTMLElement] => { const l = el('label', '', b); el('span', name, l); const t = el('b', '', l), i = this.range(max, by, on); i.setAttribute('aria-label', name); l.append(i); return [i, t] }, blow = () => link.setWind({ wind: +this.speed.value / KN, from: +this.from.value });
    [this.speed, this.speedText] = slide('Wind', 80, 1, blow); [this.from, this.fromText] = slide('Blows from', 355, 5, blow)
    const back = el('label', '', b); el('span', '', back); this.weather = el('button', "Use the weather's wind", back); this.weather.onclick = () => { link.setWind(null); this.weather.blur() }
    const m = el('label', '', b); el('span', 'Mooring lines', m); this.moor = el('button', 'Tie up', m); this.moor.type = 'button'; this.moor.onclick = () => { link.tie(); this.moor.blur() }
    const n = el('label', '', b); el('span', 'Anchor', n); this.hook = el('button', 'Let go', n); this.hook.type = 'button'; this.hook.onclick = () => { link.anchor(); this.hook.blur() }
    ;[this.chain, this.chainText] = slide('Chain out', ship.def.tackle?.long ?? 80, 1, () => { ship.anchor.want = +this.chain.value }); this.holds = el('div', '', b); this.holds.className = 'now'
    this.knife = el('button', 'Cut the line off the propeller', b); this.knife.type = 'button'; this.knife.style.cssText = 'display:none;margin:6px 0'; this.knife.onclick = () => { link.cut(); this.knife.blur() }
    this.up = el('button', 'Put her back upright', b); this.up.style.cssText = 'display:none;margin:6px 0'; this.up.onclick = () => { ship.roll = ship.p = ship.pitch = ship.q = 0; this.up.blur() }
    const tick = (name: string, on: (v: boolean) => void) => { const l = el('label', '', b); el('span', name, l); const c = el('input', '', l); c.type = 'checkbox'; c.onchange = () => { on(c.checked); c.blur() }; return c }
    this.trims = tick('Crew trims the ropes', v => { ship.crewTrims = v }); this.reefs = tick('Crew shortens sail in strong wind', v => { ship.crewReefs = v }); this.lamp = tick('Wheelhouse light', v => link.setLamp(v)); this.cabin = tick('Cabin lights', v => link.setCabin(v))
    const head = el('div', '', b); head.className = 'row head'; for (const t of ['', 'Rope, in–out', 'Sail up', '']) el('span', t, head)
    NAMES.forEach((name, i) => {
      const r = el('div', '', b); r.className = 'row'; el('span', name, r); const rope = this.range(1, 0.01, () => { ship.crewTrims = false; ship.sheet[i] = +rope.value }), up = this.range(1, 0.01, () => { ship.crewReefs = false; ship.want[i] = +up.value }); rope.setAttribute('aria-label', `${name} rope`); up.setAttribute('aria-label', `${name}, how much is up`); r.append(rope, up); this.ropes.push(rope); this.ups.push(up); this.words.push(el('span', '', r))
    })
    // Seen from above, bow up: hull, the four sails, and the wind she feels.
    const svg = (tag: string, a: Record<string, string | number>, to: Element) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in a) e.setAttribute(k, `${a[k]}`); to.append(e); return e }
    const s = svg('svg', { viewBox: '-75 -75 150 150', width: 170, height: 170, role: 'img', 'aria-label': 'Her sails and the wind she feels, from above' }, b)
    svg('circle', { r: 70, fill: 'none', stroke: '#ffffff30' }, s); svg('path', { d: 'M0 -36C8 -24 12 -12 12 2C12 18 9 30 5 40L-5 40C-9 30 -12 18 -12 2C-12 -12 -8 -24 0 -36Z', fill: '#ffffff22', stroke: '#ffffffaa' }, s)
    for (let i = 0; i < 4; i++) this.lines.push(svg('line', { 'stroke-width': 3, 'stroke-linecap': 'round' }, s) as SVGLineElement)
    this.arrow = svg('g', {}, s) as SVGGElement; svg('path', { d: 'M0 -72V-50M-5 -57L0 -49L5 -57', fill: 'none', stroke: '#8fd0ff', 'stroke-width': 3, 'stroke-linecap': 'round' }, this.arrow)
    this.now = el('div', '', b); this.now.className = 'now'; const keys = el('div', 'A D steer   F sails up or down\nQ haul in   E let out\nW S engine   X neutral   L K lights\nT ties up or casts off   G anchor\nC cuts a fouled line   Space fishes\nH hides the menus', b); keys.className = 'now head'; document.body.append(this.box)
  }
  private hook: HTMLButtonElement; private chain: HTMLInputElement; private chainText: HTMLElement; private holds: HTMLElement; private knife: HTMLButtonElement
  /** What the anchor is doing, in words. */
  private anchored() { const a = this.ship.anchor; return a.out <= 0 ? '' : a.want < a.out - 0.05 ? `Coming up, ${a.out.toFixed(0)} m still out${a.hang.pull + a.hang.top > 9000 ? ': too hard a pull, motor up to it' : ''}` : !a.down ? 'Going down' : `${a.drag > 0.02 ? 'DRAGGING' : a.set > 0.5 ? 'Dug in' : 'On the bottom, not dug in yet'}, pulling ${Math.round(a.hang.pull / 9.81)} of about ${Math.round(a.hold / 9.81)} kg` }
  private range(max: number, by: number, on: () => void) { const i = el('input'); i.type = 'range'; i.min = '0'; i.max = `${max}`; i.step = `${by}`; i.oninput = on; i.onchange = () => i.blur(); return i }
  /** Sets the sails, or furls them. */
  hoist() { this.link.setSails(this.link.set() > 0 ? 0 : 1) }
  /** Hauls in or lets out every rope at once. */
  ease(by: number) { if (!by || !this.link.set()) return; this.ship.crewTrims = false; this.ship.sheet = this.ship.sheet.map(v => Math.min(Math.max(v + by, 0), 1)) }
  update(ms: number, aboard: boolean) {
    this.box.classList.toggle('on', aboard); if (!aboard || ms - this.was < 100) return; this.was = ms; const moor = this.link.tied() ? 'Cast off' : 'Tie up'; if (this.moor.textContent !== moor) this.moor.textContent = moor
    const b = this.ship, w = this.link.wind(), put = (i: HTMLInputElement, v: number) => { if (document.activeElement !== i) i.value = `${v}` }, set = this.link.set() > 0, deg = (Math.round(w.from) + 360) % 360
    put(this.speed, w.wind * KN); put(this.from, deg); this.speedText.textContent = `${Math.round(w.wind * KN)} kn`; this.fromText.textContent = `${POINTS[Math.round(deg / 45) % 8]} ${deg}°`; this.weather.disabled = !this.link.own(); { const w = set ? 'Furl the sails  (F)' : 'Set the sails  (F)'; if (this.sails.textContent !== w) this.sails.textContent = w } this.haul.disabled = this.out.disabled = !set; this.trims.checked = b.crewTrims; this.reefs.checked = b.crewReefs; this.lamp.checked = this.link.lamp(); this.cabin.checked = this.link.cabin()
    const a = b.anchor, word0 = a.want > 0 ? 'Raise' : a.out > 0 ? 'Coming up' : 'Let go'; if (this.hook.textContent !== word0) this.hook.textContent = word0; put(this.chain, a.want); this.chainText.textContent = `${a.out.toFixed(0)} m`; this.holds.textContent = this.anchored(); this.holds.style.display = a.out > 0 ? '' : 'none'; this.knife.style.display = b.fouled ? '' : 'none'; const cut = this.link.cutting(); this.knife.textContent = cut > 0 ? `Cutting, ${Math.ceil(cut)} s` : 'Cut the line off the propeller'; this.knife.disabled = cut > 0
    this.up.style.display = Math.abs(b.roll) > 1.9 ? '' : 'none'
    for (let i = 0; i < 4; i++) {
      put(this.ropes[i], b.sheet[i]); put(this.ups[i], b.want[i]); this.ropes[i].disabled = this.ups[i].disabled = !set; const word = set ? doing(b.up[i], b.bite[i], b.sheet[i]) : 'down'; this.words[i].textContent = word; this.words[i].style.color = COLOUR[word]
      const s = b.def.sails![i], long = Math.max((s.foot[0] - s.clew[0]) * (i === 3 ? b.up[i] : 1), 0.5) * 5, y = -s.foot[0] * 5, L = this.lines[i], a = b.swing[i]; L.setAttribute('x1', '0'); L.setAttribute('y1', `${y}`); L.setAttribute('x2', `${-Math.sin(a) * long}`); L.setAttribute('y2', `${y + Math.cos(a) * long}`); L.setAttribute('stroke', COLOUR[word]); L.style.display = word === 'down' ? 'none' : ''
    }
    this.arrow.setAttribute('transform', `rotate(${b.airFrom * 57.3})`); const course = ((90 + b.heading * 57.2958) % 360 + 360) % 360
    this.now.textContent = `Heading ${Math.round(course) % 360}°, ${(b.u * KN).toFixed(1)} knots, ${Math.abs(b.roll) > 1.9 ? 'CAPSIZED' : `leaning ${Math.abs(Math.round(b.roll * 57.3))}°`}\nWind she feels: ${(b.air * KN).toFixed(0)} knots, ${Math.abs(Math.round(b.airFrom * 57.3))}° off the ${b.airFrom >= 0 ? 'right' : 'left'} of the bow`
  }
}
