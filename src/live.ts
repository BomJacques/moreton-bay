// The bay's real weather, hour by hour: yesterday, today and the week ahead, from Open-Meteo (CC BY 4.0). A weather model's best estimate, not readings from an instrument in the bay.
import { stormAt, type Day, type Storm } from './sim/weather.ts'
import { toWorld } from './sim/geo.ts'
export const PLACE = [-27.2, 153.25], OFFSHORE = [-27.1, 153.6]
const HOUR = 3.6e6, TEN = 10 * HOUR, clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b)
type Rows = Record<string, (number | null)[]>
/** Where the forecast is asked about storms: a net of places about 37 km apart over the bay and 100 km round it, so that one coming can be seen from far off. */
export const NET: [number, number][] = Array.from({ length: 42 }, (_, i) => [+(-28.2 + Math.floor(i / 6) / 3).toFixed(3), +(152.1 + (i % 6) * 0.38).toFixed(3)])
export interface Net { time: string[]; at: Rows[] }
/** The thunderstorms of one day, from the forecast's net: wherever an hour is marked as thunder, the wettest places first and none within 45 km of another, a storm stands for about that hour and moves with the forecast's wind 3 km up. That there are storms, how wet they are and which way they go is the forecast's. Just where within its square each stands, its shape and its height are made up; no radar or lightning detector is read. */
export function stormsFrom(net: Net, date: string): Storm[] {
  const first = net.time.indexOf(date + 'T00:00'), out: Storm[] = []; if (first < 0) return out
  for (let h = -1; h <= 25; h++) {
    const i = first + h, taken: [number, number][] = []; if (i < 0 || i >= net.time.length) continue
    const v = (r: Rows, k: string, none: number) => { const q = r[k]?.[i]; return typeof q === 'number' && Number.isFinite(q) ? q : none }
    const found = net.at.map((r, n) => ({ r, n, wet: v(r, 'precipitation', 0) })).filter(f => v(f.r, 'weather_code', 0) >= 95).sort((a, b) => b.wet - a.wet || a.n - b.n)
    for (const f of found) {
      const p = toWorld(NET[f.n][1], NET[f.n][0]); if (taken.length >= 6 || taken.some(t => Math.hypot(t[0] - p.x, t[1] - p.z) < 45000)) continue; taken.push([p.x, p.z])
      const seed = (Date.parse(date) / HOUR + h) % 1e5 * 42 + f.n, rnd = (k: number) => { const s = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s) }, cape = clamp(v(f.r, 'cape', 800), 0, 3000)
      out.push({ passes: h - 0.35 + 0.5 * rnd(1), x: p.x + (rnd(2) - 0.5) * 22000, z: p.z + (rnd(3) - 0.5) * 22000, to: (v(f.r, 'wind_direction_700hPa', 250) + 180) % 360, speed: clamp(v(f.r, 'wind_speed_700hPa', 9), 3, 18), radius: 4800 + Math.min(f.wet, 8) * 350 + rnd(4) * 900, top: 9500 + cape * 1.7, rain: clamp(f.wet * 6, 12, 70), blast: 4, seed: 1 + seed % 97, towers: 1 + Math.floor(rnd(5) * 2.99), anvil: 0.3 + rnd(6) * 0.8, lean: 0.2 + rnd(7) * 0.4, life: 0.4 })
    }
  } return out
}
/** Day of the calendar in Queensland, as 2026-12-28. */
export const dateOf = (ms: number) => new Date(ms + TEN).toISOString().slice(0, 10)
/** One hour of forecast as the numbers the sky and sea are made from. Wind, direction, cloud share and rain are the service's. Rain brings at least some cloud to fall from. Gust strength, cloud base and top, and shower peaks are worked out from its figures with rules of thumb (estimated). */
export function hourFrom(h: number, w: Rows, i: number): Day['hours'][number] {
  const at = (k: string, none = 0) => { const v = w[k]?.[i]; return typeof v === 'number' && Number.isFinite(v) ? v : none }, wind = at('wind_speed_10m', 3), low = at('cloud_cover_low') / 100, mid = at('cloud_cover_mid') / 100, high = at('cloud_cover_high') / 100, rain = at('precipitation'), storm = at('weather_code') >= 95
  const base = clamp(125 * (at('temperature_2m', 24) - at('dew_point_2m', 18)), 350, 2200)        // where rising air turns to cloud: about 125 m for each degree between the air and its dew point
  return [h, clamp(wind, 0.3, 45), at('wind_direction_10m'), clamp((at('wind_gusts_10m', wind * 1.6) / Math.max(wind, 1) - 1) / 2.5, 0.2, 0.5), clamp(Math.max(1 - (1 - low) * (1 - mid * 0.5), rain > 0.05 ? 0.4 : 0), 0.02, 0.97), base, base + 600 + 700 * low + (storm ? 3000 : rain > 0.1 ? 1600 : 0), clamp(Math.max(high, mid * 0.6), 0, 1), rain > 0.05 ? clamp(rain * 4, 0.5, 45) : 0]
}
/** Sight in metres as thickness of haze, 1 for clear air. */
export const hazeFrom = (sight: number) => clamp(28000 / Math.max(sight, 1000), 1, 3)
export class Live {
  private w: Rows & { time: string[] }; private s: (Rows & { time: string[] }) | null; private days = new Map<string, Day>()
  /** When it was fetched. */ at = Date.now()
  private net: Net | null
  constructor(w: Rows & { time: string[] }, s: (Rows & { time: string[] }) | null, net: Net | null = null) { this.w = w; this.s = s; this.net = net }
  /** Asks up to three times: one lost answer is common, and while the program starts up it can be too busy to take the first in time. */
  static async load(tries = 3): Promise<Live> {
    for (let k = 1; ; k++) try { return await Live.once() } catch (e) { if (k >= tries) throw e; await new Promise(r => setTimeout(r, 1500 * k)) }
  }
  private static async once(): Promise<Live> {
    const ask = async (host: string, [lat, lon]: number[], hourly: string) => { const r = await fetch(`https://${host}?latitude=${lat}&longitude=${lon}&hourly=${hourly}&wind_speed_unit=ms&past_days=1&forecast_days=7&timezone=Australia%2FBrisbane`, { signal: AbortSignal.timeout(20000), referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error(`weather service answered ${r.status}`); return await r.json() }
    const askNet = async (): Promise<Net | null> => { const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${NET.map(p => p[0]).join()}&longitude=${NET.map(p => p[1]).join()}&hourly=precipitation,weather_code,cape,wind_speed_700hPa,wind_direction_700hPa&wind_speed_unit=ms&past_days=1&forecast_days=3&timezone=Australia%2FBrisbane`, { signal: AbortSignal.timeout(20000), referrerPolicy: 'no-referrer' }); if (!r.ok) return null; const all = await r.json(); return Array.isArray(all) && all.length === NET.length && Array.isArray(all[0]?.hourly?.time) ? { time: all[0].hourly.time, at: all.map((q: { hourly: Rows }) => q.hourly) } : null }
    const [a, b, c] = await Promise.all([ask('api.open-meteo.com/v1/forecast', PLACE, 'temperature_2m,dew_point_2m,precipitation,weather_code,cloud_cover_low,cloud_cover_mid,cloud_cover_high,visibility,wind_speed_10m,wind_direction_10m,wind_gusts_10m'), ask('marine-api.open-meteo.com/v1/marine', OFFSHORE, 'swell_wave_height,swell_wave_period,swell_wave_direction').catch(() => null), askNet().catch(() => null)]), w = a?.hourly, s = b?.hourly ?? null
    if (!Array.isArray(w?.time) || w.time.length < 25) throw new Error('no weather in the answer'); return new Live(w, s, c)
  }
  /** Whether the forecast reaches this moment. */
  covers(ms: number) { return this.w.time.includes(dateOf(ms) + 'T00:00') }
  /** The day this moment falls in. Before or after the forecast, its nearest day. */
  day(ms: number): Day {
    let date = dateOf(ms); const first = this.w.time[0].slice(0, 10), last = this.w.time[this.w.time.length - 1].slice(0, 10); date = date < first ? first : date > last ? last : date
    const had = this.days.get(date); if (had) return had; const i = this.w.time.indexOf(date + 'T00:00'), mean = (r: Rows, from: number, k: string, none: number) => { const v = (r[k] ?? []).slice(from, from + 24).filter((x): x is number => typeof x === 'number'); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : none }
    const hours = Array.from({ length: 25 }, (_, h) => hourFrom(h, this.w, Math.min(i + h, this.w.time.length - 1))), j = this.s ? this.s.time.indexOf(date + 'T00:00') : -1, s = this.s, noon = j >= 0 ? s!.swell_wave_direction?.[j + 12] : null
    const storms = this.net ? stormsFrom(this.net, date) : []; for (const q of hours) if (storms.some(k => { const t = stormAt(k, q[0]); return t.strength > 0.3 && Math.hypot(t.x, t.z) < k.radius * 2 })) q[8] *= 0.35        // the storm itself brings most of that hour's rain
    const d: Day = { name: `Live ${date}`, patch: 330, haze: hazeFrom(mean(this.w, i, 'visibility', 24000)), storms, hours, swell: { height: j >= 0 ? mean(s!, j, 'swell_wave_height', 1) : 1, period: j >= 0 ? mean(s!, j, 'swell_wave_period', 9) : 9, from: typeof noon === 'number' ? noon : 80 } }
    this.days.set(date, d); return d
  }
}
