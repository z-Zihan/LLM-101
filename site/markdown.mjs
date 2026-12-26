import { readFileSync } from 'node:fs'
import { target, digest } from './content-model.mjs'

export function slugify(text) {
  return (
    text
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, '')
      .replace(/\s+/g, '-') || 'section'
  )
}

// The glossary table links to a maintainer-only YAML file in GitHub.
// The website exposes its public map instead, including in search excerpts.
function labelMapLink(token) {
  for (const [i, c] of token.children.entries()) {
    if (
      c.type === 'code_inline' &&
      c.content === '知识网络.yml' &&
      token.children[i - 1]?.type === 'link_open'
    ) {
      c.type = 'text'
      c.content = '知识地图'
    }
  }
}

export function articleSections(article, tokens, answerHeadings = new Map()) {
  const used = new Set()
  const sections = []
  for (const [i, t] of tokens.entries()) {
    if (t.type === 'heading_open') {
      const title = tokens[i + 1].children
        .filter((c) => ['text', 'code_inline'].includes(c.type))
        .map((c) => c.content)
        .join('')
      const base = slugify(title)
      let n = 1,
        anchor = base
      while (used.has(anchor)) anchor = base + '-' + n++
      used.add(anchor)
      // Match the source heading exactly, but link to the same rendered id as
      // reader search. Two identical source headings cannot be disambiguated.
      if (t.tag === 'h2' || t.tag === 'h3') {
        const source = tokens[i + 1].content
        answerHeadings.set(source, answerHeadings.has(source) ? null : anchor)
      }
      sections.push({ article, title, anchor, text: '' })
    } else if (sections.length && t.type === 'inline' && tokens[i - 1]?.type !== 'heading_open') {
      labelMapLink(t)
      sections.at(-1).text += t.children.map((c) => c.content).join('') + ' '
    } else if (sections.length && t.type === 'fence' && t.info !== 'mermaid') {
      sections.at(-1).text += t.content + ' '
    }
  }
  return sections
}

export function destination(file, href) {
  const src = target(file, href)
  const suffix = decodeURI(href.slice(href.split(/[?#]/)[0].length))
  if (src === 'README.md') {
    if (suffix.includes('按兴趣')) return '/routes.md?tab=interests'
    if (suffix.includes('问题')) return '/questions.md'
    return suffix ? '/routes.md' : '/index.md'
  }
  if (src === '知识网络.md' && suffix === '#主学习路线') return '/routes.md'
  if (src === '知识网络.md' || src === '知识网络.yml') return '/map.md'
  if (src === '真实问题矩阵.md') {
    const level = { '#入门问题': 'beginner', '#进阶问题': 'intermediate', '#高阶问题': 'advanced' }[
      suffix
    ]
    return level ? '/questions.md?level=' + level : '/questions.md'
  }
  if (src === '术语表.md') return '/glossary.md'
  const topic = src.match(/^docs\/(\d+)-[^/]+$/)
  if (topic && href.endsWith('/')) return '/routes.md?route=topic-' + topic[1]
  if (src === 'history') return '/routes.md?route=topic-history'
  return '/' + src + suffix
}

// Only inherit an interest path when the paragraph is an explicit course
// entrance. A normal reference to e.g. Embedding still opens the default route.
function entryRoute(file, section, token, catalog, article) {
  if (article?.nextRoute) return catalog.routes.find((r) => r.id === article.nextRoute)
  if (!article || article.id !== catalog.overview || !/^[A-Z]\. /.test(section)) return
  const ids = token.children
    .filter((c) => c.type === 'link_open')
    .map((c) => target(file, c.attrGet('href')))
    .map((path) => catalog.articles.find((a) => a.path === '/' + path.replace(/\.md$/, '.html'))?.id)
  if (ids.length < 2) return
  return catalog.routes.find(
    (r) => r.id !== 'main' && !r.id.startsWith('topic-') && ids.every((id) => r.ids.includes(id))
  )
}

function escapeRE(word) {
  return word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// These labels also have ordinary meanings in the course (weather, function
// arguments, search ranking, etc.). Keep them searchable, but only annotate
// more specific terms such as 模型参数, Top-k 采样 or 采样温度 in prose.
const searchOnly = new Set([
  '查询',
  '编码器',
  '参数',
  '权重',
  '架构',
  '推理',
  '提示',
  '温度',
  '嵌入',
  '原始分数',
  '生成策略',
  '能力包',
  '验证',
  '核验',
  '注意力',
  'ai 助手',
  'top-k',
  'top-p',
  'zero',
  'command'
])

// Prefer the longest alias, excluding ambiguous labels and generic one-letter names.
// Latin aliases may touch Chinese punctuation/text, but never split an identifier.
export function termIndex(terms) {
  const aliases = new Map()
  for (const { id, name, aliases: names } of terms) {
    for (const alias of [name, ...names]) {
      const key = alias.trim().toLowerCase()
      if (key.length < 2 || searchOnly.has(key)) continue
      aliases.set(key, aliases.has(key) && aliases.get(key) !== id ? null : id)
    }
  }
  const patterns = [...aliases.keys()]
    .filter((k) => aliases.get(k))
    .sort((a, b) => b.length - a.length)
    .map((k) => (/^\w/.test(k) ? '(?<!\\w)' : '') + escapeRE(k) + (/\w$/.test(k) ? '(?!\\w)' : ''))
  const regex = new RegExp(patterns.join('|') || '(?!)', 'giu')
  return { aliases, regex }
}

function annotate(state, tokens, index, seen) {
  let depth = 0
  const output = []
  function text(value) {
    const token = new state.Token('text', '', 0)
    token.content = value
    output.push(token)
  }
  for (const token of tokens) {
    depth += token.nesting
    if (depth || token.type !== 'text') {
      output.push(token)
      continue
    }
    const value = token.content
    let cursor = 0
    const formulas = [...value.matchAll(/\$[^$\n]+\$/g)]
    for (const m of value.matchAll(index.regex)) {
      if (formulas.some((f) => f.index <= m.index && m.index < f.index + f[0].length)) continue
      const id = index.aliases.get(m[0].toLowerCase())
      if (!id || seen.has(id)) continue
      seen.add(id)
      if (m.index > cursor) text(value.slice(cursor, m.index))
      const open = new state.Token('term_open', 'button', 1)
      open.attrSet('type', 'button')
      open.attrSet('class', 'term-hint')
      open.attrSet('data-term', id)
      open.attrSet('aria-haspopup', 'dialog')
      output.push(open)
      text(m[0])
      output.push(new state.Token('term_close', 'button', -1))
      cursor = m.index + m[0].length
    }
    if (!cursor) output.push(token)
    else if (cursor < value.length) text(value.slice(cursor))
  }
  return output
}

// The course's Mermaid diagrams use flowchart arrows. Preserve
// branching and order in a text graph that fits the reading column, with
// the original source available for tools that render the full diagram.
function flowchart(source, escape) {
  const names = new Map()
  const edges = new Map()
  for (const line of source.trim().split('\n').slice(1)) {
    if (!line.trim()) continue
    const row = []
    for (const item of line.trim().split(/\s*-->\s*/)) {
      const match = /^(\w+)(?:\["(.+)"\])?$/.exec(item)
      if (!match) return ''
      const [, id, name] = match
      if (name) names.set(id, escape(name.replace(/<br\s*\/?>/gi, ' · ')))
      const parent = row.at(-1)
      if (parent) {
        if (!edges.has(parent)) edges.set(parent, [])
        edges.get(parent).push(id)
      }
      row.push(id)
    }
  }
  const label = (id) => names.get(id) || escape(id)
  const rows = [...edges].map(
    ([from, to]) => '<li>' + label(from) + ' → ' + to.map(label).join('、') + '</li>'
  )
  return '<ul class="flowchart">' + rows.join('') + '</ul>'
}

export function installReader(md, index, images, catalog = { articles: [] }) {
  md.core.ruler.push('reading-marks', (state) => {
    const file = state.env.relativePath
    if (!file || !/^(?:docs|history)\//.test(file)) return
    const article = catalog.articles.find((a) => a.path === '/' + file.replace(/\.md$/, '.html'))
    const seen = new Set()
    const counts = new Map()
    let eager = true
    let section = ''
    let heading = ''
    for (const [i, t] of state.tokens.entries()) {
      const prev = state.tokens[i - 1]
      if (t.type === 'heading_open') {
        section = t.attrGet('id') || ''
        heading = state.tokens[i + 1].content
      }
      if (
        t.type === 'table_open' ||
        t.type === 'heading_open' ||
        (t.type === 'paragraph_open' && !t.hidden) ||
        (t.type === 'list_item_open' && state.tokens[i + 1]?.hidden)
      ) {
        const sample =
          state.tokens.slice(i + 1, i + 4).find((x) => x.type === 'inline')?.content || t.type
        const key = digest(section + '\n' + sample)
        const nth = (counts.get(key) || 0) + 1
        counts.set(key, nth)
        t.attrSet('data-pos', key + '-' + nth)
      }
      if (t.type !== 'inline' || prev?.type === 'heading_open') continue
      labelMapLink(t)
      const route = entryRoute(file, heading, t, catalog, article)
      for (const token of t.children) {
        if (token.type === 'link_open') {
          const href = token.attrGet('href')
          if (/^(?:\w+:|\/\/|#)/.test(href)) continue
          let url = destination(file, href)
          if (
            route &&
            catalog.articles.some(
              (a) => a.path === url.replace(/\.md$/, '.html') && route.ids.includes(a.id)
            )
          )
            url += '?route=' + route.id
          if (url === '/questions.md' && heading.includes('面试')) url += '?level=interview'
          token.attrSet('href', encodeURI(url))
        }
        if (token.type === 'image') {
          const src = target(file, token.attrGet('src'))
          const dimensions = images[src]
          if (!dimensions) throw Error(file + ' → 无法确定配图尺寸：' + src)
          // Vue resolves public assets against Vite's base during compilation.
          token.attrSet('src', encodeURI('/' + src))
          token.attrSet('width', String(dimensions.width))
          token.attrSet('height', String(dimensions.height))
          token.attrSet('loading', eager && t.map?.[0] < 36 ? 'eager' : 'lazy')
          token.attrSet('decoding', 'async')
          token.attrSet('tabindex', '0')
          token.attrSet('role', 'button')
          token.attrSet('aria-haspopup', 'dialog')
          eager = false
        }
      }
      if (prev?.type === 'paragraph_open' && !t.children.some((c) => c.type === 'html_inline')) {
        t.children = annotate(state, t.children, index, seen)
      }
    }
  })
  // WebKit can show only a broken-image icon even when alt is set.
  const image = md.renderer.rules.image
  md.renderer.rules.image = (...args) => '<span class="diagram">' + image(...args) + '</span>'
  md.renderer.rules.table_open = (tokens, i) =>
    '<small class="table-tip">左右滑动查看表格</small><div class="table-scroll" role="region" aria-label="左右滑动查看表格" tabindex="0" data-pos="' +
    tokens[i].attrGet('data-pos') +
    '"><table>\n'
  md.renderer.rules.table_close = () => '</table></div>\n'
  const fence = md.renderer.rules.fence
  md.renderer.rules.fence = (tokens, i, ...args) => {
    const t = tokens[i]
    if (t.info.trim() !== 'mermaid') return fence(tokens, i, ...args)
    t.info = 'text'
    return (
      flowchart(t.content, md.utils.escapeHtml) +
      '<details><summary>查看流程图源码</summary>' +
      fence(tokens, i, ...args) +
      '</details>'
    )
  }
}

export default function markdown(md) {
  const read = (name) => JSON.parse(readFileSync('.site/data/' + name + '.json', 'utf8'))
  const index = termIndex(read('terms'))
  const images = read('images')
  const catalog = read('catalog')
  installReader(md, index, images, catalog)
  // VitePress reuses its Markdown instance across dev requests.
  return () => {
    Object.assign(index, termIndex(read('terms')))
    Object.assign(catalog, read('catalog'))
    for (const key of Object.keys(images)) delete images[key]
    Object.assign(images, read('images'))
  }
}
