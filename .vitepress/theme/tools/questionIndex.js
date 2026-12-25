export const levels = { beginner: '入门', intermediate: '进阶', advanced: '高阶' }

// Prepare strings only once, even when changing multiple filters in succession.
// Keep unanswered questions searchable without assigning them a false answer.
export function indexQuestions(bank, names, articles) {
  const topics = new Map(articles.map((a) => [a.id, a.topic]))
  const rank = Object.keys(levels)
  const rows = bank.map((item) => ({
    ...item,
    topic: topics.get(item.answer),
    keywords: [item.question, ...item.concepts.flatMap((id) => [names[id], id])].join(' ').toLowerCase()
  }))
  rows.sort((a, b) => rank.indexOf(a.difficulty) - rank.indexOf(b.difficulty))
  return {
    topics: new Set(rows.map((q) => q.topic).filter(Boolean)),
    filter({ q = '', level = '', topic = '' }) {
      const keyword = q.trim().toLowerCase()
      return rows.filter((item) => {
        if (topic && topic !== item.topic) return false
        if (level === 'interview') {
          if (!['intermediate', 'advanced'].includes(item.difficulty)) return false
        } else if (level && level !== item.difficulty) return false
        return !keyword || item.keywords.includes(keyword)
      })
    }
  }
}
