// The lamps a vessel must show from sunset to sunrise, and from which side each can be seen. No graphics.
// Sectors are those of the international collision rules, which Queensland follows: side lamps from dead ahead to 22.5 degrees abaft the beam, a stern lamp over the rest, a masthead lamp ahead only while an engine drives her, an all-round white one at anchor.
import { breadth, sheer, MAIN } from './ketch.ts'
export type Lamp = 'port' | 'starboard' | 'stern' | 'steaming' | 'round'
export const COLOURS: Record<Lamp, [number, number, number]> = { port: [1, 0.04, 0.03], starboard: [0.03, 0.75, 0.25], stern: [1, 0.95, 0.85], steaming: [1, 0.95, 0.85], round: [1, 0.95, 0.85] }
/** Whether a lamp shows to an eye this many degrees off her bow, starboard positive. */
export const shows = (lamp: Lamp, off: number) => { const a = ((off + 180) % 360 + 360) % 360 - 180; return lamp === 'round' || (lamp === 'port' ? a <= 0 && a >= -112.5 : lamp === 'starboard' ? a >= 0 && a <= 112.5 : lamp === 'stern' ? Math.abs(a) > 112.5 : Math.abs(a) <= 112.5) }
const RAIL = 5.36, OUT = breadth(5.35) - 0.07 + 0.075
/** Where the ketch carries hers, in her own axes. On the bow rail, on the davits' pole and on the front of the mainmast: usual places, not from the photos. */
export const KETCH_LAMPS: { lamp: Lamp; at: [number, number, number] }[] = [{ lamp: 'port', at: [RAIL, 2.13, -OUT] }, { lamp: 'starboard', at: [RAIL, 2.13, OUT] }, { lamp: 'stern', at: [-7.24, sheer(-6.6) + 1.5, 0] }, { lamp: 'steaming', at: [MAIN + 0.17, 9.1, 0] }]
/** And the tinny: one small red and green lamp at the stem, one white on a stick aft, metres from the middle of her bottom. */
export const TINNY_LAMPS: { lamp: Lamp; at: [number, number, number] }[] = [{ lamp: 'port', at: [1.13, 0.63, -0.03] }, { lamp: 'starboard', at: [1.13, 0.63, 0.03] }, { lamp: 'round', at: [-1.13, 0.98, 0.3] }]
