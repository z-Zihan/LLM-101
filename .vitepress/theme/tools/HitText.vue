<script setup>
import { highlights } from './search.js'
defineProps({ text: String, query: String })
</script>

<template>
  <template v-for="(part, index) in highlights(text, query)" :key="index">
    <mark v-if="index % 2">{{ part }}</mark>
    <template v-else>{{ part }}</template>
  </template>
</template>

<style scoped>
mark {
  background: var(--soft);
  color: var(--blue);
  border-radius: 3px;
}
</style>
