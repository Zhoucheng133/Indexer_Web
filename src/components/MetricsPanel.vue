<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { api } from '../api'
import Icon from './Icon.vue'
type Metric = 'cpu' | 'memory' | 'storage'
type Metrics = Record<Metric, number | null> & { os: string }
const fields: {key: Metric, label: string}[] = [
  { key: 'cpu', label: 'CPU' }, { key: 'memory', label: '内存' }, { key: 'storage', label: '存储' },
]
const metrics = ref<Metrics | null>(null)
const failed = ref(false)
const systems: Record<string, string> = { darwin: 'macOS', linux: 'Linux', windows: 'Windows' }
let timer: number
const controller = new AbortController()
async function poll() {
  try {
    const { data } = await api.get<Metrics>('/metrics', { signal: controller.signal })
    metrics.value = data
    failed.value = false
  } catch {
    metrics.value = null
    failed.value = true
  } finally {
    if (!controller.signal.aborted) timer = window.setTimeout(poll, 10000)
  }
}
function reading(key: Metric) {
  const value = metrics.value?.[key]
  return typeof value === 'number' ? value.toFixed(1) + '%' : metrics.value || failed.value ? '暂不可用' : '读取中'
}
onMounted(poll)
onUnmounted(() => { controller.abort(); clearTimeout(timer) })
</script>
<template>
  <section class="metrics-panel">
    <div class="section-title"><h2><Icon name="activity" />设备状态</h2><span class="os">{{ metrics && (systems[metrics.os] || metrics.os) }}</span></div>
    <div v-for="field in fields" :key="field.key" class="metric" :class="field.key">
      <div><span>{{ field.label }}</span><strong>{{ reading(field.key) }}</strong></div>
      <div class="track"><i :style="{width: (metrics?.[field.key] ?? 0) + '%'}"></i></div>
    </div>
  </section>
</template>
