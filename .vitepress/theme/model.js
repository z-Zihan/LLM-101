export const defaults = { size: 17, leading: 1.8, theme: 'system', hints: true }
export function normalizePrefs(value) {
  const prefs = { ...defaults }
  if (Number.isInteger(value?.size) && value.size >= 16 && value.size <= 22) prefs.size = value.size
  if ([1.6, 1.8, 2].includes(value?.leading)) prefs.leading = value.leading
  if (['light', 'dark', 'system'].includes(value?.theme)) prefs.theme = value.theme
  prefs.hints = value?.hints !== false
  return prefs
}

export function parseRecord(data) {
  if (!data || typeof data !== 'object' || !Number.isFinite(data.percent ?? data.progress)) return null
  const string = (key) => (typeof data[key] === 'string' ? data[key] : '')
  return {
    percent: Math.min(100, Math.max(0, data.percent ?? data.progress)),
    time: Number(data.time) || 0,
    route: string('route'),
    section: string('section'),
    anchor: string('anchor'),
    pos: string('pos'),
    offset: Number(data.offset) || 0
  }
}

export function positionFor(record, max, find) {
  if (!record || (record.percent === 0 && !record.pos)) return 0
  const top = find(record.pos)
  const heading = find(record.anchor)
  return Math.max(
    0,
    Math.min(
      max,
      top != null ? top - record.offset : heading != null ? heading - 80 : (max * record.percent) / 100
    )
  )
}

export function itinerary(article, routeId, routes) {
  const route =
    routes.find((r) => r.id === routeId && r.ids.includes(article.id)) ||
    (routes[0].ids.includes(article.id) ? routes[0] : null)
  if (!route) return { route: null, previous: article.previous, next: article.next }
  const index = route.ids.indexOf(article.id)
  return { route, index, previous: route.ids[index - 1], next: route.ids[index + 1] }
}

// Route changes and other tabs may commit a newer record before a scheduled write.
export function mergeRecord({ records, last }, id, record, temporary = false) {
  if (records[id]?.time > record.time) return { records, last }
  const keep = temporary || records[last]?.time > record.time
  return { records: { ...records, [id]: record }, last: keep ? last : id }
}
