import { articles } from '../../../.site/data/catalog.json'
import sections from '../../../.site/data/sections.json?url'
import questions from '../../../.site/data/questions.json?url'
import terms from '../../../.site/data/terms.json?url'
import { makeIndex } from './search.js'

async function read(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(20000) })
  if (!response.ok) throw Error('搜索索引暂时不可用')
  return response.json()
}

// A failed dynamic import may stay rejected for the life of the tab. Fetch
// the data as versioned static assets so a retry after reconnect works.
let catalog
let full
export async function loadIndex(showCatalog) {
  catalog ??= Promise.all([read(questions), read(terms)])
    .then(([questions, terms]) => {
      const data = { articles, questions, terms }
      return { data, search: makeIndex({ ...data, sections: [] }) }
    })
    .catch((error) => {
      catalog = undefined
      throw error
    })
  const { data, search } = await catalog
  showCatalog(search)
  full ??= read(sections)
    .then((sections) => makeIndex({ ...data, sections }))
    .catch((error) => {
      full = undefined
      throw error
    })
  return full
}
