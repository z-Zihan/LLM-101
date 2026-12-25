<script setup>
import { computed, ref, onMounted, watchEffect } from 'vue'
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Bookmark,
  List,
  Link2,
  CloudDownload,
  Check,
  RotateCcw
} from '@lucide/vue'
import { useRouter } from 'vitepress'
import { byId, state, routes, link, articleLink, toggleStar, toggleDone, notify } from './state.js'
import { saved, saveOffline, removeOffline } from './offline.js'
import { open, showPhoto, navigating } from './navigation.js'
import { itinerary } from './model.js'
import { useReading } from './reading.js'
import Brand from './Brand.vue'

const props = defineProps({ article: Object })
const article = props.article
const { id } = article
const router = useRouter()
const routeId = ref(''),
  back = ref(''),
  saving = ref(false),
  failure = ref(''),
  prose = ref()
const plan = computed(() => itinerary(article, routeId.value, routes))
const { percent, hidden, outline, active, jump, restart } = useReading(
  article,
  () => plan.value.route?.id || '',
  !import.meta.env.SSR && new URLSearchParams(location.search).has('from')
)
const list = computed(() => plan.value.route || routes.find((r) => r.id === article.topic) || routes[0])
const done = computed(() => state.done.includes(id))
const star = computed(() => state.stars.includes(id))
const isSaved = computed(() => saved.value.includes(id))
const to = (target) =>
  articleLink(target, plan.value.route?.id || (target === plan.value.next ? article.nextRoute : null))
const routeUrl = computed(() => link('/routes.html?route=' + list.value.id))
onMounted(() => {
  const params = new URLSearchParams(location.search)
  routeId.value = params.get('route') || ''
  document.querySelector('.rail [aria-current]')?.scrollIntoView({ block: 'nearest' })
  const origin = params.get('from')
  if (origin && origin.startsWith('/')) back.value = link('/' + origin.replace(/^[/\\]+/, ''))
})
watchEffect(() => {
  const disabled = !state.prefs.hints
  prose.value?.querySelectorAll('button.term-hint').forEach((button) => (button.disabled = disabled))
})
function goBack() {
  if (history.state?.inSite) history.back()
  else router.go(back.value || routeUrl.value)
}
function directory(tab) {
  open('directory', {
    tab,
    id,
    route: list.value,
    outline: outline.value,
    active: active.value,
    jump,
    restart,
    copy
  })
}
async function inspect(e) {
  const img = e.target.closest('img')
  if (img) {
    if (!img.naturalWidth) {
      img.src = img.src
      notify('正在重新加载图片')
      return
    }
    showPhoto(img)
  }
  const term = e.target.closest('.term-hint')
  if (term && state.prefs.hints) {
    try {
      const { default: terms } = await import('../../.site/data/terms.json')
      const info = terms.find((t) => t.id === term.dataset.term)
      if (info && term.isConnected) open('term', info)
    } catch {
      notify('暂时无法查词，请联网重试')
    }
  }
  if (e.target.matches('button.copy')) {
    e.stopPropagation()
    await write(e.target.parentNode.querySelector('code').innerText, '代码已复制')
  }
}
async function write(value, success) {
  try {
    await navigator.clipboard.writeText(value)
    notify(success)
  } catch {
    notify('无法访问剪贴板，请检查浏览器权限后重试')
  }
}
function copy() {
  const url = new URL(location.href)
  url.searchParams.delete('from')
  url.hash = active.value
  write(url.toString(), '小节链接已复制')
}
async function offline() {
  saving.value = true
  failure.value = ''
  try {
    if (isSaved.value) {
      if (!confirm('移除这篇文章的离线副本？阅读进度将保留。')) return
      await removeOffline(id)
      notify('已移除离线副本')
    } else {
      await saveOffline(article)
      notify('已保存，可离线阅读')
    }
  } catch (e) {
    failure.value = e.message
  } finally {
    saving.value = false
  }
}
function complete() {
  if (navigating.value) return
  if (!done.value) toggleDone(id)
  if (plan.value.next) router.go(to(plan.value.next))
}
</script>
<template>
  <header :class="['mast', { 'bar-away': hidden }]">
    <div class="mast-inner">
      <button class="icon-btn back" title="返回" aria-label="返回" @click="goBack">
        <ChevronLeft :size="27" />
      </button>
      <Brand />
      <button class="icon-btn aa" title="阅读设置" aria-label="阅读设置" @click="open('settings')">
        Aa
      </button>
      <button
        class="icon-btn"
        :title="star ? '取消收藏' : '收藏文章'"
        :aria-label="star ? '取消收藏' : '收藏文章'"
        :aria-pressed="star"
        @click="toggleStar(id)"
      >
        <Bookmark :fill="star ? 'currentColor' : 'none'" />
      </button>
    </div>
    <div class="meter" role="progressbar" aria-label="本篇阅读进度" :aria-valuenow="percent">
      <span :style="{ width: percent + '%' }" />
    </div>
  </header>
  <div class="reading-grid">
    <aside class="rail">
      <a :href="routeUrl">{{ list.title }}</a>
      <div class="dir-list">
        <a
          v-for="(item, i) of list.ids"
          :key="item"
          :href="articleLink(item, list.id)"
          :aria-current="id === item ? 'step' : null"
          >{{ i + 1 }}. {{ byId.get(item).title }}</a
        >
      </div>
    </aside>
    <main tabindex="-1" class="reader" :data-article="id">
      <div class="eyebrow">
        <button title="打开课程目录" @click="directory(0)">
          {{ plan.route?.title || (article.topic ? '拓展阅读' : '全局导读') }}
        </button>
        <template v-if="plan.route"
          ><span>·</span> 第 {{ plan.index + 1 }} / {{ plan.route.ids.length }} 篇</template
        >
      </div>
      <a v-if="back" class="return-link" :href="back">‹ 返回原课程</a>
      <article
        class="prose"
        ref="prose"
        @click="inspect"
        @keydown.enter="(e) => e.target.matches('img') && inspect(e)"
        @keydown.space="
          (e) => {
            if (e.target.matches('img')) {
              e.preventDefault()
              inspect(e)
            }
          }
        "
      >
        <Content />
      </article>
      <footer class="lesson-end">
        <div class="end-tools">
          <button @click="restart"><RotateCcw :size="18" />从头阅读</button>
          <button @click="copy"><Link2 :size="18" />复制小节链接</button>
          <button :disabled="saving" @click="offline">
            <CloudDownload :size="18" />{{
              saving
                ? '正在保存…'
                : failure
                  ? '重试保存离线'
                  : isSaved
                    ? '已保存 · 移除离线'
                    : '保存离线'
            }}
          </button>
        </div>
        <p v-if="failure" role="alert">{{ failure }}</p>
        <p v-if="plan.next">下一篇 · {{ byId.get(plan.next).title }}</p>
        <button v-if="plan.next || !done" class="primary" :disabled="navigating" @click="complete">
          {{ plan.next ? '学完并继续' : '标记已学完' }}<ArrowRight v-if="plan.next" /><Check v-else />
        </button>
        <button v-if="done" class="undo" @click="toggleDone(id)">取消已学</button>
        <div v-if="!plan.next">
          <h2>{{ done ? '这段旅程已完成' : '已经读到路线末尾' }}</h2>
          <a class="row-link" :href="routeUrl">复习本路线<ChevronRight /></a>
          <a class="row-link" :href="link('/me.html')">查看收藏<ChevronRight /></a>
          <a class="row-link" :href="link('/routes.html?tab=interests')">探索兴趣路线<ChevronRight /></a>
        </div>
      </footer>
    </main>
    <aside class="rail outline">
      <button @click="directory(1)">本文大纲</button>
      <div class="dir-list">
        <button
          v-for="h in outline"
          :key="h.id"
          :class="{ sub: h.sub }"
          :aria-current="active === h.id ? 'location' : null"
          @click="jump(h.id)"
        >
          {{ h.title }}
        </button>
      </div>
    </aside>
  </div>
  <nav :class="['dock', 'turns', { 'bar-away': hidden }]" aria-label="文章导航">
    <a v-if="plan.previous" data-turn :href="to(plan.previous)"><ChevronLeft :size="19" />上一篇</a>
    <a v-else :href="routeUrl"><ChevronLeft :size="19" />学习路线</a>
    <button @click="directory(active ? 1 : 0)"><List :size="21" />目录</button>
    <a v-if="plan.next" data-turn :href="to(plan.next)">下一篇<ChevronRight :size="19" /></a>
    <a v-else :href="routeUrl">回到路线<ChevronRight :size="19" /></a>
  </nav>
</template>
