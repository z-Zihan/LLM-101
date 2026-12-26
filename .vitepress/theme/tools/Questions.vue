<script setup>
import { computed } from 'vue'
import { ArrowRight, Bookmark, Shuffle } from '@lucide/vue'
import { articles, routes } from '../../../.site/data/catalog.json'
import names from '../../../.site/data/conceptNames.json'
import bank from '../../../.site/data/questions.json'
import { state, articleLink, toggleQuestion } from '../state.js'
import { useParams } from './params.js'
import { indexQuestions, levels } from './questionIndex.js'
import ToolPage from './ToolPage.vue'
import Lookup from './Lookup.vue'

const pageSize = 20
const questions = indexQuestions(bank, names, articles)
const topicOptions = routes.filter((r) => questions.topics.has(r.id))
const [params, change, clear] = useParams({ q: '', topic: '', level: '', id: '', count: '' }, (data) => {
  if (!topicOptions.some((t) => data.topic === t.id)) data.topic = ''
  if (data.level !== 'interview' && !Object.hasOwn(levels, data.level)) data.level = ''
})
const filtersActive = computed(() => params.q || params.level || params.topic || params.id)
const matches = computed(() => questions.filter(params))
const count = computed(() => Math.max(pageSize, parseInt(params.count, 10) || 0))
const visible = computed(() =>
  params.id ? matches.value.filter((q) => q.id === params.id) : matches.value.slice(0, count.value)
)
const filter = (patch) => change({ id: '', count: '', ...patch })

function shuffle() {
  const choices = matches.value.filter((q) => q.id !== params.id)
  if (choices.length) change({ id: choices[Math.floor(Math.random() * choices.length)].id })
}
</script>

<template>
  <ToolPage>
    <template #controls>
      <div class="spread heading">
        <h1>真实问题库</h1>
        <button
          class="text-link"
          :disabled="matches.length === 0 || (matches.length === 1 && !!params.id)"
          @click="shuffle"
        >
          <Shuffle :size="18" aria-hidden="true" />随机一题
        </button>
      </div>
      <Lookup
        label="搜索问题或概念"
        :model-value="params.q"
        @update:model-value="(q) => filter({ q })"
      />
      <div class="filters">
        <label class="picker">
          <select
            aria-label="按难度筛选"
            :value="params.level"
            @change="filter({ level: $event.target.value })"
          >
            <option value="">全部难度</option>
            <option v-for="(label, id) of levels" :key="id" :value="id">{{ label }}</option>
            <option value="interview">进阶与高阶</option>
          </select>
        </label>
        <label class="picker">
          <select
            aria-label="按专题筛选"
            :value="params.topic"
            @change="filter({ topic: $event.target.value })"
          >
            <option value="">全部专题</option>
            <option v-for="t of topicOptions" :key="t.id" :value="t.id">{{ t.title }}</option>
          </select>
        </label>
      </div>
      <div class="spread">
        <button v-if="params.id" class="text-link" @click="change({ id: '' })">
          返回 {{ matches.length }} 个问题
        </button>
        <span v-else class="hint" role="status">共 {{ matches.length }} 个问题</span>
        <button v-if="filtersActive" class="text-link" @click="clear">清空条件</button>
      </div>
    </template>
    <div v-if="!visible.length" class="notice" role="status">
      <p>{{ params.id ? '这个问题已更新或移除。' : '没有符合条件的问题，试试其他关键词。' }}</p>
      <button class="secondary" @click="clear">显示全部问题</button>
    </div>
    <div v-else :aria-live="params.id ? 'polite' : 'off'">
      <article v-for="item of visible" :key="item.id" class="entry question">
        <div class="meta">
          <span>{{ levels[item.difficulty] }}</span>
          <span class="hint">{{ item.concepts.map((id) => names[id]).join('、') }}</span>
        </div>
        <h2>{{ item.question }}</h2>
        <a
          v-if="item.answer && item.status === 'answered'"
          class="text-link"
          :href="articleLink(item.answer) + (item.anchor ? '#' + item.anchor : '?start=1')"
        >
          查看答案 <ArrowRight :size="17" aria-hidden="true" />
        </a>
        <span v-else class="hint">暂未回答</span>
        <button
          class="icon-btn"
          :aria-pressed="state.questions.includes(item.id)"
          :aria-label="state.questions.includes(item.id) ? '取消收藏问题' : '收藏问题'"
          :title="state.questions.includes(item.id) ? '取消收藏问题' : '收藏问题'"
          @click="toggleQuestion(item.id)"
        >
          <Bookmark
            :size="21"
            aria-hidden="true"
            :fill="state.questions.includes(item.id) ? 'currentColor' : 'none'"
          />
        </button>
      </article>
    </div>
    <button
      v-if="!params.id && count < matches.length"
      class="secondary expand"
      @click="change({ count: String(count + pageSize) }, { preserveScroll: true })"
    >
      显示更多问题
    </button>
  </ToolPage>
</template>

<style scoped>
.heading {
  margin: 0 0 12px;
}
.heading h1 {
  margin: 0;
}
.filters {
  margin-top: 12px;
  display: grid;
  grid-template-columns: minmax(116px, 2fr) minmax(0, 3fr);
  gap: 8px;
}
select {
  min-height: 44px;
  min-width: 0;
  border-radius: 10px;
  padding: 0 24px 0 8px;
  border: 1px solid var(--line);
  background: var(--bg);
  color: var(--ink);
  font-size: 16px;
  text-overflow: ellipsis;
}
.question {
  position: relative;
}
.question h2 {
  margin: 8px 0 4px;
  font-size: 17px;
  line-height: 1.6;
}
.question .icon-btn {
  position: absolute;
  top: 10px;
  right: 0;
  color: var(--muted);
}
.question .icon-btn[aria-pressed='true'] {
  color: var(--blue);
}
.meta {
  display: flex;
  padding-right: 48px;
  align-items: flex-start;
  gap: 8px;
}
.meta > span:first-child {
  flex: none;
  font-size: 14px;
  line-height: 1.55;
  color: var(--blue);
  font-weight: 600;
}

@media (min-width: 60rem) {
  .filters {
    margin-top: 16px;
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }
  .filters select {
    padding-left: 14px;
  }
  .tools .question {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto 44px;
    align-items: center;
    column-gap: 16px;
  }
  .meta {
    padding-right: 0;
  }
  .question h2 {
    margin: 6px 0 0;
    grid-column: 1;
    font-size: 1.125rem;
  }
  .question > .text-link,
  .question > .hint {
    grid-column: 2;
    grid-row: 1 / span 2;
  }
  .question .icon-btn {
    position: static;
    grid-column: 3;
    grid-row: 1 / span 2;
  }
}
@media (max-width: 22rem) {
  .filters {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
