// Derive the offline bundles from the production HTML. A direct load needs the
// lean entry; VitePress navigation to the very same article needs the full one.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { parse } from 'parse5'
import sharp from 'sharp'
import { base } from './env.mjs'

async function manifest(dir) {
  const icons = []
  for (const size of [180, 192, 512]) {
    const src = size === 180 ? 'apple-touch-icon.png' : `icon-${size}.png`
    const mark = await sharp('site/logo.svg', { density: 1200 })
      .resize(Math.round(size * 0.68))
      .png()
      .toBuffer()
    await sharp({ create: { width: size, height: size, channels: 3, background: '#fff' } })
      .composite([{ input: mark }])
      .png()
      .toFile(dir + src)
    if (size !== 180)
      icons.push({ src, sizes: `${size}x${size}`, type: 'image/png', purpose: 'any maskable' })
  }
  writeFileSync(
    dir + 'manifest.webmanifest',
    JSON.stringify(
      {
        id: base,
        start_url: base,
        scope: base,
        name: 'LLM-101 大模型入门',
        short_name: 'LLM-101',
        display: 'standalone',
        lang: 'zh-CN',
        theme_color: '#315BEB',
        background_color: '#ffffff',
        icons
      },
      null,
      2
    )
  )
}

export function writeWorker(dir) {
  const digest = (data) => createHash('sha256').update(data).digest('base64')
  const assets = readdirSync(dir + 'assets', { recursive: true })
    .sort()
    .map((f) => 'assets/' + f)
  const reader = assets.filter((f) => /\/(?:photoswipe|terms[.-])[^/]*\.(?:js|css)$/i.test(f))
  const files = {}
  function add(file) {
    if (!Object.hasOwn(files, file)) files[file] = digest(readFileSync(dir + file))
    return file
  }

  function* links(node) {
    if (node.tagName) {
      const attrs = Object.fromEntries(node.attrs.map((a) => [a.name, a.value]))
      if (['script', 'img'].includes(node.tagName) && attrs.src) yield attrs.src
      if (
        node.tagName === 'link' &&
        (['style', 'font'].includes(attrs.as) || attrs.rel === 'modulepreload')
      )
        yield attrs.href
    }
    for (const child of node.childNodes ?? []) yield* links(child)
  }

  function bundle(file) {
    const urls = new Set([add(file)])
    for (const raw of links(parse(readFileSync(dir + file, 'utf8')))) {
      if (!raw || raw.startsWith('data:')) continue
      const url = new URL(raw, 'https://local.invalid' + base + file)
      if (url.origin !== 'https://local.invalid' || !url.pathname.startsWith(base))
        throw Error(file + ' 离线资源超出部署目录 ' + raw)
      const path = decodeURIComponent(url.pathname.slice(base.length))
      urls.add(add(path))
      if (path.endsWith('.lean.js')) urls.add(add(path.replace(/\.lean\.js$/, '.js')))
    }
    if (![...urls].some((url) => url.endsWith('.lean.js'))) throw Error(file + ' 缺少路由脚本')
    return [...urls]
  }
  const shell = [
    ...new Set([
      ...['index.html', 'offline.html', 'me.html', 'routes.html'].flatMap(bundle),
      ...[
        'manifest.webmanifest',
        'apple-touch-icon.png',
        ...JSON.parse(readFileSync(dir + 'manifest.webmanifest')).icons.map((i) => i.src),
        'hashmap.json'
      ].map(add),
      ...assets
        .filter((f) =>
          /\.(?:woff2|css)$|\/(?:Routes|params|Search|Lookup|concepts)\.[\w-]+\.js$/.test(f)
        )
        .map(add)
    ])
  ]
  const pages = {}
  const { articles } = JSON.parse(readFileSync('.site/data/catalog.json'))
  for (const article of articles) {
    const file = article.path.slice(1)
    pages[article.id] = bundle(file).filter((url) => !shell.includes(url))
  }
  const index = JSON.stringify({ shell, pages, reader: reader.map(add), files })
  const sw = readFileSync('site/sw.js', 'utf8')
  const revision = digest(base + index + sw).slice(0, 20)
  writeFileSync(dir + 'sw.js', `const REVISION = "${revision}"\nconst SITE = ${index}\n` + sw)
  console.log(`已生成离线清单，${Object.keys(pages).length} 篇课程，${shell.length} 项基础资源`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = '.vitepress/dist/'
  await manifest(dir)
  writeWorker(dir)
}
