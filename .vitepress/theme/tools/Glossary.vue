<script setup>
import { computed } from 'vue'
import { ArrowRight } from '@lucide/vue'
import terms from '../../../.site/data/terms.json'
import { articleLink } from '../state.js'
import { namesOf, matchConcepts } from './concepts.js'
import { useParams } from './params.js'
import ToolPage from './ToolPage.vue'
import Lookup from './Lookup.vue'

const [params, change, clear] = useParams({ id: '', q: '', count: '' })
const matches = computed(() =>
  params.id ? terms.filter((t) => t.id === params.id) : matchConcepts(terms, params.q, true)
)
const count = computed(() => Math.max(20, parseInt(params.count, 10) || 0))
</script>

<template>
  <ToolPage>
    <template #controls>
      <h1>术语速查</h1>
      <Lookup
        label="搜索中英文、别名或释义"
        :model-value="params.q"
        @update:model-value="(q) => change({ q, id: '', count: '' })"
      />
      <div class="spread">
        <span class="hint" role="status">共 {{ matches.length }} 条术语</span>
        <button v-if="params.id || params.q" class="text-link" @click="clear">全部术语</button>
      </div>
    </template>
    <div v-if="!matches.length" class="notice">
      <p>{{ params.id ? '这个术语已更新或移除。' : '未找到相关术语，试试更短的关键词。' }}</p>
      <button class="secondary" @click="clear">清空条件</button>
    </div>
    <article v-for="term in matches.slice(0, count)" :key="term.id" class="entry">
      <h2>{{ term.name }}</h2>
      <p v-if="namesOf(term).length > 1" class="hint">{{ namesOf(term).slice(1).join(' · ') }}</p>
      <p>{{ term.summary }}</p>
      <a class="text-link" :href="articleLink(term.article)"
        >阅读详解 <ArrowRight :size="17" aria-hidden="true"
      /></a>
    </article>
    <button
      v-if="matches.length > count"
      class="secondary expand"
      @click="change({ count: String(count + 20) }, { preserveScroll: true })"
    >
      显示更多术语
    </button>
  </ToolPage>
</template>

<style scoped>
@media (min-width: 60rem) {
  .entry {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    column-gap: 24px;
  }
  .entry h2,
  .entry p {
    grid-column: 1;
  }
  .entry .text-link {
    grid-column: 2;
    grid-row: 1 / span 2;
    align-self: start;
  }
}
</style>
