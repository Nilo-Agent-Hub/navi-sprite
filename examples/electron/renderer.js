import { mount } from '../../dist/index.js'
const pet = mount(document.body, { size: 132 })
const unsubscribe = window.navi.subscribe((cmd) => pet.send(cmd))
window.addEventListener(
  'pagehide',
  () => {
    unsubscribe()
    pet.destroy()
  },
  { once: true },
)
// The smoke test can inspect coordinates without capturing any desktop pixels.
window.readNavi = () => pet.state
