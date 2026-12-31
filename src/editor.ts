// The boat editor: a page for building her, not part of the program that is given out (npm run build leaves it out). It draws every piece that ketch.ts and rooms.ts build, and keeps what is changed in edits.json and sizes.json, which they read.
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { TransformControls } from 'three/addons/controls/TransformControls.js'
import { buildKetch } from './render/ketch.ts'
import { buildRooms } from './render/rooms.ts'
import { AREAS, areaOf, objectOf } from './editor-objects.ts'
import { EDITS, firsts, middle, pull, type Edit, type Edits, type Piece } from './render/edits.ts'
import { SIZE, SIZES } from './sim/sizes.ts'
import { STERN } from './sim/ketch.ts'
import { bevel, edgesAmong, type Bevel } from './render/bevel.ts'
type V3 = [number, number, number]
const $ = <E extends HTMLElement = HTMLElement>(q: string) => document.querySelector(q) as E, make = (tag: string, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text; e.className = cls; return e }, button = (text: string, f: () => void) => { const b = make('button', text) as HTMLButtonElement; b.onclick = f; return b }
const NOTES = '#notes', round = (v: number, d = 4) => +v.toFixed(d) + 0, zero = (v: V3 | undefined, to: number) => !v || v.every(q => Math.abs(q - to) < 1e-6)
let edits: Edits = structuredClone(EDITS); const sizes: Record<string, number> = { ...SIZE }

/** A screen that is touched: bigger handles, and one finger or two instead of buttons and keys. */ const TOUCH = matchMedia('(any-pointer: coarse)').matches; document.body.classList.toggle('touch', TOUCH)

// ---- What is drawn.
const view = $('#view'), scene = new T.Scene(), gl = new T.WebGLRenderer({ antialias: true }), wide = new T.PerspectiveCamera(50, 1, 0.02, 200), flat = new T.OrthographicCamera(-8, 8, 5, -5, -50, 100); let cam: T.PerspectiveCamera | T.OrthographicCamera = wide
scene.background = new T.Color(0xdfe7eb); scene.add(new T.HemisphereLight(0xffffff, 0x9aa4a8, 1.75)); const lamp = new T.DirectionalLight(0xffffff, 1.25); scene.add(lamp); gl.setPixelRatio(Math.min(devicePixelRatio, 2)); view.prepend(gl.domElement); gl.localClippingEnabled = true
const plane = new T.Plane(), planes: T.Plane[] = [], orbit = new OrbitControls(wide, gl.domElement), gizmo = new TransformControls(wide, gl.domElement), rings = new TransformControls(wide, gl.domElement), handles = [gizmo, rings], pivot = new T.Object3D(); scene.add(pivot, gizmo.getHelper(), rings.getHelper()); rings.setMode('rotate'); rings.setSpace('local'); rings.showE = rings.showXYZE = false;
// The rings are taken hold of on the line itself, not far to each side, so the piece within them can be dragged.
for (const m of (rings as any)._gizmo.picker.rotate.children as T.Mesh[]) { const g = (m.geometry as any).parameters; if (g?.tube) m.geometry = new T.TorusGeometry(g.radius, TOUCH ? 0.075 : 0.035, 4, 32, g.arc).applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...({ X: [0, -Math.PI / 2, -Math.PI / 2], Y: [Math.PI / 2, 0, 0], Z: [0, 0, -Math.PI / 2] } as Record<string, V3>)[m.name] ?? [0, 0, 0]))) } if (TOUCH) for (const m of (gizmo as any)._gizmo.picker.translate.children as T.Mesh[]) if (/^[XYZ]$/.test(m.name)) m.geometry.scale(m.name === 'X' ? 1 : 0.55, m.name === 'Y' ? 1 : 0.55, m.name === 'Z' ? 1 : 0.55)       // so that a finger beside an arrow drags the piece
gizmo.setSize(TOUCH ? 0.95 : 0.75); rings.setSize(TOUCH ? 1.4 : 1.05); orbit.zoomToCursor = true; orbit.touches = { ONE: T.TOUCH.PAN, TWO: T.TOUCH.DOLLY_ROTATE }
// The mouse works as in Blender: the wheel button turns the view, with Shift it slides it, with Ctrl it zooms. The left button only picks and drags.
orbit.mouseButtons = { LEFT: null, MIDDLE: T.MOUSE.ROTATE, RIGHT: null }
interface Item { p: Piece; mesh: T.Mesh; c: V3; size: V3; /** The object the builder's names put it in. */ first: string; /** The pulled corners and bevels it is drawn with. */ pulled: string; /** Its corners as pulled, before any bevel: faces and corners are picked on these. */ cage: T.BufferGeometry; /** Share of the bevel asked for that it had room for. */ fit?: number }
const items = new Map<string, Item>(), base = new Map<string, Piece>(), hidden = new Set<string>(), picked = new Set<string>()
const pieces: Piece[] = []; buildKetch({}, pieces); buildRooms({}, pieces); for (const p of pieces) base.set(p.id, p)
const extent = (p: Piece): V3 => { const c = middle(p.pos), s: V3 = [0, 0, 0]; p.pos.forEach((v, i) => { s[i % 3] = Math.max(s[i % 3], Math.abs(v - c[i % 3]) * 2) }); return s }
const number = new Map(pieces.map(p => [p.id, +p.id.split('/')[1]]))
/** The object a piece belongs to. */ const objOf = (id: string) => edits[id]?.object ?? items.get(id)!.first
const geos = new Map<string, T.BufferGeometry>()
function lay(id: string, p: Piece): Item {
  const c = middle(p.pos); let g = geos.get(p.id)
  if (!g) { g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p.pos.map((v, i) => v - c[i % 3]), 3)); g.setAttribute('normal', new T.Float32BufferAttribute(p.nor, 3)); const n = p.pos.length / 3, col = new Float32Array(n * 3); for (let i = 0; i < col.length; i++) col[i] = p.col.length === col.length ? p.col[i] : p.col[i % 3]; g.setAttribute('color', new T.BufferAttribute(col, 3)); if (p.index) g.setIndex(p.index); geos.set(p.id, g) }
  const pane = p.shell === 'glass', m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: T.DoubleSide, transparent: pane, opacity: pane ? 0.35 : 1, clippingPlanes: planes }), mesh = new T.Mesh(g, m); mesh.userData.id = id; mesh.matrixAutoUpdate = true; scene.add(mesh)
  const size = extent(p), it: Item = { p, mesh, c, size, first: objectOf(p, c, size, number.get(p.id)!), pulled: '', cage: g }; items.set(id, it); return it
}
for (const p of pieces) lay(p.id, p)
const whole3 = new T.Vector3()
/** Draws a piece anew with its corners pulled and its edges bevelled. The bevel is worked out at the size the piece has, then divided by it again, as the size is laid on when it is drawn. */
function shape(it: Item, e: Edit | undefined, pulled: string, s: number[]) {
  const plain = geos.get(it.p.id)!, { mesh } = it; for (const g of new Set([mesh.geometry, it.cage])) if (g !== plain) g.dispose(); it.pulled = pulled; it.cage = plain
  const lay2 = (pos: number[], nor: number[]) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); return g }
  const pos = it.p.pos.slice(), nor = it.p.nor.slice(); if (e?.points) { pull(pos, nor, e.points, it.p.index); const g = lay2(pos.map((v, i) => v - it.c[i % 3]), nor); g.setAttribute('color', plain.attributes.color); if (it.p.index) g.setIndex(it.p.index); it.cage = g } mesh.geometry = it.cage
  if (e?.bevel) { const b = bevel(pos.map((v, i) => (v - it.c[i % 3]) * s[i % 3]), nor.map((v, i) => v / s[i % 3]), e.bevel, firstsFor(it.p), it.p.index); if (b) { const g = lay2(b.pos.map((v, i) => v / s[i % 3]), b.nor.map((v, i) => v * s[i % 3])), col = plain.attributes.color.array; g.setAttribute('color', new T.Float32BufferAttribute(b.from.flatMap(i => [col[i * 3], col[i * 3 + 1], col[i * 3 + 2]]), 3)); mesh.geometry = g } it.fit = b?.fit ?? 0 }
  it.cage.computeBoundingBox(); mesh.geometry.computeBoundingBox(); mesh.geometry.computeBoundingSphere(); it.cage.boundingBox!.getSize(whole3); it.size = whole3.toArray() as V3
}
/** Puts one piece where the changes say. */
function set(id: string) {
  const e = edits[id]; let it = items.get(id)
  if (!it) { const from = e?.of && base.get(e.of); if (!from) return; it = lay(id, from) } else if (!base.has(id) && !e) { scene.remove(it.mesh); items.delete(id); picked.delete(id); return }
  const { mesh, c } = it, m = e?.move ?? [0, 0, 0], s = e?.size ?? [1, 1, 1], t = e?.turn ?? [0, 0, 0]; mesh.position.set(c[0] + m[0], c[1] + m[1], c[2] + m[2]); mesh.scale.set(...s as V3); mesh.rotation.set(...t.map(d => d * Math.PI / 180) as V3)
  const pulled = e?.points || e?.bevel ? JSON.stringify([e.points, e.bevel, e.bevel && s]) : ''; if (pulled !== it.pulled) shape(it, e, pulled, s)
  const mat = mesh.material as T.MeshStandardMaterial, plain = !!e?.colour; if (mat.vertexColors === plain) { mat.vertexColors = !plain; mat.needsUpdate = true } mat.color.set(e?.colour ?? '#ffffff'); mat.emissive.set(picked.has(id) ? 0x1f6fa5 : 0); mat.emissiveIntensity = 0.55; mesh.visible = !e?.hide && !hidden.has(objOf(id))
}
const setAll = () => { for (const id of new Set([...items.keys(), ...Object.keys(edits)])) if (id !== NOTES) set(id) }

// ---- Keeping the changes, and undoing them.
const past: string[] = [], ahead: string[] = []; let was = JSON.stringify(edits), timer = 0, sending = Promise.resolve()
const say = (s: string) => { $('#saved').textContent = s }
/** What the files held when last read or saved here. */ const kept: Record<string, string> = { edits: was, sizes: JSON.stringify(sizes) }
/** Another device has saved since: nothing more goes out from here until the page is loaded again. */ let stale = false
const outdated = () => { if (stale) return; stale = true; const d = make('div', '', 'stale'); d.append(make('b', 'The boat was changed on another device.'), make('span', 'Load it again to carry on from there. Your very last change here was not saved.'), button('Load it again', () => location.reload())); document.body.append(d); say('Not saved') }
const keep = async (what: 'edits' | 'sizes', all: object) => { if (stale) throw new Error('not saved'); const now = JSON.stringify(all), r = await fetch('/keep/' + what, { method: 'POST', body: `{"was":${kept[what]},"now":${now}}` }).catch(() => null); if (r?.ok) kept[what] = now; if (r?.status === 409) { outdated(); throw new Error('not saved') } if (!r?.ok) { say('Not saved: is the editor window still running?'); throw new Error('not saved') } say('Saved') }
const send = () => { clearTimeout(timer); timer = 0; const now = structuredClone(edits); sending = sending.then(() => keep('edits', now)).catch(() => {}); return sending }
function tidy() { for (const [id, e] of Object.entries(edits)) { if (zero(e.move, 0)) delete e.move; if (zero(e.size, 1)) delete e.size; if (zero(e.turn, 0)) delete e.turn; if (!e.hide) delete e.hide; if (!e.colour) delete e.colour; if (!e.note) delete e.note; if (!e.object) delete e.object; if (e.bevel && !(e.bevel.all! > 0) && !Object.keys(e.bevel.edges ?? {}).length) delete e.bevel; if (e.points) { for (const [k, d] of Object.entries(e.points)) if (zero(d, 0)) delete e.points[k]; if (!Object.keys(e.points).length) delete e.points } if (!Object.keys(e).length) delete edits[id] } }
/** Called once a change is finished. */
function done() { tidy(); const now = JSON.stringify(edits); if (now === was) return; past.push(was); ahead.length = 0; was = now; say('Saving…'); clearTimeout(timer); timer = window.setTimeout(send, 400); show() }
function back(from: string[], to: string[]) { const s = from.pop(); if (s === undefined) return; to.push(was); was = s; edits = JSON.parse(s); setAll(); if (face && !items.has(face.id)) face = null; hold(); say('Saving…'); clearTimeout(timer); timer = window.setTimeout(send, 400); show() }
const leave = () => { if (timer && !stale) { clearTimeout(timer); timer = 0; const now = JSON.stringify(edits); if (navigator.sendBeacon('/keep/edits', `{"was":${kept.edits},"now":${now}}`)) kept.edits = now } }
addEventListener('beforeunload', leave); addEventListener('pagehide', leave)
/** Coming back to the page: if another device has changed the boat meanwhile, and nothing here waits to be saved, she is loaded afresh. */
const same = (a: string, b: string) => { const q = (s: string) => JSON.stringify(Object.entries(JSON.parse(s)).sort((c, d) => c[0] < d[0] ? -1 : 1)); return q(a) === q(b) }
async function fresh() { if (timer || stale || busy) return; await sending; for (const w of ['edits', 'sizes']) { const before = kept[w], r = await fetch('/keep/' + w).catch(() => null); if (r?.ok && !same(await r.text(), before) && kept[w] === before && !timer && !busy) { remember(); return location.reload() } } }
addEventListener('focus', fresh); document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); else fresh() })

// ---- Picking and moving.
const isShown = (id: string) => items.get(id)?.mesh.visible
// ---- Three levels: whole objects, their pieces, and the faces and corners of a piece.
type Level = 'object' | 'piece' | 'face'
let level: Level = 'object'; /** Corners picked on one piece: numbers of the first corner at each place. */ let face: { id: string; on: Set<number> } | null = null
const firstOf = new Map<string, number[]>(), firstsFor = (p: Piece) => { let f = firstOf.get(p.id); if (!f) firstOf.set(p.id, f = firsts(p.pos)); return f }
const corner3 = (id: string, i: number) => new T.Vector3().fromBufferAttribute(items.get(id)!.cage.attributes.position, i)
const facePlaces = () => face ? [...face.on].map(i => corner3(face!.id, i).applyMatrix4(items.get(face!.id)!.mesh.matrixWorld)) : []
const shine = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.65, side: T.DoubleSide, depthTest: false })), dots = new T.Points(new T.BufferGeometry(), new T.PointsMaterial({ color: 0xc2410c, size: 5, sizeAttenuation: false, depthTest: false })); for (const o of [shine, dots]) { o.renderOrder = 8; o.frustumCulled = false; scene.add(o) }
/** Shows which face or corner is picked. */
function overlay() { shine.visible = dots.visible = !!face; if (!face) return; const it = items.get(face.id)!, f = firstsFor(it.p), n = it.p.index ? it.p.index.length : it.p.pos.length / 3, at = (i: number) => it.p.index ? it.p.index[i] : i, tri: T.Vector3[] = []; it.mesh.updateMatrixWorld(); for (let t = 0; t < n; t += 3) { const q = [at(t), at(t + 1), at(t + 2)]; if (q.every(i => face!.on.has(f[i]))) for (const i of q) tri.push(corner3(face.id, i).applyMatrix4(it.mesh.matrixWorld)) } shine.geometry.dispose(); shine.geometry = new T.BufferGeometry().setFromPoints(tri); dots.geometry.dispose(); dots.geometry = new T.BufferGeometry().setFromPoints(face.on.size < 400 ? facePlaces() : []) }
/** The flat face round the place that was clicked, or the corner if the click was close to one. An eased edge up to 12 mm wide goes along with its face, so it stays an eased edge. */
function pickFace(h: T.Intersection, more: boolean) {
  const id = h.object.userData.id as string, it = items.get(id)!, f = firstsFor(it.p), P = it.cage.attributes.position, tris: number[][] = [], n = it.p.index ? it.p.index.length : P.count, at = (i: number) => it.p.index ? it.p.index[i] : i; for (let t = 0; t < n; t += 3) tris.push([f[at(t)], f[at(t + 1)], f[at(t + 2)]])
  const v = (i: number) => corner3(id, i), nor = tris.map(q => { const a = v(q[0]); return v(q[1]).sub(a).cross(v(q[2]).sub(a)).normalize() }), t0 = cageFace(h, it), by = new Map<number, number[]>(); tris.forEach((q, t) => { for (const i of q) by.set(i, [...(by.get(i) ?? []), t]) })
  const w = view.clientWidth, hh = view.clientHeight, screen = (p: T.Vector3) => { const s = p.clone().project(cam); return [(s.x + 1) / 2 * w, (1 - s.y) / 2 * hh] }, here = screen(h.point), on = new Set<number>(); it.mesh.updateMatrixWorld()
  const seen = new Set([t0]), go = [t0]; while (go.length) for (const i of tris[go.pop()!]) for (const t of by.get(i)!) if (!seen.has(t) && Math.abs(nor[t].dot(nor[t0])) > 0.995) { seen.add(t); go.push(t) }
  const flatOn = new Set([...seen].flatMap(t => tris[t])), rim = [...flatOn].filter(i => by.get(i)!.some(t => !seen.has(t)) || by.get(i)!.length < 3), corner = rim.map(i => ({ i, d: Math.hypot(...screen(v(i).applyMatrix4(it.mesh.matrixWorld)).map((q, k) => q - here[k])) })).sort((a, b) => a.d - b.d)[0]
  const start = corner && corner.d < 9 && !isCurve(rim, v, corner.i) ? [corner.i] : [...flatOn], ends = start.map(v), size = it.mesh.scale; for (const i of start) on.add(i)
  if (it.p.kind !== 'plate') { const queue = [...start]; while (queue.length) for (const t of by.get(queue.pop()!)!) for (const i of tris[t]) if (!on.has(i)) { const p = v(i); if (ends.some(q => p.clone().sub(q).multiply(size).length() < 0.012)) { on.add(i); queue.push(i) } } }
  if (more && face?.id === id) { const all = [...on].every(i => face!.on.has(i)); for (const i of on) if (all) face.on.delete(i); else face.on.add(i); if (!face.on.size) face = null } else { const was2 = [...picked]; picked.clear(); picked.add(id); for (const q of [...was2, id]) if (items.has(q)) set(q); face = { id, on } }
  hold(); show()
}
/** The face of the piece without its bevels that lies where it was clicked: the nearest one, straight in from there. */
const probe = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ side: T.DoubleSide }))
function cageFace(h: T.Intersection, it: Item): number {
  if (it.mesh.geometry === it.cage) return h.faceIndex!; probe.geometry = it.cage; it.cage.computeBoundingSphere(); it.mesh.updateMatrixWorld(); probe.matrixWorld.copy(it.mesh.matrixWorld)
  const all = new T.Raycaster(ray.ray.origin, ray.ray.direction).intersectObject(probe, false).sort((a, b) => a.point.distanceTo(h.point) - b.point.distanceTo(h.point)); if (all.length) return all[0].faceIndex!
  const P = it.cage.attributes.position, at = (i: number) => it.p.index ? it.p.index[i] : i, p = it.mesh.worldToLocal(h.point.clone()), t = new T.Triangle(), q = new T.Vector3(); let best = 0, d = Infinity; for (let i = 0; i < (it.p.index?.length ?? P.count); i += 3) { t.a.fromBufferAttribute(P, at(i)); t.b.fromBufferAttribute(P, at(i + 1)); t.c.fromBufferAttribute(P, at(i + 2)); const k = t.closestPointToPoint(p, q).distanceToSquared(p); if (k < d) { d = k; best = i / 3 } } return best
}
/** Along a smooth curve no one point is a corner. */
function isCurve(rim: number[], v: (i: number) => T.Vector3, i: number) { const p = v(i), near2 = rim.filter(q => q !== i).map(q => v(q).sub(p)).filter(d => d.length() > 0.012).sort((a, b) => a.length() - b.length()).slice(0, 2); return near2.length === 2 && near2[0].normalize().dot(near2[1].normalize()) < -0.9 }
function setLevel(l: Level) { level = l; document.querySelectorAll<HTMLElement>('[data-level]').forEach(b => b.classList.toggle('on', b.dataset.level === l)); if (l !== 'face' && face) { face = null; hold(); show() } }
document.querySelectorAll<HTMLElement>('[data-level]').forEach(b => { b.onclick = () => { const id = [...picked][0]; setLevel(b.dataset.level as Level); if (id && items.has(id)) if (level === 'object') pick(whole(objOf(id))); else if (picked.size > 1) pick([]) } })

/** How big what is picked is, along the handles. */ const span = new T.Vector3()
/** The handles stand at the middle of what is picked. */
function hold() { overlay(); if (face) { const b = new T.Box3(), m = items.get(face.id)!.mesh; m.updateMatrixWorld(); for (const p of facePlaces()) b.expandByPoint(p); b.getCenter(pivot.position); b.getSize(span); pivot.scale.set(1, 1, 1); pivot.quaternion.identity(); pivot.updateMatrixWorld(); handles.forEach(h => h.attach(pivot)); return } const b = new T.Box3(); for (const id of picked) { const it = items.get(id); if (it) if (picked.size > 1) b.expandByObject(it.mesh); else { it.mesh.updateMatrixWorld(); const g = it.cage; if (!g.boundingBox) g.computeBoundingBox(); b.expandByPoint(g.boundingBox!.getCenter(new T.Vector3()).applyMatrix4(it.mesh.matrixWorld)) } } if (picked.size && !b.isEmpty()) { b.getCenter(pivot.position); pivot.scale.set(1, 1, 1); if (picked.size === 1) pivot.quaternion.copy(items.get([...picked][0])!.mesh.quaternion); else pivot.quaternion.identity(); pivot.updateMatrixWorld(); b.getSize(span); if (picked.size === 1) { const i = items.get([...picked][0])!; span.set(...i.size).multiply(i.mesh.scale) } handles.forEach(h => h.attach(pivot)) } else handles.forEach(h => h.detach()) }
/** Picked from the list, which then stays in front. */ let fromList = false
function pick(ids: string[], more = false) { face = null; const old = [...picked]; if (!more) picked.clear(); for (const id of ids) if (more && picked.has(id) && ids.length === 1) picked.delete(id); else picked.add(id); for (const id of [...old, ...picked]) if (items.has(id)) set(id); hold(); if (picked.size && tab !== 'picked' && !fromList) setTab('picked'); else show(); if (!fromList) tree() }
const near = (a: V3, b: V3, d: number) => a.every((v, i) => Math.abs(v - b[i]) < d)
/** The piece like this one on the other side of her. */
function twin(id: string): string | null { const it = items.get(id); if (!it || Math.abs(it.c[2]) < 0.02) return null; const c: V3 = [it.c[0], it.c[1], -it.c[2]]; for (const [k, o] of items) if (k !== id && base.has(k) && o.p.what === it.p.what && near(o.c, c, 0.02) && near(o.size, it.size, 0.02)) return k; return null }
let both = false
function put(id: string, e: Edit) { edits[id] = { ...edits[id], ...e }; set(id); const t = both && !picked.has(twin(id) ?? '') ? twin(id) : null; if (t) { const m: Edit = { ...e }; if (e.move) m.move = [e.move[0], e.move[1], -e.move[2]]; if (e.turn) m.turn = [-e.turn[0], -e.turn[1], e.turn[2]]; if (e.bevel) m.bevel = { steps: e.bevel.steps, all: e.bevel.all }; edits[t] = { ...edits[t], ...m }; set(t) } }
let f0: T.Vector3[] = [], p1: Record<string, V3> = {}; const e0 = new Map<string, { at: T.Vector3; q: T.Quaternion; s: T.Vector3 }>(), p0 = new T.Vector3(), q0 = new T.Quaternion()
const begin = () => { e0.clear(); p0.copy(pivot.position); q0.copy(pivot.quaternion); f0 = facePlaces(); p1 = structuredClone(face ? edits[face.id]?.points ?? {} : {}); if (!face) for (const id of picked) { const m = items.get(id)!.mesh; e0.set(id, { at: m.position.clone(), q: m.quaternion.clone(), s: m.scale.clone() }) } }
/** Moves, sizes and turns everything picked, as the handles have been since `begin`. */
function follow() {
  const dq = pivot.quaternion.clone().multiply(q0.clone().invert()), s = pivot.scale, un = q0.clone().invert(), carry = (v: T.Vector3) => v.sub(p0).applyQuaternion(un).multiply(s).applyQuaternion(pivot.quaternion).add(pivot.position)
  if (face) { const it = items.get(face.id)!, back2 = it.mesh.matrixWorld.clone().invert(), points = { ...p1 }; [...face.on].forEach((i, k) => { const q = carry(f0[k].clone()).applyMatrix4(back2); points[i] = [q.x + it.c[0] - it.p.pos[i * 3], q.y + it.c[1] - it.p.pos[i * 3 + 1], q.z + it.c[2] - it.p.pos[i * 3 + 2]].map(v => round(v, 5)) as V3 }); edits[face.id] = { ...edits[face.id], points }; set(face.id); overlay(); return }
  for (const [id, o] of e0) { const it = items.get(id)!, at = carry(o.at.clone()); const r = new T.Euler().setFromQuaternion(dq.clone().multiply(o.q)); put(id, { move: at.toArray().map((v, i) => round(v - it.c[i])) as V3, size: [o.s.x * s.x, o.s.y * s.y, o.s.z * s.z].map(v => round(Math.max(v, 0.001))) as V3, turn: [r.x, r.y, r.z].map(v => round(v * 180 / Math.PI, 2)) as V3 }) }
}
for (const h of handles) { h.addEventListener('dragging-changed', (e: any) => { orbit.enabled = !e.value; busy = e.value ? 'handle' : ''; since = performance.now(); letGo = e.value ? () => { (h as any).reset(); (h as any).pointerUp(null) } : null; if (e.value) begin(); else { hold(); done() } }); h.addEventListener('objectChange', () => { follow(); numbers() }) }
const ray = new T.Raycaster()
const onHandle = () => handles.some(h => h.enabled && h.axis)
/** A line from the eye through a place on the screen. */
const aim = (e: PointerEvent | MouseEvent) => { const r = gl.domElement.getBoundingClientRect(); ray.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam); return ray.ray }
const snapTo = (v: number) => Math.round(v * 1000 / stepMM()) * stepMM() / 1000
/** What a finger or the mouse has hold of: the piece itself, or a handle. */ let busy: 'body' | 'handle' | '' = ''
/** The finger that has it, and where it is. */ let lead = -1, last = [0, 0]
/** Lets go of a piece and puts it back where it was. */ let letGo: (() => void) | null = null, since = 0
/** Fingers on the picture now. */ const fingers = new Set<number>(); let giving = false
/** Gives a finger to the view alone, whatever it stands on. */
const toView = (id: number, x: number, y: number) => { giving = true; handles.forEach(h => { h.enabled = false }); gl.domElement.dispatchEvent(new PointerEvent('pointerdown', { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, buttons: 1 })); handles.forEach(h => { h.enabled = true }); giving = false }
// While one finger holds something the others are not heard. But two fingers set down together mean the view, whatever they landed on, so what the first one has is let go. A tap on a handle is a tap on what is behind it.
for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) addEventListener(type, e0 => {
  const e = e0 as PointerEvent; if (giving) return; const first = e.pointerId === lead, up = type === 'pointerup' || type === 'pointercancel'; if (first) last = [e.clientX, e.clientY]
  if (e.pointerType === 'touch') {
    if (up) fingers.delete(e.pointerId)
    if (type === 'pointerdown' && view.contains(e.target as Node) && !(e.target as HTMLElement).closest('button')) {
      const others = fingers.size; fingers.add(e.pointerId)
      if (others) { e.stopImmediatePropagation(); e.preventDefault(); if (busy) { if (!letGo || busy === 'handle' && performance.now() - since > 500) return; letGo(); toView(lead, last[0], last[1]) } down = [-99, -99]; toView(e.pointerId, e.clientX, e.clientY); return }
    }
    if (up && first && busy === 'handle' && letGo && performance.now() - since < 300 && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 10) { letGo(); held = false; return }
  }
  if (busy && !first) e.stopImmediatePropagation()
}, true)
/** Follows the pointer until it is let go. */
function drag(e: PointerEvent, move: (e: PointerEvent) => void, body = false) {
  orbit.enabled = false; begin(); lead = e.pointerId; last = [e.clientX, e.clientY]; busy = body ? 'body' : 'handle'; since = performance.now(); const from = pivot.position.clone(), wide0 = pivot.scale.clone(), go = (q: PointerEvent) => { move(q); follow(); numbers() }, off = () => { removeEventListener('pointermove', go); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); orbit.enabled = true; busy = ''; letGo = null; $('#dist').textContent = '' }, end = () => { off(); hold(); done() }
  letGo = () => { off(); pivot.position.copy(from); pivot.scale.copy(wide0); follow(); hold(); done(); numbers() }
  addEventListener('pointermove', go); addEventListener('pointerup', end); addEventListener('pointercancel', end); e.preventDefault() }
// ---- Square grips on the six sides: each draws its own side in or out, and the side opposite stays where it is.
const grips = [0, 1, 2].flatMap(i => [-1, 1].map(sign => {
  const el = make('div', '', 'grip'), along = () => new T.Vector3().setComponent(i, sign).applyQuaternion(pivot.quaternion); el.title = 'Drag to resize this side'; el.hidden = true; el.onwheel = e => { gl.domElement.dispatchEvent(new WheelEvent('wheel', e)); e.preventDefault() }; view.append(el)
  el.onpointerdown = e => {
    if (e.button) { gl.domElement.dispatchEvent(new PointerEvent('pointerdown', e)); return } const a = along(), from = pivot.position.clone(), w = span.getComponent(i), on = (q: PointerEvent) => { const r = aim(q), o = r.origin.clone().sub(from), b = a.dot(r.direction), n = 1 - b * b; return n < 1e-3 ? 0 : (a.dot(o) - b * r.direction.dot(o)) / n }, t0 = on(e); el.classList.add('held'); addEventListener('pointerup', () => el.classList.remove('held'), { once: true })
    drag(e, q => { const to = Math.max(snapTo(w + on(q) - t0), 0.002); pivot.scale.setComponent(i, to / w); pivot.position.copy(from).addScaledVector(a, (to - w) / 2); $('#dist').textContent = `${['Length', 'Height', 'Width'][i]} ${Math.round(to * 1000)} mm` })
  }
  return { el, i, along }
}))
const spot = new T.Vector3(), mid = new T.Vector3()
function placeGrips() {
  const w = view.clientWidth, h = view.clientHeight; mid.copy(pivot.position).project(cam); const mx = (mid.x + 1) / 2 * w, my = (1 - mid.y) / 2 * h
  for (const { el, i, along } of grips) {
    const s = span.getComponent(i) * pivot.scale.getComponent(i); if (!picked.size || s < 0.001 || mid.z > 1) { el.hidden = true; continue }
    const a = along(); spot.copy(pivot.position).addScaledVector(a, s / 2).project(cam); let x = (spot.x + 1) / 2 * w, y = (1 - spot.y) / 2 * h; let dx = x - mx, dy = y - my; const d = Math.hypot(dx, dy)
    // On a small piece the grips stand outside the rings, clear of the arrows. Seen end on, there is nothing to pull along.
    const far = 0.05 * (cam === wide ? cam.position.distanceTo(pivot.position) : 8 / flat.zoom), q = spot.copy(pivot.position).addScaledVector(a, far).project(cam), ux = (q.x + 1) / 2 * w - mx, uy = (1 - q.y) / 2 * h - my, u = Math.hypot(ux, uy); if (u < 6 || spot.z > 1) { el.hidden = true; continue }
    const clear = TOUCH ? 140 : 112; if (d < clear) { dx = ux / u * clear; dy = uy / u * clear; x = mx + dx; y = my + dy } el.hidden = x < 0 || y < 0 || x > w || y > h; el.style.left = x + 'px'; el.style.top = y + 'px'
  }
}
/** The same from a number typed in or a key pressed. */
const nudge = (f: () => void) => { if (!picked.size) return; begin(); f(); follow(); hold(); done(); numbers() }
const hit = (e: MouseEvent) => { aim(e); return ray.intersectObjects([...items.values()].filter(i => i.mesh.visible).map(i => i.mesh), false).find(h => planes.every(p => p.distanceToPoint(h.point) > 0)) }
let down = [0, 0], measuring = false, marks: T.Vector3[] = []; const tape = new T.Line(new T.BufferGeometry(), new T.LineBasicMaterial({ color: 0xc2410c, depthTest: false })); tape.renderOrder = 9; tape.frustumCulled = false; scene.add(tape)
/** The last press was a finger's, and when and where the last tap was. */ let touched = false, tap = [0, 0, 0], several = false
/** Where the pointer went down on a handle, so that the click that ends it picks nothing. */ let held = false
view.addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch' && !e.isPrimary) { down = [-99, -99]; return } down = [e.clientX, e.clientY]; lead = e.pointerId; held = false; touched = e.pointerType === 'touch'; if (e.target !== gl.domElement || e.button) return
  for (const h of handles as any[]) if (h.object) h.pointerHover(h._getPointer(e)); rings.enabled = !gizmo.axis; held = onHandle(); addEventListener('pointerup', () => setTimeout(() => { rings.enabled = true }), { once: true }); if (held || measuring) return; const over = hit(e); if (!touched && (e.shiftKey || !over || !picked.has(over.object.userData.id))) return frameIn(e); if (e.shiftKey || !picked.size) return
  // A picked piece is dragged by itself: over the level, or up and down when looked at from the side.
  const h = over; if (!h || !picked.has(h.object.userData.id)) return; const n = cam.getWorldDirection(new T.Vector3()), flatOn = Math.abs(n.y) > 0.45 ? new T.Vector3(0, 1, 0) : Math.abs(n.z) > Math.abs(n.x) ? new T.Vector3(0, 0, 1) : new T.Vector3(1, 0, 0), sheet = new T.Plane().setFromNormalAndCoplanarPoint(flatOn, h.point), at = new T.Vector3(), from = pivot.position.clone(), p = h.point.clone(); let going = false
  orbit.enabled = false; drag(e, q => { if (!going && Math.hypot(q.clientX - down[0], q.clientY - down[1]) < (touched ? 10 : 5)) return; going = true; if (!aim(q).intersectPlane(sheet, at)) return; const d = at.sub(p); pivot.position.set(...from.toArray().map((v, i) => v + snapTo(d.getComponent(i))) as V3); $('#dist').textContent = `${Math.round(d.x * 1000)} forward, ${Math.round(d.y * 1000)} up, ${Math.round(d.z * 1000)} to starboard (mm)` }, true)
}, true)
/** Drawing a frame with the left button picks what lies wholly inside it: objects, pieces, or the corners of the piece in hand. With Shift they are added. */
function frameIn(e: PointerEvent) {
  const r = view.getBoundingClientRect(), box = make('div', '', 'frame'), x0 = e.clientX - r.left, y0 = e.clientY - r.top; let x1 = x0, y1 = y0; busy = 'body'; letGo = null
  const go = (q: PointerEvent) => { x1 = q.clientX - r.left; y1 = q.clientY - r.top; if (!box.isConnected && Math.hypot(x1 - x0, y1 - y0) > 5) view.append(box); Object.assign(box.style, { left: Math.min(x0, x1) + 'px', top: Math.min(y0, y1) + 'px', width: Math.abs(x1 - x0) + 'px', height: Math.abs(y1 - y0) + 'px' }) }
  const end = (q: PointerEvent) => {
    removeEventListener('pointermove', go); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); busy = ''; if (!box.isConnected) return; box.remove(); if (q.type === 'pointercancel') return
    const [a, b, c, d] = [Math.min(x0, x1), Math.max(x0, x1), Math.min(y0, y1), Math.max(y0, y1)], v = new T.Vector3(), inside = (p: T.Vector3) => { const cutOff = planes.some(k => k.distanceToPoint(p) < 0); v.copy(p).project(cam); const x = (v.x + 1) / 2 * r.width, y = (1 - v.y) / 2 * r.height; return !cutOff && v.z < 1 && x >= a && x <= b && y >= c && y <= d }
    const one = [...picked][0]; if (level === 'face' && one && picked.size === 1) { const it = items.get(one)!, on = new Set(q.shiftKey && face ? face.on : []); it.mesh.updateMatrixWorld(); for (const i of new Set(firstsFor(it.p))) if (inside(corner3(one, i).applyMatrix4(it.mesh.matrixWorld))) on.add(i); face = on.size ? { id: one, on } : null; hold(); show(); return }
    const all = new Map<string, boolean>(), p = new T.Vector3(); for (const [id, it] of items) { if (!it.mesh.visible) continue; const k = level === 'object' ? objOf(id) : id; if (all.get(k) === false) continue; if (!it.cage.boundingBox) it.cage.computeBoundingBox(); const g = it.cage.boundingBox!; it.mesh.updateMatrixWorld(); let ok = true; for (let i = 0; i < 8 && ok; i++) ok = inside(p.set(i & 1 ? g.max.x : g.min.x, i & 2 ? g.max.y : g.min.y, i & 4 ? g.max.z : g.min.z).applyMatrix4(it.mesh.matrixWorld)); all.set(k, ok) }
    const ids = [...all].filter(k => k[1]).flatMap(([k]) => level === 'object' ? whole(k) : [k]); pick(q.shiftKey ? [...new Set([...picked, ...ids])] : ids)
  }
  addEventListener('pointermove', go); addEventListener('pointerup', end); addEventListener('pointercancel', end)
}
// The wheel button must not start the browser's own scrolling. Turning the view from the side, the top or the front goes over to the free view, as in Blender.
gl.domElement.addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault() }); view.addEventListener('contextmenu', e => e.preventDefault())
view.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') return; (document.activeElement as HTMLElement | null)?.blur?.(); if (e.button !== 1) return; const slide2 = e.shiftKey, zoom = e.ctrlKey || e.metaKey; if (cam === flat && !slide2 && !zoom) look('free', true); orbit.mouseButtons.MIDDLE = zoom ? T.MOUSE.DOLLY : T.MOUSE.ROTATE }, true)
gl.domElement.addEventListener('click', e => {
  if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > (touched ? 10 : 4) || held) return; const h = hit(e), more = e.shiftKey || several
  if (touched) { const again = e.timeStamp - tap[0] < 400 && Math.hypot(e.clientX - tap[1], e.clientY - tap[2]) < 30; tap = again ? [0, 0, 0] : [e.timeStamp, e.clientX, e.clientY]; if (again && !more && !measuring) return deeper(e) }
  if (measuring) { if (!h) return; if (marks.length > 1) marks = []; marks.push(h.point.clone()); tape.geometry.setFromPoints(marks); tape.visible = marks.length > 1; if (marks.length > 1) { const d = marks[1].clone().sub(marks[0]), mm = (v: number) => Math.round(Math.abs(v) * 1000); $('#dist').textContent = `${mm(d.length())} mm: ${mm(d.x)} along, ${mm(d.y)} up, ${mm(d.z)} across` } else $('#dist').textContent = TOUCH ? 'Now tap the second point' : 'Now click the second point'; return }
  if (!h) return more ? undefined : pick([]); const id = h.object.userData.id as string; if (level === 'face') pickFace(h, more); else { const ids = level === 'object' ? whole(objOf(id)) : [id]; if (more && level === 'object' && ids.every(i => picked.has(i))) pick([...picked].filter(i => !ids.includes(i))); else pick(ids, more) }
})
const whole = (name: string) => [...items.keys()].filter(id => objOf(id) === name && !edits[id]?.hide)
gl.domElement.addEventListener('dblclick', e => { if (!touched) deeper(e) })
/** Goes in from an object to a piece of it, and on to a face. */
function deeper(e: MouseEvent) { const h = !measuring && hit(e); if (!h) return; if (level === 'object') { setLevel('piece'); pick([h.object.userData.id]) } else { setLevel('face'); pickFace(h, false) } }
/** And back out. */
function outward() { const id = [...picked][0]; if (level === 'face' && id) { setLevel('piece'); return pick([id]) } if (level === 'piece' && id) { setLevel('object'); return pick(whole(objOf(id))) } return pick([]) }
$('#out').onclick = outward; $('#several').onclick = () => { several = !several; $('#several').classList.toggle('on', several) }
for (const t of ['gesturestart', 'contextmenu']) view.addEventListener(t, e => { if (TOUCH) e.preventDefault() })
addEventListener('focusout', () => { if (TOUCH) setTimeout(() => scrollTo(0, 0), 60) })       // Safari leaves the page pushed up after its keyboard goes

// ---- The panel on the right.
const right = $('#right'), stepMM = () => +$<HTMLSelectElement>('#step').value
/** What the three places are counted from. */ const PLACE = [['From the stern', 'From stern'], ['Above the water', 'Above water'], ['To starboard', 'To starboard']] as const
let cells: (() => void)[] = []; const numbers = () => cells.forEach(f => f())
function field(name: string, short: string, get: () => number, put: (v: number) => void, step = stepMM()) { const l = make('label', short), i = make('input') as HTMLInputElement; i.type = 'number'; i.step = String(step); i.setAttribute('aria-label', name); i.title = name; const f = () => { if (document.activeElement !== i || !picked.size) i.value = String(get()) }; i.onchange = () => { const v = parseFloat(i.value); if (isFinite(v)) put(v); i.value = String(get()) }; l.append(i); cells.push(f); f(); return l }
const trio = () => make('div', '', 'trio')
// ---- The tabs. Below 1150 dots wide the list of objects is one of them.
let tab = 'picked'; const setTab = (t: string) => { tab = t; document.body.dataset.tab = t; document.querySelectorAll<HTMLElement>('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t)); show() }
document.querySelectorAll<HTMLElement>('#tabs button').forEach(b => { b.onclick = () => { setTab(b.dataset.tab!); if (tab === 'objects') tree() } })
function change1(f: (id: string) => Edit) { for (const id of picked) put(id, f(id)); done() }
function show() {
  $<HTMLButtonElement>('#undo').disabled = !past.length; $<HTMLButtonElement>('#redo').disabled = !ahead.length; right.replaceChildren(); cells = []; document.querySelectorAll<HTMLElement>('.row').forEach(r => r.classList.toggle('on', [...picked].some(id => items.has(id) && objOf(id) === r.dataset.what)))
  if (tab === 'picked' && !picked.size) { right.append(make('h2', 'Nothing selected'), make('p', (TOUCH ? 'Tap' : 'Click') + ' something on the boat, or choose it from the list of objects.')); return }
  if (tab === 'picked' && face) {
    const id = face.id; right.append(make('h2', objOf(id)), make('p', `${face.on.size === 1 ? 'A corner' : `A face or corner (${face.on.size} points)`} of one piece. Drag it by its arrows, resize or turn it, or type where it should be. ${TOUCH ? 'The Several button' : 'Shift'} adds another.`)); const t = trio()
    ;PLACE.forEach(([n, q], i) => { const off = i ? 0 : STERN; t.append(field(n, q, () => Math.round((pivot.position.getComponent(i) - off) * 1000), v => nudge(() => pivot.position.setComponent(i, v / 1000 + off)))) })
    right.append(t); bevelPanel(); const bar = make('div', '', 'bar'); bar.append(button('Put this back', () => { const p = edits[id]?.points; if (p) { edits[id] = { ...edits[id], points: Object.fromEntries(Object.entries(p).filter(([k]) => !face!.on.has(+k))) }; tidy(); set(id); hold(); done(); show() } }), button('Back to the whole piece', () => { setLevel('piece'); pick([id]) })); right.append(bar); return
  }
  if (tab === 'picked') {
    const ids = [...picked], one = ids.length === 1, it = items.get(ids[0])!, what = new Set(ids.map(objOf)), box = () => { const b = new T.Box3(); for (const id of picked) { const i = items.get(id)!; b.expandByObject(i.mesh) } return b }
    right.append(make('h2', what.size === 1 ? [...what][0] : `${what.size} objects`), make('p', level === 'object' ? `The whole object, ${ids.length} ${one ? 'piece' : 'pieces'}. ${TOUCH ? 'Double-tap' : 'Double-click'} it to change one of them.` : one ? `One piece (${it.p.kind}${edits[ids[0]]?.of ? ', a copy' : ''}). ${TOUCH ? 'Double-tap' : 'Double-click'} it to change its faces and corners.` : `${ids.length} pieces together`))
    const t = trio(), t2 = trio(), t3 = trio()
    PLACE.forEach(([n, q], i) => { const off = i ? 0 : STERN; t.append(field(n, q, () => Math.round((pivot.position.getComponent(i) - off) * 1000), v => nudge(() => pivot.position.setComponent(i, v / 1000 + off)))) })
    ;['Length', 'Height', 'Width'].forEach((n, i) => { const now = () => one ? it.size[i] * it.mesh.scale.getComponent(i) : box().getSize(new T.Vector3()).getComponent(i); t2.append(field(n, n, () => Math.round(now() * 1000), v => { const w = now(); if (w > 1e-4 && v > 0) nudge(() => pivot.scale.setComponent(i, v / 1000 / w)) })) })
    if (one) for (const [i, [n, q]] of [['Turn about its length', 'Lean'], ['Turn about the upright', 'Swing'], ['Turn about its width', 'Tip']].entries()) t3.append(field(n, q, () => edits[ids[0]]?.turn?.[i] ?? 0, v => { const r = [...(edits[ids[0]]?.turn ?? [0, 0, 0])] as V3; r[i] = v; put(ids[0], { turn: r }); hold(); done() }, 1))
    right.append(make('h3', 'Position, mm'), t, make('h3', 'Size, mm'), t2); if (one) right.append(make('h3', 'Turn, degrees'), t3)
    bevelPanel(); const tick = make('label', '', 'tick'), c = make('input') as HTMLInputElement; c.type = 'checkbox'; c.checked = both; c.onchange = () => { both = c.checked }; tick.append(c, 'Do the same on her other side'); if (ids.some(twin)) right.append(tick)
    const bar = make('div', '', 'bar'), whats = [...what][0]; if (level === 'piece') bar.append(button('Pick the whole object', () => { setLevel('object'); pick(whole(whats)) }))
    bar.append(button('Copy', () => { const fresh: string[] = []; for (const id of picked) { const of = edits[id]?.of ?? id; let n = 1; while (edits[`${of}+${n}`]) n++; const key = `${of}+${n}`, e = structuredClone(edits[id] ?? {}) as Edit, m = e.move ?? [0, 0, 0]; delete e.note; edits[key] = { ...e, of, object: copyName(objOf(id)), move: [m[0], round(m[1] + 0.05), m[2]] }; set(key); fresh.push(key) } done(); pick(fresh) }), button('Remove', remove), button('Put back as built', () => { for (const id of [...picked]) { delete edits[id]; set(id) } hold(); done(); show() })); right.append(bar)
    const paint = make('div', '', 'bar'), col = make('input') as HTMLInputElement; col.type = 'color'; col.setAttribute('aria-label', 'Colour'); const k = it.p.col; col.value = edits[ids[0]]?.colour ?? '#' + new T.Color(k[0], k[1], k[2]).getHexString(); col.onchange = () => change1(() => ({ colour: col.value })); paint.append(make('span', 'Colour'), col, button('Usual colour', () => change1(() => ({ colour: undefined })))); right.append(paint)
    const called = make('div', '', 'bar'), nm = make('input') as HTMLInputElement; nm.value = what.size === 1 ? [...what][0] : ''; nm.placeholder = 'Name to make these one object'; nm.setAttribute('aria-label', 'Name of the object'); nm.style.flex = '1'; nm.onchange = () => { const name = nm.value.trim(); if (!name) return; for (const id of picked) edits[id] = { ...edits[id], object: name === items.get(id)!.first ? undefined : name }; done(); tree(); show() }; called.append(make('span', 'Name'), nm); right.append(called)
    if (it.p.shell === 'inside' && it.p.moves) right.append(make('p', 'This opens or moves. It is shown closed.'))
    right.append(make('h2', 'Note for Claude')); const n = make('textarea') as HTMLTextAreaElement; n.placeholder = 'What should be different here'; n.value = edits[ids[0]]?.note ?? ''; n.onchange = () => { edits[ids[0]] = { ...edits[ids[0]], note: n.value }; done() }; right.append(n); return
  }
  if (tab === 'objects') return
  if (tab === 'sizes') {
  right.append(make('p', 'The boat is worked out again from these, which takes a few seconds. Single pieces with a place of their own may need moving after.'))
  let head = ''; for (const [key, group, name, first, lo, hi] of SIZES) {
    if (group !== head) right.append(make('h3', head = group)); const d = make('div', '', 'size'), l = make('div'), r = make('input') as HTMLInputElement, i = make('input') as HTMLInputElement; r.type = 'range'; i.type = 'number'; for (const q of [r, i]) { q.min = String(lo * 1000); q.max = String(hi * 1000); q.step = '1'; q.value = String(Math.round(sizes[key] * 1000)); q.setAttribute('aria-label', name) }
    const go = async (v: number) => { if (!isFinite(v)) return; sizes[key] = round(Math.min(Math.max(v / 1000, lo), hi)); say('Working her out again…'); try { if (timer) await send(); await keep('sizes', sizes); remember(); location.reload() } catch { /* said already */ } }; r.oninput = () => { i.value = r.value }; r.onchange = () => go(+r.value); i.onchange = () => go(+i.value); l.append(r, i, 'mm'); if (Math.abs(sizes[key] - first) > 1e-6) l.append(button('Reset', () => go(first * 1000))); d.append(make('div', name), l); right.append(d)
  }
  return }
  right.append(make('h2', 'Notes for Claude')); const n = make('textarea') as HTMLTextAreaElement; n.placeholder = 'Anything about the boat as a whole'; n.value = edits[NOTES]?.note ?? ''; n.onchange = () => { edits[NOTES] = { note: n.value }; done() }; right.append(n)
  const list = Object.keys(edits).filter(id => id !== NOTES); right.append(make('h2', `Changed pieces (${list.length})`)); if (!list.length) right.append(make('p', 'Nothing changed yet.'))
  for (const id of list) { const e = edits[id], d = make('div', '', 'log'), gone = !base.has(e.of ?? id); d.append(make('div', items.has(id) ? `${objOf(id)}, piece ${id.split('/')[1]}` : id)); d.append(make('p', gone ? 'This piece is no longer in the boat.' : [e.of && 'copy', e.hide && 'removed', e.move && 'moved', e.size && 'sized', e.turn && 'turned', e.colour && 'coloured', e.points && 'reshaped', e.bevel && 'bevelled', e.object && `in ${e.object}`, e.note && `note: ${e.note}`].filter(Boolean).join(', '))); if (!gone && !e.hide) d.append(button('Show', () => { see(objOf(id), true); setLevel('piece'); fromList = true; pick([id]); fromList = false; goTo() })); d.append(button(e.hide ? 'Bring back' : 'Put back', () => { delete edits[id]; set(id); done() })); right.append(d) }
}
// ---- Bevels. On whole pieces every sharp edge is taken; with a face or corners picked, the edges between those corners.
let stepsLast = 4; const steps0 = () => edits[face?.id ?? [...picked][0]]?.bevel?.steps ?? stepsLast
const edgesNow = () => { if (!face) return []; const it = items.get(face.id)!; return edgesAmong(it.p.pos, it.p.nor, firstsFor(it.p), face.on, it.p.index) }
const wideNow = () => { if (face) { const b = edits[face.id]?.bevel, w = edgesNow().map(k => b?.edges?.[k] ?? b?.all ?? 0); return w.length ? Math.max(...w) : 0 } return Math.max(...[...picked].map(id => edits[id]?.bevel?.all ?? 0), 0) }
/** Lays a bevel on what is picked, and brings it down to what there is room for. */
function setBevel(width: number, steps: number) {
  const one = (id: string, b: Bevel) => { put(id, { bevel: b }); const it = items.get(id)!, fit = it.fit ?? 1; if (fit > 0 && fit < 1) { const less = (v: number) => round(v * fit, 5); if (b.all !== undefined) b.all = less(b.all); if (b.edges && !b.all) b.edges = Object.fromEntries(Object.entries(b.edges).map(([k, v]) => [k, less(v)])); put(id, { bevel: b }) } }
  if (face) { const b = edits[face.id]?.bevel, on = { ...b?.edges }; for (const k of edgesNow()) if (width > 0 || b?.all) on[k] = width; else delete on[k]; one(face.id, { ...b, steps, edges: on }); overlay() }
  else for (const id of picked) { if (items.get(id)!.p.shell === 'glass') continue; one(id, { steps, all: width }) }
}
function bevelPanel() {
  const n = face ? edgesNow().length : 1, h = make('h3', 'Bevel, mm'); if (!n) { right.append(h, make('p', 'Pick a face, or the corners at both ends of an edge, to bevel it.')); return }
  const t = trio(); t.append(field(face ? `Bevel ${n === 1 ? 'this edge' : `these ${n} edges`}` : 'Bevel every sharp edge', 'Bevel width', () => round(wideNow() * 1000, 1), v => { setBevel(Math.max(v, 0) / 1000, steps0()); hold(); done() }, 1), field('Steps: 1 is a flat bevel, more make it round', 'Steps', steps0, v => { const s = stepsLast = Math.min(Math.max(Math.round(v), 1), 12); if (wideNow()) { setBevel(wideNow(), s); hold(); done() } }, 1)); right.append(h, t)
  if (wideNow()) { const bar = make('div', '', 'bar'); bar.append(button(face ? 'No bevel here' : 'Remove the bevel', () => { setBevel(0, steps0()); if (!face) for (const q of picked) if (edits[q]) delete edits[q].bevel; setAll(); hold(); done() })); right.append(bar) }
}
/** Ctrl+B, as in Blender: the mouse sets how wide, the wheel how many steps, a click keeps it, and Esc or the right button drops it. */
let bevelling = false
function bevelByHand() {
  if (bevelling || busy || !picked.size || face && !edgesNow().length) return; bevelling = true; orbit.enabled = false; const before = JSON.stringify(edits), scale = (cam === wide ? cam.position.distanceTo(pivot.position) * 2 * Math.tan(wide.fov * Math.PI / 360) : 8 / flat.zoom) / view.clientHeight; let steps = steps0(), w = wideNow(), x0: number | null = null, w0 = w
  handles.forEach(q => q.detach()); const lay3 = () => { setBevel(w, steps); $('#dist').textContent = `Bevel ${round(wideNow() * 1000, 1)} mm, ${steps} ${steps === 1 ? 'step' : 'steps'}. Click to keep, Esc to drop.` }
  const move = (e: PointerEvent) => { e.stopImmediatePropagation(); if (x0 === null) x0 = e.clientX; w = round(Math.max(w0 + (e.clientX - x0) * scale, 0)); lay3() }, wheel = (e: WheelEvent) => { e.preventDefault(); e.stopImmediatePropagation(); steps = stepsLast = Math.min(Math.max(steps + (e.deltaY < 0 ? 1 : -1), 1), 12); lay3() }
  const end = (keepIt: boolean) => { removeEventListener('pointermove', move, true); removeEventListener('wheel', wheel, true); removeEventListener('pointerdown', press, true); removeEventListener('keydown', key, true); bevelling = false; orbit.enabled = true; down = [-99, -99]; $('#dist').textContent = ''; if (!keepIt) { edits = JSON.parse(before); setAll() } hold(); done(); show() }
  const press = (e: PointerEvent) => { e.preventDefault(); e.stopImmediatePropagation(); end(e.button === 0) }, key = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); end(e.key === 'Enter') } else e.stopImmediatePropagation() }
  addEventListener('pointermove', move, true); addEventListener('wheel', wheel, { capture: true, passive: false }); addEventListener('pointerdown', press, true); addEventListener('keydown', key, true); lay3()
}
function remove() { for (const id of [...picked]) if (edits[id]?.of) { delete edits[id]; set(id) } else put(id, { hide: true }); picked.clear(); hold(); done(); show() }

// ---- The list on the left.
let groups: string[] = []; const inner = new Set<string>(), shellOf = (w: string) => inner.has(w)
/** Works out the list of objects, and which are below deck. */ const sort = () => { inner.clear(); const all = new Set<string>(); for (const [id, it] of items) { const o = objOf(id); all.add(o); if (it.p.shell === 'inside') inner.add(o) } groups = [...all].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })) }
const copyName = (o: string) => o.endsWith(' (copy)') ? o : `${o} (copy)`
const see = (w: string, on: boolean) => { if (on) hidden.delete(w); else hidden.add(w) }
const opened = new Set<string>()
function tree() {
  sort(); const f = $<HTMLInputElement>('#find').value.trim().toLowerCase(), box = $('#tree'), on = new Set([...picked].map(id => items.has(id) ? objOf(id) : '')); box.replaceChildren()
  for (const area of AREAS) {
    const g = groups.filter(w => areaOf(w) === area && w.toLowerCase().includes(f)); if (!g.length) continue; const d = make('details') as HTMLDetailsElement, h = make('summary', area + ' '), rows = make('div'), off = g.filter(w => hidden.has(w)).length; h.append(make('small', off === g.length ? 'hidden' : off ? `${off} hidden` : '')); d.open = !!f || opened.has(area) || g.some(w => on.has(w)); d.ontoggle = () => { if (f) return; if (d.open) opened.add(area); else opened.delete(area) }; d.append(h, rows); box.append(d)
    const bar = make('div', '', 'bar'); bar.append(button(off ? 'Show these' : 'Hide these', () => { for (const w of g) see(w, off > 0); opened.add(area); setAll(); tree() }), button('Only these', () => { opened.add(area); only(w => g.includes(w)) })); bar.style.margin = '0 0 6px'; rows.append(bar)
    for (const w of g) { const r = make('div', '', 'row' + (hidden.has(w) ? ' off' : '') + (on.has(w) ? ' on' : '')); r.dataset.what = w; const n = button(w, () => { opened.add(area); if (hidden.has(w)) { see(w, true); setAll() } fromList = true; setLevel('object'); pick(whole(w)); fromList = false; goTo(); tree() }); n.className = 'name'; const e = button(hidden.has(w) ? 'Show' : 'Hide', () => { opened.add(area); see(w, hidden.has(w)); setAll(); tree() }); e.className = 'eye'; r.append(n, e); rows.append(r) }
  }
}
$('#find').oninput = tree; function only(f: (w: string) => boolean) { for (const w of groups) see(w, f(w)); setAll(); tree() } $('#all').onclick = () => only(() => true); $('#below').onclick = () => only(shellOf); $('#outer').onclick = () => only(w => !shellOf(w))

// ---- Looking.
function goTo() { const b = new T.Box3(); for (const id of picked) if (isShown(id)) b.expandByObject(items.get(id)!.mesh); if (b.isEmpty()) return; const c = b.getCenter(new T.Vector3()), r = Math.max(b.getSize(new T.Vector3()).length(), 0.3), d = cam.position.clone().sub(orbit.target).normalize(); orbit.target.copy(c); cam.position.copy(c).addScaledVector(d, cam === wide ? r * 1.5 : 20); if (cam === flat) { flat.zoom = 8 / r; flat.updateProjectionMatrix() } orbit.update() }
let looking = 'free'
function look(way: string, keep3 = false) { const t = orbit.target.clone(), from = cam.position.clone().sub(t).normalize(), c = way === 'free' ? wide : flat; looking = way; if (way !== 'free') flat.zoom = cam === wide ? 6 / Math.max(wide.position.distanceTo(t), 0.4) : flat.zoom; cam = c; (orbit as { object: T.Camera }).object = c; handles.forEach(q => { q.camera = c }); const d: Record<string, V3> = { free: [-0.55, 0.5, 0.9], side: [0, 0, 1], top: [0, 1, 0.0001], front: [1, 0, 0] }, v = keep3 ? from : new T.Vector3(...d[way]).normalize(); c.position.copy(t).addScaledVector(v, way === 'free' ? 6 / flat.zoom : 20); orbit.enableRotate = way === 'free'; orbit.touches.TWO = way === 'free' ? T.TOUCH.DOLLY_ROTATE : T.TOUCH.DOLLY_PAN; flat.updateProjectionMatrix(); orbit.update(); lit() }
const lit = () => document.querySelectorAll<HTMLElement>('[data-look]').forEach(b => b.classList.toggle('on', b.dataset.look === looking)); document.querySelectorAll<HTMLElement>('[data-look]').forEach(b => { b.onclick = () => look(b.dataset.look!) })
const snap = () => { gizmo.setTranslationSnap(stepMM() / 1000); rings.setRotationSnap(Math.PI / 180); show() }; $('#step').onchange = snap
const axis = $<HTMLSelectElement>('#axis'), slide = $<HTMLInputElement>('#cut'), RANGE: Record<string, [V3, number, number]> = { y: [[0, -1, 0], -1.6, 3], z: [[0, 0, -1], -1.9, 1.9], x: [[-1, 0, 0], -7.4, 7.7] }
function cut() { planes.length = 0; slide.hidden = !axis.value; const r = RANGE[axis.value]; if (r) { plane.normal.set(...r[0]); plane.constant = r[1] + (r[2] - r[1]) * +slide.value; planes.push(plane) } for (const { mesh } of items.values()) (mesh.material as T.Material).needsUpdate = true }
axis.onchange = cut; slide.oninput = () => { const n = planes.length; if (!n) cut(); else { const r = RANGE[axis.value]; plane.constant = r[1] + (r[2] - r[1]) * +slide.value } }
{ const tip = $('#tip'); if (TOUCH) tip.innerHTML = '<button>Got it</button><b>Tap an object</b>, then drag it to move it. Its arrows move it one way, the white squares resize a side, the rings turn it. One finger beside it slides the view; two fingers turn it and zoom. Double-tap to go in to a piece, and again for a face or corner. Back out returns.'; tip.hidden = localStorage.getItem('editor-tip') === 'read2'; tip.querySelector('button')!.onclick = () => { tip.hidden = true; localStorage.setItem('editor-tip', 'read2') } }
$('#measure').onclick = () => { measuring = !measuring; $('#measure').classList.toggle('on', measuring); $('#dist').textContent = measuring ? (TOUCH ? 'Tap the first point' : 'Click the first point') : ''; marks = []; tape.visible = false; if (measuring) pick([]) }
$('#undo').onclick = () => back(past, ahead); $('#redo').onclick = () => back(ahead, past)
addEventListener('keydown', e => {
  if ((e.target as HTMLElement).matches('input:not([type=range]):not([type=checkbox]),textarea,select')) return; const z = e.key.toLowerCase(); if (e.ctrlKey && z === 'z') { e.preventDefault(); return e.shiftKey ? back(ahead, past) : back(past, ahead) } if (e.ctrlKey && z === 'y') { e.preventDefault(); return back(ahead, past) }
  if (e.ctrlKey && z === 'b') { e.preventDefault(); return bevelByHand() } if (e.ctrlKey || e.metaKey || e.altKey) return
  if (WALK[e.code]) { e.preventDefault(); walk.add(e.code); return }
  if (e.key === 'Escape') return outward(); if (e.key === 'Delete' && picked.size && !face) return remove(); const d: Record<string, V3> = { ArrowRight: [1, 0, 0], ArrowLeft: [-1, 0, 0], ArrowUp: [0, 0, -1], ArrowDown: [0, 0, 1], PageUp: [0, 1, 0], PageDown: [0, -1, 0] }, v = d[e.key]; if (v && picked.size && !(e.target as HTMLElement).matches('input')) { e.preventDefault(); nudge(() => pivot.position.add(new T.Vector3(...v).multiplyScalar(stepMM() / 1000))) }
})
// ---- Moving through her: W and S forward and back the way one looks, A and D to the sides, E and Q up and down, Shift faster. In the side, top and front views W and S go up and down the picture.
const WALK: Record<string, V3> = { KeyW: [0, 0, 1], KeyS: [0, 0, -1], KeyA: [-1, 0, 0], KeyD: [1, 0, 0], KeyE: [0, 1, 0], KeyQ: [0, -1, 0] }, walk = new Set<string>(), pace = new T.Vector3(), wish = new T.Vector3(), ax = new T.Vector3(), ay = new T.Vector3(), az = new T.Vector3(); let quick = false, then = performance.now()
addEventListener('keyup', e => { walk.delete(e.code); quick = e.shiftKey }); addEventListener('keydown', e => { quick = e.shiftKey }); addEventListener('blur', () => walk.clear())
function move() {
  const now = performance.now(), dt = Math.min((now - then) / 1000, 0.1); then = now; wish.set(0, 0, 0); if (!busy && !bevelling) for (const k of walk) wish.add(az.fromArray(WALK[k]))
  if (cam === flat && wish.z) { wish.y += wish.z; wish.z = 0 } if (wish.lengthSq()) wish.normalize().multiplyScalar(quick ? 6 : 1.8); pace.lerp(wish, 1 - Math.exp(-dt * 14)); if (pace.lengthSq() < 1e-5) { pace.set(0, 0, 0); return }
  // What the view turns about comes along, and no further ahead than arm's reach of a cabin, so that turning looks about from where one stands.
  cam.updateMatrixWorld(); cam.matrixWorld.extractBasis(ax, ay, az); if (cam === wide && orbit.getDistance() > 2.5) orbit.target.copy(cam.position).addScaledVector(az, -2.5)
  const d = ax.multiplyScalar(pace.x * dt).addScaledVector(cam === flat ? ay : ay.set(0, 1, 0), pace.y * dt).addScaledVector(az, -pace.z * dt); cam.position.add(d); orbit.target.add(d); orbit.update()
}
/** What is on the screen lives through a reload. */
function remember() { sessionStorage.setItem('editor', JSON.stringify({ at: wide.position.toArray(), to: orbit.target.toArray(), hidden: [...hidden], axis: axis.value, cut: slide.value, look: looking, zoom: flat.zoom })); try { sessionStorage.setItem('editor-undo', JSON.stringify({ was, past: past.slice(-60), ahead })) } catch { /* too long to keep: undo starts afresh */ } }
function fit() { const w = view.clientWidth, h = view.clientHeight; if (!w || !h) return; gl.setSize(w, h); wide.aspect = w / h; wide.updateProjectionMatrix(); flat.left = -4 * w / h; flat.right = 4 * w / h; flat.top = 4; flat.bottom = -4; flat.updateProjectionMatrix() }
new ResizeObserver(fit).observe(view); fit()
{ let s: any = null; try { s = JSON.parse(sessionStorage.getItem('editor') ?? 'null') } catch { /* start afresh */ } wide.position.set(...(s?.at ?? [-6, 5.5, 9]) as V3); orbit.target.set(...(s?.to ?? [0, 0.6, 0]) as V3); for (const w of s?.hidden ?? []) hidden.add(w); axis.value = s?.axis ?? ''; slide.value = s?.cut ?? '0.6'; orbit.update(); if (s && s.look !== 'free') { look(s.look); flat.zoom = s.zoom; flat.updateProjectionMatrix() } }
try { const u = JSON.parse(sessionStorage.getItem('editor-undo') ?? 'null'); if (u?.was === was) { past.push(...u.past); ahead.push(...u.ahead) } } catch { /* start afresh */ }
addEventListener('pagehide', remember); tree(); setAll(); cut(); snap(); lit(); say('Saved as you go')
gl.setAnimationLoop(() => { move(); lamp.position.copy(cam.position).sub(orbit.target).add(new T.Vector3(2, 4, 1)); gl.render(scene, cam); placeGrips() })
;(window as any).editor = { items, pick, whole, setLevel, pivot, edits: () => edits, orbit, cam: () => cam, flat, face: () => face, only, goTo }
