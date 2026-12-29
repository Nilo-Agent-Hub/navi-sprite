const { spawn } = require('node:child_process')
const path = require('node:path')
const { createInterface } = require('node:readline')
const { BrowserWindow } = require('electron')
exports.watchFocus = (pet) => {
  if (process.platform !== 'darwin') {
    console.warn('Provide a platform UI Automation or AT-SPI source to focusScreen().')
    return () => {}
  }
  const child = spawn(path.join(__dirname, '../../dist/navi-focus'), [], {
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  child.on('error', () => console.warn('Build the focus helper first with npm run mac:helper.'))
  const lines = createInterface({ input: child.stdout })
  lines.on('line', (line) => {
    if (BrowserWindow.getFocusedWindow()) return
    try {
      const rect = JSON.parse(line)
      if (!rect) pet.send({ v: 1, type: 'home' })
      else pet.focusScreen(rect)
    } catch {
      /* Ignore incomplete geometry. */
    }
  })
  return () => {
    lines.close()
    child.kill()
  }
}
