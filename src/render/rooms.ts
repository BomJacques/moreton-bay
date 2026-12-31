// The rooms below deck, laid out by the user with another assistant (30 December 2026) and fitted here to the hull. Sizes are in metres; x runs from the stern, y from the water, z to starboard.
// The layout, fittings and materials are the user's; the clearances to the hull, the pierced walls and the moving parts are ours.
import * as T from 'three/webgpu'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { belly, sheer, width, STERN } from '../sim/ketch.ts'
import { SIZE } from '../sim/sizes.ts'
import { EDITS, change, isCopy, type Edits, type Piece } from './edits.ts'
type V3 = [number, number, number]
/** What a surface is made of; the shader in cabin.ts paints each. */
export const STUFF = { paint: 0, carpet: 1, wood: 2, cloth: 3, metal: 4, china: 5, rubber: 6, glass: 7, linen: 8, engine: 9, rug: 10, badge: 11, pane: 12 } as const
interface Mat { c: V3; kind: number; grain?: number }
/** Something that opens: where to reach for it, and how far it is open, 0 to 1. */
export interface Use { name: string; at: V3; open: number; want: number; pace: number; set: (k: number) => void }
export interface Rooms { geometry: T.BufferGeometry; /** The glass of the port holes, each pane in the axes of the part it swings with (`part`, as in feel.y). */ panes: T.BufferGeometry; /** Where each moving part stands now, its number less one. */ parts: T.Matrix4[]; uses: Use[]; refresh: () => void }
/** Port holes that are cut through: places along her from the stern, with the side, 1 to starboard. Half sizes of the opening. */
export const PORTS: [number, number][] = [1, 2, 3, 4, 5, 6, 9, 10].flatMap(i => (i === 5 || i === 6 ? [-1] : [-1, 1]).map(s => [10 - i * 0.81, s] as [number, number])), PORT_W = SIZE.portWide / 2, PORT_H = SIZE.portTall / 2, portY = (x: number) => SIZE.portHeight + 0.016 * (x - 5.95)
/** Half sizes of the glass in the opening windows. */ export const SASH_W = PORT_W - 0.012, SASH_H = PORT_H - 0.012
/** Lamps: place, strength against the saloon's, reach in metres. */
export const LAMPS_BELOW: [number, number, number, number][] = [[7.86, 1.5, 0.06, 1], [5.52, 1.42, -1.12, 0.5], [3.0, 1.4, 0.55, 0.6], [3.7, 1.4, -0.68, 0.42], [5.25, 0.55, 1.12, 0.16], [9.72, 1.48, 0.03, 0.4], [9.7, 0.97, -0.72, 0.2], [10.6, 1.05, 0.02, 0.5], [5.0, 0.56, 0.55, 0.22]]
/** Half width and height inside her cabin top, clear of the plating outside. */
export const deck = (s: number) => sheer(STERN + s) - 0.205, beam = (s: number, y: number) => Math.max(0, width(STERN + s, y) - 0.025), sheerLine = (x: number) => beam(x, deck(x)) - 0.575
/** The nearest place to this one, 12 mm clear of her plating: below the deck edge her sides, above it the sides and top of the long cabin. Corners of anything fixed that would stick through are trimmed to it, as joinery is scribed to a hull. */
export function trim(x: number, y: number, z: number): V3 {
  x = Math.min(x, 5.95); const s = x - STERN, rail = sheer(x) - 0.19, w = Math.min(width(x, rail), 9) - 0.56, high = w > 0.1 && s < 10.45, t = Math.max((-1.5 - x) / 3.78, 0); y = Math.max(y, belly(x) + 0.012)
  if (y > rail - 0.012) { if (!high || s < 1.45) y = rail - 0.012; else { z = Math.sign(z) * Math.min(Math.abs(z), w - 0.012); y = Math.min(y, 1.565 + 0.006 * Math.max(x + 1.5, 0) - 0.085 * t * (1.3 - 0.3 * t) + 0.06 * (1 - (z / w) ** 2) - 0.012) } }
  if (y <= rail - 0.012 + 1e-9) z = Math.sign(z) * Math.min(Math.abs(z), Math.max(width(x, y) - 0.012, 0)); return [x, y, z]
}
/** Height of the plates the engine stands on, down in the keel. */ export const WELL = SIZE.engineFloor; /** Where one stands beside it: a foot below the passage (user). */ export const STAND = SIZE.standFloor
/** The after hatch stands proud of the cabin top and is not trimmed. */
const hatchway = (x: number, y: number, z: number) => x > -3.5 && x < -2.35 && z > 0 && z < 0.65 && y > 0.9
/** `edits`: the changes made in the boat editor. `out`: filled with every piece as drawn here, before those changes, for the editor. */
export function buildRooms(edits: Edits = EDITS, out?: Piece[]): Rooms {
/** What is being built now: the name its pieces carry in the boat editor. The pieces under a name are counted in the order they are added, so add new ones at the end of their name. */ let what = 'Side lining'; const label = (s: string) => { what = s }
const mix = (a: number, b: number, t: number) => a + (b - a) * t, scene = new T.Group(), dull = new T.MeshBasicMaterial(), moving: T.Group[] = [], uses: Use[] = [], sashes: T.Group[] = []
const group = () => { const g = new T.Group(); scene.add(g); return g }
/** Marks a group as one that moves on its own. */
const part = (g: T.Group) => { moving.push(g); return g }
const hull=group(),near=group(),low=group(),high=group(),side=group(),bed=group(),chest=group()
const linear = (hex: number): V3 => { const c = new T.Color(hex); return [c.r, c.g, c.b] }
function mat(color: number, kind: number = STUFF.paint): Mat { return { c: linear(color), kind } }
function cloth(color: number, _grain: number) { return mat(color, STUFF.cloth) }
function add(g: T.Object3D, geo: T.BufferGeometry, m: Mat, x = 0, y = 0, z = 0) { const obj = new T.Mesh(geo, dull); obj.position.set(x, y, z); obj.userData.m = m; obj.userData.what = what; g.add(obj); return obj }
function box(g: T.Object3D, m: Mat, a: number, b: number, l: number, h: number, c: number, d: number, r = 0.005) { const s = [b - a, h - l, Math.abs(d - c)], least = Math.min(...s); return add(g, least > 0.004 && r > 0 ? new RoundedBoxGeometry(s[0], s[1], s[2], 1, Math.min(r, least * 0.45)) : new T.BoxGeometry(...s as V3), m, (a + b) / 2, (h + l) / 2, (d + c) / 2) }
/** A curved sheet over u and v, 0 to 1. Fine enough for her curves and no finer. */
function patch(g: T.Object3D, m: Mat, fn: (u: number, v: number) => number[], n = 28, k = 12) {
 n = Math.min(n, 44); k = Math.min(k, 26); const p: number[] = [], idx: number[] = []
 for (let i = 0; i <= n; i++) for (let j = 0; j <= k; j++) { p.push(...fn(i / n, j / k)); const a = i * (k + 1) + j; if (i * j) idx.push(a - k - 2, a - k - 1, a, a, a - 1, a - k - 2) }
 const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(p, 3)); geo.setIndex(idx); geo.computeVertexNormals(); return add(g, geo, m)
}
/** An upright wall along her, with the port holes of one side cut out of it and each with its metal frame set in the lining, with no timber round it (user). */
function pierced(g: T.Object3D, m: Mat, x0: number, x1: number, lo: (x: number) => number, hi: (x: number) => number, z: (x: number) => number, s: number) {
 const holes = PORTS.filter(p => p[1] === s && p[0] > x0 + 0.05 && p[0] < x1 - 0.05).map(p => p[0]).sort((a, b) => a - b), at = [x0, ...holes.flatMap(h => [h - PORT_W, h + PORT_W]), x1]
 for (let i = 0; i + 1 < at.length; i++) { const a = at[i], b = at[i + 1]; if (b - a < 1e-3) continue; const strip = (l: (x: number) => number, h: (x: number) => number) => patch(g, m, (u, v) => { const x = mix(a, b, u); return [x, mix(l(x), h(x), v), z(x)] }, 8, 4); if (i % 2 === 0) strip(lo, hi); else { strip(lo, x => portY(x) - PORT_H); strip(x => portY(x) + PORT_H, hi) } }
 const before = what; what = 'Port holes'
 for (const x of holes) { const f = new T.Group(); g.add(f); f.position.set(x, portY(x), z(x)); f.rotation.y = -Math.atan((z(x + 0.1) - z(x - 0.1)) / 0.2)
  const ring = (q: Mat, w: number, h: number, W: number, H: number, d0: number, d1: number, r: number) => { const [c, d] = s > 0 ? [-d1, -d0] : [d0, d1]; box(f, q, -W, W, h, H, c, d, r); box(f, q, -W, W, -H, -h, c, d, r); box(f, q, -W, -w, -h, h, c, d, r); box(f, q, w, W, -h, h, c, d, r) }
  ring(metal, 0.136, 0.081, 0.166, 0.111, -0.006, 0.03, 0.005); ring(rubber, 0.127, 0.072, 0.14, 0.085, -0.05, 0.026, 0.003)
  // The window itself opens inward and is held shut by two screw clamps with black knobs like three-pointed stars (user). It hangs from its top edge, with the clamps at the foot (user). Every size here is ours.
  const inn = -s, sash = new T.Group(), dogs = new T.Group(), H = 0.099, D = 0.031, P = -0.112, Q = 0.052; f.add(sash, dogs); sashes.push(sash, dogs); sash.position.set(0, H, inn * D); dogs.position.set(0, P, inn * Q)
  /** A box in the axes of a part: along, up and inward from the wall, whatever side it is on. */ const bit = (o: T.Group, q: Mat, a: number, b: number, l: number, h: number, d0: number, d1: number, r = 0) => { const u = o === sash ? D : o === dogs ? Q : 0, w = o === sash ? H : o === dogs ? P : 0, [c, d] = inn > 0 ? [d0 - u, d1 - u] : [u - d1, u - d0]; return box(o, q, a, b, l - w, h - w, c, d, r) }
  for (const [a, b, l, h] of [[-0.152, 0.152, SASH_H, 0.097], [-0.152, 0.152, -0.097, -SASH_H], [-0.152, -SASH_W, -SASH_H, SASH_H], [SASH_W, 0.152, -SASH_H, SASH_H]]) bit(sash, metal, a, b, l, h, 0.031, 0.046, 0.004)
  for (const [a, b, l, h] of [[-0.122, 0.122, SASH_H - 0.004, 0.069], [-0.122, 0.122, -0.069, 0.004 - SASH_H], [-0.122, 0.004 - SASH_W, -SASH_H, SASH_H], [SASH_W - 0.004, 0.122, -SASH_H, SASH_H]]) bit(sash, rubber, a, b, l, h, 0.0335, 0.0435)
  const pane = new T.PlaneGeometry(SASH_W * 2, SASH_H * 2); add(sash, pane, glassPane, 0, -H, inn * (0.0385 - D))
  for (const e of [-1, 1]) { const c = e * 0.09
   { const pin = add(f, new T.CylinderGeometry(0.0055, 0.0055, 0.05, 14), metal, c, H, inn * D); pin.rotation.z = Math.PI / 2; bit(f, metal, c - 0.02, c + 0.02, H + 0.003, H + 0.02, -0.002, 0.035) }
   for (const k of [-1, 1]) { bit(f, metal, c + k * 0.0125 - 0.0035, c + k * 0.0125 + 0.0035, -0.124, -0.1, -0.002, Q + 0.006); bit(sash, metal, c + k * 0.0085 - 0.0035, c + k * 0.0085 + 0.0035, -0.121, -0.09, 0.041, 0.0465) }
   const hinge = add(f, new T.CylinderGeometry(0.0035, 0.0035, 0.036, 12), metal, c, P, inn * Q); hinge.rotation.z = Math.PI / 2
   const bolt = add(dogs, new T.CylinderGeometry(0.004, 0.004, 0.036, 12), metal, c, 0, inn * 0.017); bolt.rotation.x = Math.PI / 2; const washer = add(dogs, new T.CylinderGeometry(0.0095, 0.0095, 0.003, 20), metal, c, 0, inn * 0.0105); washer.rotation.x = Math.PI / 2
   const knob = add(dogs, star, black, c, 0, inn > 0 ? 0.012 : -0.012 - 0.0145); knob.rotation.z = e * 0.35; const boss = add(dogs, new T.CylinderGeometry(0.0065, 0.008, 0.004, 20), black, c, 0, inn * 0.0285); boss.rotation.x = inn * Math.PI / 2 }
  uses.push({ name: 'the port hole', at: [x, portY(x), z(x)], open: 0, want: 0, pace: 0.6, set: v => { dogs.rotation.x = -s * 1.35 * Math.min(v / 0.3, 1); sash.rotation.x = s * 1.5 * Math.max((v - 0.3) / 0.7, 0) } }) }
 what = before
}
const carpet=mat(0xd4ba92,STUFF.carpet),ash=mat(0xede9de),teak=mat(0x823927,STUFF.wood),edge=mat(0x56251c,STUFF.wood),gold=mat(0xaf8242,STUFF.metal),linen=mat(0xf4eedf,STUFF.linen),metal=mat(0xabb8bd,STUFF.metal),rubber=mat(0x29343a,STUFF.rubber),cover=cloth(0x49787d,78)
const glassPane=mat(0x9fc0c4,STUFF.pane),black=mat(0x0b0c0d,STUFF.rubber)
/** The black knob of a port hole's clamp: a star with three rounded points, 44 mm across. */
const star=(()=>{const q=new T.Shape(Array.from({length:30},(_,i)=>{const a=i/30*2*Math.PI,r=.0135+.0065*Math.cos(3*a);return new T.Vector2(r*Math.sin(a),r*Math.cos(a))}));const g=new T.ExtrudeGeometry(q,{depth:.0095,bevelSize:.002,bevelThickness:.0025,bevelSegments:2,curveSegments:1});g.translate(0,0,.0025);return g})()
const aftShift=.3048, start=1.40-aftShift,end=4.30,split=start+1,foot=start+2
const cabin=(s:number)=>Math.max(sheerLine(s),.05)
function roof(s:number,z:number){
 const t=(5.2-s)/3.78
 return 1.55-.085*t*(1.3-.3*t)+.06*(1-(z/cabin(s))**2)
}
for(const sign of [-1,1]){
 const g=sign<0?hull:near
 patch(g,carpet,(u,v)=>{
 const s=mix(start,sign<0?3.52:end,u),y=mix(Math.max(-.16,belly(STERN+s)),deck(s),v)
 return [s,y,sign*beam(s,y)]
 },108,96)
 patch(g,edge,(u,v)=>{
 const s=mix(start,sign<0?3.52:end,u),y=deck(s)-.032*v
 return [s,y,sign*(beam(s,y)-.009)]
 })
 pierced(sign<0?high:side,ash,split,sign>0?3.8:end,deck,s=>roof(s,sign*cabin(s)),s=>sign*cabin(s),sign)
 patch(sign<0?high:side,ash,(u,v)=>{
 const s=mix(split,sign>0?3.8:end,u),y=deck(s)
 return [s,y,sign*mix(cabin(s),beam(s,y),v)]
 })
}
label('After cabin floor and end wall')
patch(hull,carpet,(u,v)=>{
 const s=mix(1.805,end,u);return [s,-.16,(s>=3.52?v:2*v-1)*beam(s,-.16)]
})
patch(hull,carpet,(u,v)=>{
 const y=mix(belly(start+STERN),deck(start),u)
 return [start-.001,y+.05*u**8*(1-(2*v-1)**2), (2*v-1)*beam(start,y)]
})
label('After cabin ceiling')
for(const [g,a,b,raised] of [[low,start,split,false],[high,split,3.24,true]] as [T.Group,number,number,boolean][]){
 const pt=(u: number,v: number,h=0)=>{
 const s=mix(a,b,u),z=raised?mix(-cabin(s),cabin(s),v):(2*v-1)*beam(s,deck(s))
 return [s,(raised?roof(s,z):deck(s)+.05*(1-(2*v-1)**2))+h,z]
 }
 patch(g,raised?ash:carpet,(u,v)=>pt(u,v,-.043))
 for(const j of [0,1]){
 if(j===1 && raised)patch(g,teak,(u,v)=>pt(j,u,-.043*v))
 patch(g,teak,(u,v)=>pt(u,j,-.043*v))
 }
}
patch(high,ash,(u,v)=>{
 const z=mix(-cabin(split),cabin(split),u)
 return [split,mix(deck(split),roof(split,z),v),z]
})
// The locker follows the rising bilge. Stations are measured from the stern.
label('After cabin lockers')
const locker=group()
function bottom(s: number,z: number){
 let lo=Math.max(-.16,belly(s+STERN)),hi=.75
 for(let i=0;i<18;i++){
  const y=(lo+hi)/2
  if(beam(s,y)<Math.abs(z))lo=y;else hi=y
 }
 return hi
}
// Scribe each layer at its own height against the carpeted port hull.
function port(s: number,y: number){return -beam(s,y)+.009}
function fitted(g: T.Object3D,m: Mat,a: number,b: number,lo: number,hi: number,right: number,r=.003,inset=0){
 const lines=(n: number,l: number)=>{const e=Math.min(r/l,.49),t=[0,e*.3,e];for(let i=1;i<n;i++)t.push(mix(e,1-e,i/n));return [...t,1-e,1-e*.3,1]}
 const X=lines(Math.max(2,Math.ceil((b-a)*9)),b-a),Y=lines(Math.max(2,Math.ceil((hi-lo)*12)),hi-lo),Z=lines(5,1),p: number[]=[],idx: number[]=[]
 const face=(P: number[],Q: number[],at: (u: number,v: number)=>number[])=>{const o=p.length/3;for(const u of P)for(const v of Q){
  const [s,t,w]=at(u,v),x=mix(a,b,s),y=mix(lo,hi,t),left=port(x,y)+inset,z=mix(left,right,w),c=(v: number,l: number,h: number)=>Math.min(Math.max(v,l),h)
  const q=new T.Vector3(c(x,a+r,b-r),c(y,lo+r,hi-r),c(z,left+r,right-r)),d=new T.Vector3(x,y,z).sub(q);if(d.lengthSq()>1e-12)q.add(d.normalize().multiplyScalar(r))
  p.push(q.x,q.y,Math.max(q.z,port(q.x,q.y)+inset))}
  const k=Q.length;for(let i=1;i<P.length;i++)for(let j=1;j<k;j++){const c=o+i*k+j;idx.push(c-k-1,c-k,c,c,c-1,c-k-1)}}
 for(const e of [0,1]){face(X,Y,(u,v)=>[u,v,e]);face(X,Z,(u,v)=>[u,e,v]);face(Y,Z,(u,v)=>[e,u,v])}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setIndex(idx);geo.computeVertexNormals()
 return add(g,geo,m)
}
patch(locker,edge,(u,v)=>{
 const s=start+2*u,z=mix(port(s,.17),Math.min(.58,beam(s,.17)),v)
 return [s,Math.min(.185,bottom(s,z)+.017),z]
},96,96)
patch(locker,teak,(u,v)=>{
 const s=start+2*u
 const z=Math.min(.58,beam(s,.19));return [s,mix(bottom(s,z),.19,v),z]
})
for(const s of [start,foot])patch(locker,teak,(u,v)=>{
 const z=mix(port(s,.19),Math.min(.58,beam(s,.19)),u)
 return [s,mix(Math.min(.18,bottom(s,z)),.19,v),z]
})
box(locker,edge,start+.26,foot,.147,.187,.554,.578)
for(const s of [start+.015,foot-.015])fitted(locker,edge,s-.012,s+.012,.143,.187,.58)
for(let i=0;i<2;i++)fitted(bed,edge,start+i,split-.002+i,.185,.22,.58)
const sail=cloth(0xeae3ca,62),canvas=cloth(0xbac8ca,60),webbing=cloth(0x3d575e,50)
function foldedSail(x: number,z: number,length: number,breadth: number,base: number,count: number,material: Mat){
 for(let i=0;i<count;i++){
  const a=x+.014*Math.sin(i*2),b=z+.012*Math.cos(i*3),y=base+i*.032
  const fold=box(locker,material,a,a+length,y,y+.039,b,b+breadth,.019)
  fold.rotation.y=.02*Math.sin(i*3)
 }
 for(const t of [.22,.78]){
 const a=x+length*t
 box(locker,webbing,a,a+.034,base+count*.032+.006,base+count*.032+.011,z-.012,z+breadth+.012)
 for(const b of [z-.014,z+breadth+.01])box(locker,webbing,a,a+.034,base,base+count*.032+.01,b,b+.005)
 }
}
foldedSail(1.76,-.46,1.26,.58,.005,5,sail)
foldedSail(2.06,.19,.94,.32,-.066,7,canvas)
foldedSail(2.27,-.76,.72,.23,-.05,6,sail)
foldedSail(1.48,-.32,.21,.64,.052,3,canvas)
fitted(bed,linen,start,foot,.22,.35,.58,.043)
fitted(bed,cover,start+.56,foot+.005,.304,.386,.584,.033)
fitted(bed,linen,start+.546,start+.716,.376,.408,.577,.014)
for(const z of [-.46,.22]){
 const pillow=box(bed,linen,start+.072,start+.50,.35,.469,z-.302,z+.302,.056)
 pillow.rotation.y=z*.08
}
for(const x of [foot-.256,foot-.23,foot-.18])fitted(bed,linen,x,x+.012,.385,.388,.54,.001,.04)

// Fitted carcass and top, scribed to the starboard hull lining.
for(const [y,z,a,b,m] of [[.225,1.07,1.64,3.01,teak],[.694,1.052,1.62,3.03,edge],[.731,1.052,1.62,3.03,teak]] as [number,number,number,number,Mat][]){
 patch(chest,m,(u,v)=>{
  const s=mix(a,b,u)
  return [s,y,mix(z,beam(s,y),v)]
 })
}
for(const x of [1.64,3.01,1.62,3.03]){
 const cap=x===1.62||x===3.03
 patch(chest,cap?edge:teak,(u,v)=>{
 const y=cap?mix(.694,.731,v):mix(.225,.694,v)
 return [x,y,mix(cap?1.052:1.07,beam(x,y),u)]
 })
}
box(chest,edge,1.62,3.03,.694,.7295,1.052,1.072)
box(chest,teak,1.64,3.01,.225,.694,1.07,1.09)
patch(chest,edge,(u,v)=>{
 const s=mix(1.64,3.01,u)
 return [s,mix(bottom(s,1.09),.225,v),1.09]
})
for(let j=0;j<3;j++)for(let i=0;i<2;i++){
 const x=1.66+i*.67,y=.241+j*.148
 box(chest,edge,x,x+.651,y,y+.139,1.056,1.073)
 box(chest,teak,x+.005,x+.646,y+.005,y+.134,1.047,1.056)
 add(chest,new T.CylinderGeometry(.021,.017,.026,20),gold,x+.325,y+.07,1.035).rotation.x=Math.PI/2
}

label('After hatch and ladder')
// Companionway in local coordinates: positive X is the direction of ascent.
const stairs=group(),lid=part(new T.Group()),board=part(new T.Group())
stairs.add(lid,board)
const bronze=mat(0xb48b52,STUFF.metal),shadow=mat(0x3f261e,STUFF.wood)
function rod(g: T.Object3D,m: Mat,a: number[],b: number[],r: number){
 const A=new T.Vector3(...a),B=new T.Vector3(...b),axis=B.clone().sub(A)
 const o=add(g,new T.CylinderGeometry(r,r,axis.length(),20),m,...A.lerp(B,.5).toArray())
 o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize())
}
function timber(g: T.Object3D,m: Mat,a: number[],b: number[],w: number,h: number){
 const axis=new T.Vector3(...b).sub(new T.Vector3(...a))
 const obj=add(g,new RoundedBoxGeometry(axis.length(),h,w,2,.006),m,...a.map((v: number,i: number)=>(v+b[i])/2))
 obj.rotation.z=Math.atan2(axis.y,axis.x)
}
function hook(g: T.Object3D,x: number,y: number,z: number){
 const pts=[[0,0,0],[.024,0,0],[.04,-.008,.03],[.04,-.008,.122],[.04,-.017,.14],[.04,-.043,.14]]
 const curve=new T.CatmullRomCurve3(pts.map(v=>new T.Vector3(x+v[0],y+v[1],z+v[2])))
 add(g,new T.TubeGeometry(curve,26,.005,8,false),bronze)
 for(const dz of [0,.14]){
 box(g,bronze,x-.004,x+.003,y-.032,y+.018,z+dz-.014,z+dz+.014)
 add(g,new T.TorusGeometry(.013,.003,8,20),bronze,x+.027,y-.013,z+dz).rotation.x=Math.PI/2
 }
}
const span=.54, sill=.95, cap=1.58
stairs.position.set(3.87,0,.32)
// The cockpit's after plate, lined below the hatch board. The board drops behind it.
box(high,ash,3.798,3.81,.6,.955,.016,.622)
for(const sign of [-1,1]){
 const z=sign*span/2
 timber(stairs,teak,[-.33,-.124,z],[.34,sill-.02,z],.042,.116)
 box(stairs,teak,-.023,.035,sill-.04,cap,z-.022,z+.022)
 box(stairs,edge,-.007,.018,sill,cap,z-.034,z+.034)
 box(stairs,teak,-.631,.02,cap-.054,cap+.016,z-.033,z+.033)
 box(stairs,ash,0,.45,sill-.02,cap-.02,z-.026,z+.026)
}
for(let j=0;j<4;j++){
 const y=-.16+(j+1)*(sill+.16)/5,x=-.33+(j+1)*.134
 box(stairs,teak,x-.093,x+.081,y-.041,y,-.254,.254,.009)
 for(const d of [-.068,-.052])box(stairs,edge,x+d,x+d+.006,y-.001,y+.001,-.23,.23,.001)
 for(const sign of [-1,1])rod(stairs,bronze,[x,y,sign*.224],[x,y+.002,sign*.224],.006)
}
box(stairs,edge,.228,.446,sill-.048,sill,-.269,.269)
box(stairs,teak,-.027,.031,sill-.041,sill,-.266,.266)
box(board,teak,-.021,.007,sill,cap-.012,-.248,.248,.005)
for(let j=1;j<5;j++)box(board,edge,-.022,.008,sill+j*.123,sill+j*.123+.003,-.244,.244)
hook(board,.008,cap-.089,.116)
box(board,bronze,-.03,-.022,cap-.101,cap-.061,.079,.235)
rod(board,bronze,[-.05,cap-.078,.10],[-.05,cap-.078,.218],.006)
for(const z of [.10,.218])rod(board,bronze,[-.05,cap-.078,z],[-.024,cap-.078,z],.007)
lid.position.set(-.629,cap+.024,0)
box(lid,ash,0,.674,-.014,.028,-.323,.323,.011)
box(lid,teak,.017,.654,-.028,-.014,-.294,.294)
// Its top is laid with timber slats like the cockpit seats, along her and in the same two shades (user).
box(lid,edge,.006,.668,.027,.032,-.317,.317,.001)
for(let i=0;i<8;i++){const w=.634/8,z=-.317+i*w;box(lid,mat(i%3===1?0x8c6136:0x976b3b,STUFF.wood),.004,.67,.031,.054,z+.002,z+w-.002,.004)}
for(const z of [-.195,.195]){
 rod(stairs,bronze,[-.629,cap+.024,z-.047],[-.629,cap+.024,z+.047],.012)
 box(lid,bronze,.003,.089,.053,.058,z-.028,z+.028)
}

for(const [a,b] of [[-1,.018],[.622,1]] as const)patch(high,ash,(u,v)=>{const x=mix(3.24,3.87,u),w=cabin(x),z=mix(a===-1?-w:a,b===1?w:b,v);return [x,roof(x,z)-.02,z]})
box(stairs,ash,.34,.47,-.16,.93,-.3,.30)

box(stairs,ash,.006,.47,-.16,1.52,.29,.49)
box(stairs,teak,0,.035,-.16,1.53,.46,.5)
box(stairs,teak,0,.035,-.16,1.53,-.34,-.30)
box(high,ash,3.87,4.30,1.49,1.52,.64,1.0)
box(high,ash,3.52,4.285,1.46,1.49,-1.0,0)

label('Wet room')
// Deck margins and shared head/shower. X is station from stern.
const head=group(),partitions=group(),details=group()
const porcelain=mat(0xf7f6ed,STUFF.china),pan=mat(0xb2d0d0,STUFF.china)
// Wet-room sole, perimeter lip and drain beside the ladder
// Continuous smooth finish follows the shell up to the underside of the side deck.
const rear=(x: number,y: number)=>-beam(x,y)+.004
patch(head,ash,(u,v)=>{
 const x=mix(3.52,4.285,u),y=mix(-.09,deck(x),v)
 return [x,y,rear(x,y)]
},72,64)
patch(head,pan,(u,v)=>{
 const x=mix(3.52,4.285,u)
 return [x,-.088,mix(rear(x,-.088),0,v)]
})
for(const x of [3.52,4.28]){
 patch(partitions,ash,(u,v)=>{
 const y=mix(-.088,deck(x),v)
 return [x,y,mix(rear(x,y),-1.02,u)]
 })
 const e=x<4?x+.003:x-.015;box(head,edge,e,e+.012,-.087,-.039,rear(x,-.088),-1.01)
}
patch(partitions,ash,(u,v)=>{
 const x=mix(3.52,4.28,u)
 return [x,mix(deck(x)-.044,1.495,v),-1.03]
})
patch(partitions,ash,(u,v)=>{
 const x=mix(3.52,4.28,u)
 return [x,deck(x)-.042,mix(rear(x,deck(x)-.042),-1.03,v)]
})
box(head,porcelain,3.53,4.28,-.09,-.041,-.03,-.003)
for(const x of [3.53,4.246])box(head,teak,x,x+.03,-.09,-.038,-1.01,0)
patch(partitions,ash,(u,v)=>[4.295,mix(deck(4.295)-.05,1.535,v),mix(-cabin(4.295),-1.0,u)])
box(partitions,ash,4.27,4.32,1.485,1.53,-1.0,.02)
box(head,pan,3.57,3.99,-.087,-.072,-.365,-.03)
for(let j=0;j<8;j++)box(head,ash,3.578+j*.05,3.618+j*.05,-.071,-.064,-.357,-.038,.002)
function disc(g: T.Object3D,m: Mat,x: number,y: number,z: number,r: number,h: number){return add(g,new T.CylinderGeometry(r,r,h,40),m,x,y,z)}
disc(head,metal,3.78,-.06,-.20,.052,.009)
for(let j=-2;j<=2;j++)box(head,rubber,3.75,3.81,-.056,-.054,-.203+j*.013,-.198+j*.013,.001)
label('Toilet, wet room')
// Porcelain bowl faces toward the shower
const tx=3.785,tz=rear(tx,.19)+.265
box(head,porcelain,tx-.12,tx+.12,-.088,.055,tz-.145,tz+.108,.035)
const profile=[[.005,.061],[.08,.06],[.117,.089],[.137,.161],[.148,.209],[.16,.217],[.166,.209],[.165,.168],[.117,.075],[.092,.029],[.096,-.054],[.005,-.054]]
const bowl=add(head,new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),56),porcelain,tx,0,tz)
bowl.scale.z=1.28
const seat=add(head,new T.TorusGeometry(.154,.023,14,60),ash,tx,.236,tz)
seat.rotation.x=Math.PI/2;seat.scale.y=1.25
disc(head,mat(0x557882,STUFF.china),tx,.065,tz,.077,.005).scale.z=1.25
box(head,porcelain,tx-.131,tx+.131,.14,.24,tz-.262,tz-.163,.02)
rod(head,metal,[4.008,.005,tz-.112],[4.008,.24,tz-.112],.02)
rod(head,rubber,[3.965,.24,tz-.112],[4.051,.24,tz-.112],.013)
label('Wet room door and walls')
// Open door, hinges and bulkheads
for(const [a,b] of [[-1.03,-.74],[-.29,.008]]){
 box(partitions,ash,3.515,3.55,-.13,1.49,a,b)
 box(head,edge,3.51,3.554,-.11,-.018,a,b)
}
box(partitions,ash,4.25,4.285,-.13,1.5,-1.03,0)
box(partitions,ash,3.53,4.26,-.13,1.49,-.024,.01)

for(const z of [-.744,-.295])box(partitions,teak,3.493,3.561,-.10,1.45,z-.017,z+.017)
box(partitions,teak,3.49,3.56,1.41,1.48,-.75,-.28)
const door=part(new T.Group());scene.add(door);door.position.set(3.51,0,-.74)
box(door,teak,-.012,.012,-.035,1.405,0,.44)
box(door,edge,-.017,.017,.035,1.342,.041,.397)
box(door,teak,-.019,.019,.05,1.325,.055,.382)
rod(door,bronze,[-.05,.72,.383],[.05,.72,.383],.024)
for(const y of [.11,.68,1.29])rod(door,bronze,[0,y,0],[0,y+.062,0],.01)
label('Shower')
// Riser, shower head and taps
rod(details,metal,[3.947,.31,-.059],[3.947,1.31,-.059],.014)
rod(details,metal,[3.947,1.31,-.059],[3.947,1.31,-.213],.014)
disc(details,metal,3.947,1.292,-.21,.065,.03)
disc(details,rubber,3.947,1.272,-.21,.055,.008)
for(const x of [3.858,4.036]){
 rod(details,metal,[x,.38,-.023],[x,.38,-.09],.024)
 rod(details,metal,[x-.041,.38,-.094],[x+.041,.38,-.094],.009)
}

function installPassage(){
const room=new T.Group()
scene.add(room);room.position.x=6.7
function block(a: number,b: number,lo: number,hi: number,l: number,r: number,color: number|Mat,group: T.Object3D=room){return box(group,typeof color==='number'?tint(color):color,a-6.7,b-6.7,lo,hi,l,r,.003)}
function tint(c: number): Mat {return mat(c,c===wood||c===trim?STUFF.wood:c===green||c===dark||c===iron?STUFF.engine:c===steel||c===brass?STUFF.metal:c===slate?STUFF.rubber:STUFF.paint)}
function cyl0(x: number,y: number,z: number,r: number,h: number,c: number){return add(room,new T.CylinderGeometry(r,r,h,14),tint(c),x-6.7,y,z)}
const green=0x207457, dark=0x143f37, iron=0x303b41, steel=0xa2adb0, brass=0xb58340
const ivory=0xe5e1d4,wood=0x823927,trim=0x56251c,slate=0x455b62
label('Engine room')
// Dimensions measured from stern and waterline, metres
// One steps down a foot through the hatch to a narrow place to stand, and the engine is let into the keel some way below that (user). How much further is estimated from the hull's own shape, which allows no more at the engine's after end.
{ const plate=mat(0x8f8a7c,STUFF.engine),sole=mat(0x4a5053,STUFF.engine),z=(s:number,y:number,side:number)=>side*Math.min(side<0?.61:.87,beam(s,y)-.012),W=WELL
  for(const side of [-1,1]){patch(hull,plate,(u,v)=>{const s=mix(4.31,6.13,u),y=mix(W,-.33,v);return [s,y,z(s,y,side)]},30,14)
    for(let i=0;i<5;i++){const s=4.62+i*.31,deep=.036,face=(a:number,b:number,c:number,d:number)=>patch(hull,plate,(u,v)=>{const y=mix(W,-.33,v);return [mix(a,b,u),y,z(s,y,side)-side*mix(c,d,u)]},1,14);face(s-.02,s+.02,deep,deep);face(s-.004,s-.004,0,deep);face(s+.004,s+.004,0,deep)}}
  patch(hull,sole,(u,v)=>{const s=mix(4.31,6.13,u);return [s,W,mix(z(s,W,-1),z(s,W,1),v)]},24,6)
  // Where one stands, with the edge that drops to the engine.
  patch(hull,sole,(u,v)=>{const s=mix(4.31,6.13,u);return [s,STAND,mix(.33,z(s,STAND,1),v)]},24,4);patch(hull,plate,(u,v)=>[mix(4.31,6.13,u),mix(W,STAND,v),.33],12,2);block(4.31,6.13,STAND-.03,STAND+.004,.318,.336,steel)
  // Overhead: the underside of the cockpit's sole, on beams.
  patch(hull,plate,(u,v)=>[mix(4.31,6.13,u),.634,mix(-.58,.84,v)],4,4);for(let i=0;i<5;i++)block(4.58+i*.33,4.615+i*.33,.58,.632,-.58,.84,plate)
  for(const s of [4.32,6.12])patch(hull,plate,(u,v)=>{const y=mix(W,-.33,v);return [s,y,mix(z(s,y,-1),z(s,y,1),u)]},12,14)
}
block(5.14,5.765,-.40,-.298,.85,.9,trim)
label('Fuel tanks and batteries')
// Tanks each side and the batteries leave no more room than that: what stands there is invented, how tight it was is remembered.
block(4.5,6.02,-.24,.36,-.6,-.42,mat(0x9aa09c,STUFF.engine));for(const s of [4.8,5.7])block(s,s+.03,-.245,.365,-.605,-.414,steel);cyl0(5.95,.38,-.5,.03,.05,brass)
block(4.40,5.08,-.26,.34,.57,.815,mat(0x9aa09c,STUFF.engine));for(const s of [4.55,4.92])block(s,s+.03,-.265,.345,.564,.82,steel);cyl0(4.5,.36,.69,.03,.05,brass)
for(const s of [4.42,4.64]){block(s,s+.2,STAND+.004,-.40,.345,.505,0x15191b);block(s+.004,s+.196,-.4,-.385,.349,.501,slate);for(const x of [.05,.15])cyl0(s+x,-.375,.385,.011,.02,brass)}
label('Engine room walls and hatch')
block(4.3,4.35,-.34,.61,-.61,.87,ivory)
block(4.35,6.16,-.34,.61,-.61,-.56,ivory)
block(6.11,6.16,-.34,.61,-.56,.87,ivory)
block(6.10,6.13,-.34,.61,-.6,.86,ivory)
block(4.35,5.18,-.34,.61,.82,.87,ivory)
block(5.72,6.11,-.34,.61,.82,.87,ivory)
block(5.18,5.72,.24,.61,.82,.87,ivory)
for(const s of [5.16,5.72])block(s,s+.025,-.30,.27,.87,.9,wood)
block(5.16,5.745,.24,.28,.87,.9,wood)
const door=part(new T.Group());room.add(door);block(5.18,5.715,-.295,.235,.87,.898,wood,door);block(5.62,5.68,-.05,-.02,.9,.94,trim,door)
label('Saloon steps')
const stairs=new T.Group();scene.add(stairs)
for(let i=0;i<4;i++){
 const x=6.16+.082*i,y=.65-.21*(i+1)
 block(x,x+.13,y-.037,y,-.12,.59,wood,stairs)
}
for(const z of [-.15,.59])block(6.16,6.64,-.4,.65,z,z+.03,trim,stairs)
label('Passage carpet')
// Beige shag, compressed in the traffic lane and stained at the hatch.
// Keep the finished pile at the existing 100 mm rise.
patch(hull,mat(0xd1ba93,STUFF.rug),(u,v)=>{const s=mix(4.24,5.1,u),y=mix(-.315,-.299,v);return [s,y,beam(s,y)+.006]},44,2)
// Laid as one sheet that follows the turn of the bilge: a plain board left the hull showing along its edge.
patch(hull,mat(0xd1ba93,STUFF.rug),(u,v)=>{const s=mix(4.3,6.16,u);return [s,-.31,mix(.87,beam(s,-.31)+.012,v)]},44,8)
block(6.135,6.167,-.405,-.3,.87,1.45,wood)

function piece(g: T.BufferGeometry,x: number,y: number,z: number,color: number|Mat){return add(room,g,typeof color==='number'?tint(color):color,x-6.7,y,z)}
function cyl(x: number,y: number,z: number,r: number,h: number,color: number,axis='y'){
 const m=piece(new T.CylinderGeometry(r,r,h,r<.02?8:24),x,y,z,color)
 if(axis==='x')m.rotation.z=Math.PI/2
 if(axis==='z')m.rotation.x=Math.PI/2
 return m
}
function pipe(points: number[][],r: number,color: number){
 const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p as V3)))
 piece(new T.TubeGeometry(path,20,r,8,false),0,0,0,color)
}
label('Engine')
// Illustrative marine diesel, longitudinal crankshaft, aft gearbox
const firstEngine=room.children.length
for(const z of [-.22,.22]){
 block(4.58,5.85,-.34,-.24,z-.05,z+.05,iron)
 for(const x of [4.83,5.65]){
 cyl(x,-.205,z,.054,.07,iron);cyl(x,-.16,z,.06,.02,steel)
 block(x-.06,x+.06,-.15,-.1,Math.min(0,z)-.04,Math.max(0,z)+.04,green)
 }
}
block(4.78,5.73,-.19,.15,-.18,.18,green)
block(4.76,5.75,.15,.24,-.205,.205,dark)
block(4.8,5.71,.24,.32,-.12,.12,green)
for(let i=0;i<9;i++)block(4.83+.105*i,4.84+.105*i,.32,.328,-.11,.11,green)
for(const x of [4.84,5.08,5.41,5.66])for(const z of [-.096,.096])cyl(x,.333,z,.012,.012,steel)
cyl(4.69,-.015,0,.187,.18,dark,'x');cyl(4.5,-.055,0,.12,.23,green,'x')
cyl(4.36,-.055,0,.042,.12,steel,'x')
cyl(5.22,.24,-.226,.092,.91,green,'x')
for(const x of [4.81,5.63])cyl(x,.24,-.226,.097,.035,steel,'x')
for(const x of [4.96,5.12]){
 cyl(x,.015,.243,.068,.22,0xe8e4d7);cyl(x,.128,.243,.073,.03,green)
}
for(let i=0;i<4;i++){
 const x=5.05+.15*i
 pipe([[5.34+i*.025,.04,.21],[x,.17,.244],[x,.28,.146],[x,.22,.134]],.008,brass)
}
for(const [y,z,r] of [[-.06,0,.117],[.16,0,.079],[.085,.205,.063]]){
 cyl(5.78,y,z,r,.085,iron,'x');cyl(5.829,y,z,r*.77,.019,steel,'x');cyl(5.845,y,z,.022,.02,iron,'x')
}
pipe([[5.62,.23,-.23],[5.77,.27,-.23],[5.8,.32,-.1],[5.67,.3,-.08]],.032,iron)
cyl(4.91,.343,0,.042,.033,iron)
const badge=piece(new T.PlaneGeometry(.55,.092),5.31,.332,0,mat(0xffffff,STUFF.badge))
badge.rotation.x=-Math.PI/2
for(const o of room.children.slice(firstEngine))o.position.y+=WELL+.34
label('Steering gear')
// Quarter-circle steering sector in the aft compartment
const firstSector=room.children.length;const hub=3.69,mid=.42,R=.47
cyl(hub,.015,mid,.048,.43,steel);cyl(hub,.132,mid,.083,.075,brass)
const polar=(a: number,r: number)=>[hub+r*Math.cos(a),.13,mid+r*Math.sin(a)]
for(const angle of [-Math.PI/4,0,Math.PI/4])pipe([polar(angle,.03),polar(angle,R)],.024,brass)
pipe(Array.from({length:33},(_,i)=>polar((i-16)*Math.PI/64,R)),.033,brass)
for(let i=0;i<=24;i++){
 const a=(i-12)*Math.PI/48
 const [x,y,z]=polar(a,R+.035)
 cyl(x,y,z,.012,.045,iron)
 const link=piece(new T.BoxGeometry(.019,.012,.041),x,y+.024,z,steel)
 link.rotation.y=-a
 cyl(x,y+.034,z,.006,.009,iron)
}
for(const s of [-1,1]){
 const end=polar(s*Math.PI/4,R+.035)
 pipe([end,[3.88,.13,mid+s*.37],[3.62,.13,mid+s*.37]],.012,iron)
}

for(const o of room.children.slice(firstSector))o.position.y-=.40
const lockers=new T.Group()
scene.add(lockers)
const startStation=4.30,endStation=6.16,run=endStation-startStation
const frontZ=1.535
function outer(s: number,y: number){return width(s-6.7,y)-.028}
label('Passage shelves')
// A short lining against the starboard shell and shelves following the flare.
function surface(rows: number,cols: number,point: (u: number,v: number)=>number[],color: number){return patch(lockers,tint(color),(u,v)=>{const [x,y,z]=point(u,v);return [x-6.7,y,z]},Math.min(rows,24),Math.min(cols,10))}
surface(60,24,(u,v)=>{
 const s=startStation+run*u,y=-.11+.90*v
 return [s,y,outer(s,y)]
},ivory)
function shelf(y: number){
 for(const h of [y,y+.021])surface(60,1,(u,v)=>{
 const s=startStation+run*u
 return [s,h,frontZ+v*(outer(s,h)-frontZ)]
 },wood)
 block(startStation,endStation,y,y+.024,frontZ-.012,frontZ+.012,trim,lockers)
}
for(const y of [-.11,.315,.74])shelf(y)
for(let i=0;i<=3;i++){
 const a=startStation+i*run/3
 for(const x of [Math.max(startStation,a-.011),Math.min(endStation,a+.011)])
 surface(20,1,(u,v)=>{
 const y=-.11+.87*u
 return [x,y,frontZ+v*(outer(x,y)-frontZ)]
 },wood)
 block(Math.max(startStation,a-.012),Math.min(endStation,a+.012),-.11,.76,frontZ-.008,frontZ+.015,trim,lockers)
}
// Tapered kickboard where the bilge turns inboard.
surface(60,24,(u,v)=>{
 const s=startStation+run*u,y=-.30+.19*v
 return [s,y,Math.max(1.45,Math.min(frontZ+.015,outer(s,y)))]
},trim)
surface(60,1,(u,v)=>{
 const s=startStation+run*u
 return [s,-.30,1.45+v*Math.max(0,Math.min(frontZ+.015,outer(s,-.3))-1.45)]
},wood)
for(const y of [-.11,.315]){
 block(startStation,endStation,y+.02,y+.065,frontZ-.01,frontZ+.007,wood,lockers)
 block(startStation,endStation,y+.063,y+.071,frontZ-.012,frontZ+.009,trim,lockers)
}
label('Passage locker doors')
// Three overlapping leaves, each running on a separate track.
for(const y of [-.11,.74]){
 block(startStation,endStation,y,y+.025,1.45,frontZ,trim,lockers)
 for(let i=0;i<3;i++)block(startStation,endStation,y-.002,y+.027,1.461+i*.022,1.469+i*.022,brass,lockers)
}
for(const a of [startStation,endStation-.018])block(a,a+.018,-.11,.765,1.45,frontZ,wood,lockers)
const leaves: T.Group[]=[]
for(let i=0;i<3;i++){
 const leaf=part(new T.Group());lockers.add(leaf);leaves.push(leaf)
 const a=startStation+.02+i*.595,b=a+.63,z=1.465+i*.022
 block(a,b,-.082,.738,z-.007,z+.007,mat(0x904332,STUFF.wood),leaf)
 for(const x of [a,b-.012])block(x,x+.012,-.082,.738,z-.009,z-.006,trim,leaf)
 const pull=i===0?b-.054:a+.054
 for(const [radius,color,off] of [[.031,brass,.009],[.022,iron,.011]]){
 add(leaf,new T.CylinderGeometry(radius,radius,.003,24),tint(color),pull-6.7,.32,z-off).rotation.x=Math.PI/2
 }
}
uses.push({name:'the passage lockers',at:[5.23,.2,1.45],open:0,want:0,pace:1.2,set:v=>leaves.forEach((leaf,i)=>{leaf.position.x=-.595*i*v})})
uses.push({name:'the engine room hatch',at:[5.45,0,.9],open:0,want:0,pace:1,set:v=>{door.position.set(-.56*v,0,.012*Math.min(v*8,1))}})
// End assembly

 for(const g of [stairs,lockers])g.position.x=6.7
 return {lockers}
}
const passage=installPassage()
label('Small linings')
const lining=group()
// Carries the carpet on down her side behind the end of the passage lockers, where a sliver of bare hull showed.
patch(lining,carpet,(u,v)=>{const s=mix(4.0,4.31,u),y=mix(-.42,-.14,v);return [s,y,beam(s,y)-.003]},12,8)
// Closes the foot of the galley's after wall, where a dark slit showed by the lockers.
patch(lining,ash,(u,v)=>{const y=mix(-.40,.5,v);return [4.292,y,-mix(.6,Math.max(beam(4.292,y)-.012,.6),u)]},16,16)
patch(hull,carpet,(u,v)=>{const x=mix(6.155,7.04,u);return [x,-.399,mix(1.423,beam(x,-.399),v)]})
box(lining,ash,6.14,6.165,.84,1.57,1.275,1.319)
box(lining,ash,4.3,6.16,.61,1.5,.82,.87)
box(lining,teak,4.29,6.17,.595,.63,.83,.883)
// Clear crawl height from the finished carpet; independent of engine hatch.
const passageHeight=.91, overhead=passageHeight-.30
passage.lockers.scale.y=(overhead+.30)/1.08
passage.lockers.position.y=-.30*(1-passage.lockers.scale.y)
box(lining,ash,3.79,6.16,overhead,overhead+.055,.85,1.73)
box(lining,ash,3.79,6.16,overhead+.055,1.53,1.43,1.46)
box(lining,ash,6.14,6.18,overhead,1.593,.87,1.30)
box(lining,ash,6.14,6.18,overhead,.87,1.29,1.78)
box(lining,ash,6.12,6.18,.864,1.58,1.282,1.305)
box(lining,teak,6.126,6.20,overhead-.008,overhead+.055,.84,1.46)
box(lining,teak,3.78,3.82,overhead-.008,overhead+.045,.84,1.46)
box(lining,ash,3.79,3.81,overhead+.04,1.53,.85,1.45)
box(lining,ash,3.79,4.3,-.16,.78,1.44,1.48)
box(lining,ash,3.78,4.30,.77,1.50,1.42,1.46)
box(lining,ash,3.78,3.81,.8,1.51,.977,1.46)
box(lining,ash,3.80,3.88,.78,1.52,.61,.86)
box(lining,ash,4.3,4.34,-.3,.61,1.44,1.46)
box(hull,teak,4.27,4.30,-.30,-.16,.87,1.45)
box(hull,edge,4.275,4.30,-.16,-.155,.87,1.45)
label('Saloon walls and ceiling')
// Saloon and galley, stations measured from the stern.
const saloon=group(),house=group(),starboard=group(),galley=group()
const forwardEnd=9.33
for(const sign of [-1,1]){
 const from=sign<0?4.30:6.16
 patch(sign<0?saloon:starboard,carpet,(u,v)=>{
  const x=mix(from,forwardEnd,u),y=mix(-.4,deck(x),v)
  return [x,y,sign*beam(x,y)]
 },124,84)
 patch(house,ash,(u,v)=>{
  const x=mix(from,forwardEnd,u)
  return [x,deck(x),sign*mix(sheerLine(x),beam(x,deck(x)),v)]
 })
 pierced(house,ash,from,forwardEnd,deck,()=>1.535,x=>sign*sheerLine(x),sign)
 patch(house,teak,(u,v)=>{
  const x=mix(from,forwardEnd,u)
  return [x,deck(x)+v*.054,sign*(sheerLine(x)-.014)]
 })
}
patch(house,ash,(u,v)=>{
 const x=mix(6.16,forwardEnd,u)
 return [x,1.535+.03*(1-(v*2-1)**2),sheerLine(x)*(2*v-1)]
})
patch(house,ash,(u,v)=>{const x=mix(4.30,6.16,u);return [x,1.52,mix(-sheerLine(x),-.58,v)]})
box(house,ash,4.30,6.16,.61,1.53,-.61,-.57)
box(house,teak,4.30,6.16,.56,.62,-.625,-.565)
function soleWidth(x: number){return Math.min(beam(x,-.40),1.44)}
label('Saloon and galley floor')
const saloonFloor=group()
patch(saloonFloor,carpet,(u,v)=>{
 const x=mix(6.16,forwardEnd,u)
 return [x,-.4,(2*v-1)*soleWidth(x)]
},108,52)
patch(galley,carpet,(u,v)=>{
 const x=mix(4.30,6.16,u)
 return [x,-.4,mix(-soleWidth(x),-.605,v)]
})
label('Sofa')
const upholstery=cloth(0x417476,61)
// The outboard face is scribed to the hull. The back cushions follow
// a gentler curve so the storage gets deeper toward the aft end.
const sofa=group(),backs=group(),bins=group()
bins.scale.z=-1
const backLine=(x: number)=>1.05+.42*(beam(x,.28)-1.5)
function curvedSeat(g: T.Object3D,m: Mat,a: number,b: number,lo: number,hi: number,z0: number,z1: number,r: number){
 const o=box(g,m,a,b,lo,hi,z0,z1,r)
 const geo=o.geometry,p=geo.attributes.position
 for(let i=0;i<p.count;i++){
  const x=o.position.x+p.getX(i)
  p.setZ(i,p.getZ(i)+backLine(x)-1.05)
 }
 geo.computeVertexNormals()
}

// Lift-up upholstered lids. Pivot along each panel's outboard edge.
const lids: T.Group[]=[]
for(let i=0;i<3;i++){
 const x=7.064+i*.717,b=x+.693
 const hinge=new T.Group(),leaf=part(new T.Group())
 sofa.add(hinge);hinge.add(leaf);lids.push(hinge)
 const angle=Math.atan2(backLine(b)-backLine(x),b-x)
 hinge.position.set(x,.001,backLine(x)-.165)
 hinge.rotation.order='YXZ';hinge.rotation.y=-angle
 leaf.rotation.y=angle
 leaf.position.copy(hinge.position).multiplyScalar(-1).applyAxisAngle(new T.Vector3(0,1,0),angle)
 curvedSeat(leaf,teak,x,b,-.035,-.007,.56,.886,.008)
 curvedSeat(leaf,upholstery,x,b,-.007,.112,.545,.892,.036)
 curvedSeat(backs,upholstery,x,b,.062,.564,.997,1.097,.043)
 curvedSeat(backs,teak,x,b,.058,.56,1.097,1.109,.004)
 curvedSeat(sofa,upholstery,x,b,-.003,.096,.895,1.0,.026)
 for(const s of [x+.10,x+.52])rod(sofa,bronze,[s,-.006,backLine(s)-.165],[s+.075,-.006,backLine(s+.075)-.165],.007)
}
patch(sofa,teak,(u,v)=>{
 const x=7.04+2.17*u
 return [x,mix(-.39,-.046,v),backLine(x)-.453]
})
patch(sofa,edge,(u,v)=>{
 const x=7.04+2.17*u
 return [x,-.041,backLine(x)+mix(-.475,-.426,v)]
})
patch(sofa,teak,(u,v)=>{
 const x=7.04+2.17*u
 return [x,-.037,mix(backLine(x)-.165,beam(x,-.037)-.015,v)]
})
patch(sofa,teak,(u,v)=>{
 const x=7.04+2.17*u
 return [x,mix(-.352,-.037,v),backLine(x)-.15]
})
patch(sofa,ash,(u,v)=>{
 const x=7.04+2.17*u
 return [x,-.333,backLine(x)+mix(-.454,-.15,v)]
})
for(const x of [7.04,7.757,8.474,9.19]){
 fitted(bins,teak,x,x+.023,-.007,.554,-backLine(x)-.092)
 box(sofa,teak,x,x+.022,-.34,-.036,backLine(x)-.455,backLine(x)-.148)
}
patch(sofa,teak,(u,v)=>{
 const x=7.04+2.17*u,y=.553+v*(deck(x)-.853)
 return [x,y,backLine(x)+.1]
})
patch(sofa,edge,(u,v)=>{
 const x=7.04+2.17*u
 return [x,deck(x)-.3,mix(backLine(x)+.10,beam(x,deck(x)-.3)-.009,v)]
})
patch(sofa,shadow,(u,v)=>{
 const x=7.04+2.17*u,y=.57*v
 return [x,y,beam(x,y)-.019]
})
for(const x of [7.02,9.177])fitted(bins,teak,x,x+.044,-.15,.215,-(backLine(x)-.49),.014)
label('Dinette seats')
// Port dinette, both bases and seat pads reach the sloping shell.
for(const [a,b,back] of [[7.44,7.94,7.45],[8.57,9.07,8.99]]){
 fitted(saloon,teak,a,b,-.397,-.02,-.375)
 fitted(saloon,edge,a-.01,b+.01,-.048,-.016,-.35)
 fitted(saloon,upholstery,a,b,-.015,.102,-.36,.046)
 fitted(saloon,teak,back,back+.04,.03,.548,-.36)
 const x=back<8?back+.04:back-.105
 fitted(saloon,upholstery,x,x+.105,.095,.546,-.37,.047)
}
label('Dinette table')
disc(saloon,metal,8.25,-.383,-.79,.133,.03)
disc(saloon,metal,8.25,-.017,-.79,.051,.712)
box(saloon,edge,7.93,8.58,.313,.352,-1.28,-.43,.018)
box(saloon,teak,7.95,8.56,.35,.36,-1.26,-.36)
for(const z of [-1.26,-.375])box(saloon,bronze,7.96,8.55,.36,.364,z,z+.008)
label('Galley counter')
const counter=mat(0xe6d9be,STUFF.china)
box(galley,teak,4.34,6.16,-.16,.435,-1.59,-1.143)
box(galley,edge,4.34,6.16,-.236,-.152,-1.50,-1.162)
box(galley,teak,4.34,6.16,.435,.477,-1.665,-1.117)

for(const x of [4.94,5.50]){
 box(galley,edge,x,x+.54,-.124,.398,-1.147,-1.137)
 box(galley,teak,x+.012,x+.528,-.11,.386,-1.14,-1.125)
 rod(galley,bronze,[x+.42,.283,-1.13],[x+.42,.283,-1.112],.026)
}
// The sink stands across the after wall and faces the bow (user), on a locker of its own; its sizes are ours.
label('Sink')
box(galley,teak,4.34,4.80,-.24,.435,-1.143,-.645)
box(galley,edge,4.34,4.75,-.4,-.236,-1.143,-.66)
box(galley,teak,4.34,4.825,.435,.477,-1.12,-.632)
box(galley,counter,4.34,4.82,.476,.4965,-1.137,-.636,.004)
box(galley,teak,4.34,4.352,.494,.542,-1.137,-.64)
box(galley,edge,4.798,4.806,-.2,.4,-1.13,-.66)
box(galley,teak,4.803,4.818,-.186,.386,-1.12,-.67)
rod(galley,bronze,[4.815,.283,-.72],[4.833,.283,-.72],.026)
box(galley,metal,4.42,4.77,.4965,.503,-1.09,-.69,.003)
box(galley,mat(0x75898c,STUFF.metal),4.44,4.75,.503,.505,-1.07,-.71)
disc(galley,metal,4.595,.508,-.89,.035,.005)
rod(galley,metal,[4.385,.49,-.89],[4.385,.734,-.89],.016)
rod(galley,metal,[4.385,.728,-.89],[4.55,.70,-.89],.014)
for(const z of [-.99,-.79]){rod(galley,metal,[4.385,.49,z],[4.385,.55,z],.013);rod(galley,metal,[4.36,.555,z],[4.41,.555,z],.009)}
label('Stove')
box(galley,metal,5.51,6.03,.494,.511,-1.612,-1.16)
for(const x of [5.65,5.89]){
 disc(galley,rubber,x,.52,-1.39,.104,.023)
 disc(galley,metal,x,.532,-1.39,.064,.009)
 for(const off of [-.06,.06])rod(galley,rubber,[x+off,.55,-1.53],[x+off,.55,-1.25],.007)
}
for(const x of [5.62,5.91])disc(galley,rubber,x,.526,-1.206,.024,.028)
label('Forward cabin walls and berths')
// Forepeak
const bowRoom=group(),bowWalls=group()
for(const s of [-1,1]){
 patch(bowRoom,carpet,(u,v)=>{
 const x=mix(9.33,12.9,u),y=mix(Math.max(belly(x+STERN),-.4),deck(x),v)
 return [x,y,s*beam(x,y)]
 })
 patch(bowWalls,ash,(u,v)=>{
 const x=mix(9.33,12.9,u),z=beam(x,deck(x))
 return [x,deck(x),s*mix(Math.max(0,sheerLine(x)),z,v)]
 })
 patch(bowWalls,ash,(u,v)=>{
 const x=mix(9.33,10.42,u)
 return [x,mix(deck(x),1.535,v),s*Math.max(0,sheerLine(x))]
 })
}
patch(bowWalls,ash,(u,v)=>{
 const x=mix(9.33,10.42,u)
 return [x,1.535+.03*(1-(2*v-1)**2),(2*v-1)*sheerLine(x)]
})
patch(bowWalls,ash,(u,v)=>{const z=2*u-1;return [10.41,mix(deck(10.41)-.014,1.565-.03*z*z,v),z*sheerLine(10.41)]})
patch(bowRoom,carpet,(u,v)=>{
 const x=mix(9.33,10.12,u)
 return [x,-.4,(2*v-1)*beam(x,-.4)]
})
patch(bowRoom,teak,(u,v)=>{
 const y=mix(-.4,.14,v)
 return [10.12,y,(2*u-1)*beam(10.12,y)]
})
for(const [a,b,m] of [[.125,.253,linen],[.251,.292,cover]] as [number,number,Mat][]){
 const start=m===linen?10.12:10.55
 patch(bowRoom,m,(u,v)=>{
 const x=mix(start,11.82,u)
 return [x,b,(2*v-1)*beam(x,b)]
 })
 for(const x of [start,11.82])patch(bowRoom,m,(u,v)=>{
 const y=mix(a,b,v)
 return [x,y,(2*u-1)*beam(x,y)]
 })
}
box(bowRoom,linen,10.17,10.51,.253,.38,-.38,.38,.06)
label('Forward toilet')
// Forward cabin joinery. Positions in metres from the stern.
const fwdDoor=part(group()),fwdLockers=group(),fwdScreens=group()
fwdLockers.scale.z=-1
const headFrom=9.355, headTo=10.065
patch(bowRoom,pan,(u,v)=>{
 const x=mix(headFrom,headTo,u)
 return [x,-.18,mix(-beam(x,-.18),-.302-.10*u,v)]
})
patch(bowRoom,ash,(u,v)=>{
 const x=mix(headFrom,headTo,u),y=mix(-.18,deck(x),v)
 return [x,y,-beam(x,y)+.018]
})
patch(bowRoom,teak,(u,v)=>{
 const x=mix(headFrom,headTo,u)
 return [x,mix(-.4,-.17,v),-.311-.10*u]
})
const wc=bowl.clone();wc.position.set(9.677,-.09,-.741);bowRoom.add(wc)
const ring=seat.clone();ring.position.set(9.677,.146,-.741);bowRoom.add(ring)
box(bowRoom,porcelain,9.56,9.79,-.18,-.04,-.85,-.64,.04)
box(bowRoom,porcelain,9.55,9.80,.05,.16,-.997,-.906,.018)
disc(bowRoom,mat(0x699196,STUFF.china),9.677,-.024,-.741,.077,.008).scale.z=1.25
rod(bowRoom,metal,[9.885,-.106,-.814],[9.885,.164,-.814],.018)
rod(bowRoom,rubber,[9.846,.17,-.814],[9.93,.17,-.814],.012)
label('Forward screens and door')
fitted(fwdScreens,ash,10.045,10.067,-.18,deck(10.05),-.41)
box(fwdScreens,ash,10.045,10.067,deck(10.05),1.55,-.50,-.31)
for(const x of [9.37,10.01]){
 const off=x>10?.10:0
 box(fwdScreens,ash,x,x+.04,-.18,1.52,-.36-off,-.319-off)
 box(fwdScreens,teak,x-.008,x+.047,-.18,1.51,-.322-off,-.291-off)
}
box(fwdScreens,teak,9.37,10.06,1.436,1.52,-.40,-.34).rotation.y=.152
fwdDoor.position.set(10.007,0,-.408)
box(fwdDoor,teak,-.586,0,-.157,1.421,-.014,.014)
for(const h of [-.107,.70]){
 box(fwdDoor,edge,-.536,-.049,h,h+.657,.014,.021)
 box(fwdDoor,teak,-.519,-.066,h+.016,h+.64,.021,.025)
}
for(const y of [.015,.606,1.28])rod(fwdDoor,bronze,[0,y,.012],[0,y+.081,.012],.009)
rod(fwdDoor,bronze,[-.55,.58,-.044],[-.55,.58,.055],.021)
rod(fwdDoor,bronze,[-.56,.58,.055],[-.455,.58,.055],.011)
label('Forward wardrobe')
// Starboard wardrobe follows the hull below the side deck and the cabin side above it.
const wardrobeTop=(x: number,z: number)=>1.535+.03*(1-(z/sheerLine(x))**2)
const wardrobeFront=.446
box(bowRoom,edge,9.36,10.09,-.4,-.277,.478,.61)
fitted(fwdLockers,teak,9.36,10.09,-.28,-.245,-wardrobeFront)
for(const x of [9.36,10.066]){
 fitted(fwdLockers,teak,x,x+.024,-.27,deck(x),-wardrobeFront)
 for(const station of [x,x+.024])patch(fwdLockers,teak,(u,v)=>{
 const z=mix(wardrobeFront,sheerLine(station),u)
 return [station,mix(deck(station),wardrobeTop(station,z),v),-z]
 })
}
patch(fwdLockers,teak,(u,v)=>{
 const x=mix(9.36,10.09,u)
 return [x,mix(-.28,wardrobeTop(x,wardrobeFront),v),-wardrobeFront]
})
patch(fwdLockers,edge,(u,v)=>{
 const x=mix(9.36,10.09,u)
 return [x,mix(1.506,wardrobeTop(x,.43),v),-.43]
})
for(const x of [9.38,9.729]){
 box(fwdLockers,edge,x,x+.342,-.234,1.513,-.448,-.436)
 box(fwdLockers,teak,x+.005,x+.337,-.229,1.508,-.437,-.418)
 box(fwdLockers,edge,x+.037,x+.305,-.177,1.455,-.419,-.415)
 box(fwdLockers,teak,x+.044,x+.298,-.17,1.448,-.416,-.412)
 const grip=x+(x<9.7?.302:.04)
 rod(fwdLockers,bronze,[grip,.594,-.42],[grip,.594,-.384],.019)
 for(const h of [-.09,1.30]){
 const pivot=x+(x<9.7?.005:.337)
 rod(fwdLockers,bronze,[pivot,h,-.418],[pivot,h+.056,-.418],.004)
 }
}
label('Forward cabin walls and berths')
patch(bowRoom,teak,(u,v)=>{
 const y=mix(.29,.59,u)
 return [11.82,y,(2*v-1)*beam(11.82,y)]
})
label('Forward cabin walls and berths')
box(bowRoom,edge,10.093,10.126,.103,.139,-.823,.823)
for(const x of [10.552,10.61,10.636])patch(bowRoom,linen,(u,v)=>{
 const a=x+u*.018
 return [a,.294,(2*v-1)*(beam(a,.294)-.012)]
})
label('Galley counter')
// Galley kickboard at the turn of the bilge
patch(galley,carpet,(u,v)=>[mix(4.3,4.94,u),-.399,mix(-1.16,-.61,v)])
box(galley,edge,4.34,6.16,-.4,-.23,-1.171,-1.143)
box(galley,ash,4.285,4.30,-.4,1.52,-1.03,-.57)
box(galley,ash,4.285,4.30,-.4,0,-1.7,-1.03)
// Skirting under the wet room, whose sole stands higher than the after cabin's.
box(head,teak,3.507,3.522,-.17,-.06,-1.75,-1.02)
box(galley,teak,4.29,4.34,-.4,1.5,-.64,-.57)
for(const x of [5.17,5.76]){
 box(galley,edge,x-.21,x+.21,-.06,.039,-1.128,-1.118)
 box(galley,teak,x-.2,x+.2,-.05,.029,-1.119,-1.115)
}

// Fitted port storage. The upper edge follows the underside of the side deck.
function makeCupboard(first: number,last: number,face: number,mirror: number){
const cupboard=group(),shutters: T.Group[]=[]
const pitch=(last-first-.03)/3, leafWidth=pitch+.03;cupboard.scale.z=mirror
const cupboardTop=(x: number)=>deck(x)-.012
for(const level of [0,.3]){
 patch(cupboard,teak,(u,v)=>{
 const x=mix(first,last,u),y=cupboardTop(x)-level
 return [x,y,mix(-beam(x,y),face,v)]
 })
}
for(const x of [first,last]){
 patch(cupboard,edge,(u,v)=>{
 const y=cupboardTop(x)-u*.3
 return [x,y,mix(-beam(x,y),face,v)]
 })
}
patch(cupboard,shadow,(u,v)=>{
 const x=mix(first,last,u),y=cupboardTop(x)-.3*v
 return [x,y,-beam(x,y)+.012]
})
for(const h of [0,.274])patch(cupboard,edge,(u,v)=>{
 const x=mix(first,last,u)
 return [x,cupboardTop(x)-h-v*.026,face+.014]
})
for(let i=0;i<3;i++){
 const leaf=part(new T.Group());cupboard.add(leaf);shutters.push(leaf)
 const z=face-.017*i
 box(leaf,teak,0,leafWidth,-.28,-.021,z-.014,z,.004)
 box(leaf,edge,.001,.011,-.278,-.022,z,z+.003)
 const x=i===0?leafWidth-.055:.054
 rod(leaf,bronze,[x,-.154,z],[x,-.154,z+.005],.021)
 rod(leaf,shadow,[x,-.154,z+.005],[x,-.154,z+.007],.014)
}
function slideCabinet(v: number){
 shutters.forEach((o,i)=>{
 const x=first+pitch*(i+((v<0?0:2)-i)*Math.abs(v))
 o.position.set(x,cupboardTop(x),0)
 o.rotation.z=Math.atan2(cupboardTop(x+leafWidth)-cupboardTop(x),leafWidth)
 })
}

slideCabinet(0)
return {cupboard,slideCabinet}
}
label('Port cupboards')
const portUnit=makeCupboard(7.43,9.08,-1.125,1)
label('Cupboards over the sofa')
const sofaUnit=makeCupboard(7.02,9.22,-1.09,-1)
uses.push({name:'the port cupboards',at:[8.25,deck(8.25)-.15,-1.1],open:0,want:0,pace:1.2,set:v=>portUnit.slideCabinet(v)},{name:'the cupboards over the sofa',at:[8.1,deck(8.1)-.15,1.08],open:0,want:0,pace:1.2,set:v=>sofaUnit.slideCabinet(v)})
label('Galley counter')
patch(galley,counter,(u,v)=>{
 const x=mix(4.352,6.16,u)
 return [x,.494,mix(-beam(x,.494),-1.135,v)]
})
patch(galley,teak,(u,v)=>{
 const x=mix(4.352,6.16,u)
 return [x,.494+v*.048,-beam(x,.494)+.012]
})
label('Forward cabin walls and berths')
patch(bowWalls,ash,(u,v)=>{const x=mix(10.4,12.9,u);return [x,deck(x)-.008,(2*v-1)*beam(x,deck(x))]})

label('Galley arch')
// Rounded galley entry and top-opening freezer on its saloon side.
const arch=group(),freezerLid=part(new T.Group())
const archShape=new T.Shape()
archShape.moveTo(-1.30,1.58);archShape.lineTo(-.20,1.58)
archShape.lineTo(-.20,-.4);archShape.lineTo(-.26,-.4)
archShape.lineTo(-.26,1.17);archShape.quadraticCurveTo(-.26,1.45,-.54,1.45)
archShape.lineTo(-.95,1.45);archShape.quadraticCurveTo(-1.22,1.45,-1.22,1.17)
archShape.lineTo(-1.22,.47);archShape.lineTo(-1.30,.47);archShape.closePath()
const archGeo=new T.ExtrudeGeometry(archShape,{depth:.045,bevelSize:.006,bevelThickness:.005,bevelSegments:3})
archGeo.rotateY(-Math.PI/2)
add(arch,archGeo,teak,6.16,0,0)
box(arch,teak,6.105,6.16,-.40,.485,-1.43,-1.127)
box(arch,teak,6.105,6.16,.47,.91,-1.67,-1.225)
box(arch,edge,6.105,6.16,-.40,1.17,-.27,-.234)
label('Freezer')
const frost=mat(0xe0ece6,STUFF.china)
// Long dimension fore and aft. The former aft hinge now runs along port.
const aftEnd=6.16, foreEnd=7.43, outer=-1.139, inner=-.555
const freezer=group();freezer.position.z=-.535;freezer.add(freezerLid)
fitted(galley,edge,aftEnd,foreEnd,-.397,-.285,inner-.575)
fitted(galley,teak,aftEnd,foreEnd,-.285,-.18,inner-.535)
fitted(galley,teak,aftEnd,foreEnd,-.18,.438,outer-.490)
fitted(galley,counter,aftEnd,foreEnd,.438,.477,outer-.44)
for(const x of [aftEnd,foreEnd-.065]){
 box(freezer,teak,x,x+.065,-.18,.44,outer,inner)
 box(freezer,counter,x,x+.065,.44,.477,outer,inner)
}
box(freezer,teak,aftEnd,foreEnd,-.28,.44,inner-.06,inner)
box(freezer,edge,aftEnd+.022,foreEnd-.022,-.25,.409,inner,inner+.008)
box(freezer,teak,aftEnd+.038,foreEnd-.038,-.234,.393,inner+.008,inner+.014)
box(freezer,counter,aftEnd+.065,foreEnd-.065,.44,.477,inner-.065,inner)
box(freezer,counter,aftEnd+.065,foreEnd-.065,.44,.477,outer,outer+.06)
box(freezer,frost,6.22,7.37,-.18,-.14,-1.095,-.61)
for(const x of [6.225,7.34])box(freezer,frost,x,x+.025,-.15,.437,-1.089,-.61)
for(const z of [-1.095,-.64])box(freezer,frost,6.225,7.365,-.15,.437,z,z+.025)
freezerLid.position.set(6.795,.478,-1.075)
box(freezerLid,edge,-.565,.565,-.032,-.01,0,.450)
box(freezerLid,counter,-.565,.565,-.01,.009,0,.450)
box(freezerLid,frost,-.537,.537,-.046,-.032,.024,.42)
for(const x of [6.39,7.2])rod(freezer,bronze,[x-.05,.483,-1.0753],[x+.05,.483,-1.0753],.011)
box(freezerLid,metal,-.059,.059,.009,.014,.362,.425)
box(freezerLid,rubber,-.048,.048,.014,.017,.374,.414)
rod(freezerLid,metal,[-.046,.021,.395],[.046,.021,.395],.006)

label('Walls across the boat')
const bulkheads=group()
// Full transverse partitions with openings for the head, galley, stairs and passage.
function wing(x: number,sign: number,inside: number){
 const y0=deck(x),z=sign*inside
 for(const station of [x-.019,x+.019]){
  patch(bulkheads,ash,(u,v)=>{
   const y=mix(-.40,y0,v)
   return [station,y,mix(z,sign*beam(station,y),u)]
  })
  patch(bulkheads,ash,(u,v)=>{
   const w=sheerLine(x),side=mix(z,sign*w,u)
   return [station,mix(y0,1.535+.03*(1-(side/w)**2),v),side]
  })
 }
 box(bulkheads,teak,x-.024,x+.024,-.4,x>9?1.48:1.45,z-.021,z+.021)
}
wing(9.33,-1,.32);wing(9.33,1,.46)
box(bulkheads,teak,9.299,9.36,1.43,1.48,-.34,.48)
box(bulkheads,ash,9.31,9.35,1.48,1.628,-.34,.48)
wing(6.16,-1,1.15)
// A half-height partition runs from the saloon sole to the level of the forward locker.
function lowWing(x: number,inside: number){
 const capHeight=.59
 for(const station of [x-.019,x+.019]){
  patch(bulkheads,ash,(u,v)=>{
   const y=mix(-.4,capHeight,v)
   return [station,y,mix(inside,beam(station,y),u)]
  })
 }
 box(bulkheads,teak,x-.026,x+.026,-.4,capHeight,inside-.018,inside+.018)
 box(bulkheads,teak,x-.037,x+.037,capHeight,capHeight+.026,inside-.02,beam(x,capHeight),.009)
}

lowWing(6.16,1.44)
// The way through to the cockpit is left open above its sole.
box(bulkheads,ash,6.14,6.18,-.40,.645,-.59,.87)
box(bulkheads,ash,6.14,6.18,.645,1.45,-.59,-.15)
box(bulkheads,ash,6.14,6.18,.645,1.45,.616,.87)
box(bulkheads,teak,6.13,6.193,-.4,1.49,-.625,-.572)
box(bulkheads,teak,6.13,6.193,-.4,1.49,.841,.879)
for(const x of [6.14,6.18])for(const [z0,z1] of [[-1.16,-.15],[.616,.87]])patch(bulkheads,ash,(u,v)=>{
 const z=mix(z0,z1,u)
 return [x,mix(1.45,1.535+.03*(1-(z/sheerLine(6.16))**2),v),z]
})
const frame=new T.Shape()
frame.moveTo(-1.18,1.50);frame.lineTo(-.59,1.50);frame.lineTo(-.59,1.19)
frame.quadraticCurveTo(-.59,1.421,-.769,1.421)
frame.lineTo(-1.004,1.421);frame.quadraticCurveTo(-1.15,1.421,-1.15,1.19)
frame.lineTo(-1.18,1.19);frame.closePath()
const trimArch=new T.ExtrudeGeometry(frame,{depth:.019,bevelEnabled:false})
trimArch.rotateY(-Math.PI/2)
add(bulkheads,trimArch,teak,6.20,0,0)
box(bulkheads,edge,6.16,6.195,-.40,1.21,-1.18,-1.138)


label('Water tank')
// Provisional tank envelope. Its outer face follows the starboard hull.
function tankEnvelope(a: number,b: number,lowY: number,topY: number,inboard: (x: number)=>number,outboard: (x: number)=>number){
 const tank=group()
 const casing=mat(0x548896),lidFinish=mat(0x80aeb5),strap=mat(0x344a4c)
 function point(u: number,v: number,t: number){
  const x=mix(a,b,u),y=mix(lowY,topY,v)
  const z=mix(inboard(x),Math.min(beam(x,y)-.035,outboard(x)),t)
  return [x,y,z]
 }
 for(const k of [0,1]){
  patch(tank,casing,(u,v)=>point(u,v,k))
  patch(tank,casing,(u,v)=>point(k,v,u))
  patch(tank,k?lidFinish:casing,(u,v)=>point(u,k,v))
 }
 for(const off of [.16,.84]){
  patch(tank,strap,(u,v)=>{
   const [x,y,z]=point(off+u*.016,1,v);return [x,y+.003,z]
  })
  patch(tank,strap,(u,v)=>{
   const [x,y,z]=point(off+u*.016,v,0);return [x,y,z-.003]
  })
 }
 const [x,y,z]=point(.35,1,.52)
 disc(tank,metal,x,y+.006,z,.068,.012)
 disc(tank,strap,x,y+.017,z,.052,.013)
 return tank
}

// Centered below the saloon sole. The forward end narrows with the hull.
const tankHalf=(x: number)=>.46-.105*(x-6.78)/2.32
tankEnvelope(6.78,9.10,-.80,-.465,(x: number)=>-tankHalf(x),tankHalf)
label('Bilge')
const bilge=group(),bilgeLining=mat(0x606e72)
for(const sign of [-1,1]){
 patch(bilge,bilgeLining,(u,v)=>{
 const x=mix(6.16,forwardEnd,u),y=mix(belly(x+STERN),-.40,v)
 return [x,y,sign*beam(x,y)]
 },100,54)
}
for(const x of [6.16,forwardEnd])patch(bilge,bilgeLining,(u,v)=>{
 const y=mix(belly(x+STERN),-.40,u)
 return [x,y,mix(-beam(x,y),beam(x,y),v)]
})
label('Television')
// Forward television. Screen faces aft, measured diagonally.
patch(house,ash,(u,v)=>{const y=mix(.9,deck(11.53)-.012,v);return [11.53,y,(2*u-1)*beam(11.53,y)]})
const tv=group(),tvDoors: [T.Group,number][]=[]
tv.position.set(11.49,.59,0)
const graphite=mat(0x303235,STUFF.rubber),bezel=mat(0x171b1e,STUFF.rubber),glassTV=mat(0x1a2326,STUFF.glass)
const cabinetWidth=(t: number)=>.295-.134*Math.max(0,(t-.11)/.38)
for(const h of [0,.495]){
 patch(tv,teak,(u,v)=>[u*.49,h,(2*v-1)*cabinetWidth(u*.49)])
}
for(const sign of [-1,1]){
 patch(tv,teak,(u,v)=>[u*.49,v*.495,sign*cabinetWidth(u*.49)])
 box(tv,edge,0,.05,.005,.493,sign*.278-.014,sign*.278+.014,.003)
 box(tv,teak,0,.07,.017,.474,sign*.262-.012,sign*.262+.012,.003)
 const panel=part(new T.Group());tv.add(panel);tvDoors.push([panel,sign])
 panel.position.set(-.015,.247,sign*.282)
 const c=-sign*.14
 box(panel,teak,-.013,.009,-.224,.224,c-.139,c+.139,.004)
 box(panel,edge,-.016,-.012,-.189,.189,c-.107,c+.107,.001)
 box(panel,teak,-.019,-.016,-.181,.181,c-.099,c+.099,.001)
 rod(panel,bronze,[-.041,-.036,-sign*.248],[-.014,-.036,-sign*.248],.012)
 for(const y of [-.15,.15])rod(panel,bronze,[0,y,0],[0,y+.048,0],.006)
}
for(const y of [.012,.482])box(tv,edge,-.012,.073,y-.012,y+.012,-.296,.296,.004)
box(tv,shadow,.037,.048,.019,.473,-.268,.268)
box(tv,shadow,.48,.49,0,.495,-.157,.157)
box(tv,graphite,.021,.213,.036,.455,-.247,.247,.024)
box(tv,graphite,.18,.444,.105,.412,-.15,.15,.042)
box(tv,bezel,.011,.04,.101,.436,-.221,.221,.014)
label('Television')
patch(tv,glassTV,(u,v)=>{
 const z=(u*2-1)*.20,y=(v*2-1)*.15
 const corner=Math.max(0,(Math.abs(y)-.125)/.025)
 return [.002+.008*((z/.2)**2+(y/.15)**2)/2,.268+y,z*(1-.045*corner**3)]
},64,52)
for(let i=0;i<5;i++)box(tv,bezel,.019,.022,.055+i*.007,.058+i*.007,-.205,.032,.001)
for(let i=0;i<5;i++)rod(tv,metal,[.016,.071,.057+i*.022],[.023,.071,.057+i*.022],.005)
box(tv,bezel,.017,.023,.055,.087,.18,.213,.002)
rod(tv,mat(0xcf3a25),[.016,.068,.163],[.023,.068,.163],.003)

uses.push(
 {name:'the locker under the sofa',at:[8.1,.05,.8],open:0,want:0,pace:1,set:v=>lids.forEach(h=>{h.rotation.x=1.12*v})},
 {name:'the freezer',at:[6.8,.5,-1.3],open:0,want:0,pace:1,set:v=>{freezerLid.rotation.x=-1.25*v}},
 {name:'the door to the forward cabin',at:[9.72+(edits['Forward screens and door/1']?.move?.[0]??0),.7,-.36],open:0,want:0,pace:1,set:v=>{fwdDoor.rotation.y=mix(.167,1.48,v)}},
 {name:'the television',at:[11.45,.85,0],open:0,want:0,pace:1,set:v=>{for(const [panel,sign] of tvDoors)panel.rotation.y=sign*1.75*v}},
 {name:'the wet room',at:[3.51,.7,-.5],open:0,want:0,pace:1,set:v=>{door.rotation.y=-1.35*v}},
 {name:'the after hatch',at:[3.8,1.35,.32],open:0,want:0,pace:.8,set:v=>{lid.rotation.z=1.88*Math.min(v*1.6,1);board.position.y=-.60*Math.max(v*1.6-.6,0)}})
for(const u of uses)u.set(0)
moving.push(...sashes)
// ---- Everything into one list of corners. What moves is kept in its own axes, and its place is handed to the shader.
const back=new T.Matrix4().makeTranslation(STERN,0,0),pos: number[]=[],nor: number[]=[],col: number[]=[],feel: number[]=[],index: number[]=[],gp: number[]=[],gn: number[]=[],gk: number[]=[],gi: number[]=[]
const refresh=()=>scene.updateMatrixWorld(true),parts=moving.map(()=>new T.Matrix4())
refresh()
/** What is moved in the editor takes its hinge along: how far each moving part stands from where it was built. */
const shifted=moving.map(()=>new T.Matrix4()),holder=(o: T.Object3D)=>{for(let q: T.Object3D|null=o;q;q=q.parent){const i=moving.indexOf(q as T.Group);if(i>=0)return i+1}return 0}
{const n=new Map<string,number>(),had=new Set<number>();scene.traverse(o=>{if(!(o instanceof T.Mesh)||!o.visible)return;const w=o.userData.what as string,no=(n.get(w)??0)+1;n.set(w,no);const k=holder(o),m=edits[`${w}/${no}`]?.move;if(k&&m&&!had.has(k)){had.add(k);shifted[k-1].makeTranslation(...m)}})}
const tally=new Map<string,number>(),copies=Object.keys(edits).filter(k=>isCopy(edits[k])),KINDS=Object.keys(STUFF)
scene.traverse(o=>{
 if(!(o instanceof T.Mesh)||!o.visible)return
 const k=holder(o)
 const name=o.userData.what as string,no=(tally.get(name)??0)+1;tally.set(name,no);const id=`${name}/${no}`
 const m=o.userData.m as Mat,geo=o.geometry as T.BufferGeometry,P=geo.attributes.position,N=geo.attributes.normal,whole=back.clone().multiply(o.matrixWorld),inward=k?shifted[k-1].clone().multiply(back).multiply(moving[k-1].matrixWorld).invert():null,NW=new T.Matrix3().getNormalMatrix(whole),v=new T.Vector3(),place0: number[]=[],face0: number[]=[]
 for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i).applyMatrix4(whole);place0.push(v.x,v.y,v.z);v.fromBufferAttribute(N,i).applyMatrix3(NW).normalize();face0.push(v.x||0,v.y||0,v.z||0)}
 const order: number[]=geo.index?Array.from(geo.index.array):Array.from({length:P.count},(_,i)=>i)
 if(out)out.push({id,what:name,kind:KINDS[m.kind],shell:m.kind===STUFF.pane?'glass':'inside',pos:place0.slice(),nor:face0.slice(),col:m.c,index:order,moves:k})
 for(const key of [id,...copies.filter(c=>edits[c].of===id)]){
  const e=edits[key];if(e?.hide)continue
  let at=e?place0.slice():place0,dir=e?face0.slice():face0,line=order;const cut=e?change(at,dir,e,geo.index?order:undefined):null;if(cut){at=cut.pos;dir=cut.nor;line=cut.from.map((_,i)=>i)}
  const inner=new T.Matrix3();if(inward){inner.getNormalMatrix(inward);for(let i=0;i<at.length;i+=3){v.fromArray(at,i).applyMatrix4(inward);v.toArray(at,i);v.fromArray(dir,i).applyMatrix3(inner).normalize();v.toArray(dir,i)}}
  const c=e?.colour?linear(parseInt(e.colour.slice(1),16)):m.c,base=pos.length/3,lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];at.forEach((q,i)=>{lo[i%3]=Math.min(lo[i%3],q);hi[i%3]=Math.max(hi[i%3],q)})
  if(m.kind===STUFF.pane){const b=gp.length/3;for(const q of at)gp.push(q);for(const q of dir)gn.push(q);for(let i=0;i<at.length;i+=3)gk.push(k);for(const i of line)gi.push(b+i);continue}
  const s=lo.map((q,i)=>hi[i]-q),grain=s[0]>=s[1]&&s[0]>=s[2]?0:s[1]>=s[2]?1:2
  // No two boards are cut from the same place in the log: each has its own shade, and its own part of the figure (the fraction kept with the direction of its grain).
  const luck=Math.abs(Math.sin((s[0]*91.7+s[1]*47.3+s[2]*133.1+lo[0]*17.9+lo[1]*29.3+lo[2]*41.1))*43758.5)%1,turn=m.kind===STUFF.wood?Math.floor(luck*12)/30:0,tone=m.kind===STUFF.wood?c.map(q=>q*(.87+.26*((luck*7.31)%1))):c
  for(let i=0;i<at.length;i+=3){const x=at[i],y=at[i+1],z=at[i+2];pos.push(...(k||hatchway(x,y,z)?[x,y,z]:trim(x,y,z)));nor.push(dir[i]||0,dir[i+1]||0,dir[i+2]||0);col.push(...tone);feel.push(m.kind,k,grain+turn)}
  for(const i of line)index.push(base+i)
 }
})
const geometry=new T.BufferGeometry();for(const [n,a] of [['position',pos],['normal',nor],['paint',col],['feel',feel]] as const)geometry.setAttribute(n,new T.Float32BufferAttribute(a,3));geometry.setIndex(new T.BufferAttribute(new Uint32Array(index),1))
const place=()=>{refresh();moving.forEach((g,i)=>parts[i].copy(shifted[i]).multiply(back).multiply(g.matrixWorld))}
place()
const panes=new T.BufferGeometry();panes.setAttribute('position',new T.Float32BufferAttribute(gp,3));panes.setAttribute('normal',new T.Float32BufferAttribute(gn,3));panes.setAttribute('part',new T.Float32BufferAttribute(gk,1));panes.setIndex(gi)
return {geometry,panes,parts,uses,refresh:place}
}
