// A chain hanging between a boat's bow and an anchor: the usual curve of a heavy line, part of it lying on the bottom when there is little pull. No graphics.
/** pull: along the level, newtons. top, foot: weight it carries at its upper and lower end. a: size of the curve, metres. lies: metres on the ground. */
export interface Hang { pull: number; top: number; foot: number; a: number; lies: number }
export const newHang = (): Hang => ({ pull: 0, top: 0, foot: 0, a: 1e-3, lies: 0 })
/** high: from the ground to the bow. far: level distance. long: chain let out. weight: newtons a metre in water. */
export function hang(high: number, far: number, long: number, weight: number, out: Hang): Hang {
  high = Math.max(high, 0.1); if (long <= high + 0.01 || far <= long - high) { out.pull = 0; out.top = weight * Math.min(high, long); out.foot = 0; out.a = 1e-3; out.lies = Math.max(long - high, 0); return out }
  const most = Math.sqrt(long * long - high * high), D = Math.min(far, most * 0.9995), hung = (a: number) => Math.sqrt(high * high + 2 * high * a), limit = (long * long - high * high) / (2 * high)
  if (long - hung(limit) + limit * Math.acosh(1 + high / limit) >= D) {
    let lo = 1e-4, hi = limit; for (let i = 0; i < 34; i++) { const a = (lo + hi) / 2; if (long - hung(a) + a * Math.acosh(1 + high / a) < D) lo = a; else hi = a } const s = hung(hi); out.a = hi; out.pull = weight * hi; out.top = weight * s; out.foot = 0; out.lies = long - s
  } else {
    let lo = 1e-3, hi = 30; for (let i = 0; i < 34; i++) { const z = (lo + hi) / 2; if (Math.sinh(z) / z < most / D) lo = z; else hi = z } out.a = D / (2 * hi); out.pull = weight * out.a; const c = high / Math.tanh(hi); out.top = weight / 2 * (c + long); out.foot = Math.max(weight / 2 * (c - long), 0); out.lies = 0
  }
  if (far > D) out.pull += 60000 * (far - D); return out        // pulled bar straight, the links themselves give a little (estimated)
}
/** Where the chain is, q metres along it from the anchor: level distance from the anchor and height over the ground. */
export function onChain(h: Hang, weight: number, far: number, q: number, out: [number, number]) {
  if (h.pull <= 0) { const flat = Math.max(h.lies, 1e-3); out[0] = Math.min(q / flat, 1) * far; out[1] = Math.max(q - flat, 0); return out }
  const u0 = h.foot / weight, a = h.a; if (q < h.lies) { out[0] = q; out[1] = 0; return out } const u = u0 + q - h.lies; out[0] = h.lies + a * (Math.asinh(u / a) - Math.asinh(u0 / a)); out[1] = Math.hypot(a, u) - Math.hypot(a, u0); return out
}
