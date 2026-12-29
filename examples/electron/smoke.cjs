const assert = require('node:assert/strict')
module.exports = async function smoke(host, pet) {
  const win = pet.window
  assert.equal(win.isFocusable(), false)
  assert.equal(win.isAlwaysOnTop(), true)
  const state = () => win.webContents.executeJavaScript('window.readNavi()')
  const wait = async (test) => {
    const start = Date.now()
    do {
      const s = await state()
      if (test(s)) return s
      await new Promise((r) => setTimeout(r, 35))
    } while (Date.now() - start < 6500)
    throw Error(JSON.stringify(await state()))
  }
  for (const id of ['first', 'second']) {
    const r = await host.webContents.executeJavaScript(`(()=>{
      const el=document.getElementById('${id}'); el.focus(); el.click()
      return el.getBoundingClientRect().toJSON()
    })()`)
    const s = await wait((s) => s.mode === 'focus' && s.action === 'focus' && s.scale === 0.42)
    const h = host.getContentBounds(),
      o = win.getContentBounds()
    assert.ok(Math.abs(s.y + o.y - h.y - r.y - r.height / 2) < 2)
    const x = s.x + o.x - h.x
    assert.ok(x > r.x + r.width + 24 || x < r.x - 24)
    console.log(id, s)
  }
  pet.send({ v: 1, type: 'home' })
  await wait((s) => s.mode === 'home' && s.scale === 1 && s.action === 'idle')
  pet.send({ v: 1, type: 'patrol' })
  await wait((s) => s.action === 'fly-left')
  await wait((s) => s.action === 'fly-right')
  console.log('Electron overlay, focus, return and patrol OK')
}
