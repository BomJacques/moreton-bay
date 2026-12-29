// Everything that changes slowly in the bay, from one place and one moment: tide, current, waves, stirred silt. No graphics. Runs in the page and in a worker alike.
import { Tide, Currents, type Moment, type Parts } from './tide.ts'
import { WaveField, shelter, type Local } from './wavefield.ts'
import type { Weather } from './weather.ts'
import type { Sea } from './spectrum.ts'
export class Bay {
  tide: Tide; currents: Currents; field: WaveField
  constructor(raw: Uint16Array, parts: Parts, flow: Int16Array) { this.tide = new Tide(parts); this.currents = new Currents(flow); this.field = new WaveField(raw) }
  map(w: Weather, ms: number) { const m = this.tide.moment(ms); return this.field.map(w, this.currents.level(0, 0, m), (x, z) => this.currents.flow(x, z, m)) }
  local(w: Weather, m: Moment, x: number, z: number, depth?: number): Local { return this.field.local(w, this.currents.level(x, z, m), x, z, this.currents.flow(x, z, m), depth) }
  /** The waves at one place, ready for the wave patches. */
  sea(w: Weather, l: Local): Sea { return { name: w.name, wind: Math.max(w.wind * shelter(l.lee), 1), from: w.from, fetch: 15000, depth: 12, swell: { height: l.swell, period: w.swell.period, from: l.swellFrom }, lobes: l.lobes, chop: { height: Math.max(l.chop, 0.004), period: l.period } } }
}
