import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { pathToFileURL } from 'node:url'
import { actions } from '../dist/index.js'
const browser = await chromium.launch(
  process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' },
)
try {
  const page = await browser.newPage({ reducedMotion: 'no-preference' })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(pathToFileURL('dist/navi.html').href)
  const buttons = page.locator('#actions button')
  assert.equal(await page.inputValue('#trails'), 'dust')
  await page.locator('#patrol').click()
  for (const style of ['ribbon', 'dust', 'off', 'comet']) await page.selectOption('#trails', style)
  await page.locator('#motion').click()
  assert.ok(await page.isDisabled('#trails'))
  await page.locator('#motion').click()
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
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.clock.install({ time: new Date(2026, 0, 1, 1, 0, 0) })
  await page.clock.pauseAt(new Date(2026, 0, 1, 1, 1, 0))
  await page.evaluate(() => {
    const stage = document.querySelector('main')
    window.pets = [false, true, 'dust', 'ribbon', 'comet', undefined].map((trails) => {
      const pet = Navi.mount(stage, { size: 100, trails, home: () => ({ x: 60, y: 210 }) })
      pet.send({ v: 1, type: 'fly', point: { x: 540, y: 210 } })
      return pet
    })
    // Project each moving tile into the same stage space before comparing.
    window.readTrails = () =>
      pets.map((pet) => {
        const tile = pet.canvas
        const surface = document.createElement('canvas')
        surface.width = 600
        surface.height = 420
        const ctx = surface.getContext('2d')
        const m = new DOMMatrix(tile.style.transform)
        ctx.drawImage(tile, m.e, m.f, tile.clientWidth, tile.clientHeight)
        const { data } = ctx.getImageData(0, 0, 600, 420)
        let alpha = 0,
          visible = 0,
          core = 0
        for (let j = 3; j < data.length; j += 4) {
          alpha += data[j]
          if (data[j] > 10) visible++
          if (data[j] === 255) core++
        }
        return { visible, core, alpha }
      })
  })
  await page.clock.runFor(336)
  for (const palette of ['frost', 'dusk', 'grove']) {
    const [off, enabled, dust, ribbon, comet, defaultTrail] = await page.evaluate((palette) => {
      pets.forEach((pet) => pet.configure({ palette }))
      return readTrails()
    }, palette)
    assert.deepEqual(defaultTrail, dust)
    assert.deepEqual(enabled, dust)
    for (const style of [dust, ribbon, comet]) {
      assert.ok(style.visible > off.visible)
      assert.ok(Math.abs(style.core - off.core) < 10)
    }
    // Compare only the added light band, excluding the orb and shared sparks.
    const ratio = (comet.alpha - dust.alpha) / (ribbon.alpha - off.alpha)
    assert.ok(ratio > 0.1 && ratio < 0.35, palette + ' comet opacity ' + ratio)
  }
  const [off] = await page.evaluate(() => readTrails())
  await page.evaluate(() => {
    pets[2].configure({ trails: false })
    pets[3].configure({ effects: false })
    pets[4].configure({ reducedMotion: true })
  })
  const disabled = await page.evaluate(() => readTrails())
  assert.deepEqual(disabled[2], off)
  assert.ok(disabled[3].visible < off.visible)
  await page.clock.runFor(750)
  const still = await page.evaluate(() => readTrails())
  assert.deepEqual(still[0], still[1])
  assert.deepEqual(still[4], disabled[4])
  await page.evaluate(() => pets.forEach((pet) => pet.destroy()))
  // In upward flight the low orb leaves less room under it, especially at 2x.
  await page.evaluate(() => {
    window.zoomed = Navi.mount(document.querySelector('main'), {
      size: 80,
      trails: 'comet',
      home: () => ({ x: 300, y: 340 }),
    })
    zoomed.send({ v: 1, type: 'fly', point: { x: 300, y: 340 }, scale: 2 })
  })
  await page.clock.runFor(400)
  await page.evaluate(() => zoomed.send({ v: 1, type: 'fly', point: { x: 300, y: 80 }, scale: 2 }))
  for (let frame = 0; frame < 28; frame++) {
    await page.clock.runFor(16)
    await page.evaluate(() => {
      const tile = zoomed.canvas,
        w = tile.width
      const { data } = tile.getContext('2d').getImageData(0, w - 1, w, 1)
      for (let i = 3; i < data.length; i += 4) if (data[i] > 5) throw Error('Clipped trail at 2x')
    })
  }
  await page.evaluate(() => zoomed.destroy())
  assert.deepEqual(errors, [])
  console.log(
    actions.length,
    'previews, focus, scroll, trails, removal, reduced motion and disposal passed',
  )
} finally {
  await browser.close()
}
