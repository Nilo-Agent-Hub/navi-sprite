import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { pathToFileURL } from 'node:url'
import { actions } from '../dist/index.js'
const browser = await chromium.launch(
  process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' },
)
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(pathToFileURL('dist/navi.html').href)
  const buttons = page.locator('#actions button')
  assert.deepEqual(
    (await buttons.evaluateAll((els) => els.map((el) => el.dataset.action))).sort(),
    [...actions].sort(),
  )
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 860 })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    for (const el of await buttons.all()) {
      await el.click()
      assert.equal(await page.innerText('#mode'), await el.innerText())
    }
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
  // Draw beyond the intended tile to detect clipped geometry before any export mask.
  await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    const frames = Navi.makeTracks().clips.focus
    canvas.width = canvas.height = 512
    ctx.translate(256, 256)
    const typing = Navi.poseAt('typing', 0.42)
    for (const signals of [false, true]) {
      Navi.paint(ctx, typing, 512, { effects: false, signals })
      for (const i of [4, 9, 14]) {
        if (Boolean(ctx.getImageData(typing[i], typing[i + 1], 1, 1).data[3]) !== signals)
          throw Error('Unexpected typing dot visibility')
      }
    }
    for (const size of [54, 128, 512]) {
      const padding = 16,
        w = size + 2 * padding
      canvas.width = canvas.height = w
      ctx.translate(w / 2, w / 2)
      // Composite all the silhouettes. A single protruding tip fails the loop.
      for (const p of frames) Navi.paint(ctx, p, size, { effects: false })
      const pixels = ctx.getImageData(0, 0, w, w).data
      for (let i = 0; i < w * w; i++) {
        const x = i % w,
          y = Math.floor(i / w)
        if (pixels[i * 4 + 3] && Math.min(x, y, w - x - 1, w - y - 1) < padding + 2)
          throw Error('Focus wing outside safe tile at size ' + size)
      }
    }
  })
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
  console.log(actions.length, 'previews, focus, scroll, removal, reduced motion and disposal passed')
} finally {
  await browser.close()
}
