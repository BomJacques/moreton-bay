// The loading scene. Two kinds of wait: starting up, behind a cover, where the ketch sails from left to right and her place shows how much of the real work is done; and short ones while under way, with a thin strip along the top.
// The page cannot redraw while it is busy, but movement by CSS transforms goes on by itself: so she and the sea never stand still, and a part that cannot be counted glides towards its end in the time it took last time on this computer.
const $ = (s: string) => document.querySelector(s) as HTMLElement
/** Waits until what was just changed on the page has been shown. A page nobody looks at draws nothing, so there it does not wait. */
export const shown = () => new Promise<void>(f => { const t = setTimeout(f, 120); if (!document.hidden) requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(t); f() })) })
const KEY = 'bay-waits'
export class Loading {
  private cover = $('#loading'); private bar = $('#loading .fill'); private boat = $('#loading .sail'); private words = $('#loading .words'); private at = 0; private began = performance.now(); private name = ''; private first = performance.now(); private took: Record<string, number> = {}; private last: Record<string, number> = {}
  /** parts: name and share of the whole, about how long each takes. */
  constructor(private parts: [string, number][]) { try { this.last = JSON.parse(localStorage.getItem(KEY) ?? '{}') } catch { /* first time */ } const sum = this.shares.reduce((s, v) => s + v, 0); this.whole = sum || 1; if (!this.last.all) $('#loading .first').hidden = false }
  private whole = 1
  /** Shares by last time's clock once there is one: then the bar moves evenly. */
  private get shares() { return this.parts.map(([n, s]) => this.last.all ? Math.max(this.last[n] ?? 0, this.last.all * 0.01) : s) }
  private edge(name: string, k: number) { const i = this.parts.findIndex(p => p[0] === name), s = this.shares; return (s.slice(0, i).reduce((a, b) => a + b, 0) + s[i] * k) / this.whole }
  private to(x: number, ms: number) { this.at = Math.max(this.at, Math.min(x, 1)); this.bar.style.transition = `transform ${Math.round(ms)}ms linear`; this.bar.style.transform = `scaleX(${this.at})`; this.boat.style.transition = this.bar.style.transition; this.boat.style.transform = `translateX(calc(${this.at} * (100% - min(250px, 46vw))))`; this.cover.setAttribute('aria-valuenow', `${Math.round(this.at * 100)}`) }
  private close() { if (this.name) this.took[this.name] = Math.round(performance.now() - this.began) }
  /** Begins a part. Not counted: it glides. Counted: count() moves it. */
  async part(name: string, counted = false) { this.close(); this.name = name; this.began = performance.now(); this.words.textContent = name; this.to(this.edge(name, 0), 80); await shown(); if (!counted) this.to(this.edge(name, 0.95), this.last[name] ?? 1500) }
  count(done: number, of: number) { this.to(this.edge(this.name, done / Math.max(of, 1)), 200) }
  /** All ready: remembers how long each part took, and lifts the cover. */
  async done() { this.close(); this.took.all = Math.round(performance.now() - this.first); try { localStorage.setItem(KEY, JSON.stringify(this.took)) } catch { /* not remembered */ } this.to(1, 100); await shown(); this.cover.classList.add('gone'); setTimeout(() => this.cover.remove(), 700); return this.took }
  fail(why: string) { this.words.textContent = why; this.cover.classList.add('failed') }
}
/** Work that holds the page up for a moment: shows the strip first, then does it. A newer one takes the place of one not begun. */
let turn = 0
export async function moment(words: string, work: () => void) { const mine = ++turn, s = $('#strip'); s.querySelector('span')!.textContent = words; s.hidden = false; await shown(); if (mine !== turn) return; try { work() } finally { await shown(); await shown(); if (mine === turn) s.hidden = true } }
/** A bar inside a box of the page: k from 0 to 1, or null for as long as it takes. */
export function barIn(box: HTMLElement, k: number | null | undefined) { let b = box.querySelector(':scope > .bar') as HTMLElement | null; if (k === undefined) { b?.remove(); return } if (!b) { b = document.createElement('div'); b.className = 'bar'; b.setAttribute('role', 'progressbar'); b.append(document.createElement('i')); box.append(b) } b.classList.toggle('open', k === null); (b.firstChild as HTMLElement).style.transform = k === null ? '' : `scaleX(${Math.min(Math.max(k, 0), 1)})` }
