import { mkdirSync, writeFileSync } from 'node:fs'

// Saves pictures sent by bay.capture() into docs/. Development only, this computer only, plain names only.
const capture = {
  name: 'capture', apply: 'serve',
  configureServer(server) {
    server.middlewares.use('/capture', (req, res) => {
      const name = req.url.slice(1)
      if (req.method !== 'POST' || !/^[a-z0-9-]+$/.test(name) || (req.headers.origin && req.headers.origin !== 'http://localhost:5291')) { res.statusCode = 400; return res.end('no') }
      const parts = []
      req.on('data', d => parts.push(d)).on('end', () => { mkdirSync('docs', { recursive: true }); writeFileSync(`docs/${name}.jpg`, Buffer.concat(parts)); res.end('saved ' + name) })
    })
  },
}
export default { plugins: [capture], server: { port: 5291, strictPort: true, watch: { ignored: ['**/data/raw/**', '**/data/work/**', '**/docs/**'] } } }
