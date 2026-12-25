import { fileURLToPath } from 'node:url'
import { createServer } from 'node:http'
import { createReadStream, statSync } from 'node:fs'
import { resolve, extname, sep } from 'node:path'
import { createGzip } from 'node:zlib'
import { base } from './env.mjs'
const port = Number(process.argv[process.argv.indexOf('--port') + 1]) || 4173
const mime = {
  html: 'text/html',
  css: 'text/css',
  js: 'text/javascript',
  json: 'application/json',
  webmanifest: 'application/manifest+json',
  svg: 'image/svg+xml',
  xml: 'application/xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  woff2: 'font/woff2'
}
export function serve(req, res, root = resolve('.vitepress/dist')) {
  let path
  try {
    path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
  } catch {
    res.writeHead(400).end()
    return
  }
  if (path + '/' === base) return res.writeHead(301, { Location: base }).end()
  let file = resolve(root, path.slice(base.length) + (path.endsWith('/') ? 'index.html' : ''))
  if (
    !path.startsWith(base) ||
    !file.startsWith(root + sep) ||
    !statSync(file, { throwIfNoEntry: false })?.isFile()
  ) {
    file = resolve(root, '404.html')
    res.statusCode = 404
  }
  const ext = extname(file).slice(1)
  res.setHeader(
    'content-type',
    (mime[ext] || 'application/octet-stream') + (/^(html|css|js)$/.test(ext) ? '; charset=utf-8' : '')
  )
  res.setHeader('cache-control', 'no-cache')
  const stream = createReadStream(file)
  stream.on('error', () => res.writeHead(500).end())
  if (/^(html|css|js|json|xml|svg)$/.test(ext) && req.headers['accept-encoding']?.includes('gzip')) {
    res.setHeader('content-encoding', 'gzip')
    stream.pipe(createGzip()).pipe(res)
  } else stream.pipe(res)
}
if (process.argv[1] === fileURLToPath(import.meta.url))
  createServer(serve).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port + base))
