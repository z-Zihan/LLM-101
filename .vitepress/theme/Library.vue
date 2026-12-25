<script setup>
import { shallowRef, computed, watch } from 'vue'
import ToolPage from './tools/ToolPage.vue'
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  ChevronRight,
  Clock,
  CloudDownload,
  MessageSquareMore
} from '@lucide/vue'
import { link, articleLink, state, byId, clearLearning, forget, notify } from './state.js'
import { saved, clearOffline } from './offline.js'
import { restoreList } from './navigation.js'
const questions = shallowRef()
const recent = computed(() =>
  Object.keys(state.records).sort((a, b) => state.records[b].time - state.records[a].time)
)
const sections = {
  recent: { icon: Clock, empty: '打开课程后可在这里继续阅读。', action: '选择课程' },
  done: { icon: CheckCircle2, empty: '在文末标记学完，方便日后复习。', action: '查看路线' },
  stars: { icon: Bookmark, empty: '点文章右上角的书签即可收藏。', action: '浏览课程' },
  questions: {
    icon: MessageSquareMore,
    empty: '收藏问题后，随时回来查看答案。',
    action: '浏览问题'
  },
  offline: { icon: CloudDownload, empty: '在文末保存离线，断网也能阅读。', action: '选择课程' }
}
const groups = computed(() => [
  ['recent', '最近阅读', recent.value],
  ['done', '已学完', state.done],
  ['stars', '收藏文章', state.stars],
  ['questions', '收藏问题', state.questions],
  ['offline', '已离线文章', saved.value]
])
// A direct visit hydrates the parent's saved state after this child mounts.
// The first bookmark can also arrive from another tab while the list is open.
watch(
  () => state.questions.length > 0,
  async (hasQuestions, previous, onCleanup) => {
    if (!hasQuestions || questions.value) return
    let active = true
    onCleanup(() => {
      active = false
    })
    try {
      const bank = (await import('../../.site/data/questions.json')).default
      if (!active) return
      questions.value = new Map(bank.map((q) => [q.id, q.question]))
      if (previous == null) restoreList()
    } catch {
      if (active) notify('离线时可通过编号查看收藏，联网后重试')
    }
  },
  { immediate: true }
)
async function clear(type) {
  if (type === 'progress') {
    if (confirm('清空本浏览器的阅读位置、历史和已学记录？收藏、设置及离线内容将保留。')) clearLearning()
  } else if (confirm('清空本浏览器的离线课程和配图？阅读进度和收藏将保留。')) {
    try {
      await clearOffline()
      notify('已清空离线内容')
    } catch (e) {
      notify(e.message)
    }
  }
}
</script>
<template>
  <ToolPage class="library">
    <template #controls>
      <h1>我的学习</h1>
      <p>学习记录仅保存在本设备的浏览器中。清除站点数据会删除这些记录。</p>
      <nav class="shortcuts" aria-label="学习记录">
        <a v-for="[key, name, ids] in groups" :key="key" :href="'#' + key">
          <component :is="sections[key].icon" :size="19" aria-hidden="true" />
          {{ name }}
          <span aria-hidden="true">{{ ids.length }}</span>
        </a>
      </nav>
    </template>
    <section v-for="[key, name, ids] in groups" :key="key" :id="key">
      <h2>
        {{ name }} <small>{{ ids.length }}</small>
      </h2>
      <template v-for="id in ids" :key="id">
        <a
          v-if="key === 'questions' && (!questions || questions.has(id))"
          class="row-link"
          :href="link('/questions.html?id=' + encodeURIComponent(id))"
        >
          {{ questions?.get(id) || id }}<ChevronRight aria-hidden="true" />
        </a>
        <a v-else-if="byId.has(id)" class="row-link" :href="articleLink(id, state.records[id]?.route)">
          <span
            >{{ byId.get(id).title }}
            <small v-if="key === 'recent'" class="reading-progress">
              已读 {{ state.records[id].percent }}%
              <template v-if="state.records[id].section"> · {{ state.records[id].section }}</template>
            </small>
          </span>
          <ChevronRight aria-hidden="true" />
        </a>
        <button v-else class="row-link" @click="forget(id)">内容已移除，清理失效记录</button>
      </template>
      <p v-if="!ids.length" class="empty">
        <span>{{ sections[key].empty }}</span>
        <a class="text-link" :href="link(key === 'questions' ? '/questions.html' : '/routes.html')">
          {{ sections[key].action }}<ArrowRight :size="17" aria-hidden="true" />
        </a>
      </p>
    </section>
    <section>
      <h2>添加到主屏幕</h2>
      <p>
        在 iPhone 的 Safari 点分享，选择「添加到主屏幕」。在 Android 的 Chrome
        打开菜单，选择「添加到主屏幕」或「安装应用」。
      </p>
    </section>
    <div class="manage">
      <button class="secondary" @click="clear('progress')">清空进度</button>
      <button class="secondary" @click="clear('offline')">清空离线内容</button>
    </div>
  </ToolPage>
</template>

<style scoped>
.library p {
  font-size: 15px;
  color: var(--muted);
  line-height: 1.65;
  margin: 8px 0 16px;
}
.library h1 {
  margin-bottom: 12px;
}
section + section {
  border-top: 1px solid var(--line);
  padding-top: 20px;
}
section {
  padding-bottom: 12px;
}
section:target h2 {
  color: var(--blue);
}
.library h2 {
  font-size: 21px;
}
small {
  color: var(--muted);
  font-weight: 500;
  font-size: 16px;
}
.reading-progress {
  display: block;
  font-size: 14px;
  margin-top: 4px;
  line-height: 1.55;
}
.manage,
.shortcuts {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.shortcuts {
  margin: 0 0 24px;
}
.shortcuts a {
  min-height: 44px;
  display: flex;
  align-items: center;
  font-size: 14px;
  padding: 8px 12px;
  gap: 12px;
  border-radius: 12px;
  color: var(--blue);
  background: var(--soft);
}
.shortcuts :is(svg, span) {
  display: none;
}
.library .empty {
  margin: 4px 0 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 12px;
  text-wrap: balance;
  align-items: center;
}
@media (max-width: 37rem) {
  .shortcuts a {
    flex: 1 0 calc((100% - 16px) / 3);
    padding-inline: 8px;
    justify-content: center;
  }
}
@media (min-width: 60rem) {
  .shortcuts {
    display: grid;
    gap: 4px;
  }
  .shortcuts a {
    padding: 12px 16px;
    background: transparent;
    color: var(--ink);
    font-size: 16px;
    font-weight: 500;
  }
  .shortcuts :is(svg, span) {
    display: block;
    color: var(--muted);
  }
  .shortcuts span {
    margin-left: auto;
    font-size: 14px;
  }
  .shortcuts a:is(:hover, :focus-visible) {
    background: var(--soft);
    color: var(--blue);
  }
  .library h2 {
    font-size: 22px;
  }
}
</style>
