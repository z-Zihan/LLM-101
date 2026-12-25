import { ref, shallowRef, nextTick } from 'vue'
import { link, notify } from './state.js'
import { canNavigate, visitedOffline } from './offline.js'

export const sheet = ref('')
export const payload = shallowRef(null)
export const pageKey = ref(0)
export const navigating = ref(false)
export const retryHref = ref('')
export let historyPosition
let focus,
  afterClose,
  closing = false,
  flush,
  photo,
  lastTurn = -Infinity
export function courseOrigin() {
  const current = new URL(location.href)
  return (
    current.searchParams.get('from') ||
    current.pathname.slice(link('/').length - 1) +
      (current.searchParams.has('route')
        ? '?route=' + encodeURIComponent(current.searchParams.get('route'))
        : '')
  )
}
export function registerFlush(callback) {
  flush = callback
}
export function flushPosition(leaving = false) {
  flush?.(leaving)
}
// A menu can open settings, and the chapter list can open search.
// Keep exactly one temporary history entry for each visible layer.
const layers = []
export function open(name, value, trigger = document.activeElement) {
  if (closing || sheet.value === name) return
  if (sheet.value) layers.push({ name: sheet.value, value: payload.value })
  else {
    focus = trigger
    document.documentElement.classList.add('locked')
  }
  history.pushState({ ...history.state, overlay: layers.length + 1 }, '')
  payload.value = value
  sheet.value = name
}
function dismiss() {
  const viewer = photo
  photo = null
  viewer?.close()
  closing = false
  const parent = layers.pop()
  if (parent && !afterClose) {
    payload.value = parent.value
    sheet.value = parent.name
    return
  }
  layers.length = 0
  sheet.value = ''
  payload.value = null
  document.documentElement.classList.remove('locked')
  const action = afterClose
  const previous = focus
  afterClose = focus = null
  nextTick(() => {
    // WebKit can restore the old fragment after popstate and its microtasks.
    // Run explicit jumps after that restoration and before the next paint.
    if (action) requestAnimationFrame(() => action())
    else previous?.focus?.({ preventScroll: true })
  })
}
export function close(action) {
  if (!sheet.value || closing) return
  closing = true
  afterClose = typeof action === 'function' ? action : null
  if (history.state?.overlay) history.go(afterClose ? -(layers.length + 1) : -1)
  else dismiss()
}

export async function showPhoto(img) {
  open('photo', img, img)
  try {
    const [{ default: PhotoSwipe }] = await Promise.all([
      import('photoswipe'),
      import('photoswipe/style.css')
    ])
    if (payload.value !== img || sheet.value !== 'photo') return
    const viewer = new PhotoSwipe({
      dataSource: [
        {
          src: img.currentSrc || img.src,
          width: img.naturalWidth,
          height: img.naturalHeight,
          alt: img.alt
        }
      ],
      closeTitle: '关闭图片',
      zoomTitle: '缩放图片',
      errorMsg: '图片无法加载，请关闭后重试',
      bgOpacity: 1,
      showHideAnimationType: 'none',
      maxZoomLevel: 5,
      doubleTapAction(point) {
        const slide = viewer.currSlide
        viewer.zoomTo(
          slide.currZoomLevel > slide.zoomLevels.initial
            ? slide.zoomLevels.initial
            : slide.zoomLevels.secondary,
          point,
          160
        )
      }
    })
    photo = viewer
    viewer.on('close', () => {
      if (photo === viewer) {
        photo = null
        close()
      }
    })
    viewer.init()
  } catch {
    notify('图片查看器加载失败，请联网重试')
    close()
  }
}

let router
export function installNavigation(value) {
  router = value
  setupRoutes()
}
if (!import.meta.env.SSR) {
  history.scrollRestoration = 'manual'
  if (history.state?.overlay) history.replaceState({}, '')
  const pop = (e) => {
    if (sheet.value) {
      e.stopImmediatePropagation()
      dismiss()
      return
    }
    if (e.state?.overlay) {
      // A stale forward entry has no live modal content.
      e.stopImmediatePropagation()
      history.replaceState({}, '')
      return
    }
    historyPosition = e.state?.scrollPosition
    flushPosition()
  }
  // VitePress delegates clicks during capture. Handle overlay links before
  // its handler so the temporary history entry is removed before navigation.
  const click = (e) => {
    const a = e.target.closest?.('a[href]')
    if (
      !a ||
      e.defaultPrevented ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      e.button ||
      a.target ||
      a.origin !== location.origin
    )
      return
    if (a.hasAttribute('data-turn')) {
      const now = performance.now()
      if (navigating.value || now - lastTurn < 300) {
        e.preventDefault()
        return
      }
      lastTurn = now
    }
    if (sheet.value) {
      e.preventDefault()
      const href = a.href
      close(() => router.go(href))
    } else if (
      !new URL(a.href).searchParams.has('route') &&
      a.closest('.prose') &&
      !a.classList.contains('header-anchor') &&
      a.pathname !== location.pathname &&
      a.pathname.endsWith('.html')
    ) {
      const url = new URL(a.href)
      if (!url.pathname.includes('/docs/') && !url.pathname.includes('/history/')) return
      url.searchParams.set('from', courseOrigin())
      e.preventDefault()
      router.go(url.href)
    }
  }
  window.addEventListener('popstate', pop, true)
  window.addEventListener('click', click, true)
}
function setupRoutes() {
  let nextHref
  router.onBeforeRouteChange = async (href) => {
    if (!document.querySelector('#app[data-ready]')) return
    flushPosition()
    nextHref = href
    retryHref.value = href
    navigating.value = true
    if (!(await canNavigate(href))) {
      navigating.value = false
      location.assign(link('/offline.html') + '?retry=' + encodeURIComponent(href))
      return false
    }
    if (nextHref !== href) return false
    flushPosition(true)
    historyPosition = undefined
  }
  router.onBeforePageLoad = () => {
    flushPosition()
  }
  router.onAfterPageLoad = (href) => {
    if (router.route.path === new URL(href, location.href).pathname) pageKey.value++
  }
  router.onAfterRouteChange = () => {
    if (navigating.value) history.replaceState({ ...history.state, inSite: true }, '')
    navigating.value = false
    if (document.querySelector('#app[data-ready]')) {
      visitedOffline()
      requestAnimationFrame(() => document.querySelector('main')?.focus({ preventScroll: true }))
    }
  }
}

export function restoreList() {
  const y = historyPosition
  if (y == null && !location.hash) return
  const path = location.pathname
  const tryScroll = () => {
    if (path !== location.pathname) return
    if (y != null) window.scrollTo(0, y)
    else {
      try {
        document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView()
      } catch {}
    }
  }
  requestAnimationFrame(tryScroll)
}
