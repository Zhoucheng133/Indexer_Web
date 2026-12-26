<script setup lang="ts">
import { t } from '../i18n'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import Icon from './Icon.vue'

import Dropdown from './Dropdown.vue'

const options = computed(() => [{ value: 'auto', label: t('auto') }, { value: 'light', label: t('light') }, { value: 'dark', label: t('dark') }])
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
  <Dropdown v-model="theme" :label="t('theme')" :options="options">
    <Icon :name="theme === 'auto' ? 'monitor' : theme === 'light' ? 'sun' : 'moon'" />
  </Dropdown>
</template>
