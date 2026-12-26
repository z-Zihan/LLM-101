import { execFileSync } from 'node:child_process'
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  readdirSync,
  copyFileSync,
  rmSync,
  existsSync
} from 'node:fs'
import { resolve, dirname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parse } from 'yaml'
import { imageSize } from 'image-size'
import {
  parser,
  articleId,
  target,
  links,
  lookup,
  prepareArticle,
  mainPath,
  validateOrder,
  recommendations,
  publicQuestions,
  publicGraph,
  glossary
} from './content-model.mjs'
import { articleSections, destination } from './markdown.mjs'

const pages = {
  index: ['从零开始，读懂大模型', '从一句话开始，学习 AI、大语言模型、训练、RAG 和 Agent。'],
  routes: ['学习路线', '按主线、兴趣或专题选择下一篇，随时查看学习进度。'],
  questions: ['真实问题库', '按难度、专题和关键词筛选真实问题，找到对应的讲解。'],
  glossary: ['术语速查', '查询大模型常见中英文术语、别名、一句话解释和完整文章。'],
  map: ['知识地图', '查看大模型概念之间的联系、前置知识和下一步。'],
  me: ['我的学习', '本机最近阅读、已学习、收藏和离线保存的文章。'],
  offline: ['暂时无法访问', '查看已保存的课程，或恢复网络连接后重试。']
}
const md = (meta, body = '') =>
  '---\n' +
  Object.entries(meta)
    .map(([k, v]) => k + ': ' + JSON.stringify(v))
    .join('\n') +
  '\n---\n\n' +
  body
const read = (file) => readFileSync(file, 'utf8')

function historyDates() {
  const dates = new Map()
  if (!existsSync('.git')) return dates
  const lines = execFileSync(
    'git',
    ['-c', 'core.quotePath=false', 'log', '--format=@%cs', '--name-only', '--', 'docs/', 'history/'],
    { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 }
  )
  let date
  for (const line of lines.split('\n')) {
    if (line.startsWith('@')) date = line.slice(1)
    else if (line && !dates.has(line)) dates.set(line, date)
  }
  return dates
}

function courseRoutes(readme, main, rows, article) {
  const interest = readme.split('## 我想按兴趣选一条路线')[1].split('\n## ')[0]
  const names = {
    principle: /LLM 内部原理/,
    rag: /RAG/,
    coding: /Coding Agent/,
    agent: /Agent/,
    training: /训练/,
    hardware: /GPU/
  }
  const routes = [{ id: 'main', title: '主学习路线', ids: main.map((f) => article(f).id) }]
  for (const block of interest.split('\n### ').slice(1)) {
    const title = block.split('\n')[0]
    const files = links('README.md', block).filter((f) => f.startsWith('docs/'))
    if (!files.length) continue // Interview preparation opens the filtered question bank.
    const id = Object.keys(names).find((key) => names[key].test(title)) || 'interest-' + articleId(title)
    routes.push({ id, title, ids: files.map((f) => article(f, 'README.md ' + title).id) })
  }
  const topics = new Map(
    [...readme.matchAll(/^- \[(.+?)\]\(\.\/docs\/(\d+)-[^)]+\/\)$/gm)].map(([, label, n]) => [n, label])
  )
  topics.set('history', '历史专题')
  for (const row of rows.filter((r) => r.topic)) {
    const existing = routes.find((r) => r.id === row.topic)
    if (existing) existing.ids.push(row.id)
    else
      routes.push({
        id: row.topic,
        title: topics.get(row.topic.slice(6)) || row.path.split('/')[2].replace(/^\d+-/, ''),
        ids: [row.id]
      })
  }
  lookup(routes, (r) => r.id, '路线')
  for (const r of routes) lookup(r.ids, (x) => x, r.title + ' 中的文章')
  return routes
}

export function generate() {
  const dates = historyDates()
  const readme = read('README.md')
  const graph = parse(read('知识网络.yml'))
  const main = mainPath(graph)
  validateOrder(read('知识网络.md'), main, read)
  const candidates = ['docs', 'history']
    .flatMap((dir) => readdirSync(dir, { recursive: true }).map((f) => dir + '/' + f))
    .filter((f) => /^(?:docs\/(?:00-|\d+-[^/]+\/\d+-)|history\/\d+-)[^/]+\.md$/.test(f))
    .sort()
  const raw = new Map(candidates.map((f) => [f, read(f)]))
  // Historical teaching articles explicitly declare themselves. Numbered
  // maintenance notes and nested archives have no route or search document.
  const files = candidates.filter((f) => !f.startsWith('history/') || /^> 历史专题 /m.test(raw.get(f)))
  const introductions = files.filter((f) => f.startsWith('docs/00-'))
  if (introductions.length !== 1) throw Error('需要唯一导读 docs/00-*.md，实际：' + introductions)
  const [overview] = introductions
  const rows = files.map((file) => {
    const title = raw.get(file).match(/^# (.+)$/m)?.[1]
    if (!title) throw Error(file + ' 缺少标题')
    const topic =
      file === overview
        ? ''
        : 'topic-' +
          file
            .match(/^(?:docs\/(\d+)-|(history)\/)/)
            .slice(1)
            .find(Boolean)
    return {
      file,
      id: articleId(file),
      path: '/' + file.slice(0, -3) + '.html',
      title,
      topic,
      updated: dates.get(file) || null
    }
  })
  lookup(rows, (r) => r.id, '文章 ID')
  lookup(rows, (r) => r.path.normalize().toLowerCase(), '公开路径')
  const article = lookup(rows, (r) => r.file, '文章')
  const routes = courseRoutes(readme, main, rows, article)
  const { concepts, relations } = publicGraph(graph, article)
  const terms = glossary(read('术语表.md'), concepts, article)

  const generated = new Map()
  function emit(file, data) {
    generated.set('.site/' + file, data)
  }
  const sections = []
  const answerHeadings = new Map()
  const images = {}
  const refs = []
  let linkCount = 0
  for (const row of rows) {
    const { file, id, title } = row
    const source = raw.get(file)
    const index = main.indexOf(file)
    const { previous, next } =
      index >= 0
        ? { previous: main[index - 1], next: main[index + 1] }
        : file === overview
          ? { next: main[0] }
          : recommendations(file, source)
    if (previous) row.previous = article(previous, file).id
    if (next) row.next = article(next, file).id
    if (title.includes('LLM 最小原理闭环')) row.nextRoute = 'principle'
    let body = prepareArticle(source)
    if (file === overview) {
      const roadmap = readme.match(/^!\[.*\]\(assets\/diagrams\/.+\)$/m)?.[0]
      if (roadmap) body += '\n' + roadmap.replace('](assets/', '](../assets/') + '\n'
    }
    const tokens = parser.parse(body, {})
    const headings = new Map()
    const parts = articleSections(id, tokens, headings)
    answerHeadings.set(id, headings)
    sections.push(...parts)
    const description = parts
      .map((p) => p.text)
      .join(' ')
      .trim()
      .slice(0, 125)
    emit(file, md({ kind: 'reader', title, description, id }, body))
    for (const token of tokens) {
      for (const t of token.children || []) {
        const href = t.attrGet('href') || t.attrGet('src')
        if (!href || /^(?:\w+:|\/\/)/.test(href)) continue
        const src = target(file, href)
        if (t.type === 'image') {
          if (!/^assets\/diagrams\/.*\.(png|jpe?g|gif|webp|svg|avif)$/i.test(src) || !existsSync(src))
            throw Error(file + ' → 图片无效：' + src)
          const { width, height } = imageSize(readFileSync(src))
          images[src] = { width, height }
        } else {
          linkCount++
          const url = destination(file, href)
          const page = url.split(/[?#]/)[0].slice(1)
          if (Object.hasOwn(pages, page.replace(/\.md$/, '')) || page === '') continue
          const to = article(page, file).id
          const anchor = url.split('#')[1]
          if (anchor) refs.push({ file, to, anchor })
        }
      }
    }
  }
  for (const { file, to, anchor } of refs) {
    if (!sections.some((s) => s.article === to && s.anchor === anchor))
      throw Error(file + ' → 无效锚点 ' + to + '#' + anchor)
  }

  const questions = publicQuestions(
    parse(read('真实问题库.yml')).questions,
    article,
    lookup(concepts, (c) => c.id, '概念'),
    answerHeadings
  )
  const articles = rows.map(({ file, ...record }) => record)
  const latest = articles
    .filter((a) => a.updated)
    .sort((a, b) => b.updated.localeCompare(a.updated))
    .slice(0, 4)
    .map((a) => a.id)
  const featured = questions
    .filter((q) => q.difficulty === 'beginner' && q.status === 'answered')
    .slice(0, 4)
  const catalog = { articles, routes, overview: article(overview).id, latest, featured }
  const conceptNames = Object.fromEntries(concepts.map((c) => [c.id, c.name]))
  const data = {
    catalog,
    sections,
    terms,
    questions,
    graph: { concepts, relations },
    conceptNames,
    images
  }
  for (const [k, v] of Object.entries(data)) emit('data/' + k + '.json', JSON.stringify(v))
  for (const [kind, [title, description]] of Object.entries(pages))
    emit(kind + '.md', md({ kind, title, description }))

  // Publish only after all references pass. Avoid unnecessary updates in dev.
  for (const [f, value] of generated) {
    mkdirSync(dirname(f), { recursive: true })
    if (!existsSync(f) || read(f) !== value) writeFileSync(f, value)
  }
  for (const f of Object.keys(images)) {
    const dst = '.site/public/' + f
    generated.set(dst, null)
    mkdirSync(dirname(dst), { recursive: true })
    if (!existsSync(dst) || !readFileSync(f).equals(readFileSync(dst))) copyFileSync(f, dst)
  }
  for (const f of readdirSync('.site', { recursive: true, withFileTypes: true })) {
    const full = f.parentPath + '/' + f.name
    if (f.isFile() && !generated.has(full)) rmSync(full)
  }
  console.log(
    `已生成 ${articles.length} 篇教学页（主线 ${main.length}），${concepts.length} 个概念，${terms.length} 个术语，${questions.length} 个问题，${linkCount} 条正文内链，${Object.keys(images).length} 张配图。`
  )
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) generate()
