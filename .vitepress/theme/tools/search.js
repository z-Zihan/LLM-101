import { namesOf } from './concepts.js'

// Chinese headings and prose often have no spaces. Index whole sections once,
// matching substrings directly, so a word boundary never hides a Chinese alias.
export function makeIndex({ articles, sections, questions, terms }) {
  const rows = []
  const byId = new Map(articles.map((a) => [a.id, a]))
  const intro = new Map()
  function add(record) {
    rows.push({ ...record, key: record.title.toLowerCase(), body: record.text.toLowerCase() })
  }

  for (const section of sections) {
    const article = byId.get(section.article)
    if (!intro.has(article.id)) intro.set(article.id, section.text)
    add({
      id: article.id,
      type: '小节',
      title: section.title || article.title,
      article: article.title,
      path: article.path + '?start=1' + (section.anchor ? '#' + section.anchor : ''),
      text: section.text
    })
  }
  for (const a of articles) {
    add({
      id: a.id,
      type: '文章',
      title: a.title,
      path: a.path + '?start=1',
      text: intro.get(a.id) || ''
    })
  }
  for (const term of terms) {
    const names = namesOf(term)
    const aliases = names.map((name) => name.toLowerCase())
    const title = names.join(' · ')
    const article = byId.get(term.article)
    add({
      id: 'term/' + term.id,
      type: '术语',
      title,
      aliases,
      path: '/glossary.html?id=' + encodeURIComponent(term.id),
      text: term.summary
    })
    add({
      id: article.id,
      type: '文章',
      title: article.title,
      aliases,
      path: article.path + '?start=1',
      text: title + '　' + term.summary
    })
  }
  for (const item of questions) {
    add({
      id: 'question/' + item.id,
      type: '问题',
      title: item.question,
      path: '/questions.html?id=' + encodeURIComponent(item.id),
      text: byId.get(item.answer)?.title || '暂未回答'
    })
  }
  return (keyword) => {
    const query = keyword.trim().toLowerCase()
    if (!query) return []
    const hits = new Map()
    for (const row of rows) {
      const score = rank(row, query)
      if (!score || hits.get(row.id)?.score >= score) continue
      hits.set(row.id, { row, score })
    }
    return [...hits.values()]
      .sort((a, b) => b.score - a.score)
      .map(({ row }) => ({
        id: row.id,
        type: row.type,
        title: row.title,
        path: row.path,
        context: row.article,
        snippet: snippet(row, query)
      }))
  }
}

function rank(row, query) {
  if (row.key === query && row.type !== '小节') return 150
  if (row.aliases?.includes(query)) return row.type === '文章' ? 140 : 139
  if (row.type === '文章' && row.aliases) return 0
  if (row.key === query) return 130
  if (row.key.startsWith(query)) return row.type === '文章' ? 120 : 110
  if (row.key.includes(query)) return row.type === '文章' ? 100 : 90
  // Only a section result should claim a passage match. Its path
  // points to the exact heading, instead of the top of a long article.
  if (row.body.includes(query)) return row.type === '小节' ? 70 : row.type === '术语' ? 60 : 0
  return 0
}

function snippet(row, query) {
  const match = row.body.indexOf(query)
  const start = Math.max(0, match - 22)
  const end = start + Math.max(68, query.length + 36)
  return (start ? '…' : '') + row.text.slice(start, end) + (end < row.text.length ? '…' : '')
}

// Return data, never HTML. A search string may contain arbitrary punctuation
// and is not interpreted as a regular expression or a Vue template.
export function highlights(text, keyword) {
  const query = keyword.trim().toLowerCase()
  if (!query) return [text]
  const parts = []
  const lower = text.toLowerCase()
  let offset = 0
  let match
  while ((match = lower.indexOf(query, offset)) >= 0) {
    parts.push(text.slice(offset, match), text.slice(match, match + query.length))
    offset = match + query.length
  }
  parts.push(text.slice(offset))
  return parts
}
