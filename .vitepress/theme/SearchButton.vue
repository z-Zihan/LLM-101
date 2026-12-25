<script setup>
import { ref, onMounted } from 'vue'
import { Search } from '@lucide/vue'
import { open } from './navigation.js'
const key = ref('Ctrl K')
onMounted(() => {
  if (/Mac|iPhone|iPad/.test(navigator.platform)) key.value = '⌘ K'
})
</script>
<template>
  <button
    class="icon-btn site-search"
    title="全站搜索"
    aria-label="全站搜索"
    aria-keyshortcuts="Control+k Meta+k"
    @click="open('search', null, $event.currentTarget)"
  >
    <Search />
    <span>全站搜索</span>
    <kbd aria-hidden="true" :data-key="key"></kbd>
  </button>
</template>
