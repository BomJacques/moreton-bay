// The Redcliffe peninsula as data: finer ground than the bay's, and what stands on it. No graphics. Written by tools/build_redcliffe.py and build_harbour.py.
export interface Block { p: [number, number][]; h: number; g: number; t: number; k: 'flats' | 'shop' | 'shed' | 'roof'; s: number; e: number }
export interface Pier { l: [number, number][]; a: number; f: number; w: number; n: string }
export interface Bridge { l: [number, number][]; w: number; b: number; n: string }
export interface TownPlan { credit: string; box: number[]; piers: Pier[]; bridges: Bridge[]; towers: { x: number; z: number; h: number; r: number; k: string }[]; blocks: Block[] }
/** x, z, length, width, turn, ground, wall height, seed, kind (0 house, 1 open roof, 2 shed) */
export const HOUSE = 9
export class Town {
  /** Centimetres above -100 m, as in the bay's own grid. */ heights: Uint16Array
  /** 1 where a building, a street, sand or rock leaves no room for a tree. */ taken: Uint8Array
  houses: Float32Array; /** x, z, kind (0 unknown, 1 sodium, 2 white, 8 estimated). */ lamps: Float32Array; /** x, z, 1 for a Norfolk pine. */ trees: Float32Array; /** x, y, z, size. */ rocks: Float32Array; box: number[]
  constructor(raw: Uint8Array, box: number[]) {
    this.box = box; const [X0, Z0, , , nx, nz] = box, n = nx * nz, H = this.heights = new Uint16Array(n)
    for (let j = 0, o = 0; j < nz; j++) for (let i = 0, v = 0; i < nx; i++, o++) { v = (v + raw[o] + raw[n + o] * 256) & 0xffff; H[o] = v * 2 }
    this.taken = raw.subarray(2 * n, 3 * n); const view = new DataView(raw.buffer, raw.byteOffset + 3 * n), count = [0, 4, 8, 12].map(o => view.getUint32(o, true)); let at = 16; const u = () => { const v = view.getUint16(at, true); at += 2; return v }
    this.houses = new Float32Array(count[0] * HOUSE); for (let i = 0; i < count[0]; i++) { const o = i * HOUSE, d = this.houses; d[o] = u() / 10 + X0; d[o + 1] = u() / 6.5 + Z0; d[o + 2] = u() / 100; d[o + 3] = u() / 100; d[o + 4] = u() / 10000; d[o + 5] = u() / 100 - 100; d[o + 6] = u() / 100; const c = u(); d[o + 7] = c & 255; d[o + 8] = c >> 8 }
    this.lamps = new Float32Array(count[1] * 3); for (let i = 0; i < count[1]; i++) this.lamps.set([u() / 8 + X0 - 1000, u() / 5 + Z0, u()], i * 3)
    this.trees = new Float32Array(count[2] * 3); for (let i = 0; i < count[2]; i++) this.trees.set([u() / 10 + X0, u() / 6.5 + Z0, u()], i * 3)
    this.rocks = new Float32Array(count[3] * 4); for (let i = 0; i < count[3]; i++) { const x = u() / 10 + X0, z = u() / 6.5 + Z0, y = u() / 100 - 100; this.rocks.set([x, y, z, u() / 1000], i * 4) }
  }
  inside(x: number, z: number, m = 0) { const b = this.box; return x > b[0] + m && z > b[1] + m && x < b[2] - m && z < b[3] - m }
  /** Room for a tree here? True everywhere outside the town. */
  free(x: number, z: number) { if (!this.inside(x, z, 4)) return true; const b = this.box; return !this.taken[Math.round((z - b[1]) / 3) * b[4] + Math.round((x - b[0]) / 3)] }
}
