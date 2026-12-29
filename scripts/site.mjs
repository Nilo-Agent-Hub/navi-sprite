// GitHub Pages serves docs/ directly. Keep the MIT notice in downloaded copies.
import { readFile, writeFile } from 'node:fs/promises'

const html = await readFile('dist/navi.html', 'utf8')
const license = await readFile('LICENSE', 'utf8')
const preview = html.trimEnd() + '\n<!--\n' + license.trimEnd() + '\n-->\n'
const file = 'docs/index.html'
if (process.argv.includes('--check')) {
  if ((await readFile(file, 'utf8')) !== preview)
    throw new Error('The public demo is out of date. Run npm run site and commit docs/index.html.')
} else {
  await writeFile(file, preview)
}
