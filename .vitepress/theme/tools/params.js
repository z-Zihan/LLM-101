import { onMounted, reactive } from 'vue'

// Keep the filters on the page's own history entry, including when a reader
// follows an answer and returns. VitePress owns the rest of history.state.
export function useParams(defaults, validate = () => {}) {
  const values = reactive({ ...defaults })
  onMounted(() => {
    const query = new URLSearchParams(location.search)
    for (const key of Object.keys(defaults)) {
      if (query.has(key)) values[key] = query.get(key)
    }
    validate(values)
  })

  function change(patch, { preserveScroll = false } = {}) {
    Object.assign(values, patch)
    const url = new URL(location.href)
    for (const [key, value] of Object.entries(values)) {
      if (value && value !== defaults[key]) url.searchParams.set(key, value)
      else url.searchParams.delete(key)
    }
    history.replaceState(history.state, '', url)
    // On wide screens controls remain beside the scrolled list. Reset only
    // when the result set changes, never on pagination or history restoration.
    if (scrollY && !preserveScroll && matchMedia('(min-width: 60rem) and (min-height: 38rem)').matches) {
      window.scrollTo(0, 0)
    }
  }

  return [values, change, () => change(defaults)]
}
