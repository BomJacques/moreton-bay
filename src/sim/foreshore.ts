// The Redcliffe foreshore as it stands, by hand. Places and outlines: read by eye off the Queensland Government's aerial pictures (viewed only, no part of them is kept), good to about 3 m.
// Storeys: counted in photographs where there is one (Mon Komo, the flats round it, the tower by the club), otherwise estimated from the length of shadows, good to about 2 storeys. Colours of the photographed ones follow the photographs; the rest, and every shopfront but Comino's Arcade, are invented.
import { HOUSE, type Town, type TownPlan } from './town.ts'
export type P2 = [number, number]
export type Look = 'cream' | 'white' | 'sand' | 'grey' | 'aqua' | 'curve' | 'solar' | 'copper' | 'komo' | 'timber' | 'wedge' | 'mirada'
export interface Flats { name: string; storeys: number; look: Look; p: P2[] }
export const FLATS: Flats[] = [
  { name: 'rsl flats', storeys: 12, look: 'cream', p: [[-12734.0,2513.5],[-12699.5,2513.5],[-12699.5,2546.5],[-12706.5,2561.5],[-12729.0,2561.5],[-12736.0,2548.0]] },
  { name: 'north 1', storeys: 7, look: 'curve', p: [[-12622.0,2211.5],[-12617.5,2201.0],[-12601.5,2205.0],[-12569.5,2209.5],[-12568.0,2221.0],[-12572.0,2230.0],[-12595.0,2227.5],[-12617.5,2224.5]] },
  { name: 'north 2', storeys: 7, look: 'white', p: [[-12607.0,2234.5],[-12578.5,2233.5],[-12585.0,2288.5],[-12613.5,2283.0]] },
  { name: 'north 3', storeys: 7, look: 'curve', p: [[-12634.5,2286.0],[-12626.0,2284.5],[-12611.0,2290.0],[-12591.0,2294.5],[-12590.0,2307.5],[-12604.5,2304.0],[-12620.5,2302.5],[-12634.0,2298.5]] },
  { name: 'north 0', storeys: 7, look: 'curve', p: [[-12611.5,2185.5],[-12604.5,2182.5],[-12585.5,2188.0],[-12565.5,2189.5],[-12565.0,2203.5],[-12576.0,2205.5],[-12590.5,2201.5],[-12608.5,2199.0]] },
  { name: 'court end', storeys: 8, look: 'solar', p: [[-12644.5,2333.0],[-12600.0,2339.5],[-12605.0,2362.0],[-12647.5,2354.0]] },
  { name: 'six', storeys: 6, look: 'grey', p: [[-12581.0,3253.5],[-12551.5,3253.5],[-12546.0,3264.5],[-12547.5,3288.5],[-12581.0,3290.0]] },
  { name: 'komo hotel', storeys: 12, look: 'copper', p: [[-12516.5,3272.0],[-12485.5,3272.0],[-12485.5,3306.0],[-12516.5,3306.0]] },
  { name: 'komo flats', storeys: 13, look: 'komo', p: [[-12516.0,3315.0],[-12495.0,3313.0],[-12475.0,3320.5],[-12454.0,3331.0],[-12460.5,3356.0],[-12515.0,3340.5]] },
  { name: 'narrow', storeys: 7, look: 'white', p: [[-12511.5,3362.5],[-12492.0,3362.5],[-12493.0,3383.0],[-12511.0,3382.5]] },
  { name: 'corner', storeys: 6, look: 'sand', p: [[-12482.5,3381.0],[-12454.5,3381.0],[-12451.5,3391.5],[-12458.5,3401.0],[-12482.5,3400.5]] },
  { name: 'cream', storeys: 8, look: 'cream', p: [[-12542.0,3406.5],[-12511.0,3398.5],[-12502.5,3418.5],[-12520.5,3425.5],[-12516.5,3461.5],[-12528.5,3464.0]] },
  { name: 'timber', storeys: 8, look: 'timber', p: [[-12517.0,3429.5],[-12506.0,3425.5],[-12491.0,3457.5],[-12510.0,3461.0]] },
  { name: 'angle', storeys: 7, look: 'white', p: [[-12493.5,3413.5],[-12471.0,3435.5],[-12482.0,3451.0],[-12506.5,3432.0]] },
  { name: 'aqua', storeys: 7, look: 'aqua', p: [[-12551.5,3437.5],[-12538.0,3434.5],[-12534.0,3466.5],[-12547.5,3469.5]] },
  { name: 'oval', storeys: 6, look: 'curve', p: [[-12602.0,3453.5],[-12600.0,3445.5],[-12589.0,3440.0],[-12567.5,3438.5],[-12560.0,3440.0],[-12558.5,3448.5],[-12562.0,3459.0],[-12578.5,3464.0],[-12594.5,3467.5],[-12601.5,3464.5]] },
  { name: 'oval back', storeys: 3, look: 'grey', p: [[-12616.5,3428.0],[-12565.0,3415.5],[-12561.5,3432.0],[-12612.0,3445.5]] },
  { name: 'wedge', storeys: 6, look: 'wedge', p: [[-12682.0,3323.0],[-12675.5,3322.5],[-12641.5,3406.5],[-12646.0,3417.5],[-12662.0,3423.5],[-12682.0,3421.5]] },
  { name: 'long', storeys: 7, look: 'grey', p: [[-12740.0,3460.5],[-12699.5,3490.0],[-12708.0,3504.0],[-12756.0,3475.0]] },
  { name: 'front', storeys: 6, look: 'white', p: [[-12633.0,3517.5],[-12618.5,3525.0],[-12631.0,3547.5],[-12653.5,3535.0]] },
  { name: 'mirada a', storeys: 8, look: 'mirada', p: [[-12664.0,3546.0],[-12630.5,3553.5],[-12649.5,3583.5],[-12681.5,3574.0]] },
  { name: 'mirada b', storeys: 8, look: 'mirada', p: [[-12681.5,3579.5],[-12653.5,3591.5],[-12677.5,3624.5],[-12711.0,3604.0]] },
  { name: 'mirada c', storeys: 6, look: 'mirada', p: [[-12692.5,3523.0],[-12665.5,3534.0],[-12695.0,3591.5],[-12730.0,3596.0]] },
  { name: 'tall', storeys: 9, look: 'white', p: [[-12712.5,3625.5],[-12689.0,3635.0],[-12697.5,3648.5],[-12722.5,3637.5]] },
  { name: 'south 1', storeys: 6, look: 'solar', p: [[-12763.0,3647.0],[-12742.0,3656.5],[-12758.5,3681.0],[-12776.0,3673.0]] },
  { name: 'south 2', storeys: 6, look: 'sand', p: [[-12733.0,3663.5],[-12714.0,3671.0],[-12726.0,3694.0],[-12745.0,3686.0]] },
  { name: 'little tower', storeys: 6, look: 'white', p: [[-12747.5,3530.0],[-12727.5,3533.0],[-12735.5,3546.0],[-12753.0,3540.5]] },
  { name: 'scarb long', storeys: 10, look: 'white', p: [[-12610.0,-371.5],[-12580.5,-371.5],[-12596.0,-309.0],[-12624.0,-314.0]] },
  { name: 'scarb nautica', storeys: 8, look: 'white', p: [[-12636.0,-309.0],[-12605.0,-305.5],[-12607.5,-284.5],[-12637.0,-290.5]] },
  { name: 'scarb slim', storeys: 8, look: 'grey', p: [[-12721.5,-260.0],[-12706.0,-260.0],[-12709.5,-227.0],[-12724.5,-229.5]] },
  { name: 'scarb anglesey', storeys: 9, look: 'cream', p: [[-12703.0,-256.0],[-12668.0,-255.0],[-12671.0,-218.5],[-12704.0,-223.5]] },
  { name: 'scarb resort', storeys: 9, look: 'sand', p: [[-12695.5,-173.0],[-12641.5,-169.5],[-12643.0,-131.0],[-12695.5,-141.5]] },
  { name: 'point plaza', storeys: 8, look: 'curve', p: [[-13721.0,6720.5],[-13695.5,6714.5],[-13678.0,6720.5],[-13673.5,6752.5],[-13708.0,6747.5],[-13719.0,6739.5]] },
  { name: 'infinity', storeys: 10, look: 'white', p: [[-13709.5,6762.0],[-13673.5,6761.0],[-13668.5,6784.0],[-13703.5,6798.0]] },
  { name: 'waters edge a', storeys: 8, look: 'curve', p: [[-13535.5,6668.5],[-13521.5,6660.5],[-13512.0,6643.0],[-13488.0,6645.0],[-13483.5,6654.0],[-13491.0,6666.5],[-13515.0,6682.0],[-13534.0,6676.0]] },
  { name: 'waters edge b', storeys: 8, look: 'curve', p: [[-13496.0,6678.0],[-13475.5,6668.5],[-13472.0,6661.0],[-13448.5,6665.0],[-13443.5,6676.0],[-13453.0,6686.5],[-13470.5,6689.0],[-13488.0,6701.5],[-13494.5,6692.0]] },
  { name: 'sebel margate', storeys: 5, look: 'white', p: [[-12898.5,4341.0],[-12888.0,4339.5],[-12850.5,4350.5],[-12862.0,4373.5],[-12900.0,4366.0]] },
]
/** Rows of shops: the line of their fronts, with the street on its left going down the list (north to south along Redcliffe Parade), how deep they are, and storeys at most. */
export interface Row { name: string; line: P2[]; deep: number; high: number; sea: boolean }
export const ROWS: Row[] = [
  { name: 'parade 1', line: [[-12639, 2665.5], [-12637.5, 2743.5], [-12628.5, 2784], [-12625, 2835], [-12620, 2853]], deep: 30, high: 2, sea: true },
  { name: 'parade 2', line: [[-12617.5, 2862.5], [-12605.5, 2897], [-12599, 2912.5], [-12588.5, 2923.5], [-12581.5, 2971.5]], deep: 32, high: 2, sea: true },
  { name: 'parade 3', line: [[-12564.5, 2992], [-12518.5, 3051], [-12503.5, 3083.5], [-12495.5, 3111.5]], deep: 28, high: 3, sea: true },
  { name: 'parade 4', line: [[-12495, 3119], [-12484.5, 3156.5], [-12475, 3194.5], [-12469.5, 3208], [-12463, 3232]], deep: 26, high: 2, sea: true },
  { name: 'sutton 1', line: [[-12686.5, 2878.5], [-12698.5, 2835], [-12700, 2770.5], [-12706.5, 2746.5], [-12709, 2667]], deep: 32, high: 1, sea: false },
  { name: 'sutton 2', line: [[-12661, 2963.5], [-12678.5, 2904.5]], deep: 30, high: 2, sea: false },
]
/** Halls and the shopping centre: outline, height of the walls in metres (estimated). */
export const HALLS: { name: string; h: number; p: P2[] }[] = [
  { name: 'club', h: 8.5, p: [[-12770, 2569.5], [-12765.5, 2561.5], [-12736, 2562.5], [-12711.5, 2566.5], [-12670, 2562.5], [-12691.5, 2583], [-12732, 2610], [-12746.5, 2608.5], [-12756, 2583], [-12769, 2579]] },
  { name: 'Bluewater Square', h: 9, p: [[-12670, 3130], [-12584, 3104.5], [-12562, 3208], [-12569, 3217], [-12664, 3203], [-12680, 3160]] },
]
/** Bee Gees Way runs inland from here, between the first two rows. */
export const LANE: { at: P2; to: P2 } = { at: [-12618.5, 2858], to: [-12682, 2874] }
export const LAGOON = {
  water: [[-12442.5, 3128.5], [-12436, 3117.5], [-12419.5, 3121.5], [-12410, 3132.5], [-12398, 3161], [-12388.5, 3181], [-12390, 3205], [-12401, 3218.5], [-12417, 3217.5], [-12429, 3205], [-12434.5, 3191.5], [-12433, 3174], [-12434.5, 3158], [-12442.5, 3143.5]] as P2[],
  sand: [[-12445, 3119], [-12433, 3111], [-12415.5, 3116.5], [-12401, 3138], [-12384.5, 3181], [-12384, 3208], [-12398, 3224], [-12419.5, 3222.5], [-12436, 3208], [-12437, 3183.5], [-12438.5, 3159.5], [-12446.5, 3140.5]] as P2[],
  isles: [[-12415.5, 3162.5, 4.5], [-12430.5, 3185, 4], [-12418.5, 3208, 4.5], [-12401, 3158, 3.5]], sails: [[-12426.5, 3106, 5.5], [-12405, 3137.5, 3.5], [-12438.5, 3154, 4], [-12395, 3174, 3.5], [-12387, 3214, 3.5], [-12379.5, 3236, 5]],
}
export const inside = (p: P2[], x: number, z: number) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [d, e] = p[j]; if ((b > z) !== (e > z) && x < (d - a) * (z - b) / (e - b) + a) c = !c } return c }
/** The ground a row of shops takes, front to back. */
export const strip = (r: Row, deep = r.deep): P2[] => { const back = r.line.map(([x, z], i) => { const a = r.line[Math.max(i - 1, 0)], b = r.line[Math.min(i + 1, r.line.length - 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [x - (b[1] - a[1]) / l * deep, z + (b[0] - a[0]) / l * deep] as P2 }); return [...r.line, ...back.reverse()] }
/** The Norfolk pines along the beaches, which the map leaves out: their rows, and metres between trees. Read off the aerial pictures. */
export const PINES: { line: P2[]; every: number }[] = [
  { line: [[-12552, 2196], [-12574.5, 2255], [-12578.5, 2300.5], [-12590.5, 2333], [-12592, 2392], [-12597, 2451], [-12597, 2510], [-12599, 2560]], every: 9 }, { line: [[-12604, 2440], [-12605, 2475], [-12606, 2535]], every: 13 }, { line: [[-12613, 2590], [-12621, 2620], [-12616, 2640]], every: 10 }, { line: [[-12603, 2600], [-12602, 2650]], every: 11 },
  { line: [[-12557, 3592], [-12575, 3625], [-12611, 3691], [-12633, 3732]], every: 13 }, { line: [[-12578, 2850], [-12560, 2905], [-12530, 2960]], every: 24 },
]
const CLUB: P2[] = [[-12420, 3412], [-12388, 3412], [-12388, 3450], [-12420, 3450]], PAVILION: P2[] = [[-12640, 3585], [-12590, 3585], [-12590, 3670], [-12650, 3670]]
/** Takes away the guessed buildings that stand where these do, and the beach pavilion pulled down in 2024. */
export function clearFront(town: Town, plan: TownPlan) {
  const taken = [...FLATS.map(f => f.p), ...HALLS.map(h => h.p), ...ROWS.map(r => strip(r)), LAGOON.sand, PAVILION, CLUB], box = taken.map(p => [Math.min(...p.map(a => a[0])), Math.min(...p.map(a => a[1])), Math.max(...p.map(a => a[0])), Math.max(...p.map(a => a[1]))]), hit = (x: number, z: number) => taken.some((p, i) => x > box[i][0] && x < box[i][2] && z > box[i][1] && z < box[i][3] && inside(p, x, z))
  const blocks = plan.blocks.filter(b => { const c = b.p.reduce((s, a) => [s[0] + a[0] / b.p.length, s[1] + a[1] / b.p.length], [0, 0]); return !(hit(c[0], c[1]) || b.p.filter(a => hit(a[0], a[1])).length > b.p.length * 0.3 || taken.some(p => { const m = p.reduce((s, a) => [s[0] + a[0] / p.length, s[1] + a[1] / p.length], [0, 0]); return p.length < 16 && inside(b.p, m[0], m[1]) })) })
  const H = town.houses, keep: number[] = []; for (let i = 0; i < H.length; i += HOUSE) { const c = Math.cos(H[i + 4]), s = Math.sin(H[i + 4]), l = H[i + 2] * 0.3; if (!(hit(H[i], H[i + 1]) || hit(H[i] + c * l, H[i + 1] + s * l) || hit(H[i] - c * l, H[i + 1] - s * l))) keep.push(i) }
  const gone = { blocks: plan.blocks.length - blocks.length, houses: H.length / HOUSE - keep.length }; const tall: number[] = []; for (const r of PINES) for (let i = 0, left = 0; i + 1 < r.line.length; i++) { const [a, b] = [r.line[i], r.line[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let d = left; for (; d < l; d += r.every) { const k = Math.sin(d * 7.1 + a[1]) * 1.3; tall.push(a[0] + (b[0] - a[0]) * d / l + k, a[1] + (b[1] - a[1]) * d / l + k, 1) } left = d - l }
  const T = town.trees, trees: number[] = []; for (let i = 0; i < T.length; i += 3) if (!hit(T[i], T[i + 1]) && !tall.some((x, j) => j % 3 === 0 && Math.hypot(x - T[i], tall[j + 1] - T[i + 1]) < 6)) trees.push(T[i], T[i + 1], T[i + 2]); town.trees = Float32Array.from([...trees, ...tall]); plan.blocks = blocks; town.houses = Float32Array.from(keep.flatMap(i => [...H.subarray(i, i + HOUSE)])); return gone
}
