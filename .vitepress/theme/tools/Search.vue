<script setup>
import { computed, onMounted, ref, shallowRef, watch } from 'vue'
import { link } from '../state.js'
import { close } from '../navigation.js'
import { loadIndex } from './localIndex.js'
import Lookup from './Lookup.vue'
import HitText from './HitText.vue'

const keyword = ref('')
const input = ref()
const results = ref()
const engine = shallowRef()
const failed = ref(false)
const loading = ref(true)
const count = ref(15)
const hits = computed(() => engine.value?.(keyword.value) ?? [])
watch(keyword, () => {
  count.value = 15
  results.value?.scrollTo(0, 0)
})

async function load() {
  failed.value = false
  loading.value = true
  try {
    engine.value = await loadIndex((quick) => {
      engine.value = quick
    })
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  input.value.focus()
  load()
})

function useExample(value) {
  keyword.value = value
  input.value.focus()
}
function navigate(event) {
  if (event.isComposing || event.keyCode === 229) return
  // Some engines consume the first Escape to clear a nonempty search field.
  if (event.key === 'Escape') {
    event.preventDefault()
    close()
    return
  }
  const items = [...results.value.querySelectorAll('a')]
  if (!items.length) return
  const i = items.indexOf(event.target)
  if (i === -1 && event.target.tagName !== 'INPUT') return
  if (event.key === 'Enter' && i === -1) items[0].click()
  else if (event.key === 'ArrowDown') items[Math.min(items.length - 1, i + 1)].focus()
  else if (event.key === 'ArrowUp' && i >= 0) {
    if (i === 0) input.value.focus()
    else items[i - 1].focus()
  } else return
  event.preventDefault()
}
</script>

<template>
  <div class="tools search" @keydown="navigate">
    <Lookup ref="input" v-model="keyword" label="搜索文章、术语或问题" autofocus />
    <div ref="results" class="results">
      <div v-if="failed" class="retry" role="alert">
        <p>
          {{
            engine ? '正文索引加载失败，仍可查标题、术语和问题。' : '搜索索引加载失败，请检查网络连接。'
          }}
        </p>
        <button class="secondary" @click="load">重试</button>
      </div>
      <template v-if="!keyword.trim()">
        <p class="hint">试试这些关键词</p>
        <div class="examples">
          <button
            v-for="word in ['Token', '注意力机制', '上下文窗口', 'RAG', 'MCP']"
            :key="word"
            @click="useExample(word)"
          >
            {{ word }}
          </button>
        </div>
      </template>
      <p v-else-if="loading && !hits.length" class="notice" role="status">正在加载本地索引…</p>
      <div v-else-if="!hits.length && !failed" class="notice" role="status">
        <p>没有找到结果，试试更短的关键词。</p>
        <button class="secondary" @click="useExample('')">清空条件</button>
      </div>
      <template v-else-if="hits.length">
        <p class="hint" role="status">
          找到 {{ hits.length }} 条结果{{ loading ? '，正在搜索正文…' : '' }}
        </p>
        <a v-for="hit of hits.slice(0, count)" :key="hit.id" :href="link(hit.path)" class="entry">
          <div class="hint">
            {{ hit.type }}<template v-if="hit.context"> · {{ hit.context }}</template>
          </div>
          <strong><HitText :text="hit.title" :query="keyword" /></strong>
          <div class="hint"><HitText :text="hit.snippet" :query="keyword" /></div>
        </a>
        <button v-if="hits.length > count" class="secondary expand" @click="count += 15">
          显示更多结果
        </button>
      </template>
    </div>
  </div>
</template>

<style scoped>
:global(.panel.search[open]),
.search {
  display: flex;
  flex-direction: column;
}
.search,
.results {
  flex: 1;
  min-height: 0;
}
.results {
  overflow-y: auto;
  overscroll-behavior: contain;
  margin: 4px -4px 0;
  padding: 0 4px;
  scroll-padding: 5px;
}
.examples {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.retry {
  margin: 16px 0;
  display: flex;
  align-items: center;
  gap: 12px;
}
.retry button {
  flex: none;
}
.examples button {
  min-height: 44px;
  padding: 8px 14px;
  border-radius: 12px;
  color: var(--blue);
  background: var(--soft);
  font-size: 15px;
}
.hint {
  margin: 16px 0;
}
.entry {
  padding: 16px 0;
}
.entry .hint {
  margin: 0;
}
.entry strong {
  display: block;
  font-size: 17px;
  line-height: 1.5;
  margin: 4px 0;
}
@media (max-height: 420px) {
  .results > .hint {
    margin: 2px 0 6px;
  }
  .entry {
    padding: 8px 0;
  }
  .entry strong {
    margin: 0;
  }
}
@media (max-height: 320px) {
  .results a.entry {
    padding-block: 4px;
  }
}
</style>
