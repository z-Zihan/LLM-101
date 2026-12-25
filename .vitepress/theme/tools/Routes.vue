<script setup>
import { computed, nextTick, onMounted } from 'vue'
import { ArrowRight, BookOpen, ChevronDown, ChevronRight } from '@lucide/vue'
import { articles, overview, routes } from '../../../.site/data/catalog.json'
import { state, link, articleLink } from '../state.js'
import { historyPosition } from '../navigation.js'
import { useParams } from './params.js'
import RouteList from './RouteList.vue'
import ToolPage from './ToolPage.vue'

const [main] = routes
const topics = routes.filter((r) => r.id.startsWith('topic-'))
const interests = routes.filter((r) => r !== main && !topics.includes(r))
const introTitle = articles.find((a) => a.id === overview).title
const tabs = { main: '主线', interests: '兴趣路线', topics: '专题目录' }
const [params, change] = useParams({ tab: 'main', route: '' }, (data) => {
  const section = routes.find((r) => r.id === data.route)
  if (section) data.tab = section === main ? 'main' : topics.includes(section) ? 'topics' : 'interests'
  else if (!Object.hasOwn(tabs, data.tab)) data.tab = 'main'
})
const groups = computed(() => (params.tab === 'topics' ? topics : interests))
const completed = (route) => route.ids.filter((id) => state.done.includes(id)).length
const position = computed(() => main.ids.indexOf(state.last))
const current = () => document.querySelector('.study-list .latest a')?.focus()
async function revealRoute() {
  await nextTick()
  const item = document.getElementById('group-' + params.route)
  if (!item) return
  const y = item.getBoundingClientRect().top
  if (y < parseFloat(getComputedStyle(item).scrollMarginTop) || y > innerHeight / 2)
    item.scrollIntoView()
}
onMounted(() => {
  if (historyPosition == null) revealRoute()
})
function goToTopic(route) {
  change({ route }, { preserveScroll: true })
  revealRoute()
}
</script>

<template>
  <ToolPage>
    <template #controls>
      <h1>学习路线</h1>
      <div class="switches" role="group" aria-label="选择路线类型">
        <button
          v-for="(name, tab) in tabs"
          :key="tab"
          :aria-pressed="params.tab === tab"
          @click="change({ tab, route: '' })"
        >
          {{ name }}
        </button>
      </div>
      <template v-if="params.tab === 'main'">
        <div class="spread">
          <span class="hint">已学完 {{ completed(main) }} / {{ main.ids.length }} 篇</span>
          <button v-if="position >= 0" class="text-link" @click="current">
            定位到第 {{ position + 1 }} 篇 <ArrowRight :size="17" aria-hidden="true" />
          </button>
        </div>
        <a :href="articleLink(overview)" class="intro">
          <BookOpen :size="22" aria-hidden="true" />
          <div><small>可选导读</small>{{ introTitle }}</div>
          <ChevronRight :size="18" aria-hidden="true" />
        </a>
      </template>
      <template v-else>
        <div class="spread">
          <span class="hint">{{
            params.tab === 'topics' ? '快速跳转' : '选择感兴趣的方向，按顺序学习'
          }}</span>
          <label v-if="params.tab === 'topics'" class="picker">
            <select aria-label="跳转专题" :value="params.route" @change="goToTopic($event.target.value)">
              <option value="">跳转专题</option>
              <option v-for="r of topics" :key="r.id" :value="r.id">{{ r.title }}</option>
            </select>
          </label>
        </div>
      </template>
    </template>
    <RouteList v-if="params.tab === 'main'" :route="main" />
    <template v-else>
      <section v-for="r in groups" :key="r.id" :id="'group-' + r.id">
        <h2>
          <button
            :aria-expanded="params.route === r.id"
            @click="goToTopic(params.route === r.id ? '' : r.id)"
          >
            <span>{{ r.title }}</span>
            <small class="hint">{{ completed(r) }} / {{ r.ids.length }}</small>
            <ChevronDown :size="19" aria-hidden="true" />
          </button>
        </h2>
        <RouteList v-if="params.route === r.id" :route="r" />
      </section>
      <a v-if="params.tab === 'interests'" class="intro" :href="link('/questions.html?level=interview')">
        <div><small>问题库 · 进阶与高阶</small>准备大模型岗位面试</div>
        <ArrowRight :size="19" aria-hidden="true" />
      </a>
    </template>
  </ToolPage>
</template>

<style scoped>
section {
  border-top: 1px solid var(--line);
}
h2 button,
.intro {
  display: flex;
  align-items: center;
  width: 100%;
  gap: 12px;
  min-height: 64px;
  text-align: left;
  padding: 16px 0;
  font-size: 17px;
  font-weight: 600;
  line-height: 1.5;
}
h2 button[aria-expanded='true'] {
  color: var(--blue);
}
h2 button[aria-expanded='true'] svg {
  transform: rotate(180deg);
}
small,
svg {
  flex: none;
}
h2 small {
  margin-left: auto;
  font-weight: 400;
}
.intro {
  border-radius: 12px;
  background: var(--soft);
  padding: 16px;
}
.intro svg {
  color: var(--blue);
}
.intro svg:last-child {
  margin-left: auto;
}
.intro small {
  display: block;
  color: var(--blue);
  margin-bottom: 4px;
}
.picker {
  max-width: calc(100% - 68px);
  color: var(--blue);
}
select {
  border: none;
  background: var(--bg);
  color: var(--blue);
  min-height: 44px;
  padding-right: 28px;
  font-size: 16px;
}

@media (min-width: 60rem) {
  .tool-controls .spread {
    margin-block: 4px;
  }
  .tool-content section:first-child {
    border-top: 0;
  }
  h2 button,
  .intro {
    font-size: 1.0625rem;
  }
}
</style>
