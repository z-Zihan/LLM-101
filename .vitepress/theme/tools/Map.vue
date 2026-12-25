<script setup>
import { computed, ref } from 'vue'
import { ArrowRight, ChevronRight, List, Network } from '@lucide/vue'
import graph from '../../../.site/data/graph.json'
import { articleLink, state } from '../state.js'
import { namesOf, matchConcepts, neighborhood } from './concepts.js'
import { useParams } from './params.js'
import ToolPage from './ToolPage.vue'
import Lookup from './Lookup.vue'

const [params, change, clear] = useParams({ id: '', q: '', view: 'list' }, (data) => {
  if (data.view !== 'tree') data.view = 'list'
})
const expanded = ref([])
const current = computed(() =>
  params.id
    ? graph.concepts.find((c) => c.id === params.id)
    : graph.concepts.find((c) => c.article === state.last) || graph.concepts[0]
)
const groups = computed(() => neighborhood(graph, current.value).filter((g) => g.items.length))
const matches = computed(() => matchConcepts(graph.concepts, params.q))
const learned = (item) => state.done.includes(item.article)
const status = (item) => (learned(item) ? '已学' : '未学')
const tree = computed(() => params.view === 'tree')
const card = ref()

function pick(id) {
  change({ id, q: '' })
  expanded.value = []
  card.value.focus({ preventScroll: true })
  window.scrollTo(0, 0)
}
</script>

<template>
  <ToolPage>
    <template #controls>
      <div class="spread heading">
        <h1>知识地图</h1>
        <div class="switches" role="group" aria-label="知识地图视图">
          <button :aria-pressed="!tree" @click="change({ view: 'list' })">
            <List :size="16" aria-hidden="true" />列表
          </button>
          <button :aria-pressed="tree" @click="change({ view: 'tree' })">
            <Network :size="16" aria-hidden="true" />图形
          </button>
        </div>
      </div>
      <Lookup
        label="搜索概念或别名"
        :model-value="params.q"
        @update:model-value="(q) => change({ q })"
      />
    </template>
    <div ref="card" tabindex="-1" class="results">
      <template v-if="params.q.trim()">
        <div v-if="!matches.length" class="notice" role="status">
          <p>没有匹配的概念，试试中文或英文名称。</p>
          <button class="secondary" @click="change({ q: '' })">清空条件</button>
        </div>
        <button v-for="c in matches" :key="c.id" class="match" @click="pick(c.id)">
          <span
            >{{ c.name }}<small class="hint">{{ namesOf(c).slice(1).join(' · ') }}</small></span
          >
          <ChevronRight :size="18" aria-hidden="true" />
        </button>
      </template>
      <div v-else-if="!current" class="notice">
        <p>这个概念已更新或移除。</p>
        <button class="secondary" @click="clear">回到知识地图</button>
      </div>
      <div v-else :class="{ tree }">
        <section class="focus-concept">
          <div class="hint">当前概念 · {{ status(current) }}</div>
          <h2>{{ current.name }}</h2>
          <div class="hint">{{ namesOf(current).slice(1).join(' · ') }}</div>
          <p>{{ current.summary }}</p>
          <a class="text-link" :href="articleLink(current.article)">
            阅读对应文章 <ArrowRight :size="17" aria-hidden="true" />
          </a>
        </section>
        <div class="branches">
          <section v-for="group in groups" :key="group.title" class="branch">
            <h2>{{ group.title }}</h2>
            <div class="nodes">
              <button
                v-for="c in group.items.slice(0, expanded.includes(group.title) ? undefined : 4)"
                :key="c.id"
                class="neighbor"
                :class="{ learned: learned(c) }"
                @click="pick(c.id)"
              >
                <span>{{ c.name }}</span><small class="hint">{{ status(c) }}</small>
                <ChevronRight v-if="!tree" :size="17" aria-hidden="true" />
              </button>
            </div>
            <button
              v-if="group.items.length > 4 && !expanded.includes(group.title)"
              class="text-link"
              @click="expanded.push(group.title)"
            >
              展开全部 {{ group.items.length }} 个{{ group.title }}
            </button>
          </section>
        </div>
      </div>
    </div>
  </ToolPage>
</template>

<style scoped>
.heading {
  margin: 0 0 16px;
}
.heading h1 {
  margin: 0;
}
.switches button {
  display: flex;
  padding: 0 10px;
  align-items: center;
  gap: 5px;
}
.results {
  margin-top: 20px;
}
.results:focus {
  outline: none;
}
.focus-concept {
  padding: 16px 16px 6px;
  border-radius: 16px;
  background: var(--soft);
}
.focus-concept h2 {
  font-size: 24px;
  margin: 4px 0;
}
.focus-concept p {
  margin: 12px 0 0;
  line-height: 1.7;
}
.branch {
  padding-top: 24px;
}
.branch h2 {
  margin-bottom: 8px;
}
.match,
.neighbor {
  display: flex;
  gap: 12px;
  align-items: center;
  font-size: 16px;
  padding: 12px 0;
  min-height: 52px;
  text-align: left;
  border-bottom: 1px solid var(--line);
  width: 100%;
}
.match {
  justify-content: space-between;
  font-weight: 600;
}
.match small {
  display: block;
  font-weight: 400;
}
.neighbor small {
  margin-left: auto;
  flex: none;
}
.neighbor svg,
.match svg {
  flex: none;
  color: var(--muted);
}
.neighbor.learned small {
  color: var(--blue);
  font-weight: 600;
}
.tree .branches {
  margin-left: 12px;
}
.tree .branch {
  padding-left: 22px;
  position: relative;
}
.tree .branch::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  width: 15px;
  height: 38px;
  border-left: 1px solid var(--blue);
  border-bottom: 1px solid var(--blue);
  border-bottom-left-radius: 8px;
}
.tree .branch:not(:last-child)::after {
  content: '';
  position: absolute;
  top: 28px;
  left: 0;
  bottom: 0;
  border-left: 1px solid var(--blue);
}
.tree .nodes {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(126px, 100%), 1fr));
  gap: 8px;
}
.tree .neighbor {
  flex-direction: column;
  text-align: center;
  justify-content: center;
  gap: 4px;
  background: var(--surface);
  border: 1px solid var(--line);
  padding: 10px;
  border-radius: 12px;
}
.tree .learned {
  background: var(--soft);
}
.tree .neighbor small {
  margin-left: 0;
}
@media (hover: hover) {
  .match:hover,
  .neighbor:hover {
    color: var(--blue);
  }
}

@media (min-width: 60rem) {
  .results {
    margin: 0;
  }
  .focus-concept {
    padding: 24px 24px 12px;
  }
  .switches button {
    padding: 0 8px;
  }
  .tree .nodes {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
</style>
