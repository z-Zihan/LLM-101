import { ref, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import { state, saveRecord, notify } from './state.js'
import { sheet, registerFlush, historyPosition } from './navigation.js'
import { positionFor } from './model.js'

const titleOf = (el) => el.textContent.replaceAll('\u200b', '').trim()
const range = () => Math.max(0, document.documentElement.scrollHeight - innerHeight)
const ratio = () => (range() ? Math.min(100, Math.max(0, Math.round((scrollY / range()) * 100))) : 100)
// VitePress replaces the outgoing history state with just scrollPosition.
// Retain the corresponding paragraph in this tab across layout changes.
const previousPositions = new Map()
function nearest(nodes, y) {
  let lo = 0,
    hi = nodes.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (nodes[mid].getBoundingClientRect().top <= y) lo = mid + 1
    else hi = mid
  }
  return nodes[lo - 1]
}

export function useReading(article, routeId, temporary) {
  const percent = ref(0),
    hidden = ref(false),
    outline = ref([]),
    active = ref('')
  const id = article.id
  let poses = [],
    headings = [],
    positions,
    observer,
    frame,
    timer,
    ready = false,
    dead = false
  let width,
    textWidth,
    adjusting = false,
    downEvents = 0
  let last = 0,
    travel = 0,
    stamp = 0,
    stable,
    restoring = true,
    user = false,
    resizeFrame
  const events = new AbortController()
  const on = (target, name, fn) =>
    target.addEventListener(name, fn, { passive: true, signal: events.signal })
  function capture() {
    const p = nearest(poses, 110)
    let heading = nearest(headings, 160)
    // At the end of a page the browser cannot align the last heading to
    // the top. Keep the requested visible section for sharing and resuming.
    if (scrollY > 0 && scrollY >= range() - 2) {
      const requested = hashTarget()
      heading =
        requested && headings.includes(requested) && requested.getBoundingClientRect().top >= 0
          ? requested
          : headings.at(-1)
    }
    return {
      route: routeId(),
      pos: scrollY > 0 ? p?.dataset.pos || '' : '',
      offset: p?.getBoundingClientRect().top || 0,
      section: heading ? titleOf(heading) : '开篇',
      anchor: heading?.id || '',
      time: stamp,
      percent: ratio()
    }
  }
  function hashTarget() {
    try {
      return location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)))
    } catch {
      return null
    }
  }
  const historyKey = (y) => JSON.stringify([id, routeId(), y])
  // Making a short window taller can force its old scroll offset past
  // the new end. Browsers dispatch this scroll before or after resize.
  function acceptClampedScroll() {
    // A height breakpoint can also change the bottom padding in that frame.
    if (scrollY >= last || last <= range()) return
    last = scrollY
    refreshPosition()
  }
  function flush(leaving) {
    clearTimeout(timer)
    if (!ready || dead) return
    if (leaving === true) {
      const key = historyKey(scrollY)
      previousPositions.delete(key)
      previousPositions.set(key, capture())
      if (previousPositions.size > 48) previousPositions.delete(previousPositions.keys().next().value)
    }
    acceptClampedScroll()
    if (!stamp && last !== scrollY && !sheet.value) stamp = Date.now()
    if (!stamp) return
    const snapshot = capture()
    saveRecord(id, snapshot, temporary)
    stamp = 0
  }
  function moved() {
    if (!ready || dead || sheet.value || adjusting || width !== innerWidth) return
    acceptClampedScroll()
    if (scrollY !== last) stamp = Date.now()
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0
        if (!ready || dead || sheet.value || adjusting || width !== innerWidth) return
        const dy = scrollY - last
        if (!dy) return
        if (scrollY < 60) {
          hidden.value = false
          travel = 0
        } else if (!restoring && getSelection()?.isCollapsed !== false) {
          travel = Math.sign(travel) === Math.sign(dy) ? travel + dy : dy
          downEvents = dy > 0 ? downEvents + 1 : 0
          if (travel > 62 && downEvents > 1) hidden.value = true
          if (travel < -22) hidden.value = false
        }
        last = scrollY
        if (location.hash && !restoring) {
          const target = hashTarget()
          const y = target?.getBoundingClientRect().top
          if (!target || y < -20 || (y > 180 && scrollY < range() - 2))
            history.replaceState(history.state, '', location.pathname + location.search)
        }
        update()
      })
  }
  // Layout changes also reach background tabs. Only reading actions should
  // advance the timestamp or supersede another tab's more recent position.
  function refreshPosition() {
    stable = capture()
    percent.value = stable.percent
    active.value = stable.anchor
  }
  function update() {
    stamp = Date.now()
    refreshPosition()
    clearTimeout(timer)
    timer = setTimeout(flush, 350)
  }
  function align(record) {
    const find = (k) => {
      const el = k && (positions.get(k) || document.getElementById(k))
      return el ? scrollY + el.getBoundingClientRect().top : null
    }
    window.scrollTo(0, positionFor(record, range(), find))
    last = scrollY
  }
  function jump(anchor) {
    const target = document.getElementById(anchor)
    if (!target) return
    history.replaceState(history.state, '', '#' + encodeURIComponent(anchor))
    target.tabIndex = -1
    target.focus({ preventScroll: true })
    window.scrollTo(0, scrollY + target.getBoundingClientRect().top - 80)
    last = scrollY
    hidden.value = false
    update()
  }
  function start() {
    if (dead) return
    const record = state.records[id]
    const url = new URL(location.href)
    let anchor
    try {
      anchor = decodeURIComponent(location.hash.slice(1))
    } catch {}
    if (!user) {
      const previous = historyPosition != null && previousPositions.get(historyKey(historyPosition))
      if (previous && record) align(previous)
      else if (historyPosition != null) window.scrollTo(0, historyPosition)
      else if (anchor && document.getElementById(anchor)) jump(anchor)
      else if (url.searchParams.has('start')) window.scrollTo(0, 0)
      else if (record) {
        if (record.pos && !positions.has(record.pos)) notify('文章已更新，已回到相近位置')
        align(record)
      }
    }
    if (url.searchParams.has('start')) {
      url.searchParams.delete('start')
      history.replaceState(history.state, '', url)
    }
    document.querySelector('.reader').dataset.ready = 'true'
    ready = true
    last = scrollY
    update()
    flush()
    requestAnimationFrame(() => {
      restoring = false
    })
  }
  watch([() => state.prefs.size, () => state.prefs.leading], async () => {
    if (!ready) return
    const before = stable
    await nextTick()
    if (!dead) {
      align(before)
      if (sheet.value === 'settings') update()
    }
  })
  onMounted(() => {
    const root = document.querySelector('.prose')
    poses = [...root.querySelectorAll('[data-pos]')]
    positions = new Map(poses.map((el) => [el.dataset.pos, el]))
    headings = [...root.querySelectorAll('h2[id],h3[id]')]
    outline.value = headings.map((el) => ({ id: el.id, title: titleOf(el), sub: el.tagName === 'H3' }))
    for (const img of root.querySelectorAll('img')) {
      img.style.aspectRatio = img.getAttribute('width') + ' / ' + img.getAttribute('height')
      img.setAttribute('aria-label', '放大图片 ' + img.alt)
      const alt = img.alt
      let retry
      const reserve = () => {
        img.style.height =
          (img.getBoundingClientRect().width * Number(img.getAttribute('height'))) /
            Number(img.getAttribute('width')) +
          'px'
      }
      const error = () => {
        img.dataset.failed = ''
        reserve()
        if (!retry) {
          retry = document.createElement('span')
          retry.className = 'image-retry'
          retry.setAttribute('aria-hidden', 'true')
          retry.textContent = '图片加载失败，点按重试'
          img.after(retry)
        }
        img.alt = '图片加载失败，点按重试 · ' + alt
        img.removeAttribute('aria-haspopup')
        img.setAttribute('aria-label', '重试加载图片 ' + alt)
      }
      if (img.complete && !img.naturalWidth) error()
      on(img, 'error', error)
      on(img, 'load', () => {
        delete img.dataset.failed
        retry?.remove()
        retry = null
        img.style.removeProperty('height')
        img.alt = alt
        img.setAttribute('aria-haspopup', 'dialog')
        img.setAttribute('aria-label', '放大图片 ' + alt)
      })
      on(window, 'resize', () => {
        if (img.hasAttribute('data-failed')) reserve()
      })
    }
    registerFlush(flush)
    on(window, 'pagehide', flush)
    on(document, 'visibilitychange', () => {
      if (document.hidden) flush()
    })
    on(window, 'scroll', moved)
    for (const event of ['wheel', 'touchmove', 'keydown'])
      on(window, event, (e) => {
        if (
          e.type === 'keydown' &&
          !['ArrowUp', 'ArrowDown', 'PageDown', 'PageUp', ' ', 'Home', 'End'].includes(e.key)
        )
          return
        user = true
        restoring = false
        adjusting = false
        cancelAnimationFrame(resizeFrame)
      })
    width = innerWidth
    textWidth = root.clientWidth
    function resize() {
      width = innerWidth
      const reflow = textWidth !== root.clientWidth
      textWidth = root.clientWidth
      if (!ready || dead) return
      if (reflow) {
        adjusting = true
        const before = stable
        cancelAnimationFrame(resizeFrame)
        resizeFrame = requestAnimationFrame(() => {
          adjusting = false
          if (before.pos) align(before)
          refreshPosition()
        })
      } else if (!adjusting && percent.value !== ratio()) refreshPosition()
    }
    // Resizing a wide window may leave a max-width article unchanged.
    // ResizeObserver alone would then keep rejecting subsequent scrolls.
    on(window, 'resize', resize)
    observer = new ResizeObserver(resize)
    observer.observe(root)
    requestAnimationFrame(() => requestAnimationFrame(start))
  })
  onBeforeUnmount(() => {
    dead = true
    registerFlush(null)
    clearTimeout(timer)
    cancelAnimationFrame(frame)
    cancelAnimationFrame(resizeFrame)
    events.abort()
    observer?.disconnect()
  })
  function restart() {
    history.replaceState(history.state, '', location.pathname + location.search)
    document.querySelector('.reader')?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
    hidden.value = false
    update()
    flush()
    notify('已回到开头')
  }
  return { percent, hidden, outline, active, jump, restart }
}
