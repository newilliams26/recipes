import {readFileSync, writeFileSync, readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'

// Only include public build artifacts. Never cache responses at runtime.
const files = readdirSync('out/_next/static', {recursive:true})
  .filter(file => /\.(css|js|woff2?|ttf)$/.test(file))
  .map(file => '/_next/static/' + file).sort()
const html = readFileSync('out/index.html')
const worker = readFileSync('scripts/worker.js','utf8')
const version = createHash('sha256').update(html).update(worker).update(JSON.stringify(files)).digest('hex').slice(0,16)
writeFileSync('out/sw.js',
  'const cacheName = "recipe-box-' + version + '"\n' +
  'const assets = ' + JSON.stringify(['/', ...files]) + '\n' + worker)
