// Main process. Call createOverlay() once after app.whenReady().
const { BrowserWindow, screen } = require('electron')
const path = require('node:path')

function createOverlay() {
  let display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
  let ready = false,
    pending = [],
    lastFocus
  const win = new BrowserWindow({
    ...display.workArea,
    show: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    frame: false,
    focusable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    movable: false,
    resizable: false,
    fullscreenable: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      partition: 'navi-overlay',
    },
  })
  win.setIgnoreMouseEvents(true)
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  function post(command) {
    if (win.isDestroyed()) return
    if (!ready) {
      pending.push(command)
      return
    }
    win.webContents.send('navi:command', command)
  }
  function send(command) {
    if (command.type !== 'play') lastFocus = undefined
    post(command)
  }
  // Accept only global display-independent pixels, including negative origins.
  function focusScreen(rect) {
    if (
      win.isDestroyed() ||
      !rect ||
      ![rect.x, rect.y, rect.width, rect.height].every((n) => Number.isFinite(n) && Math.abs(n) < 1e7) ||
      rect.width < 0 ||
      rect.height < 0
    )
      return false
    const { x, y, width, height } = rect
    lastFocus = { x, y, width, height }
    const next = screen.getDisplayNearestPoint({
      x: Math.round(x + width / 2),
      y: Math.round(y + height / 2),
    })
    if (next.id !== display.id) {
      display = next
      win.setBounds(display.workArea)
    }
    const origin = win.getContentBounds(),
      zoom = win.webContents.getZoomFactor()
    post({
      v: 1,
      type: 'focus',
      rect: {
        x: (x - origin.x) / zoom,
        y: (y - origin.y) / zoom,
        width: width / zoom,
        height: height / zoom,
      },
    })
    return true
  }
  function update() {
    if (win.isDestroyed()) return
    display = screen.getAllDisplays().find((d) => d.id === display.id) ?? screen.getPrimaryDisplay()
    win.setBounds(display.workArea)
    if (lastFocus) focusScreen(lastFocus)
  }
  const events = ['display-metrics-changed', 'display-removed', 'display-added']
  events.forEach((key) => screen.on(key, update))
  win.once('closed', () => events.forEach((key) => screen.removeListener(key, update)))
  const loaded = win.loadFile(path.join(__dirname, 'overlay.html')).then(() => {
    if (win.isDestroyed()) return
    win.webContents.setZoomFactor(1)
    win.showInactive()
    ready = true
    pending.forEach(post)
    pending = []
  })
  return {
    send,
    focusScreen,
    loaded,
    window: win,
    destroy() {
      if (!win.isDestroyed()) win.destroy()
    },
  }
}

module.exports = { createOverlay }
