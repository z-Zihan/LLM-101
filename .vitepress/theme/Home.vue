<script setup>
import { computed } from 'vue'
import { Box, Layers, Waypoints, ArrowRight, ChevronRight, ExternalLink } from '@lucide/vue'
import { state, link, articleLink, byId, routes, overview, latest, featured } from './state.js'
import { itinerary } from './model.js'
import Terrain from './Terrain.vue'
const main = routes[0]
const current = computed(() => byId.get(state.last) || byId.get(main.ids[0]))
const record = computed(() => state.records[current.value.id])
const plan = computed(() => itinerary(current.value, record.value?.route, routes))
const topics = routes.filter((r) => r.id.startsWith('topic-')).slice(0, 3)
const completed = computed(() => main.ids.filter((id) => state.done.includes(id)).length)
</script>
<template>
  <div class="home">
    <div class="welcome">
      <div class="hero">
        <Terrain class="terrain" />
        <h1>从零开始<span>，</span><br />读懂大模型</h1>
      </div>
      <section class="resume">
        <div class="progress-label">
          <strong>{{ plan.route?.title || '拓展阅读' }}</strong><span v-if="plan.route"
            >第 {{ plan.index + 1 }} / {{ plan.route.ids.length }} 篇</span
          >
        </div>
        <h2>{{ current.title }}</h2>
        <template v-if="record">
          <div class="last-section" :title="record.section">{{ record.section || '开篇' }}</div>
          <div class="read-progress">
            <div class="meter"><span :style="{ width: record.percent + '%' }" /></div>
            本篇已读 {{ record.percent }}%
          </div>
        </template>
        <a class="primary" :href="articleLink(current.id, plan.route?.id)"
          >{{ record ? '继续学习' : '开始学习' }}<ArrowRight :size="21"
        /></a>
        <div v-if="!record" class="extra">
          <a :href="articleLink(overview)">先读总览</a
          ><a :href="link('/routes.html?route=principle')">原理路线</a>
        </div>
        <a v-else class="summary" :href="link('/routes.html')"
          >主线已学完 {{ completed }} 篇 <ChevronRight :size="16"
        /></a>
      </section>
    </div>
    <div class="collections">
      <section>
        <div class="section-top">
          <h2>探索专题</h2>
          <a :href="link('/routes.html?tab=topics')">查看全部 <ChevronRight :size="16" /></a>
        </div>
        <a
          class="row-link topic"
          v-for="(r, i) in topics"
          :key="r.id"
          :href="link('/routes.html?route=' + r.id)"
          ><component :is="[Box, Layers, Waypoints][i]" :size="28" :stroke-width="1.8" />{{ r.title
          }}<ArrowRight :size="21"
        /></a>
      </section>
      <section>
        <div class="section-top"><h2>最近更新</h2></div>
        <a v-for="id in latest" :key="id" class="row-link" :href="articleLink(id)"
          >{{ byId.get(id).title }}<ChevronRight :size="18"
        /></a>
      </section>
      <section>
        <div class="section-top">
          <h2>精选问题</h2>
          <a :href="link('/questions.html')">问题库 <ChevronRight :size="16" /></a>
        </div>
        <a v-for="q in featured" :key="q.id" class="row-link" :href="link('/questions.html?id=' + q.id)"
          >{{ q.question }}<ChevronRight :size="18"
        /></a>
      </section>
    </div>
    <a class="source" href="https://github.com/z-Zihan/LLM-101" target="_blank" rel="noopener"
      >在 GitHub 上查看 LLM-101 <ExternalLink :size="16"
    /></a>
  </div>
</template>
<style scoped>
.home {
  max-width: 1080px;
  margin: auto;
  padding: 0 16px;
}
.hero {
  height: clamp(170px, 50vw, 234px);
  position: relative;
  margin: 0 -16px;
}
.terrain {
  position: absolute;
  width: 100%;
  height: 100%;
  color: var(--blue);
}
h1 {
  position: relative;
  font-size: clamp(28px, 8.9vw, 40px);
  padding: clamp(24px, 8vw, 40px) 18px;
  font-weight: 800;
  line-height: 1.26;
  letter-spacing: -0.03em;
}
h1 span {
  display: inline-block;
  width: 0;
  overflow: hidden;
  vertical-align: bottom;
}
.resume {
  background: var(--soft);
  border-radius: 16px;
  padding: 17px 16px 4px;
  margin: 0 -2px 22px;
}
.progress-label,
.section-top,
.read-progress,
.extra {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.progress-label,
.read-progress,
.summary,
.section-top a,
.last-section {
  font-size: 14px;
  color: var(--muted);
}
.progress-label span {
  flex: none;
}
.progress-label strong {
  font-size: 16px;
  color: var(--blue);
  font-weight: 650;
}
.resume h2 {
  margin: 10px 0 16px;
  font-size: 24px;
  line-height: 1.35;
  letter-spacing: -0.02em;
  text-wrap: balance;
}
.last-section {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-top: -8px;
}
.read-progress {
  margin: 8px 0 16px;
  font-weight: 500;
}
.meter {
  flex: 1;
  height: 7px;
  border-radius: 6px;
  overflow: hidden;
}
.extra {
  justify-content: center;
  gap: 0;
}
.extra a,
.summary,
.section-top a,
.source {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 44px;
}
.extra a {
  flex: 1;
  font-size: 15px;
  color: var(--blue);
}
.extra a + a {
  position: relative;
}
.extra a + a:before {
  content: '';
  position: absolute;
  left: 0;
  height: 16px;
  border-left: 1px solid var(--line-strong);
}
.section-top h2 {
  font-size: 24px;
  font-weight: 750;
}
.section-top a {
  font-size: 15px;
}
.collections section + section {
  margin-top: 24px;
}
.topic {
  font-size: 17px;
  font-weight: 650;
  min-height: 60px;
}
.topic svg:first-child {
  color: var(--blue);
}
.source {
  color: var(--muted);
  font-size: 14px;
  margin: 32px 0;
}
@media (min-width: 740px) {
  .home {
    padding: 0 32px;
  }
  .welcome {
    display: grid;
    grid-template-columns: 1fr 1fr;
    align-items: center;
    gap: 32px;
    margin: 40px 0;
  }
  .hero {
    margin: 0;
    height: 268px;
  }
  h1 {
    font-size: clamp(32px, 4.4vw, 47px);
    padding: 12px 0;
  }
  .resume {
    margin: 0;
    padding: 24px 24px 8px;
  }
  .collections {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 32px;
  }
  .collections section + section {
    margin: 0;
  }
}
@media (min-width: 1000px) {
  .collections {
    grid-template-columns: repeat(3, 1fr);
  }
}
</style>
