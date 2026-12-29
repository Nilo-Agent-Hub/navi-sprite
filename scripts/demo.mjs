import { readFile, writeFile } from 'node:fs/promises'
import { build } from 'esbuild'
const html = await readFile('examples/index.html', 'utf8')
const result = await build({
  entryPoints: ['examples/demo.js'],
  bundle: true,
  minify: true,
  write: false,
})
await writeFile(
  'dist/navi.html',
  html.replace('/*bundle*/', () => result.outputFiles[0].text),
)
