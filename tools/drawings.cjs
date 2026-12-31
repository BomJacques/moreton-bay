// Prints data/work/sections.html and details.html to a PDF each and one picture a sheet: npx electron tools/drawings.cjs
const { app, BrowserWindow } = require('electron'), fs = require('node:fs'), path = require('node:path'), root = path.join(__dirname, '..')
app.whenReady().then(async () => {
  for (const [name, sheet] of [['sections', 'sheet'], ['details', 'detail']]) {
    const w = new BrowserWindow({ show: false, width: 2400, height: 1698, useContentSize: true, webPreferences: { offscreen: true } }); await w.loadFile(path.join(root, `data/work/${name}.html`)); await new Promise(r => setTimeout(r, 1500))
    fs.writeFileSync(path.join(root, `docs/drawings/ketch-${name}.pdf`), await w.webContents.printToPDF({ preferCSSPageSize: true, printBackground: true }))
    const box = await w.webContents.executeJavaScript('[...document.querySelectorAll("svg")].map(s=>{const r=s.getBoundingClientRect();return{x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height}})'); w.webContents.debugger.attach()
    for (let i = 0; i < box.length; i++) fs.writeFileSync(path.join(root, `docs/drawings/${sheet}-${i + 1}.png`), Buffer.from((await w.webContents.debugger.sendCommand('Page.captureScreenshot', { captureBeyondViewport: true, clip: { ...box[i], scale: 2 } })).data, 'base64'))
  }
  app.quit()
})
