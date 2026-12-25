<script setup>
import { CheckCircle2, ChevronRight } from '@lucide/vue'
import { articles } from '../../../.site/data/catalog.json'
import { articleLink, state } from '../state.js'
defineProps({ route: Object })
const titles = Object.fromEntries(articles.map((a) => [a.id, a.title]))
</script>

<template>
  <ol class="study-list">
    <li v-for="(id, i) of route.ids" :key="id" :class="{ latest: id === state.last }">
      <a :href="articleLink(id, route.id)" :aria-current="id === state.last ? 'step' : undefined">
        <span>{{ String(i + 1).padStart(2, '0') }}</span>
        <div>
          {{ titles[id] }}
          <small v-if="id === state.last">上次读到这里</small>
        </div>
        <CheckCircle2
          v-if="state.done.includes(id)"
          class="learned"
          role="img"
          aria-label="已学完"
          :size="19"
        />
        <ChevronRight v-else :size="18" aria-hidden="true" />
      </a>
    </li>
  </ol>
</template>

<style scoped>
.study-list {
  list-style: none;
  padding: 0;
  margin: 0;
}
li + li {
  border-top: 1px solid var(--line);
}
a {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 60px;
  padding: 14px 0;
  font-weight: 500;
  line-height: 1.55;
}
svg,
span {
  color: var(--muted);
  flex: none;
}
svg {
  margin-left: auto;
}
span {
  min-width: 24px;
  font-size: 15px;
  font-variant-numeric: tabular-nums;
}
.latest a,
.latest span,
.learned {
  color: var(--blue);
}
small {
  display: block;
  font-size: 13px;
  margin-top: 4px;
}

@media (min-width: 60rem) {
  a {
    font-size: 1.0625rem;
    padding-inline: 8px;
  }
  .latest {
    border-radius: 12px;
    background: var(--soft);
  }
}
@media (hover: hover) {
  a:hover {
    background: var(--soft);
    border-radius: 12px;
  }
}
</style>
