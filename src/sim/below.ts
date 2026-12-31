// Walking about inside her. Places are metres from the stern (s), across (z, starboard positive) and up from the water. Clearances were read off the rooms in render/rooms.ts.
import { cabinHalf } from './ketch.ts'
import { SIZE } from './sizes.ts'
import { EDITS } from '../render/edits.ts'
export interface Room { name: string; s0: number; s1: number; z0: number; z1: number; /** Floor; at the far end too where it slopes. */ floor: number; end?: number; /** Underside of what is overhead; none in the open. */ roof?: number; /** What must be open to go in. */ gate?: string; deck?: boolean }
/** The open decks as squares of S metres from the stern and across: 0 where one cannot stand, or else the height in steps of 5 mm above 0.6 m. Made from the model by tools/bake_deck.ts. */
export const DECK = { S: 0.05, NS: 262, NZ: 78, S0: 0, Z0: -1.95 }
/** Height of the cabin top. */ export const topAt = (x: number, z: number) => { const t = Math.max((-1.5 - x) / 3.78, 0); return 1.565 + 0.006 * Math.max(x + 1.5, 0) - 0.085 * t * (1.3 - 0.3 * t) + 0.06 * (1 - Math.min((z / cabinHalf(x)) ** 2, 1)) }
let planks: Uint8Array | null = null; export const layDeck = (d: Uint8Array) => { planks = d }
const plank = (s: number, z: number) => { const i = Math.floor((s - DECK.S0) / DECK.S), j = Math.floor((z - DECK.Z0) / DECK.S); return planks && i >= 0 && j >= 0 && i < DECK.NS && j < DECK.NZ ? planks[i * DECK.NZ + j] : 0 }
/** Where walls and furniture stand after the changes made in the editor, so far as they bound the ways through her: metres each has gone forward or to starboard, and with its size, its near edge. */
const gone = (id: string, i = 0) => EDITS[id]?.hide ? 0 : EDITS[id]?.move?.[i] ?? 0, grown = (id: string, i: number) => (EDITS[id]?.size?.[i] ?? 1) - 1
const WALL = gone('Walls across the boat/1'), HEAD = gone('Forward toilet/1'), BERTH = gone('Forward cabin walls and berths/5') - grown('Forward cabin walls and berths/5', 0) * 0.85, SEAT = gone('Dinette seats/1'), TABLE = -0.305 + gone('Dinette table/1', 2) + grown('Dinette table/1', 2) * 0.425
export const OPEN: Room = { name: 'Deck', s0: 0, s1: 13.1, z0: -1.95, z1: 1.95, floor: 1, deck: true }
export const ROOMS: Room[] = [
  { name: 'Cockpit', s0: 5.22, s1: 5.42, z0: -0.85, z1: 0.48, floor: 0.65, roof: 2.4, deck: true }, { name: 'Cockpit', s0: 4.75, s1: 5.42, z0: -0.34, z1: 0, floor: 0.65, roof: 2.4, deck: true }, { name: 'Cockpit', s0: 5.22, s1: 6.14, z0: 0.02, z1: 0.46, floor: 0.65, roof: 2.4, deck: true },
  { name: 'Cockpit', s0: 4.3, s1: 4.8, z0: -0.32, z1: -0.04, floor: 0.95, deck: true }, { name: 'Cockpit', s0: 3.98, s1: 4.33, z0: -0.3, z1: 0.3, floor: 1.2, deck: true }, { name: 'Cockpit', s0: 3.9, s1: 5.24, z0: 0.14, z1: 0.5, floor: 1.2, deck: true }, { name: 'Cockpit', s0: 3.9, s1: 4.3, z0: 0.46, z1: 0.7, floor: 1.3, deck: true },
  { name: 'Stairs', s0: 6.1, s1: 6.72, z0: 0.06, z1: 0.44, floor: 0.65, end: -0.4, roof: 1.9 },
  { name: 'Saloon', s0: 6.66, s1: 9.3 + WALL, z0: Math.max(-0.24, TABLE), z1: 0.36, floor: -0.4, roof: 1.53 }, { name: 'Saloon', s0: 6.66, s1: Math.min(6.94, 7.36 + SEAT), z0: -0.88, z1: 1.2, floor: -0.4, roof: 1.5 }, { name: 'Saloon', s0: 6.3, s1: 6.7, z0: 0.82, z1: 1.2, floor: -0.4, roof: 1.45 }, { name: 'Saloon', s0: 6.3, s1: Math.min(7.2, Math.max(7.36 + SEAT, 6.7)), z0: -0.9, z1: -0.36, floor: -0.4, roof: 1.52 },
  { name: 'Galley', s0: 5.02, s1: 6.36, z0: -0.98, z1: -0.76, floor: -0.4, roof: 1.42 }, { name: 'Passage', s0: 4.5, s1: 6.36, z0: 1.02, z1: 1.3, floor: -0.31, roof: 0.6 },
  { name: 'Crawl way', s0: 3.3, s1: 4.56, z0: 1, z1: 1.2, floor: -0.16, end: -0.31, roof: 0.72 }, { name: 'Forward cabin', s0: 9.2 + WALL, s1: 10.02 + BERTH, z0: -0.18, z1: 0.3, floor: -0.4, roof: 1.46 }, { name: 'Forward berths', s0: 9.98 + BERTH, s1: 11.1, z0: -0.14, z1: 0.2, floor: 0.2, roof: 1.12 }, { name: 'Forward head', s0: 9.58 + HEAD, s1: 9.86 + HEAD, z0: -0.78, z1: -0.12, floor: -0.18, roof: 1.1, gate: 'the door to the forward cabin' },
  { name: 'After cabin', s0: 3.2, s1: 3.36, z0: -0.7, z1: 0.88, floor: -0.16, roof: 1.46 }, { name: 'After berth', s0: 2.25, s1: 3.24, z0: -0.55, z1: 0.5, floor: 0.45, roof: 1.4 }, { name: 'After ladder', s0: 3.3, s1: 3.92, z0: 0.16, z1: 0.48, floor: -0.16, end: 0.62, roof: 2.4, gate: 'the after hatch' },
  { name: 'Wet room', s0: 3.32, s1: 4.08, z0: -0.6, z1: -0.42, floor: -0.09, roof: 1.4, gate: 'the wet room' }, { name: 'Wet room', s0: 3.76, s1: 4.08, z0: -0.86, z1: -0.2, floor: -0.09, roof: 1.4, gate: 'the wet room' },
  { name: 'Engine hatch', s0: 5.32, s1: 5.6, z0: 0.54, z1: 1.04, floor: -0.31, end: -0.31, roof: 0.24, gate: 'the engine room hatch' }, { name: 'Engine room', s0: 5, s1: 6, z0: 0.42, z1: 0.56, floor: SIZE.standFloor, roof: 0.56, gate: 'the engine room hatch' }]
const ALL = [...ROOMS, OPEN]
export const TALL = 1.62, CLIMB = 0.78
export const floorOf = (r: Room, s: number, z = 0) => r === OPEN ? 0.6 + plank(s, z) * 0.005 : r.end === undefined ? r.floor : r.floor + (r.end - r.floor) * Math.min(Math.max((s - r.s0) / (r.s1 - r.s0), 0), 1)
const within = (r: Room, s: number, z: number) => s >= r.s0 && s <= r.s1 && z >= r.z0 && z <= r.z1 && (r !== OPEN || plank(s, z) > 0)
export class Walker {
  s = 8.6; z = 0.05; room = ROOMS[7]; /** Height of the eye, which follows the floor and stoops under low places. */ eye = 1.2; /** What stands in the way, shut. */ shut = ''
  /** Underside of the sail or boom over a place on deck, if any: one stoops under it. */ over: (s: number, z: number) => number = () => 9
  /** Stands up at a place on her decks or in the cockpit, on whatever floor there lies nearest under an eye at this height. */
  stand(s: number, z: number, eye: number) { let best: Room | null = null, least = 9; for (const r of ALL) { if (!r.deck || !within(r, s, z)) continue; const d = Math.abs(floorOf(r, s, z) + TALL - eye); if (d < least) { best = r; least = d } } if (!best) { this.put('Deck'); return } this.room = best; this.s = s; this.z = z; this.eye = this.height() }
  /** How far there is still to climb, or to step down, to stand on the floor one has come to, m. */ get rise() { return this.height() - this.eye }
  put(name: string) { if (name === 'Deck') { this.room = OPEN; this.s = 4.9; this.z = 1.45; this.eye = this.height(); return } const r = ROOMS.find(q => q.name === name)!; this.room = r; this.s = (r.s0 + r.s1) / 2; this.z = (r.z0 + r.z1) / 2; this.eye = this.height() }
  get below() { return !this.room.deck }
  private height() { const f = floorOf(this.room, this.s, this.z), o = this.room.roof ?? this.over(this.s, this.z); return f + Math.min(TALL, Math.max(o - f, 0.95) - 0.12) }
  /** One step. open tells whether something is open. */
  go(ds: number, dz: number, dt: number, open: (name: string) => boolean) {
    this.shut = ''; const s0 = this.s, z0 = this.z, far = Math.hypot(ds, dz), n = Math.max(Math.ceil(Math.hypot(ds, dz) / 0.04), 1); for (let i = 0; i < n; i++) { if (!this.step(ds / n, dz / n, open)) { this.step(ds / n, 0, open); this.step(0, dz / n, open) } }
    if (far > 0.002 && Math.hypot(this.s - s0, this.z - z0) < far * 0.25 && !this.shut) this.round(ds / far, dz / far, far * 0.8, open)
    const h = this.height(); this.eye += (h - this.eye) * (1 - Math.exp(-dt * 7))
  }
  private side = 1
  /** Walking straight at a mast, a post or the edge of a doorway, one steps round it: to the side where the way is clear within three quarters of a metre. A wall or the rail simply stops one. */
  private round(fs: number, fz: number, far: number, open: (name: string) => boolean) {
    const { s, z, room } = this, back = () => { this.s = s; this.z = z; this.room = room }
    for (const q of [this.side, -this.side]) { let clear = false; for (let k = 0; k < 16 && !clear; k++) { if (!this.step(-fz * q * 0.05, fs * q * 0.05, open)) break; const a = this.s, b = this.z, r = this.room; clear = true; for (let i = 0; i < 4 && clear; i++) clear = this.step(fs * 0.05, fz * 0.05, open); this.s = a; this.z = b; this.room = r } back(); if (clear) { this.side = q; this.step(-fz * q * far, fs * q * far, open); return } }
    this.shut = ''
  }
  private step(ds: number, dz: number, open: (name: string) => boolean) {
    if (!ds && !dz) return true; const s = this.s + ds, z = this.z + dz, now = floorOf(this.room, this.s, this.z); let best: Room | null = null, least = CLIMB
    for (const r of ALL) { if (!within(r, s, z)) continue; const d = Math.abs(floorOf(r, s, z) - now); if (d > least || d === least && best) continue; const hatch = 'the after hatch', g = r.gate === hatch || this.room.gate === hatch ? (!!r.deck !== !!this.room.deck ? hatch : '') : r.gate && r.gate !== this.room.gate ? r.gate : ''; if (g && !open(g)) { this.shut = g; continue } best = r; least = d }
    if (!best) return false; this.room = best; this.s = s; this.z = z; return true
  }
}
