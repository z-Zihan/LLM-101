<script setup>
import { computed, onMounted, onUnmounted, ref, defineAsyncComponent } from 'vue'
import { useData } from 'vitepress'
import { House, Signpost, MessageSquareMore, Bookmark, Menu } from '@lucide/vue'
import { initState, link, byId, notify, message } from './state.js'
import { sheet, open, retryHref, pageKey, flushPosition, restoreList } from './navigation.js'
import { startOffline, visitedOffline, applyUpdate, updateReady } from './offline.js'
import Reader from './Reader.vue'
import Brand from './Brand.vue'
import SearchButton from './SearchButton.vue'
import Home from './Home.vue'
import Library from './Library.vue'
import Sheet from './Sheet.vue'
const { frontmatter } = useData()
const kind = computed(() => frontmatter.value.kind)
const pages = {
  index: Home,
  me: Library,
  routes: defineAsyncComponent(() => import('./tools/Routes.vue')),
  questions: defineAsyncComponent(() => import('./tools/Questions.vue')),
  glossary: defineAsyncComponent(() => import('./tools/Glossary.vue')),
  map: defineAsyncComponent(() => import('./tools/Map.vue'))
}
const nav = [
  ['index', '首页', House],
  ['routes', '路线', Signpost],
  ['questions', '问题库', MessageSquareMore],
  ['me', '我的', Bookmark]
]
const retry = ref('')
let clean
function searchShortcut(event) {
  if (
    event.defaultPrevented ||
    event.isComposing ||
    event.repeat ||
    sheet.value ||
    event.altKey ||
    event.shiftKey ||
    !(event.metaKey || event.ctrlKey) ||
    event.key.toLowerCase() !== 'k' ||
    event.target.closest?.('input, textarea, select, [contenteditable]')
  )
    return
  event.preventDefault()
  open('search')
}
onMounted(() => {
  clean = initState()
  window.addEventListener('keydown', searchShortcut)
  document.getElementById('app').dataset.ready = 'true'
  startOffline()
  visitedOffline()
  const url = new URLSearchParams(location.search).get('retry')
  if (url?.startsWith(link('/')) && new URL(url, location.href).origin === location.origin)
    retry.value = url
})
onUnmounted(() => {
  window.removeEventListener('keydown', searchShortcut)
  clean?.()
})
async function update() {
  flushPosition()
  try {
    await applyUpdate()
  } catch {
    notify('更新失败，请联网重试')
  }
}
</script>
<template>
  <Reader v-if="kind === 'reader'" :key="frontmatter.id + pageKey" :article="byId.get(frontmatter.id)" />
  <template v-else>
    <header class="mast site-mast">
      <div class="mast-inner">
        <Brand />
        <nav aria-label="主要导航" class="desktop-nav">
          <a
            v-for="[k, name] in nav"
            :key="k"
            :href="link(k === 'index' ? '/' : '/' + k + '.html')"
            :aria-current="k === kind ? 'page' : null"
            >{{ name }}</a
          >
        </nav>
        <SearchButton />
        <button
          class="icon-btn"
          title="菜单"
          aria-label="菜单"
          @click="open('menu', null, $event.currentTarget)"
        >
          <Menu :size="26" />
        </button>
      </div>
    </header>
    <main tabindex="-1" :class="kind === 'index' ? '' : 'page'">
      <component v-if="pages[kind]" :is="pages[kind]" :key="kind + pageKey" @vue:mounted="restoreList" />
      <div v-else class="fallback">
        <h1>{{ kind === 'offline' ? '暂时无法离线打开' : '404 · 找不到这一页' }}</h1>
        <p>
          {{
            kind === 'offline'
              ? '当前页面还没有保存在本机。连接网络后可重新加载。'
              : '链接可能已经变更，可以搜索标题或返回学习路线。'
          }}
        </p>
        <template v-if="kind === 'offline'"
          ><a :href="link('/me.html#offline')" class="primary">查看已保存的课程</a
          ><a class="secondary" target="_self" :href="retry || retryHref || link('/')"
            >联网后重试</a
          ></template
        >
        <template v-else
          ><button class="primary" @click="open('search', null, $event.currentTarget)">全站搜索</button
          ><a class="secondary" :href="link('/')">返回首页</a></template
        >
      </div>
    </main>
    <nav class="dock bottom-nav" aria-label="底部导航">
      <a
        v-for="[k, name, icon] in nav"
        :key="k"
        :href="link(k === 'index' ? '/' : '/' + k + '.html')"
        :aria-current="k === kind ? 'page' : null"
        ><component :is="icon" :size="23" />{{ name }}</a
      >
    </nav>
  </template>
  <Sheet />
  <div v-if="!sheet" class="toast" role="status">
    <span v-if="message">{{ message }}</span><button v-else-if="updateReady" @click="update">
      有新版本，立即更新
    </button>
  </div>
</template>
