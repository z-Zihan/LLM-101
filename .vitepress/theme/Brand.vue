<script setup>
import logo from '../../site/logo.svg'
import { link } from './state.js'
</script>
<template>
  <a class="brand" :href="link('/')" aria-label="LLM-101 首页"
    ><img :src="logo" width="32" height="28" alt="" />LLM-101</a
  >
</template>
