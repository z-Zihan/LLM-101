<script setup>
import { ref, watch, nextTick, defineAsyncComponent, onMounted, onUnmounted } from 'vue'
import { X, Waypoints, BookText, SlidersHorizontal, Route, Download, ChevronRight } from '@lucide/vue'
import { link, articleLink, byId, message } from './state.js'
import { sheet, close, open, payload, courseOrigin } from './navigation.js'
import Settings from './Settings.vue'
import Directory from './Directory.vue'
const SearchPanel = defineAsyncComponent(() => import('./tools/Search.vue'))
const dialog = ref()
const titles = {
  settings: '阅读设置',
  menu: '菜单',
  directory: '目录',
  term: '术语速查',
  search: '全站搜索'
}
const entries = [
  ['学习路线', Route, '/routes.html'],
  ['知识地图', Waypoints, '/map.html'],
  ['术语速查', BookText, '/glossary.html'],
  ['离线阅读', Download, '/me.html#offline']
]
watch(sheet, async (key) => {
  if (!titles[key]) {
    dialog.value?.close()
    return
  }
  await nextTick()
  if (!dialog.value?.open) dialog.value?.showModal()
  ;(dialog.value?.querySelector('[autofocus]') || dialog.value?.querySelector('.finish'))?.focus({
    preventScroll: true
  })
})
function tab(e) {
  const targets = [
    ...dialog.value.querySelectorAll('a[href],button:enabled,input:enabled,select:enabled')
  ].filter((el) => el.getClientRects().length)
  if (!targets.length) return
  e.preventDefault()
  const index = targets.indexOf(document.activeElement)
  targets[(index + (e.shiftKey ? -1 : 1) + targets.length) % targets.length].focus()
}
function fit() {
  dialog.value.style.setProperty('--visible', (window.visualViewport?.height || innerHeight) + 'px')
}
onMounted(() => {
  fit()
  window.visualViewport?.addEventListener('resize', fit)
})
onUnmounted(() => window.visualViewport?.removeEventListener('resize', fit))
function outside(e) {
  if (e.target !== dialog.value) return
  const b = dialog.value.getBoundingClientRect()
  if (e.clientY < b.top || e.clientX < b.left || e.clientX > b.right || e.clientY > b.bottom) close()
}
</script>
<template>
  <dialog
    ref="dialog"
    :class="['panel', sheet]"
    aria-labelledby="sheet-title"
    @keydown.tab="tab"
    @cancel.prevent="close()"
    @click="outside"
  >
    <template v-if="titles[sheet]">
      <div class="sheet-heading">
        <h2 id="sheet-title">{{ titles[sheet] }}</h2>
        <button class="finish" :aria-label="sheet === 'settings' ? '完成' : '关闭'" @click="close()">
          <template v-if="sheet === 'settings'">完成</template><X v-else />
        </button>
      </div>
      <Settings v-if="sheet === 'settings'" />
      <SearchPanel v-if="sheet === 'search'" />
      <Directory v-if="sheet === 'directory'" />
      <div v-if="sheet === 'menu'">
        <a v-for="[label, icon, to] in entries" :key="to" class="row-link" :href="link(to)"
          ><component :is="icon" :size="21" />{{ label }}<ChevronRight
        /></a>
        <button class="row-link" @click="open('settings')">
          <SlidersHorizontal :size="21" />阅读设置<ChevronRight />
        </button>
      </div>
      <div v-if="sheet === 'term'" class="definition">
        <h3>{{ payload.name }}</h3>
        <p>{{ payload.summary }}</p>
        <a
          v-if="byId.has(payload.article)"
          class="row-link"
          :href="articleLink(payload.article) + '?from=' + encodeURIComponent(courseOrigin())"
          >阅读详解<ChevronRight
        /></a>
      </div>
      <p v-if="message" class="sheet-message" role="status">{{ message }}</p>
    </template>
  </dialog>
</template>
