<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { api } from '../api'
import Icon from './Icon.vue'
type Metric = 'cpu' | 'memory' | 'storage'
type Metrics = Record<Metric, number | null> & { os: string, upload: number | null, download: number | null }
const fields: {key: Metric, label: string}[] = [
  { key: 'cpu', label: 'CPU' }, { key: 'memory', label: '内存' }, { key: 'storage', label: '存储' },
]
const metrics = ref<Metrics | null>(null)
const failed = ref(false)
const systems: Record<string, string> = { darwin: 'macOS', linux: 'Linux', windows: 'Windows' }
let timer: number
let pending = false
const controller = new AbortController()
async function poll() {
  if (pending) return
  pending = true
  try {
    const { data } = await api.get<Metrics>('/metrics', { signal: controller.signal })
    metrics.value = data
    failed.value = false
  } catch {
    metrics.value = null
    failed.value = true
  } finally {
    pending = false
  }
}
function reading(key: Metric) {
  const value = metrics.value?.[key]
  return typeof value === 'number' ? value.toFixed(1) + '%' : metrics.value || failed.value ? '暂不可用' : '读取中'
}
function speed(value?: number | null) {
  if (value == null) return metrics.value || failed.value ? '—' : '…'
  const units = ['B/s', 'KiB/s', 'MiB/s', 'GiB/s']
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit++ }
  return value.toFixed(unit === 0 ? 0 : 1) + ' ' + units[unit]
}
onMounted(() => { poll(); timer = window.setInterval(poll, 1000) })
onUnmounted(() => { controller.abort(); clearInterval(timer) })
</script>
<template>
  <section class="metrics-panel">
    <div class="section-title"><h2><Icon name="activity" />设备状态</h2><span class="os">{{ metrics && (systems[metrics.os] || metrics.os) }}</span></div>
    <div v-for="field in fields" :key="field.key" class="metric" :class="field.key">
      <div><span>{{ field.label }}</span><strong>{{ reading(field.key) }}</strong></div>
      <div class="track"><i :style="{width: (metrics?.[field.key] ?? 0) + '%'}"></i></div>
    </div>
    <div class="network-row">
      <div><span><Icon name="up" />上行</span><strong>{{ speed(metrics?.upload) }}</strong></div>
      <div><span><Icon name="download" />下行</span><strong>{{ speed(metrics?.download) }}</strong></div>
    </div>
  </section>
</template>
