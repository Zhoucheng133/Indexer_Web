<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import Icon from './Icon.vue'

type Theme = 'auto' | 'light' | 'dark'
const theme = ref<Theme>('auto')
try {
  const saved = localStorage.getItem('indexer-theme')
  if (saved === 'light' || saved === 'dark') theme.value = saved
} catch { /* The preference still works in memory. */ }
const system = window.matchMedia('(prefers-color-scheme: dark)')
function apply() {
  document.documentElement.dataset.theme = theme.value === 'auto' ? (system.matches ? 'dark' : 'light') : theme.value
}
watch(theme, (value) => {
  apply()
  try { localStorage.setItem('indexer-theme', value) } catch { /* Storage is optional. */ }
}, { immediate: true })
onMounted(() => system.addEventListener('change', apply))
onUnmounted(() => system.removeEventListener('change', apply))
</script>
<template>
  <label class="theme-select">
    <Icon :name="theme === 'auto' ? 'monitor' : theme === 'light' ? 'sun' : 'moon'" />
    <select v-model="theme" aria-label="主题模式">
      <option value="auto">自动</option><option value="light">浅色</option><option value="dark">深色</option>
    </select>
    <Icon name="down" />
  </label>
</template>
