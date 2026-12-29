const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('navi', {
  subscribe(listener) {
    const receive = (_, command) => listener(command)
    ipcRenderer.on('navi:command', receive)
    return () => ipcRenderer.removeListener('navi:command', receive)
  },
})
