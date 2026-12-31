// Updates in place. The program is two things: Electron, large and seldom changed, and the bay itself, a few files. Only the bay is ever updated here, and only the packs holding a file that changed are fetched.
// A list (update.json) names every file of a version by its SHA-256 and says which pack it is in. New files are kept by that name beside the user's settings; the program as downloaded is never touched, and is what runs if anything is missing.
// Every file is checked against the list. The list itself is trusted because it comes over HTTPS from the project's own GitHub page: whoever controls that page controls the updates.
const { createHash } = require('node:crypto')
const { gunzipSync } = require('node:zlib')
const fs = require('node:fs'), path = require('node:path')
const HEX = /^[0-9a-f]{64}$/, VERSION = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/, NAME = /^[a-z0-9-]{1,40}\.pack$/, MOST = 400e6
const sha = b => createHash('sha256').update(b).digest('hex')
const newer = (a, b) => { const p = a.split('.').map(Number), q = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (p[i] !== q[i]) return p[i] > q[i]; return false }
/** Throws unless the list is whole and names nothing it should not. */
function proper(m) {
  if (!m || !VERSION.test(m.version) || !Number.isInteger(m.shell) || typeof m.files !== 'object' || !Array.isArray(m.packs)) throw new Error('The list of files is damaged.')
  for (const [f, v] of Object.entries(m.files)) if (!/^[\w][\w./-]*$/.test(f) || f.includes('..') || !HEX.test(v.sha256) || !(v.size >= 0 && v.size < MOST)) throw new Error('The list of files is damaged.')
  const held = new Set(); for (const p of m.packs) { if (!NAME.test(p.name) || !HEX.test(p.sha256) || !(p.size > 0 && p.size < MOST) || !Array.isArray(p.files)) throw new Error('The list of files is damaged.'); for (const f of p.files) { if (!m.files[f]) throw new Error('The list of files is damaged.'); held.add(f) } }
  if (Object.keys(m.files).some(f => !held.has(f)) || !m.files['index.html']) throw new Error('The list of files is damaged.'); return m
}
class Updater {
  /** root: the bay as packed. store: where new files go. own: the list of the packed files. shell: which make of program this is. get(url): bytes. base: address of the project's releases. rest: how long to wait before trying again, in ms. */
  constructor({ root, store, own, shell, get, base, rest = 2000 }) { Object.assign(this, { root, store, own, shell, get, base, rest }); this.now = own; this.next = null; this.state = { step: 'idle', done: 0, size: 0, error: '' }; this.start() }
  file(hash) { return path.join(this.store, 'files', hash) }
  /** The latest version kept here, if it is newer than the packed one, whole, and has not failed to start three times. */
  start() {
    try {
      const at = path.join(this.store, 'current.json'), c = JSON.parse(fs.readFileSync(at, 'utf8')); proper(c.list); if (!newer(c.list.version, this.own.version) || c.list.shell !== this.shell || c.tries >= 3) return
      for (const f of Object.keys(c.list.files)) if (!this.packed(f, c.list) && fs.statSync(this.file(c.list.files[f].sha256)).size !== c.list.files[f].size) return
      c.tries = (c.tries ?? 0) + 1; this.save(c); this.now = c.list
    } catch { this.now = this.own }
  }
  save(c) { fs.mkdirSync(this.store, { recursive: true }); const at = path.join(this.store, 'current.json'); fs.writeFileSync(at + '.new', JSON.stringify(c)); fs.renameSync(at + '.new', at) }
  /** The bay came up and drew: this version is good. */
  good() { if (this.now !== this.own) this.save({ list: this.now, tries: 0 }) }
  packed(f, list) { return this.own.files[f]?.sha256 === list.files[f].sha256 }
  /** Where to read one of the bay's files from; null if there is none. */
  where(f) { const v = this.now.files[f]; return !v ? null : this.packed(f, this.now) ? path.join(this.root, f) : this.file(v.sha256) }
  have(f, list) { if (this.packed(f, list)) return true; try { return fs.statSync(this.file(list.files[f].sha256)).size === list.files[f].size } catch { return false } }
  async check() {
    if (this.busy) return this.report(); this.busy = true; this.next = null; Object.assign(this.state, { step: 'looking', error: '', done: 0, size: 0 })
    try { await this.look() } catch (e) { this.failed(e) } finally { this.busy = false } return this.report()
  }
  /** Reads the list of the newest version and says what has to be fetched. */
  async look() {
    const b = await this.get(`${this.base}/latest/download/update.json`); if (!b) { this.next = null; this.state.step = 'latest'; return }
    if (b.length > 1e6) throw new Error('The list of files is damaged.'); const m = proper(JSON.parse(b.toString('utf8'))); this.next = null; if (!newer(m.version, this.now.version)) this.state.step = 'latest'
    else if (m.shell !== this.shell) Object.assign(this.state, { step: 'whole', version: m.version })
    else { this.next = m; this.need = m.packs.filter(p => p.files.some(f => !this.have(f, m))); Object.assign(this.state, { step: 'found', version: m.version, size: this.need.reduce((s, p) => s + p.size, 0), done: 0 }) }
  }
  async fetch() {
    if (this.busy || !this.next) return this.report(); this.busy = true; this.state.step = 'fetching'
    try {
      // A dropped connection, or a newer version put up since the list was read, is met by reading the list again and going on: what has arrived is kept.
      for (let go = 1; ; go++) try { await this.bring(); break } catch (e) { if (go === 3) throw e; await new Promise(f => setTimeout(f, this.rest * go)); this.state.now = 0; try { await this.look() } catch { /* still no answer: the old list will do */ } if (!this.next) return this.report(); this.state.step = 'fetching' }
    } catch (e) { this.failed(e) } finally { this.busy = false } return this.report()
  }
  /** Says why, and leaves a note of it beside the updates. */
  failed(e) { Object.assign(this.state, { step: 'failed', error: e.message, done: 0, now: 0 }); try { fs.mkdirSync(this.store, { recursive: true }); fs.writeFileSync(path.join(this.store, 'last-failure.txt'), `${new Date().toISOString()} running ${this.now.version}, wanted ${this.next?.version ?? this.state.version ?? 'unknown'}: ${e.message}\n`) } catch { /* the reason is still shown */ } }
  async bring() {
    const m = this.next
    fs.mkdirSync(path.join(this.store, 'files'), { recursive: true })
    for (const p of this.need) {
      const b = await this.get(`${this.base}/latest/download/${p.name}`, n => { this.state.now = n }); if (!b || b.length !== p.size || sha(b) !== p.sha256) throw new Error('What arrived was not what was sent. Try again.')
      const all = gunzipSync(b, { maxOutputLength: MOST }); let at = 0; for (const f of p.files) { const v = m.files[f], part = all.subarray(at, at += v.size); if (part.length !== v.size || sha(part) !== v.sha256) throw new Error('What arrived was not what was sent. Try again.'); if (!this.have(f, m)) { fs.writeFileSync(this.file(v.sha256) + '.new', part); fs.renameSync(this.file(v.sha256) + '.new', this.file(v.sha256)) } } this.state.done += p.size; this.state.now = 0
    }
    if (Object.keys(m.files).some(f => !this.have(f, m))) throw new Error('Some files are missing. Try again.'); this.save({ list: m, tries: 0 }); this.tidy(m); this.state.step = 'ready'
  }
  /** Lets go of files that neither the running version nor the new one uses. */
  tidy(m) { const keep = new Set([...Object.values(m.files), ...Object.values(this.now.files)].map(v => v.sha256)); for (const f of fs.readdirSync(path.join(this.store, 'files'))) if (!keep.has(f)) try { fs.unlinkSync(this.file(f)) } catch { /* in use: next time */ } }
  report() { return { ...this.state, running: this.now.version } }
}
module.exports = { Updater, proper, newer, sha }
