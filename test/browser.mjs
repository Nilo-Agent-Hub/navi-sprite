import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { pathToFileURL } from 'node:url'
const browser = await chromium.launch(
  process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' },
)
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(pathToFileURL('dist/navi.html').href)
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 860 })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    for (const el of await page.locator('#actions button').all()) await el.click()
    await page.getByRole('button', { name: '树梢' }).click()
    await page.keyboard.press('Tab')
    assert.match(await page.innerText('#mode'), /月亮/)
  }
  await page.goto('about:blank')
  const bundle = await build({
    entryPoints: ['dist/index.js'],
    bundle: true,
    format: 'iife',
    globalName: 'Navi',
    write: false,
  })
  await page.addScriptTag({ content: bundle.outputFiles[0].text })
  await page.setContent(
    '<main style="position:relative;overflow:hidden;width:600px;height:420px"><input style="position:absolute;left:350px;top:80px"></main>',
  )
  await page.evaluate(() => {
    const stage = document.querySelector('main')
    window.pet = Navi.mount(stage, { size: 100 })
    pet.focus(document.querySelector('input'))
  })
  const state = () => page.evaluate(() => pet.state)
  await page.waitForFunction(() => pet.state.action === 'focus')
  assert.equal((await state()).scale, 0.42)
  const x = (await state()).x
  await page.evaluate(() => (document.querySelector('input').style.left = '35px'))
  await page.waitForFunction((x) => pet.state.x < x - 100 && pet.state.action === 'focus', x)
  assert.equal(await page.evaluate(() => getComputedStyle(pet.canvas).pointerEvents), 'none')
  await page.evaluate(() => document.querySelector('input').remove())
  await page.waitForFunction(() => pet.state.mode === 'home' && pet.state.scale === 1)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.evaluate(() => pet.patrol())
  await page.waitForFunction(() => pet.state.action === 'idle')
  await page.evaluate(() => pet.send({ v: 1, type: 'fly', point: { x: 100, y: 110 } }))
  assert.equal((await state()).x, 100)
  await page.evaluate(() => pet.destroy())
  assert.equal(await page.locator('canvas').count(), 0)
  assert.deepEqual(errors, [])
  console.log('20 previews, focus, scroll, removal, reduced motion and disposal passed')
} finally {
  await browser.close()
}
