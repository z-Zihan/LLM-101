import { reactive, ref } from 'vue'
import { withBase } from 'vitepress'
import catalog from '../../.site/data/catalog.json'
import { normalizePrefs, defaults, parseRecord, mergeRecord } from './model.js'

export const { articles, routes, overview, featured, latest } = catalog
export const byId = new Map(articles.map((a) => [a.id, a]))
export const link = (path) => withBase(path)
export function articleLink(id, route = '') {
  return (
    link(byId.get(id)?.path || '/routes.html') + (route ? '?route=' + encodeURIComponent(route) : '')
  )
}
export const state = reactive({
  prefs: { ...defaults },
  done: [],
  stars: [],
  questions: [],
  records: {},
  last: ''
})
export const message = ref('')
let timeout
export function notify(text) {
  message.value = text
  clearTimeout(timeout)
  timeout = setTimeout(() => {
    message.value = ''
  }, 2400)
}
const prefix = 'llm101:v2:'
let transient = false
function failed() {
  if (!transient) notify('浏览器存储不可用，记录仅保留到本页关闭')
  transient = true
}
function get(key, fallback) {
  try {
    const raw = localStorage.getItem(prefix + key)
    if (raw) return JSON.parse(raw)
  } catch (error) {
    if (!(error instanceof SyntaxError)) failed()
  }
  return fallback
}
function put(key, value) {
  if (transient) return
  try {
    if (value == null) localStorage.removeItem(prefix + key)
    else localStorage.setItem(prefix + key, JSON.stringify(value))
  } catch {
    failed()
  }
}
const lists = ['done', 'stars', 'questions']
function readList(key) {
  const data = get(key, [])
  return Array.isArray(data) ? data.filter((v) => typeof v === 'string') : []
}
function readProgress() {
  const data = get('records', {})
  const records = {}
  for (const [id, value] of Object.entries(data || {})) {
    const rec = parseRecord(value)
    if (rec && !Object.hasOwn(Object.prototype, id)) records[id] = rec
  }
  return records
}
function refresh() {
  if (transient) return
  for (const key of lists) state[key] = readList(key)
  state.records = readProgress()
  const last = get('last', '')
  state.last = byId.has(last) && state.records[last] ? last : ''
  state.prefs = normalizePrefs(get('prefs', {}))
  applyPrefs()
}
function applyPrefs() {
  const el = document.documentElement
  const { theme, size, leading } = state.prefs
  el.classList.toggle(
    'dark',
    theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  )
  el.style.setProperty('--reading-size', size / 16 + 'rem')
  el.style.setProperty('--leading', leading)
}
export function initState() {
  refresh()
  const media = matchMedia('(prefers-color-scheme: dark)')
  media.addEventListener('change', applyPrefs)
  const sync = (e) => {
    if (e.key?.startsWith(prefix) || !e.key) refresh()
  }
  window.addEventListener('storage', sync)
  return () => {
    media.removeEventListener('change', applyPrefs)
    window.removeEventListener('storage', sync)
    clearTimeout(timeout)
  }
}
export function changePrefs(change) {
  state.prefs = normalizePrefs(change ? { ...state.prefs, ...change } : defaults)
  put('prefs', state.prefs)
  applyPrefs()
}
function toggle(key, id, label) {
  const list = transient ? state[key] : readList(key)
  const had = list.includes(id)
  state[key] = had ? list.filter((i) => i !== id) : [id, ...list]
  notify(key === 'done' ? (had ? '已撤销完成标记' : '已标记为学完') : (had ? '已取消' : '已') + label)
  put(key, state[key])
}
export const toggleQuestion = (id) => toggle('questions', id, '收藏问题')
export const toggleStar = (id) => toggle('stars', id, '收藏文章')
export const toggleDone = (id) => toggle('done', id, '学完')

export function saveRecord(id, record, temporary) {
  const records = transient ? state.records : readProgress()
  const last = transient ? state.last : get('last', '')
  const next = mergeRecord({ records, last }, id, record, temporary)
  if (records === next.records) return
  state.records = next.records
  state.last = next.last
  put('records', next.records)
  if (last !== next.last) put('last', next.last)
}
export function clearLearning() {
  state.records = {}
  state.last = ''
  state.done = []
  for (const key of ['records', 'last', 'done']) put(key, null)
  notify('已清空阅读进度和已学记录')
}
export function forget(id) {
  delete state.records[id]
  put('records', state.records)
  for (const key of lists) {
    state[key] = state[key].filter((i) => i !== id)
    put(key, state[key])
  }
  if (state.last === id) {
    state.last = ''
    put('last', null)
  }
}
