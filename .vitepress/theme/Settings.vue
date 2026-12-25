<script setup>
import { nextTick } from 'vue'
import { Sun, Moon, Contrast, Check } from '@lucide/vue'
import { state, changePrefs } from './state.js'
async function resizeText(delta, button) {
  const keyboard = document.activeElement === button
  changePrefs({ size: state.prefs.size + delta })
  await nextTick()
  if (keyboard && button.disabled) button.parentElement?.querySelector('button:enabled')?.focus()
}
const themes = [
  ['light', '浅色', Sun],
  ['dark', '深色', Moon],
  ['system', '跟随系统', Contrast]
]
</script>
<template>
  <div class="settings">
    <div class="setting">
      <strong>字号</strong>
      <div class="stepper">
        <button
          aria-label="A− 减小字号"
          :disabled="state.prefs.size <= 16"
          @click="resizeText(-1, $event.currentTarget)"
        >
          A−
        </button>
        <output aria-label="当前字号">{{ state.prefs.size }}</output>
        <button
          aria-label="A+ 增大字号"
          :disabled="state.prefs.size >= 22"
          @click="resizeText(1, $event.currentTarget)"
        >
          A+
        </button>
      </div>
    </div>
    <div class="setting">
      <strong>行距</strong>
      <div class="spacing">
        <button
          v-for="(value, i) in [1.6, 1.8, 2]"
          :key="value"
          :aria-pressed="state.prefs.leading === value"
          @click="changePrefs({ leading: value })"
        >
          {{ ['紧凑', '舒适', '宽松'][i] }}
        </button>
      </div>
    </div>
    <div class="setting theme-choice">
      <strong>主题</strong>
      <div>
        <button
          v-for="[value, label, icon] in themes"
          :key="value"
          :class="value"
          :aria-pressed="state.prefs.theme === value"
          @click="changePrefs({ theme: value })"
        >
          <component :is="icon" :size="26" />{{ label
          }}<Check v-if="state.prefs.theme === value" class="selected" :size="17" />
        </button>
      </div>
    </div>
    <div class="setting">
      <strong>术语提示</strong
      ><button
        class="toggle"
        role="switch"
        aria-label="术语提示"
        :aria-checked="state.prefs.hints"
        @click="changePrefs({ hints: !state.prefs.hints })"
      >
        <span />
      </button>
    </div>
    <button class="reset" @click="changePrefs()">恢复默认</button>
  </div>
</template>
<style scoped>
.setting,
.stepper,
.spacing,
.theme-choice div {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.setting {
  padding: 10px 0;
  border-bottom: 1px solid var(--line);
  font-size: 17px;
}
.setting strong {
  font-weight: 600;
}
.stepper {
  border-radius: 14px;
  background: var(--surface);
  width: 176px;
  text-align: center;
}
.stepper button {
  flex: 1;
}
output {
  flex: 1;
  font-weight: 650;
  border-inline: 1px solid var(--line-strong);
}
.spacing {
  gap: 7px;
}
.spacing button {
  font-size: 14px;
  font-weight: 550;
  min-width: clamp(60px, 19vw, 84px);
  background: var(--surface);
  border-radius: 24px;
}
.spacing button[aria-pressed='true'] {
  color: var(--blue);
  background: var(--tint);
}
.theme-choice {
  display: block;
  padding: 16px 0 20px;
}
.theme-choice div {
  gap: 10px;
  margin-top: 12px;
}
.theme-choice button {
  display: grid;
  place-items: center;
  align-content: center;
  flex: 1;
  gap: 6px;
  border-radius: 12px;
  height: 80px;
  font-size: 14px;
  position: relative;
  font-weight: 600;
  border: 1.5px solid transparent;
}
.light {
  background: #edf3ff;
  color: #203459;
}
.dark {
  color: white;
  background: #2c3039;
}
.system {
  background: var(--surface);
}
.theme-choice button[aria-pressed='true'] {
  border-color: var(--blue);
}
.light[aria-pressed='true'] {
  color: #234cd9;
}
.selected {
  position: absolute;
  top: 6px;
  right: 6px;
  padding: 2px;
  background: var(--accent);
  color: white;
  border-radius: 50%;
}
.toggle {
  width: 50px;
}
.toggle span,
.toggle span:before {
  display: block;
  transition: all 0.18s;
  border-radius: 24px;
}
.toggle span {
  background: var(--muted);
  padding: 3px;
}
.toggle span:before {
  content: '';
  height: 23px;
  width: 23px;
  background: white;
}
.toggle[aria-checked='true'] span {
  background: var(--accent);
}
.toggle[aria-checked='true'] span:before {
  transform: translateX(21px);
}
.reset {
  width: 100%;
  margin-top: 4px;
  color: var(--blue);
  font-size: 16px;
  font-weight: 550;
}
</style>
