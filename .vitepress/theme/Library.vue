<script setup>
import { ref, computed, onMounted } from 'vue'
import { ChevronRight } from '@lucide/vue'
import { link, articleLink, state, byId, clearLearning, forget, notify } from './state.js'
import { saved, clearOffline } from './offline.js'
import { restoreList } from './navigation.js'
const questions = ref([])
const recent = computed(() =>
  Object.keys(state.records).sort((a, b) => state.records[b].time - state.records[a].time)
)
const groups = computed(() => [
  ['recent', '最近阅读', recent.value],
  ['done', '已学完', state.done],
  ['stars', '收藏文章', state.stars],
  ['questions', '收藏问题', state.questions],
  ['offline', '已离线文章', saved.value]
])
onMounted(async () => {
  if (state.questions.length) {
    try {
      questions.value = (await import('../../.site/data/questions.json')).default
    } catch {
      notify('离线时可通过编号查看收藏，联网后重试')
    }
  }
  restoreList()
})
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
  <div class="library">
    <h1>我的学习</h1>
    <p>学习记录仅保存在本设备的浏览器中。清除站点数据会删除这些记录。</p>
    <div class="shortcuts">
      <a v-for="[key, name] in groups" :key="key" :href="'#' + key">{{ name }}</a>
    </div>
    <section v-for="[key, name, ids] in groups" :key="key" :id="key">
      <h2>
        {{ name }} <small>{{ ids.length }}</small>
      </h2>
      <template v-for="id in ids" :key="id">
        <a
          v-if="key === 'questions' && (!questions.length || questions.some((q) => q.id === id))"
          class="row-link"
          :href="link('/questions.html?id=' + id)"
          >{{ questions.find((q) => q.id === id)?.question || id }}<ChevronRight
        /></a>
        <a v-else-if="byId.has(id)" class="row-link" :href="articleLink(id, state.records[id]?.route)"
          >{{ byId.get(id).title }}<ChevronRight
        /></a>
        <button v-else class="row-link" @click="forget(id)">内容已移除，清理失效记录</button>
      </template>
      <p v-if="!ids.length">
        还没有记录，<a :href="link(key === 'questions' ? '/questions.html' : '/routes.html')">{{
          key === 'questions' ? '浏览问题' : '去选一篇课程'
        }}</a>
      </p>
    </section>
    <section>
      <h2>添加到主屏幕</h2>
      <p>
        在 iPhone 的 Safari 点分享，选择「添加到主屏幕」。在 Android 的 Chrome
        打开菜单，选择「添加到主屏幕」或「安装应用」。在文章末尾点「保存离线」即可保留图文。
      </p>
    </section>
    <div class="shortcuts">
      <button @click="clear('progress')">清空进度</button
      ><button @click="clear('offline')">清空离线内容</button>
    </div>
  </div>
</template>
<style scoped>
p {
  font-size: 15px;
  color: var(--muted);
  margin: 12px 0;
}
p a {
  text-decoration: underline;
  text-underline-offset: 0.2em;
}
p a,
.shortcuts {
  color: var(--blue);
}
section {
  margin: 28px 0;
}
small {
  color: var(--muted);
  font-weight: 500;
  font-size: 16px;
}
.shortcuts {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.shortcuts > * {
  border-radius: 12px;
  padding: 0 12px;
  line-height: 44px;
  font-size: 14px;
  background: var(--soft);
}
</style>
