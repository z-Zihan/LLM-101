export function namesOf(entry) {
  const unique = new Map()
  for (const name of [entry.name, ...entry.aliases]) {
    const key = name.toLowerCase()
    if (!unique.has(key)) unique.set(key, name)
  }
  return [...unique.values()]
}

export function matchConcepts(entries, keyword, summary = false) {
  const query = keyword.trim().toLowerCase()
  if (!query) return entries
  const byRank = [[], [], [], []]
  for (const entry of entries) {
    const names = namesOf(entry).map((name) => name.toLowerCase())
    if (names.includes(query)) byRank[0].push(entry)
    else if (names.some((name) => name.startsWith(query))) byRank[1].push(entry)
    else if (names.some((name) => name.includes(query))) byRank[2].push(entry)
    else if (summary && entry.summary.toLowerCase().includes(query)) byRank[3].push(entry)
  }
  return byRank.flat()
}

// Prerequisites imply direction. An explicit relation may point in either
// direction (e.g. "is used by"), so it belongs with related concepts.
export function neighborhood(graph, selected) {
  const byId = new Map(graph.concepts.map((c) => [c.id, c]))
  const previous = selected.prerequisites.map((id) => byId.get(id))
  const next = graph.concepts.filter((c) => c.prerequisites.includes(selected.id))
  const others = new Set(selected.related)
  for (const edge of graph.relations) {
    if (edge.from === selected.id) others.add(edge.to)
    if (edge.to === selected.id) others.add(edge.from)
  }
  for (const neighbor of [selected, ...previous, ...next]) others.delete(neighbor.id)
  return [
    { title: '前置知识', items: previous },
    { title: '相关概念', items: [...others].map((id) => byId.get(id)) },
    { title: '后续知识', items: next }
  ]
}
