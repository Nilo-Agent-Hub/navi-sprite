// Render a short deterministic tour of the actual HTML demo for the README.
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const browser = await chromium.launch(
  process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' },
)
const dir = await mkdtemp(join(tmpdir(), 'navi-tour-'))
try {
  const page = await browser.newPage({
    viewport: { width: 900, height: 780 },
    reducedMotion: 'no-preference',
  })
  await page.clock.install({ time: new Date(2026, 0, 1, 6, 0, 0) })
  await page.clock.pauseAt(new Date(2026, 0, 1, 6, 1, 0))
  await page.goto(pathToFileURL('dist/navi.html').href)
  await page.clock.runFor(32)
  const clip = await page.locator('#scene').boundingBox()
  const patrol = 200
  const steps = {
    0: '[data-action="typing"]',
    32: '[data-action="recording"]',
    85: '[data-action="focus"]',
    112: '[data-action="shaking"]',
    150: '[data-action="spinning"]',
    194: '#home',
    [patrol]: '#patrol',
    236: '[aria-label="树梢"]',
    261: '[aria-label="月亮"]',
    290: '[aria-label="湖边"]',
    310: '#home',
  }
  for (let i = 0; i < 336; i++) {
    if (steps[i]) await page.evaluate((selector) => document.querySelector(selector).click(), steps[i])
    await page.clock.runFor(40)
    await page.screenshot({ clip, path: join(dir, i + '.png') })
  }
  function gif(name, input, filter = '') {
    execFileSync('ffmpeg', [
      '-v',
      'error',
      '-y',
      ...input,
      '-filter_complex',
      '[0:v]' +
        filter +
        'split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle',
      '-loop',
      '0',
      'docs/' + name + '.gif',
    ])
  }
  const tour = ['-framerate', '25', '-i', join(dir, '%d.png')]
  gif('flight', tour)
  // Start just before takeoff so the first and last frames both show a hover.
  gif('preview', ['-start_number', String(patrol - 1), ...tour], 'fps=20,')

  // Show one full loop per task, without scene controls or transitions.
  const source = await build({
    entryPoints: ['src/index.ts'],
    bundle: true,
    format: 'iife',
    globalName: 'Navi',
    write: false,
  })
  await page.goto('about:blank')
  await page.addScriptTag({ content: source.outputFiles[0].text })
  for (const action of ['typing', 'recording', 'review']) {
    const frames = await page.evaluate((action) => {
      const canvas = document.createElement('canvas')
      canvas.width = 208
      canvas.height = 160
      const ctx = canvas.getContext('2d')
      ctx.translate(104, 80)
      const count = Navi.durations[action] / 50
      return Array.from({ length: count }, (_, i) => {
        ctx.fillStyle = '#153e37'
        ctx.fillRect(-104, -80, 208, 160)
        Navi.paint(ctx, Navi.poseAt(action, i / count), 160)
        return canvas.toDataURL().split(',')[1]
      })
    }, action)
    for (const [i, frame] of frames.entries())
      await writeFile(join(dir, action + i + '.png'), Buffer.from(frame, 'base64'))
    gif(action, ['-framerate', '20', '-i', join(dir, action + '%d.png')])
  }
} finally {
  await browser.close()
  await rm(dir, { recursive: true, force: true })
}
