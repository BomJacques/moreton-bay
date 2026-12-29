// Slow work off the main thread: wave map, stirred mud, new waves for the patches.
import { Bay } from './sim/bay.ts'
import { makeSeeds } from './sim/seeds.ts'
import { stir } from './sim/silt.ts'
import { SIZE } from './sim/terrain.ts'
let bay: Bay, raw: Uint16Array, mud: Uint8Array, mn = 0, hung: Float32Array | undefined, was = 0, name = ''
onmessage = (e: MessageEvent) => {
  const m = e.data, post = postMessage as (d: unknown, t: Transferable[]) => void
  if (m.start) { raw = m.raw; mud = m.mud; mn = m.mn; bay = new Bay(raw, m.parts, m.flow) }
  else if (m.map) {
    const map = bay.map(m.weather, m.ms), k = bay.tide.moment(m.ms), gap = (m.ms - was) / 1000, on = gap > 0 && gap < 3600 && name === m.weather.name; was = m.ms; name = m.weather.name
    hung = stir(raw, map, bay.currents.level(0, 0, k), (x, z) => mud[Math.floor((z / SIZE + 0.5) * mn) * mn + Math.floor((x / SIZE + 0.5) * mn)] / 255, (x, z) => bay.currents.flow(x, z, k), on ? hung : undefined, gap)
    post({ id: m.id, map, silt: hung.slice() }, [map.buffer])
  } else { const s = makeSeeds(m.sea, m.bands, m.n); post({ id: m.id, seeds: s }, [s.seeds.buffer, s.lost.buffer, s.strong.buffer]) }
}
