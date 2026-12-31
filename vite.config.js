import { randomInt, timingSafeEqual } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { networkInterfaces } from 'node:os'

// Other devices on the home network (npm run ipad) get in only with the private code. It is made once, kept in .editor-code, and never committed.
const CODE = '.editor-code', here = a => /^(::1|(::ffff:)?127\.\d+\.\d+\.\d+)$/.test(a ?? '')
const code = () => { if (!existsSync(CODE)) writeFileSync(CODE, Array.from({ length: 10 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[randomInt(31)]).join('')); return readFileSync(CODE, 'utf8').trim() }
const right = said => { const a = Buffer.from(String(said ?? '')), b = Buffer.from(code()); return a.length === b.length && timingSafeEqual(a, b) }
const known = req => here(req.socket.remoteAddress) || right(/(?:^|;\s*)boat=([a-z0-9]+)/.exec(req.headers.cookie ?? '')?.[1])
/** The request comes from a page this server gave out itself. */
const own = req => /^(localhost|\d+\.\d+\.\d+\.\d+):5291$/.test(req.headers.host ?? '') && req.headers.origin === 'http://' + req.headers.host
const gate = {
  name: 'gate', apply: 'serve',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const url = req.originalUrl ?? req.url ?? '', said = /^\/ipad\/([a-z0-9]+)\/?$/.exec(url)?.[1] ?? /^\/ipad\?code=([a-z0-9]+)$/i.exec(url)?.[1]?.toLowerCase()
      if (said && right(said)) { res.statusCode = 302; res.setHeader('Set-Cookie', `boat=${said}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax`); res.setHeader('Referrer-Policy', 'no-referrer'); res.setHeader('Location', '/editor.html'); return res.end() }
      if (known(req)) return next()
      setTimeout(() => { res.statusCode = 403; res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end('<!doctype html><meta name="viewport" content="width=device-width"><title>Boat editor</title><body style="font:18px system-ui;padding:40px"><form action="/ipad"><p><label>Code shown in the editor window on the PC<br><input name="code" autocapitalize="none" autocorrect="off" style="font:inherit;padding:8px;margin:10px 0"></label><p><button style="font:inherit;padding:8px 20px">Open</button></form>') }, said ? 1000 : 0)
    })
    server.httpServer?.prependListener('upgrade', (req, socket) => { if (!known(req)) socket.destroy() })
    if (server.config.mode === 'ipad') server.httpServer?.once('listening', () => setTimeout(() => {
      const at = Object.values(networkInterfaces()).flat().filter(n => n.family === 'IPv4' && !n.internal && /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(n.address)).map(n => n.address).sort((a, b) => b.startsWith('192.168') - a.startsWith('192.168'))
      console.log(`\n  On the iPad, on the same Wi-Fi, open this in Safari:\n${at.map(a => `    http://${a}:5291/ipad/${code()}`).join('\n')}\n  Anyone on this network with that address can change the boat.\n`)
    }, 300))
  },
}

// Saves pictures sent by bay.capture() into docs/. Development only, this computer only, plain names only.
const capture = {
  name: 'capture', apply: 'serve',
  configureServer(server) {
    server.middlewares.use('/capture', (req, res) => {
      const name = req.url.slice(1)
      if (req.method !== 'POST' || !/^[a-z0-9-]+$/.test(name) || (req.headers.origin && !own(req))) { res.statusCode = 400; return res.end('no') }
      const parts = []
      req.on('data', d => parts.push(d)).on('end', () => { mkdirSync('docs', { recursive: true }); writeFileSync(`docs/${name}.jpg`, Buffer.concat(parts)); res.end('saved ' + name) })
    })
  },
}
// Saves what is changed in the boat editor (editor.html). Development only, these two files only. Each save says what it was made from: if another device has saved since, it is refused, so neither wipes out the other's work.
const KEPT = { edits: 'src/render/edits.json', sizes: 'src/sim/sizes.json' }
const plain = all => JSON.stringify(Object.entries(all).sort((a, b) => a[0] < b[0] ? -1 : 1))
const editor = {
  name: 'boat-editor', apply: 'serve',
  hotUpdate({ file }) { if (Object.values(KEPT).some(f => file.endsWith(f))) return [] },        // the editor and an open program carry on; the next load has the changes
  configureServer(server) {
    server.middlewares.use('/keep', (req, res) => {
      const file = KEPT[req.url.slice(1)]
      if (req.method === 'GET' && file) { res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); return res.end(readFileSync(file)) }
      if (req.method !== 'POST' || !file || !own(req)) { res.statusCode = 400; return res.end('no') }
      const parts = []
      req.on('data', d => parts.push(d)).on('end', () => {
        try {
          const { was, now: all } = JSON.parse(Buffer.concat(parts).toString('utf8')); for (const q of [was, all]) if (!q || typeof q !== 'object' || Array.isArray(q)) throw new Error('not a list of changes')
          if (plain(JSON.parse(readFileSync(file, 'utf8'))) !== plain(was)) { res.statusCode = 409; return res.end('changed on another device') }
          writeFileSync(file, JSON.stringify(all, null, 1) + '\n'); const graph = server.environments.client.moduleGraph
          for (const m of graph.getModulesByFile(server.config.root.replace(/\\/g, '/') + '/' + file) ?? []) graph.invalidateModule(m)
          res.end('saved')
        } catch (e) { res.statusCode = 400; res.end(String(e.message)) }
      })
    })
  },
}
export default { plugins: [gate, capture, editor], server: { port: 5291, strictPort: true, watch: { ignored: ['**/data/raw/**', '**/data/work/**', '**/docs/**', '**/old/**', '**/release/**'] } } }
