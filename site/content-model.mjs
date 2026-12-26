import { createHash } from 'node:crypto'
import { posix as path } from 'node:path'
import MarkdownIt from 'markdown-it'

export const parser = MarkdownIt({ html: true })
export const digest = (value) => createHash('sha256').update(value).digest('hex').slice(0, 14)
export const articleId = (file) => digest(path.basename(file, '.md').replace(/^\d+-/, ''))
export const unique = (values) => [...new Set(values)]

export function lookup(entries, by, label) {
  const values = new Map()
  for (const entry of entries) {
    const key = by(entry)
    if (!key || values.has(key)) throw Error(`${label} 为空或重复：${key}`)
    values.set(key, entry)
  }
  return (key, source = label) => {
    if (!values.has(key)) throw Error(`${source} → 未找到${label}：${key}`)
    return values.get(key)
  }
}

// Resolve in repository space, not in the host filesystem or deployment base.
export function target(file, href) {
  const pathname = decodeURIComponent(href.split(/[?#]/)[0])
  return pathname ? path.resolve('/', path.dirname(file), pathname).slice(1) : file
}

export function links(file, text) {
  const inline = parser.parseInline(text, {})[0]
  return inline.children
    .filter((t) => t.type === 'link_open' && !/^(?:\w+:|\/\/)/.test(t.attrGet('href')))
    .map((t) => target(file, t.attrGet('href')))
}

export function mainPath({ main_path, concepts }) {
  const get = lookup(concepts, (c) => c.id, '概念')
  return unique(main_path.map((id) => get(id, '知识网络.yml main_path').path))
}

export function validateOrder(outline, files, read) {
  const steps = outline.split('## 主学习路线')[1]?.split('\n## ')[0] || ''
  const list = [...steps.matchAll(/^([1-9]\d*)\. (.+)$/gm)]
  if (list.length !== files.length)
    throw Error(`知识网络.md 清单 ${list.length} 篇，知识网络.yml 主线 ${files.length} 篇`)
  files.forEach((file, i) => {
    const [, n, text] = list[i]
    const [listed] = links('知识网络.md', text)
    if (+n !== i + 1 || listed !== file)
      throw Error(`知识网络.md 第 ${n} 篇 ${listed}，知识网络.yml 第 ${i + 1} 篇 ${file}`)
    const nav = read(file).match(/^> 课程导航：(.+)$/m)?.[1] || ''
    const neighbors = [files[i - 1], files[i + 1]].filter(Boolean)
    const actual = links(file, nav)
    const position = `第 ${i + 1} / ${files.length} 篇`
    if (
      !nav.includes(position) ||
      neighbors.length !== actual.length ||
      neighbors.some((f, n) => f !== actual[n])
    ) {
      throw Error(`${file} 课程导航 ${nav}，应为 ${position}，相邻文章 ${neighbors.join('、')}`)
    }
  })
}

// Course navigation is replaced by the active route. Keep contextual links as
// supplementary reading at the bottom, away from the first screen.
export function prepareArticle(source) {
  const lines = source.split('\n')
  let i = 1
  const related = []
  while (i < lines.length && (!lines[i].trim() || lines[i].startsWith('>'))) {
    const line = lines[i]
    if (/^> (课程导航|LLM 最小原理闭环)：/.test(line)) lines[i] = ''
    if (/^> (你现在的位置|所属专题)：/.test(line)) {
      let refs = line.replace(/^> (你现在的位置|所属专题)：/, '')
      if (!refs && lines[i + 1] === '>' && /^> (?:\*\*|\[)/.test(lines[i + 2])) {
        refs = lines[i + 2].slice(2)
        lines[i + 2] = ''
      }
      if (refs.includes('](')) related.push(refs)
      lines[i] = ''
    }
    i++
  }
  for (let j = 1; j < i; j++) {
    if (lines[j] === '>' && (!lines[j + 1] || !lines[j - 1])) lines[j] = ''
  }
  if (related.length) {
    const headings = parser.parse(source, {}).filter((token) => token.type === 'heading_open')
    const at = headings.findLast((token) => /^## 资料与核验/.test(lines[token.map[0]]))?.map[0] ?? -1
    lines.splice(at < 0 ? lines.length : at, 0, '', ...related.map((s) => '> 相关知识：' + s), '')
  }
  return lines[0] + '\n\n' + lines.slice(1).join('\n').trim() + '\n'
}

export function recommendations(file, source) {
  const line = source.match(/^> (?:所属专题|你现在的位置)：(.+)$/m)?.[1] || ''
  const [left, , right] = line.split('**')
  const before = line.match(/前置：(.+?)(?: · |$)/)?.[1] || (right ? left : '')
  const after = line.match(/(?:后续|主路线下一站|相关|主页面)：(.+)/)?.[1] || right
  const next =
    after ||
    source.match(/^(?:- (?:主路线下一站|下一段历史)：|继续对照|继续沿|继续探索|先读：)(.+)$/m)?.[1]
  const footer = source.match(
    /^## (?:从这里继续|继续学习|下一步|接着看|沿知识网络继续|继续深入|继续探索|去往下一层|从执行回到 Agent|每一层去哪里读)/m
  )
  const isArticle = (f) => /^(docs|history)\//.test(f) && f !== file
  const candidates = footer
    ? source
        .slice(footer.index)
        .split('\n## ')[0]
        .split('\n')
        .filter((l) => !/^- (?:上一|回|返回)/.test(l))
        .flatMap((l) => links(file, l))
    : []
  const previous = links(file, before).find(isArticle)
  return {
    previous,
    next: [...links(file, next || ''), ...candidates].find((f) => isArticle(f) && f !== previous)
  }
}

export function publicGraph(graph, article) {
  const get = lookup(graph.concepts, (c) => c.id, '概念')
  const concepts = graph.concepts.map(({ id, name, aliases, path, summary, prerequisites, related }) => {
    for (const ref of [...prerequisites, ...related]) get(ref, '知识网络.yml ' + id)
    return {
      id,
      name,
      aliases,
      summary,
      prerequisites,
      related,
      article: article(path, '知识网络.yml ' + id).id
    }
  })
  const relations = graph.relations.map(({ from, to, relation }) => {
    get(from, '知识网络.yml ' + to)
    get(to, '知识网络.yml ' + from)
    return { from, to, relation }
  })
  return { concepts, relations }
}

export function publicQuestions(rows, article, concepts, headings = new Map()) {
  lookup(rows, (q) => q.id, '问题 ID')
  return rows.map(
    ({ id, question, difficulty, concepts: refs, status, answer_path, answer_section }) => {
      const from = '真实问题库.yml ' + id
      if (
        ![id, question, difficulty, status].every((v) => typeof v === 'string' && v.trim()) ||
        !Array.isArray(refs) ||
        !refs.length ||
        refs.some((ref) => typeof ref !== 'string')
      ) {
        throw Error(from + ' 公开字段类型有误')
      }
      for (const ref of refs) concepts(ref, from)
      if (status !== 'planned' && !answer_path) throw Error(from + ' 缺少答案')
      const answer = answer_path ? article(answer_path, from).id : null
      const record = { id, question, difficulty, concepts: refs, status, answer }
      if (answer_section != null && answer_section !== '') {
        const anchor = headings.get(answer)?.get(answer_section)
        const source = from + ' ' + answer_path + ' → ' + answer_section
        if (anchor === null) throw Error(source + ' 有多个同名小节')
        if (!anchor) throw Error(source + ' 未找到有效的二级或三级标题')
        record.anchor = anchor
      }
      return record
    }
  )
}

// Some concepts are intentionally broad (e.g. compression includes pruning,
// distillation and quantization). Never collapse separate glossary definitions.
export function glossary(text, concepts, article) {
  const entries = text
    .split(/^### /m)
    .slice(1)
    .map((section) => {
      const name = section.split('\n')[0].trim()
      const names = section.match(/^中文：(.+)$/m)?.[1].split(' / ') || []
      const summary = section.match(/^一句话：(.+)$/m)?.[1]
      const [file] = links('术语表.md', section.match(/^主页面：(.+)$/m)?.[1] || '')
      if (!file || !summary) throw Error('术语表.md 缺少释义或详情页：' + name)
      const key = name.replace(/（[^）]+）$/, '')
      const aliases = unique([...names, key, ...[...name.matchAll(/（([^）]+)）/g)].map((m) => m[1])])
      return {
        id: 'term-' + digest(name),
        name,
        aliases: aliases.filter((a) => a !== name),
        summary,
        article: article(file, '术语表.md ' + name).id
      }
    })
  lookup(entries, (t) => t.id, '术语表.md 术语')
  const labels = (entry) => [entry.name, ...entry.aliases].map((value) => value.toLowerCase())
  const bound = new Set()
  for (const { id, name, aliases, summary, article: detail } of concepts) {
    const names = labels({ name, aliases })
    const matches = entries.filter(
      (t) => t.article === detail && !bound.has(t) && labels(t).some((a) => names.includes(a))
    )
    const match =
      matches.length === 1 ? matches[0] : matches.find((t) => labels(t).includes(name.toLowerCase()))
    const item = match || { id, name, summary, article: detail, aliases: [] }
    const otherLabels = new Set(matches.filter((t) => t !== match).flatMap(labels))
    item.id = id
    item.aliases = unique([...item.aliases, name, ...aliases]).filter(
      (alias) => alias !== item.name && !otherLabels.has(alias.toLowerCase())
    )
    if (!match) entries.push(item)
    bound.add(item)
  }
  return entries
}
