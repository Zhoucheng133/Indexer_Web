<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import Icon from './Icon.vue'

import Dropdown from './Dropdown.vue'

const options = [{ value: 'auto', label: '自动' }, { value: 'light', label: '浅色' }, { value: 'dark', label: '深色' }]
const theme = ref('auto')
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
  <Dropdown v-model="theme" label="主题模式" :options="options">
    <Icon :name="theme === 'auto' ? 'monitor' : theme === 'light' ? 'sun' : 'moon'" />
  </Dropdown>
</template>
