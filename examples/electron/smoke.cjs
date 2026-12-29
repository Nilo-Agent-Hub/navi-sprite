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
  const reduced = await win.webContents.executeJavaScript(
    "matchMedia('(prefers-reduced-motion:reduce)').matches",
  )
  for (const [id, action] of [
    ['first', 'typing'],
    ['second', 'review'],
    ['record', 'recording'],
  ]) {
    const r = await host.webContents.executeJavaScript(`(()=>{
      const el=document.getElementById('${id}'); el.focus(); el.click()
      return el.getBoundingClientRect().toJSON()
    })()`)
    if (id === 'first') {
      await wait((s) => s.action === 'focus')
      await host.webContents.executeJavaScript(
        "document.getElementById('first').dispatchEvent(new Event('input'))",
      )
    }
    const s = await wait(
      (s) => s.mode === 'focus' && s.action === (reduced ? 'focus' : action) && s.scale === 0.42,
    )
    const h = host.getContentBounds(),
      o = win.getContentBounds()
    assert.ok(Math.abs(s.y + o.y - h.y - r.y - r.height / 2) < 2)
    const x = s.x + o.x - h.x
    assert.ok(x > r.x + r.width + 24 || x < r.x - 24)
    console.log(id, s)
    await wait((s) => s.action === 'focus')
  }
  pet.send({ v: 1, type: 'home' })
  await wait((s) => s.mode === 'home' && s.scale === 1 && s.action === 'idle')
  pet.send({ v: 1, type: 'patrol' })
  if (reduced) {
    await wait((s) => s.mode === 'patrol' && s.action === 'idle')
    console.log('Reduced motion: focus and return OK, no gestures or patrol')
  } else {
    await wait((s) => s.action === 'fly-left')
    await wait((s) => s.action === 'fly-right')
    console.log('Electron overlay, focus, task cues, return and patrol OK')
  }
}
