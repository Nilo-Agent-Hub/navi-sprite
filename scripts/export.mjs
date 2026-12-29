import { chromium } from 'playwright-core'
import { build } from 'esbuild'
import { mkdir, writeFile } from 'node:fs/promises'
import { actions, durations, makeTracks } from '../dist/index.js'

const layout = [
  ['idle', 6],
  ['fly-right', 8],
  ['fly-left', 8],
  ['waving', 4],
  ['jumping', 5],
  ['failed', 8],
  ['waiting', 6],
  ['working', 6],
  ['review', 6],
]
const source = await build({
  entryPoints: ['src/index.ts'],
  format: 'iife',
  globalName: 'Navi',
  bundle: true,
  write: false,
})
const browser = await chromium.launch(
  process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' },
)
try {
  const page = await browser.newPage()
  await page.addScriptTag({ content: source.outputFiles[0].text })
  await mkdir('assets/codex/navi', { recursive: true })
  await mkdir('assets/poses', { recursive: true })
  async function png(path, spec) {
    const data = await page.evaluate(({ rows, w, h, cols, style, atlas }) => {
      const canvas = document.createElement('canvas')
      canvas.width = cols * w
      canvas.height = h * rows.length
      const ctx = canvas.getContext('2d')
      rows.forEach(([key, n], r) => {
        for (let i = 0; i < n; i++) {
          const phase = n === 1 ? (key === 'idle' ? 0 : 0.42) : i / n
          const pose = Navi.poseAt(key, phase)
          if (atlas) {
            // Coarse frame grids would alias a full wingbeat per cell.
            const flap = (2 * Math.PI * i * (n > 5 ? 2 : 1)) / n
            pose[22] = Math.cos(flap)
            pose[23] = Math.sin(flap)
            if (key === 'idle' && i === 4) pose[5] = 0.06
          }
          ctx.save()
          ctx.translate((i + 0.5) * w, (r + 0.5) * h)
          Navi.paint(ctx, pose, w * (atlas ? 0.99 : 0.88), { style, effects: !atlas })
          ctx.restore()
        }
      })
      {
        rows.forEach(([key, n], r) => {
          for (let i = 0; i < cols; i++) {
            const { data } = ctx.getImageData(i * w, r * h, w, h)
            let count = 0
            for (let j = 0; j < w * h; j++)
              if (data[j * 4 + 3]) {
                count++
                if (j % w < 2 || j % w >= w - 2 || j < 2 * w || j >= (h - 2) * w)
                  throw Error('Edge bleed ' + key + ' ' + i)
              }
            if (i < n ? count < 500 : count !== 0) throw Error('Invalid cell ' + key + ' ' + i)
          }
        })
      }
      return canvas.toDataURL().split(',')[1]
    }, spec)
    await writeFile('assets/' + path + '.png', Buffer.from(data, 'base64'))
  }
  await png('codex/navi/spritesheet', { rows: layout, w: 192, h: 208, cols: 8, atlas: true })
  await png('light', { rows: [['idle', 1]], w: 512, h: 512, cols: 1, style: 'light' })
  for (const key of actions) await png('poses/' + key, { rows: [[key, 1]], w: 512, h: 512, cols: 1 })
  await png('motions', { rows: actions.map((key) => [key, 12]), w: 128, h: 128, cols: 12 })
  const json = (file, obj) => writeFile('assets/' + file + '.json', JSON.stringify(obj, null, 2) + '\n')
  await json('codex/navi/pet', {
    id: 'navi',
    displayName: 'Navi · 纳薇',
    description: 'A little leaf courier with four fluttering wings.',
    spritesheetPath: 'spritesheet.png',
  })
  await json('motions', {
    version: 1,
    image: 'motions.png',
    cell: [128, 128],
    frames: 12,
    rows: actions.map((action) => ({ action, ms: durations[action] })),
  })
  const tracks = makeTracks()
  await writeFile(
    'assets/tracks.json',
    JSON.stringify({ version: 1, ...tracks }, (_, v) => (typeof v === 'number' ? +v.toFixed(5) : v)),
  )
  console.log('Exported', actions.length, 'poses, tracks, contact sheet and 57 Codex frames')
} finally {
  await browser.close()
}
