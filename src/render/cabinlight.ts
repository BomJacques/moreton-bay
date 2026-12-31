// The light below deck, worked out once by tools/bake_cabin.ts and read by the shader: its grid, and what the file holds.
export type V3 = [number, number, number]
/** Cells of 7 cm: first corner in her own axes, and how many. Six directions are kept for each, stacked upward: from +x, -x, +y, -y, +z, -z. Four sources: her lamps, the port holes to port, those to starboard, and the way down from the cockpit. */
export const GLOW = { step: 0.07, at: [-5.75, -0.84, -1.9] as V3, size: [168, 37, 55] as V3 }
/** Distance to the nearest surface, cells of 5 cm. */
export const ROOM = { step: 0.05, at: [-5.75, -0.85, -1.9] as V3, size: [236, 53, 76] as V3, reach: 0.6 }
/** Tells one shape of the rooms from another, so that light worked out for older rooms is noticed. */
export const mark = (P: ArrayLike<number>) => { let h = 2166136261; for (let i = 0; i < P.length; i += 7) h = Math.imul(h ^ Math.round(P[i] * 500), 16777619); return h >>> 0 }
/** File: mark, the greatest value of each source (4 floats), light (one byte each, square roots), distances. */
export function open(raw: ArrayBuffer) { const head = new DataView(raw), a = GLOW.size[0] * GLOW.size[1] * 6 * GLOW.size[2] * 4; return { mark: head.getUint32(0, true), most: [4, 8, 12, 16].map(o => head.getFloat32(o, true)), light: new Uint8Array(raw, 20, a), near: new Uint8Array(raw, 20 + a) } }
