import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
// @ts-expect-error plain JavaScript
import { packs } from '../tools/packs.mjs'
const { Updater, newer } = createRequire(import.meta.url)('../electron/update.cjs')
const build = (at: string, v: string, code: string, data: string) => { mkdirSync(join(at, v, 'data'), { recursive: true }); writeFileSync(join(at, v, 'index.html'), `<p>${v}`); writeFileSync(join(at, v, 'app.js'), code); writeFileSync(join(at, v, 'data', 'bed.png'), data.repeat(400000)); return packs(join(at, v), v, 1) }
const setup = (change = (_: any) => {}, data = 'a') => { const at = mkdtempSync(join(tmpdir(), 'bay-')), a = build(at, '0.2.0', 'one', 'a'), b = build(at, '0.3.0', 'two', data), asked: string[] = []; change(b)
  const get = async (url: string) => { asked.push(url.split('/').pop()!); return url.endsWith('update.json') ? Buffer.from(JSON.stringify(b.list)) : b.packs[url.split('/').pop()!] ?? null }, make = () => new Updater({ root: join(at, '0.2.0'), store: join(at, 'store'), own: a.list, shell: 1, get, base: 'x' }); return { at, make, asked, end: () => rmSync(at, { recursive: true }) } }
test('an update fetches only what changed, and the next start runs it', async () => { const s = setup(), u = s.make(); const r = await u.check(); assert.equal(r.step, 'found'); assert.ok(r.size < 1000); await u.fetch(); assert.equal(u.report().step, 'ready'); assert.deepEqual(s.asked, ['update.json', 'code.pack']); assert.match(u.where('app.js'), /0\.2\.0/)
  const v = s.make(); assert.equal(v.now.version, '0.3.0'); assert.equal(readFileSync(v.where('app.js'), 'utf8'), 'two'); assert.match(v.where('data/bed.png'), /0\.2\.0/); assert.equal(v.where('../secret'), null); assert.equal((await v.check()).step, 'latest'); s.end() })
test('changed data is fetched too', async () => { const s = setup(undefined, 'b'), u = s.make(); await u.check(); await u.fetch(); assert.deepEqual(s.asked, ['update.json', 'code.pack', 'bed-png.pack']); assert.equal(readFileSync(s.make().where('data/bed.png'), 'utf8')[0], 'b'); s.end() })
test('damaged or tampered packs and lists are refused, and the old version stays', async () => { const s = setup(b => { b.packs['code.pack'] = Buffer.from(b.packs['code.pack']); b.packs['code.pack'][12] ^= 1 }), u = s.make(); await u.check(); assert.equal((await u.fetch()).step, 'failed'); assert.equal(s.make().now.version, '0.2.0'); s.end()
  const t = setup(b => { b.list.files['../../evil'] = b.list.files['app.js'] }); assert.equal((await t.make().check()).step, 'failed'); t.end() })
test('a version that will not start is given up after three tries; one that works is kept', async () => { const s = setup(), u = s.make(); await u.check(); await u.fetch(); for (let i = 0; i < 3; i++) assert.equal(s.make().now.version, '0.3.0'); assert.equal(s.make().now.version, '0.2.0'); s.end(); const t = setup(), w = t.make(); await w.check(); await w.fetch(); for (let i = 0; i < 6; i++) { const x = t.make(); assert.equal(x.now.version, '0.3.0'); x.good() } t.end() })
test('a newer make of program asks for the whole download; no list means nothing new', async () => { const s = setup(b => { b.list.shell = 2 }); assert.equal((await s.make().check()).step, 'whole'); s.end(); assert.ok(newer('0.10.0', '0.9.9') && !newer('0.2.0', '0.2.0') && !newer('0.1.9', '0.2.0')) })
