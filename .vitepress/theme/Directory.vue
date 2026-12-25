<script setup>
import { ref, watch, nextTick } from 'vue'
import { Search, Link2, RotateCcw } from '@lucide/vue'
import { articleLink, state, byId, link } from './state.js'
import { close, open, payload } from './navigation.js'
const d = payload.value
const tab = ref(d.tab)
const list = ref()
watch(tab, (value) => {
  d.tab = value
})
watch(
  tab,
  async () => {
    await nextTick()
    list.value?.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' })
  },
  { immediate: true, flush: 'post' }
)
</script>
<template>
  <div class="dir-actions">
    <button class="secondary" @click="open('search')"><Search :size="18" />搜索</button>
    <button class="secondary" @click="close(d.restart)"><RotateCcw :size="17" />从头阅读</button>
    <button class="secondary" @click="d.copy"><Link2 :size="18" />复制链接</button>
  </div>
  <div class="dir-tabs">
    <button
      v-for="(text, i) in ['课程目录', '本文大纲']"
      :key="text"
      :aria-pressed="tab === i"
      @click="tab = i"
    >
      {{ text }}
    </button>
  </div>
  <div ref="list" class="dir-list">
    <template v-if="tab === 0">
      <a :href="link('/routes.html')" class="row-link">查看全部路线和专题</a>
      <a
        v-for="(id, i) in d.route.ids"
        :key="id"
        :aria-current="id === d.id ? 'step' : null"
        :href="articleLink(id, d.route.id)"
        >{{ i + 1 }}. {{ byId.get(id).title }}{{ state.done.includes(id) ? ' · 已学完' : '' }}</a
      >
    </template>
    <template v-else>
      <button
        v-for="h in d.outline"
        :key="h.id"
        :class="{ sub: h.sub }"
        :aria-current="h.id === d.active ? 'location' : null"
        @click="close(() => d.jump(h.id))"
      >
        {{ h.title }}
      </button>
      <button v-if="!d.outline.length" @click="close(d.restart)">回到开头</button>
    </template>
  </div>
</template>
<style scoped>
.dir-actions,
.dir-tabs {
  display: flex;
  gap: 6px;
  padding: 4px 0;
}
.dir-actions .secondary {
  font-size: 14px;
  padding: 0 6px;
  flex: auto;
  gap: 4px;
}
.dir-tabs button {
  flex: 1;
  color: var(--muted);
  border-bottom: 2px solid var(--line);
}
.dir-tabs button[aria-pressed='true'] {
  color: var(--blue);
  border-color: currentColor;
  font-weight: 600;
}
.dir-list {
  height: 48dvh;
  overflow: auto;
  overscroll-behavior: contain;
}
</style>
