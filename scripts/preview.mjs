// Render a short deterministic tour of the actual HTML demo for the README.
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { mkdtemp, rm } from 'node:fs/promises'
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
  const steps = {
    0: '[data-action="typing"]',
    32: '[data-action="recording"]',
    85: '[data-action="focus"]',
    112: '[data-action="shaking"]',
    150: '[data-action="spinning"]',
    194: '#home',
    200: '#patrol',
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
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-framerate',
    '25',
    '-i',
    join(dir, '%d.png'),
    '-filter_complex',
    '[0:v]split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle',
    '-loop',
    '0',
    'docs/flight.gif',
  ])
} finally {
  await browser.close()
  await rm(dir, { recursive: true, force: true })
}
