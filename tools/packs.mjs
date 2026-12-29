// Sorts the finished build into packs for updates in place: the code, which changes every time, and each large data file by itself, which seldom does.
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
const sha = b => createHash('sha256').update(b).digest('hex'), BIG = 300e3
const walk = d => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p] })
/** list: what goes into update.json. packs: name to bytes. */
export function packs(dir, version, shell) {
  const files = {}, groups = { code: [] }, bytes = {}; for (const p of walk(dir).sort()) { const f = relative(dir, p).replaceAll('\\', '/'), b = bytes[f] = readFileSync(p); files[f] = { sha256: sha(b), size: b.length }; if (b.length > BIG && !/\.(js|css|html)$/.test(f)) groups[f.replace(/^.*\//, '').replace(/\W+/g, '-').toLowerCase()] = [f]; else groups.code.push(f) }
  const out = {}, list = { version, shell, files, packs: Object.entries(groups).map(([k, l]) => { const b = out[`${k}.pack`] = gzipSync(Buffer.concat(l.map(f => bytes[f])), { level: 9 }); return { name: `${k}.pack`, sha256: sha(b), size: b.length, files: l } }) }; return { list, packs: out }
}
