const { app, BrowserWindow, ipcMain } = require('electron')
const path = require('node:path')
const { createOverlay } = require('./overlay.cjs')
const smoke = process.argv.includes('--smoke')
app
  .whenReady()
  .then(async () => {
    const { accepts, isRect } = await import('../../dist/index.js')
    const host = new BrowserWindow({
      width: 620,
      height: 344,
      show: false,
      webPreferences: {
        preload: path.join(__dirname, 'host-preload.cjs'),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
      },
    })
    host.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    host.webContents.on('will-navigate', (e) => e.preventDefault())
    const pet = createOverlay()
    host.once('closed', () => {
      pet.destroy()
      app.quit()
    })
    let local
    function move() {
      if (!local || host.isDestroyed() || host.isMinimized()) return
      const bounds = host.getContentBounds(),
        z = host.webContents.getZoomFactor()
      pet.focusScreen({
        x: bounds.x + local.x * z,
        y: bounds.y + local.y * z,
        width: local.width * z,
        height: local.height * z,
      })
    }
    for (const event of ['move', 'resize', 'restore']) host.on(event, move)
    ipcMain.on('companion:rect', (e, rect) => {
      if (e.senderFrame !== host.webContents.mainFrame || !isRect(rect)) return
      local = rect
      move()
    })
    ipcMain.on('companion:command', (e, cmd) => {
      if (e.senderFrame !== host.webContents.mainFrame || !accepts(cmd)) return
      if (cmd.type !== 'play') local = undefined
      pet.send(cmd)
    })
    await Promise.all([pet.loaded, host.loadFile(path.join(__dirname, 'host.html'))])
    if (!smoke) {
      host.show()
      pet.send({ v: 1, type: 'patrol' })
      if (process.argv.includes('--system-focus')) {
        const { watchFocus } = require('./system.cjs')
        const stop = watchFocus(pet)
        host.once('closed', stop)
      }
      return
    }
    host.showInactive()
    await require('./smoke.cjs')(host, pet)
    host.close()
  })
  .catch((err) => {
    console.error(err)
    app.exit(1)
  })
