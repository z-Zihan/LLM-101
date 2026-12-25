import { ref } from 'vue'
import { withBase } from 'vitepress'
import catalog from '../../.site/data/catalog.json'

export const saved = ref([])
export const updateReady = ref(false)
let registration,
  connecting,
  started = false
let visitTimer

function activated(worker) {
  if (!worker) return Promise.reject(Error('离线服务不可用，请联网重试'))
  if (worker.state === 'activated') return Promise.resolve()
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => finish(false), 45000)
    function finish(ok) {
      worker.removeEventListener('statechange', changed)
      clearTimeout(timer)
      if (ok) resolve()
      else reject(Error('离线服务不可用，请检查网络和存储空间后重试'))
    }
    function changed() {
      if (worker.state === 'activated' || worker.state === 'redundant')
        finish(worker.state === 'activated')
    }
    worker.addEventListener('statechange', changed)
    changed()
  })
}

async function register() {
  if (!import.meta.env.PROD || !navigator.serviceWorker)
    throw Error('需要使用支持离线功能的浏览器并通过 HTTPS 访问正式版')
  const scope = withBase('/')
  const service = navigator.serviceWorker
  // An existing registration can boot even if the device has no network.
  const existing = await service.getRegistration(scope)
  const reg =
    existing?.scope === new URL(scope, location.origin).href &&
    existing.active?.scriptURL === new URL(withBase('/sw.js'), location.origin).href
      ? existing
      : await service.register(withBase('/sw.js'), { scope, updateViaCache: 'none' })
  registration = reg
  const inspect = () => {
    updateReady.value = !!(reg.waiting && reg.active)
    reg.installing?.addEventListener('statechange', () => {
      updateReady.value = !!(reg.waiting && reg.active)
    })
  }
  reg.onupdatefound = inspect
  inspect()
  if (existing && navigator.onLine) reg.update().catch(() => {})
  await activated(reg.active || reg.installing || reg.waiting)
  return reg
}

function connect() {
  connecting ??= register().catch((error) => {
    connecting = undefined
    throw error
  })
  return connecting
}

async function call(type, data = {}) {
  const reg = await connect()
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel()
    const finish = ({ result, error }) => {
      channel.port1.close()
      clearTimeout(timer)
      if (error) reject(Error(error))
      else resolve(result)
    }
    const timer = setTimeout(() => finish({ error: '操作超时，请检查网络后重试' }), 60000)
    channel.port1.onmessage = (event) => finish(event.data)
    try {
      reg.active.postMessage({ type, ...data }, [channel.port2])
    } catch {
      connecting = undefined
      finish({ error: '离线服务已重启，请重试' })
    }
  })
}

async function refresh() {
  try {
    saved.value = await call('list')
  } catch {
    saved.value = []
  }
}

export function startOffline() {
  if (started || !import.meta.env.PROD || !navigator.serviceWorker) return
  started = true
  navigator.serviceWorker.addEventListener('message', (event) => {
    if (event.data?.type === 'offlineChanged') refresh()
  })
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    updateReady.value = false
    refresh()
  })
  window.addEventListener('online', () => {
    registration?.update().catch(() => {})
    refresh()
    visitedOffline()
  })
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && navigator.onLine) registration?.update().catch(() => {})
  })
  refresh()
}

export function visitedOffline() {
  clearTimeout(visitTimer)
  if (!import.meta.env.PROD || !navigator.onLine || navigator.connection?.saveData) return
  let path
  try {
    path = decodeURI(location.pathname)
  } catch {
    return
  }
  const item = catalog.articles.find((article) => withBase(article.path) === path)
  // Skip pages flipped through in rapid succession. An explicit save is immediate.
  if (item) visitTimer = setTimeout(() => call('visit', { id: item.id }).catch(() => {}), 2500)
}

export async function canNavigate(href) {
  if (!import.meta.env.PROD || navigator.onLine) return true
  try {
    const path =
      decodeURIComponent(new URL(href, location.href).pathname.slice(withBase('/').length)) ||
      'index.html'
    return path === 'offline.html' || (await call('canOpen', { path }))
  } catch {
    return false
  }
}

export async function saveOffline(article) {
  clearTimeout(visitTimer)
  saved.value = await call('save', { id: article.id })
}

export async function removeOffline(id) {
  clearTimeout(visitTimer)
  saved.value = await call('remove', { id })
}

export async function clearOffline() {
  clearTimeout(visitTimer)
  saved.value = await call('clear')
}

export async function applyUpdate() {
  const worker = registration?.waiting
  if (worker) {
    worker.postMessage({ type: 'update' })
    await activated(worker)
  }
  location.reload()
}
