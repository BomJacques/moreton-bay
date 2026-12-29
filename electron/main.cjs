// The bay as a Windows program: one window that shows the finished build. It speaks to the internet only to ask Open-Meteo for the weather.
const { app, BrowserWindow, Menu, protocol, session, shell } = require('electron')
const { readFile } = require('node:fs/promises')
const { existsSync } = require('node:fs')
const path = require('node:path')

const packed = path.join(__dirname, 'bay'), ROOT = existsSync(packed) ? packed : path.join(__dirname, '..', 'dist'), HOME = 'bay://app/index.html'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' }
// Set to a file name, takes one picture after a while and quits: how the finished program is checked.
const shot = (process.argv.find(a => a.startsWith('--shot=')) ?? '').slice(7), query = (process.argv.find(a => a.startsWith('--query=')) ?? '').slice(8)

// A proper address of its own, or the browser inside would refuse workers, WebGPU and remembered settings.
protocol.registerSchemesAsPrivileged([{ scheme: 'bay', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }])
// The fast graphics card on a computer with two, and no slowing down while another window is in front.
app.commandLine.appendSwitch('force_high_performance_gpu')
app.commandLine.appendSwitch('disable-renderer-backgrounding')

let win = null
function open() {
  win = new BrowserWindow({ width: 1920, height: 1080, useContentSize: !!shot, minWidth: 960, minHeight: 540, show: false, backgroundColor: '#9db4c4', title: 'Moreton Bay', webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } })
  if (shot) win.show(); else win.maximize()
  // F11 or Alt+Enter fills the screen, and goes back.
  win.webContents.on('before-input-event', (e, key) => { if (key.type !== 'keyDown' || key.isAutoRepeat || !(key.key === 'F11' || (key.alt && key.key === 'Enter'))) return; e.preventDefault(); win.setFullScreen(!win.isFullScreen()) })
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('bay://app/')) e.preventDefault() })
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\/(www\.)?open-meteo\.com(\/|$)/.test(url)) void shell.openExternal(url); return { action: 'deny' } })
  win.on('closed', () => { win = null })
  win.loadURL(HOME + (query ? '?' + query : ''))
  if (shot) {
    win.webContents.on('console-message', e => { if (e.level === 'error') console.log('ERROR', e.message.slice(0, 300)) })
    setTimeout(async () => { const p = await win.webContents.capturePage(); require('node:fs').writeFileSync(shot, p.toJPEG(90)); console.log(await win.webContents.executeJavaScript('document.querySelector("#stats").textContent.split("\\n").slice(0,2).join(" | ") + " | " + (bay.renderer.backend.isWebGPUBackend ? "WebGPU" : "WebGL")')); app.quit() }, 35000)
  }
}

if (shot) app.setPath('userData', path.join(app.getPath('temp'), 'moreton-bay-check'))        // a check may run while the program is open
if (!shot && !app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus() } })
  app.on('window-all-closed', () => app.quit())
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null)
    session.defaultSession.setPermissionRequestHandler((_, what, answer) => answer(what === 'fullscreen'))
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (d, go) => go({ cancel: !/^https:\/\/(marine-)?api\.open-meteo\.com\//.test(d.url) }))
    protocol.handle('bay', async request => {
      const file = path.join(ROOT, path.normalize(decodeURIComponent(new URL(request.url).pathname)))
      if (!file.startsWith(ROOT + path.sep)) return new Response('', { status: 403 })
      try { return new Response(await readFile(file), { headers: { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' } }) } catch { return new Response('', { status: 404 }) }
    })
    open()
  })
}
