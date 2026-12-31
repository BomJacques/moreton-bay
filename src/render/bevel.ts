// Bevelled edges for single pieces of the boat, as set in the boat editor. A piece comes in as triangles and goes out as triangles: each edge that is bevelled becomes a strip, flat with one step and round with more, and each corner where such edges meet is closed.
type V3 = [number, number, number]
/** steps: how many facets across, 1 for a flat bevel. all: metres for every sharp edge. edges: metres for single edges, named by the corners at their ends, in place of `all`. */
export interface Bevel { steps: number; all?: number; edges?: Record<string, number> }
export interface Shape { pos: number[]; nor: number[]; /** The corner of the piece as built that each new one takes its paint from. */ from: number[]; /** Share of the width asked for that there was room for. */ fit: number }
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
/** The place nearest to nought that keeps to all the rows as well as can be: each row a direction and how far along it. */
function solve(rows: [V3, number][]): V3 {
  const m = [[1e-7, 0, 0, 0], [0, 1e-7, 0, 0], [0, 0, 1e-7, 0]]; for (const [n, r] of rows) for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) m[i][j] += n[i] * n[j]; m[i][3] += n[i] * r }
  for (let i = 0; i < 3; i++) { let p = i; for (let j = i + 1; j < 3; j++) if (Math.abs(m[j][i]) > Math.abs(m[p][i])) p = j; [m[i], m[p]] = [m[p], m[i]]; for (let j = 0; j < 3; j++) if (j !== i) { const f = m[j][i] / m[i][i]; for (let k = i; k < 4; k++) m[j][k] -= f * m[i][k] } }
  return [m[0][3] / m[0][0], m[1][3] / m[1][1], m[2][3] / m[2][2]]
}
interface Tri { /** Places of its corners. */ v: [number, number, number]; /** The corners they were, for paint and light. */ c: [number, number, number]; n: V3 }
/** The piece with its places joined up. An edge that is already eased, as those of most boxes are, is first drawn out sharp again. first: for every corner, the first at the same place. */
function join(pos: ArrayLike<number>, nor: ArrayLike<number>, first: ArrayLike<number>, index?: ArrayLike<number>) {
  const at = (i: number): V3 => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], light = (i: number) => unit([nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]]), n = index ? index.length : pos.length / 3
  const place = new Map<number, V3>(), to = new Map<number, number>(), raw: Tri[] = [], flat: boolean[] = [], flats = new Map<number, V3[]>(), tied = new Map<number, number[]>(), tie = (a: number, b: number) => { tied.set(a, [...(tied.get(a) ?? []), b]); tied.set(b, [...(tied.get(b) ?? []), a]) }
  for (let t = 0; t < n; t += 3) {
    const c = [0, 1, 2].map(k => index ? index[t + k] : t + k) as Tri['c'], v = c.map(i => first[i]) as Tri['v']; for (const i of v) { place.set(i, at(i)); to.set(i, i) } if (v[0] === v[1] || v[1] === v[2] || v[2] === v[0]) continue
    const x = cross(sub(at(v[1]), at(v[0])), sub(at(v[2]), at(v[0]))); if (Math.hypot(...x) < 1e-11) continue; const g = unit(x), l = c.map(light), f = l.every(q => Math.abs(dot(q, g)) > 0.9995); raw.push({ v, c, n: g }); flat.push(f)
    if (f) { for (const i of v) flats.set(i, [...(flats.get(i) ?? []), g]); continue }
    // Round an eased edge, the short sides lead from one face to the next; the long ones run along it.
    const sides = [0, 1, 2].map(k => ({ a: v[k], b: v[(k + 1) % 3], turns: dot(l[k], l[(k + 1) % 3]) < 0.9995, long: Math.hypot(...sub(at(v[k]), at(v[(k + 1) % 3]))) })).filter(s => s.turns).sort((a, b) => a.long - b.long); for (const s of sides.length === 2 ? sides.slice(0, 1) : sides) tie(s.a, s.b)
  }
  const seen = new Set<number>(); for (const s of tied.keys()) {
    if (seen.has(s)) continue; seen.add(s); const all = [s]; for (let i = 0; i < all.length; i++) for (const q of tied.get(all[i])!) if (!seen.has(q)) { seen.add(q); all.push(q) }
    const mid = all.reduce((a, i) => add(a, at(i), 1 / all.length), [0, 0, 0] as V3), planes: [V3, number][] = []; for (const i of all) for (const g of flats.get(i) ?? []) if (!planes.some(p => dot(p[0], g) > 0.999)) planes.push([g, dot(g, sub(at(i), mid))])
    if (planes.length < 2) continue; const o = solve(planes), tip = add(mid, o); if (planes.some(([g, r]) => Math.abs(dot(g, o) - r) > 1e-3) || all.some(i => Math.hypot(...sub(at(i), tip)) > 0.04)) continue
    const r = Math.min(...all); place.set(r, tip); for (const i of all) to.set(i, r)
  }
  const tris: Tri[] = []; for (const t of raw) { const v = t.v.map(i => to.get(i)!) as Tri['v'], p = v.map(i => place.get(i)!); if (v[0] === v[1] || v[1] === v[2] || v[2] === v[0]) continue; const x = cross(sub(p[1], p[0]), sub(p[2], p[0])); if (Math.hypot(...x) > 1e-11) tris.push({ v, c: t.c, n: unit(x) }) }
  // Which triangle runs along each edge, one way and the other. Where more than two meet, or they face against each other, there is nothing to bevel.
  const N = pos.length / 3, half = new Map<number, number>(), bad = new Set<number>(); tris.forEach((t, i) => { for (let k = 0; k < 3; k++) { const e = t.v[k] * N + t.v[(k + 1) % 3]; if (half.has(e)) bad.add(e); else half.set(e, i) } }); for (const e of bad) { half.delete(e); half.delete(e % N * N + Math.floor(e / N)) }
  const lit = (t: number, v: number) => { const q = tris[t]; return light(q.c[q.v.indexOf(v)]) }
  /** Whether a real edge runs from a to b, and not just a line across a flat or rounded face. */
  const sharp = (a: number, b: number) => { const s = half.get(a * N + b), t = half.get(b * N + a); if (s === undefined || t === undefined || dot(tris[s].n, tris[t].n) > 0.866) return false; return !(dot(lit(s, a), lit(t, a)) > 0.95 && dot(lit(s, b), lit(t, b)) > 0.95) }
  return { place, to, tris, half, sharp, lit, N }
}
const name = (a: number, b: number) => a < b ? `${a}-${b}` : `${b}-${a}`
/** The edges with both ends among the picked corners. */
export function edgesAmong(pos: ArrayLike<number>, nor: ArrayLike<number>, first: ArrayLike<number>, on: Iterable<number>, index?: ArrayLike<number>): string[] {
  const j = join(pos, nor, first, index), has = new Set([...on].map(i => j.to.get(i))), out = new Set<string>(); for (const t of j.tris) for (let k = 0; k < 3; k++) { const a = t.v[k], b = t.v[(k + 1) % 3]; if (has.has(a) && has.has(b) && j.sharp(a, b)) out.add(name(a, b)) } return [...out]
}
/** Bevels the piece. Null when it has no edge that can be. A width there is no room for is brought down to what fits. */
export function bevel(pos: ArrayLike<number>, nor: ArrayLike<number>, b: Bevel, first: ArrayLike<number>, index?: ArrayLike<number>): Shape | null {
  const { place, to, tris, half, sharp, lit, N } = join(pos, nor, first, index), own = new Map<string, number>(), wide = new Map<number, number>(); for (const [k, w] of Object.entries(b.edges ?? {})) { const [p, q] = k.split('-').map(i => to.get(+i)); if (p !== undefined && q !== undefined) own.set(name(p, q), w) }
  for (const [e] of half) { const p = Math.floor(e / N), q = e % N; if (p > q || !sharp(p, q)) continue; const w = own.get(name(p, q)) ?? b.all ?? 0; if (w > 0) { wide.set(e, w); wide.set(q * N + p, w) } }
  if (!wide.size) return null
  // Round every place, the triangles that meet there, in order.
  interface Fan { v: number; t: number[]; /** Far ends of the edges between them. */ x: number[]; shut: boolean; /** First triangle of each part that keeps together. */ cuts: number[]; /** With one bevelled edge alone: where the end face begins and ends. */ end?: [number, number] }
  const fans: Fan[] = [], fanOf = new Map<number, number>(), key = (t: number, v: number) => t * 3 + tris[t].v.indexOf(v), after = (t: number, v: number) => tris[t].v[(tris[t].v.indexOf(v) + 1) % 3], before = (t: number, v: number) => tris[t].v[(tris[t].v.indexOf(v) + 2) % 3]
  tris.forEach((T, t0) => { for (const v of T.v) {
    if (fanOf.has(key(t0, v))) continue; let s = t0, shut = false; for (let i = 0; i < tris.length; i++) { const q = half.get(after(s, v) * N + v); if (q === undefined) break; if (q === t0) { shut = true; break } s = q }
    if (shut) { let q = t0; do { if (wide.has(v * N + after(q, v))) { s = q; break } q = half.get(v * N + before(q, v))!; s = t0 } while (q !== t0) }
    const t: number[] = [], x: number[] = []; let q: number | undefined = s; do { t.push(q!); x.push(after(q!, v)); fanOf.set(key(q!, v), fans.length); q = half.get(v * N + before(q!, v)) } while (q !== undefined && q !== s); if (!shut) x.push(before(t[t.length - 1], v))
    const f: Fan = { v, t, x, shut, cuts: [] }; t.forEach((_, i) => { if (!i || wide.has(v * N + x[i])) f.cuts.push(i) }); const any = wide.has(v * N + x[0]) || f.cuts.length > 1; if (!any) f.cuts = []
    else if (shut && f.cuts.length === 1) { const g = x.map((e, i) => i && sharp(v, e) ? i : 0).filter(i => i); if (g.length > 1) f.end = [g[0], g[g.length - 1]]; else f.cuts = [] } fans.push(f)
  } })
  const where: V3[] = new Array(tris.length * 3)
  /** Moves every corner in from the bevelled edges, by a share of their widths. */
  const inset = (share: number) => { for (const f of fans) {
    const V = place.get(f.v)!, m = f.t.length, side = (i: number, t: number, s: number): [V3, V3] => { const d = unit(sub(place.get(f.x[i % f.x.length])!, V)), n = tris[t].n; return [n, s > 0 ? cross(n, d) : cross(d, n)] }, w = (i: number) => (wide.get(f.v * N + f.x[i % f.x.length]) ?? 0) * share
    const put = (a: number, z: number, wa: number, wz: number, from = a, till = z) => { const [n1, p1] = side(a, f.t[a], 1), [n2, p2] = side(z, f.t[z - 1], -1), o = solve([[n1.map(q => q * 3) as V3, 0], [n2.map(q => q * 3) as V3, 0], [p1, wa], [p2, wz]]), most = 5 * Math.max(wa, wz), l = Math.hypot(...o), at = add(V, o, l > most ? most / l : 1); for (let i = from; i < till; i++) where[key(f.t[i], f.v)] = at }
    if (!f.cuts.length) for (const t of f.t) where[key(t, f.v)] = V; else if (f.end) { put(0, f.end[0], w(0), 0, 0, f.end[1]); put(f.end[1], m, 0, w(0)) } else f.cuts.forEach((a, i) => { const z = f.cuts[i + 1] ?? m; put(a, z, w(a), z < m || f.shut ? w(z) : 0) })
  } }
  const small = tris.map(t => { const p = t.v.map(i => place.get(i)!), area = Math.hypot(...cross(sub(p[1], p[0]), sub(p[2], p[0]))); return area / Math.max(...[0, 1, 2].map(k => Math.hypot(...sub(p[k], p[(k + 1) % 3])))) < 5e-5 })
  /** No face may turn over, nor any side of one run backward. */ const fits = () => tris.every((t, i) => small[i] || [0, 1, 2].every(k => dot(sub(where[i * 3 + (k + 1) % 3], where[i * 3 + k]), sub(place.get(t.v[(k + 1) % 3])!, place.get(t.v[k])!)) > 0) && dot(cross(sub(where[i * 3 + 1], where[i * 3]), sub(where[i * 3 + 2], where[i * 3])), t.n) > 0)
  let fit = 1; inset(1); if (!fits()) { let lo = 0, hi = 1; for (let i = 0; i < 11; i++) { const m = (lo + hi) / 2; inset(m); if (fits()) lo = m; else hi = m } fit = lo * 0.98; if (fit < 0.01) return null; inset(fit) }
  const out: Shape = { pos: [], nor: [], from: [], fit }, S = Math.max(1, Math.round(b.steps))
  interface P { p: V3; n: V3 }
  const face = (a: P, c: P, d: P, from: number, even?: boolean) => { const x = cross(sub(c.p, a.p), sub(d.p, a.p)); if (Math.hypot(...x) < 1e-12) return; let g = unit(x); if (dot(g, add(add(a.n, c.n), d.n)) < 0) g = [-g[0], -g[1], -g[2]]; for (const q of [a, c, d]) { out.pos.push(...q.p); out.nor.push(...(even ? g : q.n)); out.from.push(from) } }
  tris.forEach((t, i) => face(...[0, 1, 2].map(k => ({ p: where[i * 3 + k], n: lit(i, t.v[k]) })) as [P, P, P], t.c[0]))
  /** The first triangle of the part one belongs to: two edges that end in the same line then agree on it to the last digit. */ const lead = (f: Fan, t: number) => { if (f.end) return t; const i = f.t.indexOf(t); return f.t[f.cuts.reduce((a, c) => c <= i ? c : a, 0)] }
  // Across an edge from one side to the other: part of a circle where the sides stand square, and of an oval where not.
  const lines = new Map<string, P[]>(), across = (v: number, s: number, t: number, x: number): P[] => {
    const a: P = { p: where[key(s, v)], n: lit(s, v) }, z: P = { p: where[key(t, v)], n: lit(t, v) }; if (S === 1) return [a, z]; const f = fans[fanOf.get(key(s, v))!], id = `${key(s, v)},${key(t, v)}`, had = lines.get(id); if (had) return had
    const V = place.get(v)!, d = unit(sub(place.get(x)!, V)), C = f.shut && f.cuts.length === 2 ? V : add(V, d, dot(d, sub(add(a.p, sub(z.p, a.p), 0.5), V))), w = Math.sqrt(Math.max((1 + dot(lit(lead(f, s), v), lit(lead(f, t), v))) / 2, 0)), l: P[] = []
    for (let i = 0; i <= S; i++) { const u = i / S, A = (1 - u) ** 2, B = 2 * w * u * (1 - u), D = u * u, k = A + B + D; l.push(i === 0 ? a : i === S ? z : { p: [0, 1, 2].map(j => (a.p[j] * A + C[j] * B + z.p[j] * D) / k) as V3, n: unit(add(add([0, 0, 0], a.n, A + B / 2), z.n, D + B / 2)) }) } lines.set(id, l); return l }
  for (const e of wide.keys()) { const v = Math.floor(e / N), x = e % N; if (v > x) continue; const s = half.get(e)!, t = half.get(x * N + v)!, a = across(v, s, t, x), z = across(x, s, t, v), c = tris[s].c[tris[s].v.indexOf(v)]; for (let i = 0; i < S; i++) { face(z[i], a[i], a[i + 1], c, S === 1); face(z[i], a[i + 1], z[i + 1], c, S === 1) } }
  for (const f of fans) {
    if (!f.cuts.length) continue; const m = f.t.length, c = tris[f.t[0]].c[tris[f.t[0]].v.indexOf(f.v)]
    if (f.end) { const t = f.t[f.end[1] - 1], n = tris[t].n, l = across(f.v, f.t[0], f.t[m - 1], f.x[0]), tip = before(t, f.v), s = dot(n, lit(t, f.v)) < 0 ? -1 : 1, nn = n.map(q => q * s) as V3, flat = (q: V3): P => ({ p: q, n: nn }); for (let i = S; i > 0; i--) face(flat(where[key(t, tip)]), flat(l[i].p), flat(l[i - 1].p), tris[t].c[0], true); continue }
    if (f.cuts.length < 3) continue
    // Three or more bevelled edges meet: the hole between them is closed over part of a ball.
    const ring: P[] = [], tips: P[] = f.cuts.map(i => ({ p: where[key(f.t[i], f.v)], n: lit(f.t[i], f.v) })); f.cuts.forEach((_, i) => { const z = f.cuts[i + 1] ?? m; if (z === m && !f.shut) { ring.push({ p: where[key(f.t[m - 1], f.v)], n: lit(f.t[m - 1], f.v) }); return } const l = across(f.v, f.t[z % m], f.t[z - 1], f.x[z % f.x.length]); for (let k = S; k > 0; k--) ring.push(l[k]) })
    const P0 = tips.reduce((a, q) => add(a, q.p, 1 / tips.length), [0, 0, 0] as V3), N0 = tips.reduce((a, q) => add(a, q.n, 1 / tips.length), [0, 0, 0] as V3); let u = 0, v = 0; for (const q of tips) { const n = sub(q.n, N0); u += dot(sub(q.p, P0), n); v += dot(n, n) } const r = v > 1e-6 ? u / v : 0, mid: P = { p: S === 1 || Math.hypot(...N0) < 0.1 ? P0 : add(add(P0, N0, -r), unit(N0), r), n: unit(N0) }
    ring.forEach((q, i) => face(mid, q, ring[(i + 1) % ring.length], c, S === 1))
  }
  return out
}
