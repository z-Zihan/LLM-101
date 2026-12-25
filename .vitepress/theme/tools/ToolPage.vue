<script setup>
import './tools.css'
</script>

<template>
  <div class="tools tool-page">
    <header class="tool-controls"><slot name="controls" /></header>
    <div class="tool-content"><slot /></div>
  </div>
</template>

<style scoped>
/* Controls stay in document order on phones and at high zoom. */
@media (min-width: 60rem) {
  .tool-page {
    display: grid;
    grid-template-columns: clamp(18rem, 27vw, 21rem) minmax(0, 1fr);
    gap: clamp(2rem, 5vw, 5rem);
    align-items: start;
  }
  .tool-controls {
    min-width: 0;
  }
}
@media (min-width: 60rem) and (min-height: 38rem) {
  .tool-controls {
    position: sticky;
    top: calc(var(--top) + 32px);
  }
}
</style>
