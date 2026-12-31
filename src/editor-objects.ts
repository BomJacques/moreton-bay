// Which object each piece of the boat belongs to, for the boat editor. The builders name whole areas; here their pieces are parted into things one would point at. Changing a name here changes nothing about the boat.
import type { Piece } from './render/edits.ts'
import { PORTS, portY } from './render/rooms.ts'
import { STERN } from './sim/ketch.ts'
type V3 = [number, number, number]
const side = (z: number) => z < 0 ? 'port' : 'starboard', near = (x: number, list: [number, string][]) => list.reduce((a, b) => Math.abs(b[0] - x) < Math.abs(a[0] - x) ? b : a)[1]
/** c: its middle, s: how big it is, n: its number among the pieces the builder gave this name. */
export function objectOf(p: Piece, c: V3, s: V3, n: number): string {
  const [x, y, z] = c, w = p.what, long = Math.max(...s)
  if (long < 0.45 && Math.abs(z) > 0.45 && ['Long cabin', 'Window glass', 'Side lining', 'Saloon walls and ceiling', 'After cabin ceiling', 'Port holes'].includes(w)) for (const [at, q] of PORTS) if (q === Math.sign(z) && Math.abs(x - at - STERN) < 0.235 && Math.abs(y - portY(at)) < 0.2) return `Port hole ${1 + PORTS.filter(o => o[1] === q && o[0] > at).length}, ${side(z)}`
  switch (w) {
    case 'Hull': case 'Rudder and propeller': return p.moves === 2 ? 'Rudder' : p.moves === 3 ? 'Propeller' : 'Hull'
    case 'Cockpit seats and lockers': return n >= 44 ? 'Throttle' : n >= 35 ? 'Way down to the saloon' : w
    case 'Window glass': return y > 1.6 ? 'Wheelhouse walls and windows' : 'Cabin windows'
    case 'Wheelhouse': return y > 2.36 ? 'Wheelhouse roof' : p.moves === 16 || y < 1.75 && Math.abs(z) < 1.05 && x > -0.75 && long < 1.2 ? 'Dashboard' : 'Wheelhouse walls and windows'
    case 'Hatches, vents and rails': return n < 3 ? 'Hatch, forward' : n < 5 ? 'Hatch, aft of the cockpit' : n < 9 ? 'Hatch, stern' : n >= 24 ? `Handrail, ${side(z)}` : near(x, [[2.95, 'Vent, forward'], [0.85, 'Vent, middle'], [-3.85, 'Vent, aft']]) + (x > -1 ? `, ${side(z)}` : '')
    case 'Windlass, posts and gas bottles': return n < 5 ? 'Windlass' : n === 5 ? 'Anchor chain' : n >= 22 ? `Gas bottle ${n - 21}` : `Mooring post ${near(x, [[3.9, '1'], [3.72, '2'], [-4.6, '3'], [-4.78, '4']])}, ${side(z)}`
    case 'Guard rails': return `Guard rail, ${side(z)}`
    case 'Masts': return x > -2 ? 'Main mast' : 'Mizzen mast'
    case 'Booms and sail covers': return `${n <= 30 ? 'Main' : 'Mizzen'} ${p.kind === 'plate' ? 'sail cover' : 'boom'}`
    case 'Mainsheet': return n > 22 ? `Headsail block, ${x > -1 ? 'forward' : 'aft'}, ${side(z)}` : w
    case 'Rigging wires': case 'Rigging fittings': return x < -3.7 ? 'Mizzen rigging' : 'Main rigging'
    case 'Fenders': return n > 32 ? 'Masthead aerial' : `Fender ${near(x, [[2.7, '1'], [0.3, '2'], [-2.1, '3'], [-4.4, '4']])}, ${side(z)}`
    case 'Coiled rope': return `Coiled rope ${Math.ceil(n / 5)}`
    case 'After cabin lockers': return z > 0.9 && x > -5.09 ? 'After cabin drawers' : ['linen', 'cloth'].includes(p.kind) ? 'After cabin bed' : w
    case 'After hatch and ladder': return p.moves === 1 ? 'After hatch lid' : p.moves === 2 ? 'After hatch board' : p.kind !== 'paint' && y < 0.93 ? 'After cabin ladder' : 'After hatch surround'
    case 'Wet room door and walls': return p.moves ? 'Wet room door' : 'Wet room walls'
    case 'Toilet, wet room': return x > 2 ? 'Forward toilet' : w
    case 'Engine room': return y > 0.55 ? 'Engine room ceiling' : 'Engine room floor and step'
    case 'Engine room walls and hatch': return p.moves ? 'Engine room hatch door' : w
    case 'Fuel tanks and batteries': return n < 5 ? 'Fuel tank, port' : n < 9 ? 'Fuel tank, starboard' : n < 13 ? 'Battery 1' : 'Battery 2'
    case 'Passage locker doors': return p.moves ? `Passage locker door ${p.moves - 4}` : 'Passage locker front'
    case 'Dinette seats': return n < 6 ? 'Dinette seat, aft' : 'Dinette seat, forward'
    case 'Forward screens and door': return p.moves ? 'Forward cabin door' : 'Forward cabin screens'
    case 'Forward cabin walls and berths': return ['linen', 'cloth'].includes(p.kind) ? 'Forward berths' : 'Forward cabin walls'
    case 'Television': return p.kind === 'wood' ? 'Television cabinet' : w
    case 'Freezer': return p.moves ? 'Freezer lid' : w
    case 'Galley counter': return n === 1 ? 'Wet room walls' : 'Galley counter and lockers'
    case 'Walls across the boat': return n < 13 ? 'Wall, forward cabin' : n < 29 ? 'Wall, after end of the saloon' : 'Half wall by the sofa'
    default: return w
  }
}
/** The rooms and areas the list of objects is sorted by, in the order they are listed. */
export const AREAS = ['Galley', 'Saloon', 'Forward cabin', 'After cabin', 'Wet room', 'Passage', 'Engine room', 'Cockpit and wheelhouse', 'Hull and deck', 'Port holes and windows', 'Masts, sails and rigging', 'Anchor and mooring', 'Stern and tinny'] as const
const WHERE: [RegExp, typeof AREAS[number]][] = [[/^saloon/i, 'Saloon'], [/^port hole|cabin windows/i, 'Port holes and windows'], [/galley|sink|stove|oven|freezer/i, 'Galley'], [/tinny|davit/i, 'Stern and tinny'], [/engine|battery|fuel|steering gear|bilge|water tank/i, 'Engine room'], [/passage/i, 'Passage'], [/after (cabin|hatch)|side lining|small linings/i, 'After cabin'], [/wet room|shower/i, 'Wet room'], [/^wall, forward|forward (toilet|wardrobe|cabin|berth)|television/i, 'Forward cabin'], [/way down|cockpit|wheelhouse|dashboard|steering wheel|throttle|fluorescent/i, 'Cockpit and wheelhouse'], [/saloon|sofa|dinette|port cupboards/i, 'Saloon'], [/mast|rigging|sail|boom|mainsheet/i, 'Masts, sails and rigging'], [/anchor|windlass|mooring|fender|rope|bow platform/i, 'Anchor and mooring']]
export const areaOf = (name: string) => WHERE.find(([r]) => r.test(name))?.[1] ?? 'Hull and deck'
