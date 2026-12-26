import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs'
import { parse } from 'parse5'
import { base, origin } from './env.mjs'
const root = '.vitepress/dist/'
const catalog = JSON.parse(readFileSync('.site/data/catalog.json'))
const files = readdirSync(root, { recursive: true })
const html = files.filter((path) => path.endsWith('.html')).sort()
const targets = new Map()
const checks = []
let count = 0,
  images = 0,
  anchors = 0
function visit(node, path, ids) {
  if (node.tagName) {
    const a = Object.fromEntries(node.attrs.map((item) => [item.name, item.value]))
    if (a.id) {
      if (ids.has(a.id)) throw Error(path + ' 重复 ID #' + a.id)
      ids.add(a.id)
    }
    if (node.tagName === 'a' && a.href) checks.push([path, a.href, 'link'])
    if (node.tagName === 'img' && !a.src?.startsWith('data:')) checks.push([path, a.src, 'image'])
  }
  node.childNodes?.forEach((n) => visit(n, path, ids))
}
for (const path of html) {
  const data = readFileSync(root + path, 'utf8')
  const ids = new Set()
  visit(parse(data), path, ids)
  targets.set(path, ids)
  if (/^(docs|history)\//.test(path) && (!data.includes('data-article=') || !data.includes('data-pos=')))
    throw Error(path + ' 缺少静态正文')
}
// Most answer links are created after filtering or opening a question. Check
// even those that never appear in the initial static question list.
const articles = new Map(catalog.articles.map((a) => [a.id, a.path]))
let answerCount = 0
for (const { id, answer, anchor } of JSON.parse(readFileSync('.site/data/questions.json'))) {
  if (!answer) continue
  const page = articles.get(answer)
  const ids = page && targets.get(page.slice(1))
  if (!ids) throw Error(id + ' 缺少答案页 ' + answer)
  if (anchor && !ids.has(anchor)) throw Error(id + ' → 无效答案小节 ' + page + '#' + anchor)
  answerCount++
}
for (const [path, href, kind] of checks) {
  const url = new URL(href, 'https://reader.invalid' + base + path)
  if (url.origin !== 'https://reader.invalid') continue
  const file = decodeURIComponent(url.pathname.slice(base.length)) || 'index.html'
  if (!url.pathname.startsWith(base) || !existsSync(root + file))
    throw Error(path + ' → 无效目标 ' + href)
  if (kind === 'image') {
    images++
    continue
  }
  count++
  if (!targets.has(file)) throw Error(path + ' → 非教学链接 ' + href)
  if (url.hash) {
    const id = decodeURIComponent(url.hash.slice(1))
    anchors++
    if (!targets.get(file).has(id)) throw Error(path + ' → 无效锚点 ' + href)
  }
}
for (const a of catalog.articles) if (!targets.has(a.path.slice(1))) throw Error('缺少课程 ' + a.path)
for (const file of files) {
  if (/\.(?:ya?ml|py|md|map|log)$|(?:^|\/)\.(?:tmp|research|git)\//i.test(file))
    throw Error('禁止发布 ' + file)
  if (
    /\.(?:html|css|js|json|xml)$/.test(file) &&
    /(?:source_(?:url|platform|title|kind|type)|-----BEGIN [A-Z ]*PRIVATE KEY-----|\.research\/|真实问题库\.yml)/i.test(
      readFileSync(root + file, 'utf8')
    )
  )
    throw Error(file + ' 发现来源字段或维护资料')
}
const publicPages = html.filter((f) => !['offline.html', '404.html', 'me.html'].includes(f))
const urls = publicPages.map((file) => {
  const path = encodeURI(base + (file === 'index.html' ? '' : file)).replaceAll('&', '&amp;')
  return '<url><loc>' + origin + path + '</loc></url>'
})
writeFileSync(
  root + 'sitemap.xml',
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.join('\n') +
    '\n</urlset>\n'
)
console.log(
  '静态检查通过，' +
    html.length +
    ' 个 HTML，' +
    count +
    ' 个站内链接（含 ' +
    anchors +
    ' 个锚点），' +
    answerCount +
    ' 条问题答案，' +
    images +
    ' 处插图。未发现断链、丢图或非公开字段。'
)
