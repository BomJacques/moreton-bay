// The update button. Only in the Windows program; in a browser it stays hidden. The program does the fetching and checking (electron/update.cjs); this only asks and shows.
interface Report { step: 'idle' | 'looking' | 'latest' | 'found' | 'whole' | 'fetching' | 'ready' | 'failed'; running: string; version?: string; size: number; done: number; now?: number; error: string }
const ask = async (what: string): Promise<Report> => { const r = await fetch(`bay://app/update/${what}`, { method: what === 'state' ? 'GET' : 'POST' }); if (!r.ok) throw new Error('no updates'); return r.json() as Promise<Report> }
import { barIn } from './loading.ts'
export function startUpdates(box: HTMLElement, text: HTMLElement, button: HTMLButtonElement) {
  if (location.protocol !== 'bay:') return
  const mb = (n: number) => `${Math.max(n / 1e6, 0.1).toFixed(1)} MB`
  let fails = 0
  const show = (r: Report) => {
    if (r.step === 'failed') fails++; box.hidden = false; busy(r); const set = (t: string, b: string, next: string | null) => { text.textContent = t; button.textContent = b; button.disabled = next === null; button.onclick = next ? () => { button.blur(); void go(next) } : null }
    if (r.step === 'looking') set('Looking…', 'Check for updates', null); else if (r.step === 'latest') set(`${r.running} is the latest`, 'Check again', 'check'); else if (r.step === 'found') set(`Version ${r.version}`, r.size ? `Update (${mb(r.size)})` : 'Update', 'fetch'); else if (r.step === 'whole') set(`Version ${r.version} needs a full download`, 'Open page', 'page')
    else if (r.step === 'fetching') set(`Fetching ${Math.min(Math.round((r.done + (r.now ?? 0)) / Math.max(r.size, 1) * 100), 100)}%`, 'Update', null); else if (r.step === 'ready') set(`Version ${r.version} is ready`, 'Restart', 'restart'); else if (r.step === 'failed') set(/net::|fetch|timeout|abort/i.test(r.error) ? 'No answer from GitHub' : r.error, fails > 1 ? 'Open page' : 'Try again', fails > 1 ? 'page' : 'check'); else set(`Version ${r.running}`, 'Check for updates', 'check')
  }
  const busy = (r: Report) => barIn(box, r.step === 'looking' ? null : r.step === 'fetching' ? (r.done + (r.now ?? 0)) / Math.max(r.size, 1) : undefined)
  const go = async (what: string) => {
    try {
      if (what === 'check') show({ step: 'looking', running: '', size: 0, done: 0, error: '' }); let r = await ask(what); if (what === 'page' || what === 'restart') return
      show(r); while (r.step === 'fetching') { await new Promise(f => setTimeout(f, 250)); show(r = await ask('state')) }
    } catch { show({ step: 'failed', running: '', size: 0, done: 0, error: 'Something went wrong' }) }
  }
  void ask('state').then(show, () => {}); const drawing = setInterval(() => { if (/[1-9]\d* fps/.test(document.querySelector('#stats')?.textContent ?? '')) { clearInterval(drawing); void ask('good').catch(() => {}) } }, 2000)        // the bay is up and drawing, so this version starts properly
}
