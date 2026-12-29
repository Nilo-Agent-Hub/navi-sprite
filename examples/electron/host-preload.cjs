const { ipcRenderer, contextBridge } = require('electron')
contextBridge.exposeInMainWorld('companion', {
  focus: ({ x, y, width, height }) => ipcRenderer.send('companion:rect', { x, y, width, height }),
  command: (cmd) => ipcRenderer.send('companion:command', cmd),
})
