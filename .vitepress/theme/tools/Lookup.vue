<script setup>
import { ref } from 'vue'
import { Search, X } from '@lucide/vue'
import './tools.css'

defineProps({ label: String, autofocus: Boolean })
const value = defineModel({ type: String, required: true })
const input = ref()
function clear() {
  value.value = ''
  input.value.focus()
}
defineExpose({ focus: () => input.value.focus() })
</script>

<template>
  <div class="lookup">
    <Search :size="20" aria-hidden="true" />
    <input
      ref="input"
      type="search"
      v-model="value"
      :aria-label="label"
      :placeholder="label"
      :autofocus="autofocus"
      enterkeyhint="search"
      maxlength="240"
      autocomplete="off"
    />
    <button
      v-if="value"
      type="button"
      class="icon-btn"
      aria-label="清空搜索"
      title="清空搜索"
      @click="clear"
    >
      <X :size="19" aria-hidden="true" />
    </button>
  </div>
</template>
