// The game's screen. While sailing it shows only dials, a small chart, the time and weather, and the keys that do something at this moment. Tab opens a drawer with everything aboard; Esc opens the menu with places, weather, picture and all the keys; H hides the lot.
import './gui.css'
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', to?: Element) => { const e = document.createElement(tag); if (text) e.textContent = text; to?.append(e); return e }
export type Tab = 'Sails' | 'Anchor' | 'Tinny' | 'Fishing' | 'Chart' | 'Lights'
/** One thing that can be done now: its keys, what it does, and what a click does. No click: the keys are held down, so it is only shown. */
export type Key = [keys: string, words: string, go?: () => void]
const KEYS: Key[] = [['W S', 'Engine ahead, astern'], ['X', 'Neutral'], ['A D', 'Steer'], ['V', 'Wheel to the middle'], ['F', 'Sails up or down'], ['Q E', 'Ropes in, out'], ['P', 'Autopilot holds the course'], ['G', 'Anchor down or up'], ['R', 'Let chain out; with Shift, in'], ['T', 'Tie up, cast off'], ['J', 'Tinny: get in, climb back'], ['U', 'Hoist the tinny'], ['Space', 'Fishing rod, cast, reel'], ['B', 'Go below, and back'], ['N', 'Walk on deck, and back'], ['O', 'Open a door or locker'], ['L K', 'Wheelhouse, cabin lights'], ['C', 'Cut a fouled line'], ['Tab', 'Sails, anchor, tinny, chart'], ['H', 'Hide everything'], ['Esc', 'This menu']]
const caps = (keys: string, to: Element) => { for (const k of keys.split(' ').filter(Boolean)) el('kbd', k, to) }
export class Gui {
  hud = el('div'); drawer = el('div'); menu = el('div'); sheets = {} as Record<Tab, HTMLElement>; /** Where the menu's rows go, and its own part for the wind. */ world: HTMLElement; wind: HTMLElement; /** Above whichever sheet is open: what is broken. */ hurt = el('div')
  private time: HTMLElement; private sky: HTMLElement; private tide: HTMLElement; private keys = el('div'); private toast = el('div'); private tabs = {} as Record<Tab, HTMLButtonElement>; private shown: Tab = 'Sails'; private was = 0; private listed = ''; private now: Key[] = []; private said = ''; private tip = ''; private aboard = false; mini: HTMLCanvasElement
  constructor(private link: { time: () => number; words: () => { sky: string; tide: string }; keys: () => Key[]; tip: () => string }, panel: HTMLElement) {
    this.hud.id = 'hud'; this.drawer.id = 'drawer'; this.menu.id = 'menu'; this.drawer.hidden = this.menu.hidden = true
    const s = el('div', '', this.hud); s.className = 'status plain'; this.time = el('b', '', s); this.sky = el('div', '', s); this.tide = el('div', '', s); const coming = document.querySelector('#coming'); if (coming) s.append(coming)
    this.toast.id = 'toast'; this.toast.setAttribute('role', 'status'); this.hud.append(this.toast); const m = el('button', '', this.hud); m.type = 'button'; m.className = 'open plain'; caps('Esc', m); m.append('Menu'); m.onclick = () => { this.toggleMenu(); m.blur() }
    this.keys.className = 'keys plain'; this.hud.append(this.keys); const chart = el('button', '', this.hud); chart.type = 'button'; chart.id = 'mini'; chart.setAttribute('aria-label', 'Open the chart'); this.mini = el('canvas', '', chart); this.mini.width = 224; this.mini.height = 168; chart.onclick = () => { this.open(this.drawer.hidden || this.shown !== 'Chart' ? 'Chart' : null); chart.blur() }
    const t = el('div', '', this.drawer); t.className = 'tabs'; t.setAttribute('role', 'tablist'); this.hurt.className = 'sheet'; this.drawer.append(this.hurt)
    for (const name of ['Sails', 'Anchor', 'Tinny', 'Fishing', 'Chart', 'Lights'] as Tab[]) { const b = this.tabs[name] = el('button', name, t); b.type = 'button'; b.setAttribute('role', 'tab'); b.onclick = () => { this.open(name); b.blur() }; const q = this.sheets[name] = el('div', '', this.drawer); q.className = 'sheet'; q.setAttribute('role', 'tabpanel'); q.setAttribute('aria-label', name) }
    const c = el('div', '', this.menu); c.className = 'card'; const top = el('div', '', c); top.className = 'top'; el('b', 'Moreton Bay', top); const back = el('button', 'Back to the bay', top); back.type = 'button'; back.className = 'act'; back.onclick = () => { this.toggleMenu(); back.blur() }
    const two = el('div', '', c); two.className = 'two'; this.world = el('div', '', two); el('h2', 'Where, when and weather', this.world); this.world.append(panel); const right = el('div', '', two); this.wind = el('div', '', right); el('h2', 'Keys', right); const k = el('div', '', right); k.className = 'keycols'; for (const [keys, words] of KEYS) { const r = el('div', '', k); caps(keys, el('span', '', r)); el('span', words, r) }
    this.menu.onclick = e => { if (e.target === this.menu) this.toggleMenu() }; document.body.append(this.hud, this.drawer, this.menu); this.open('Sails'); this.open(null)
    // Everything keeps its size against the picture, on a small window or a large one.
    const fit = () => { const k = `${Math.min(Math.max(Math.min(innerWidth / 1600, innerHeight / 900), 0.62), 1.6).toFixed(3)}`; for (const e of [...this.hud.children, this.drawer, this.menu.firstElementChild!] as HTMLElement[]) e.style.zoom = k; this.drawer.style.setProperty('--k', k) }; addEventListener('resize', fit); queueMicrotask(fit); fit(); this.refit = fit
    addEventListener('keydown', e => {
      if (e.code === 'Tab' && !e.altKey && !e.ctrlKey && this.menu.hidden && (e.target === document.body || !(e.target instanceof HTMLElement))) { e.preventDefault(); if (!e.repeat && this.aboard) { document.body.classList.remove('clean'); this.open(this.drawer.hidden ? this.shown : null) } }
      if (e.code === 'Escape' && !e.repeat) { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); if (!this.drawer.hidden) this.open(null); else this.toggleMenu() }
    })
  }
  private refit: () => void
  /** Puts a part of the screen on it, at the right size. */
  add(e: HTMLElement) { this.hud.append(e); this.refit() }
  open(tab: Tab | null) { this.drawer.hidden = !tab; document.body.classList.toggle('drawn', !!tab); if (!tab) return; this.shown = tab; for (const k in this.tabs) { this.sheets[k as Tab].hidden = k !== tab; this.tabs[k as Tab].setAttribute('aria-selected', `${k === tab}`) } }
  toggleMenu() { this.menu.hidden = !this.menu.hidden; document.body.classList.toggle('menued', !this.menu.hidden); if (!this.menu.hidden) this.open(null) }
  /** Whether a sheet can be seen, so that it is worth keeping up to date. */ seen(tab: Tab) { return !this.drawer.hidden && this.shown === tab }
  say(words: string) { this.said = words; this.toast.textContent = words || this.tip }
  update(ms: number, aboard: boolean, chart: boolean) {
    if (ms - this.was < 200) return; this.was = ms; if (aboard !== this.aboard) { this.aboard = aboard; if (!aboard) this.open(null) } (this.mini.parentElement as HTMLElement).hidden = !chart || this.seen('Chart')
    const h = this.link.time(), m = Math.floor(h * 60), w = this.link.words(), put = (e: HTMLElement, t: string) => { if (e.textContent !== t) e.textContent = t }; put(this.time, `${(Math.floor(m / 60) + 11) % 12 + 1}:${`${m % 60}`.padStart(2, '0')} ${m < 720 ? 'am' : 'pm'}`); put(this.sky, w.sky); put(this.tide, w.tide)
    const tip = this.link.tip(); if (tip !== this.tip) { this.tip = tip; this.say(this.said) }
    this.now = this.link.keys(); const list = this.now.map(k => k[0] + k[1]).join('|'); if (list !== this.listed) { this.listed = list; this.keys.replaceChildren(...this.now.map(([keys, words, go], i) => { const b = el('button'); b.type = 'button'; caps(keys, b); b.append(words); if (!keys) b.className = 'bare'; if (go) b.onclick = () => { this.now[i]?.[2]?.(); b.blur() }; else { b.disabled = true; b.style.cursor = 'default' } return b })) }
  }
}
