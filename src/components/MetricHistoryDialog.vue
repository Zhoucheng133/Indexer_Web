<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from 'vue'
import { formatMetric, historyFields, historyGroups, type HistoryKey, type MetricHistory } from '../metrics'
import Icon from './Icon.vue'

const props = defineProps<{ history: MetricHistory | null, failed: boolean }>()
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
const selected = shallowRef<(typeof historyGroups)[number]>(historyGroups[0])
const records = computed(() => props.history?.samples ?? [])
const newestFirst = computed(() => [...records.value].reverse())
const series = computed(() => selected.value.fields.map(field => {
  const values = records.value.map(sample => sample[field.key]).filter(value => value != null)
  return { ...field, peak: values.length ? Math.max(...values) : null }
}))
const axisKey = computed(() => selected.value.fields[0].key)
const ceiling = computed(() => selected.value.key === 'network'
  ? 2 ** Math.ceil(Math.log2(Math.max(1024, ...series.value.map(line => line.peak ?? 0))))
  : 100)
const timeFormat = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
const span = 60000
const windowStart = computed(() => (props.history?.windowEnd ?? 0) - span)
const pointerFraction = ref<number | null>(null)
function inspect(event: PointerEvent) {
  const { left, width } = (event.currentTarget as HTMLElement).getBoundingClientRect()
  pointerFraction.value = width > 0 ? Math.min(1, Math.max(0, (event.clientX - left) / width)) : null
}
const hover = computed(() => {
  if (pointerFraction.value == null || !records.value.length) return null
  const target = windowStart.value + pointerFraction.value * span
  const nearest = records.value.reduce((a, b) => Math.abs(a.timestamp - target) <= Math.abs(b.timestamp - target) ? a : b)
  // Leave gaps visible where there was no sample within one sampling interval.
  const sample = Math.abs(nearest.timestamp - target) <= 1000 ? nearest : null
  const timestamp = sample?.timestamp ?? target
  const readings = sample ? selected.value.fields.map(field => ({ ...field, value: sample[field.key] })) : []
  return { readings, timestamp, fraction: (timestamp - windowStart.value) / span }
})
function plotY(value: number) {
  return 98 - 96 * Math.min(value / ceiling.value, 1)
}
function plot(key: HistoryKey) {
  let previous = 0
  const parts: string[] = []
  for (const sample of records.value) {
    const value = sample[key]
    if (value == null) { previous = 0; continue }
    const x = 600 * (sample.timestamp - windowStart.value) / span
    const y = plotY(value)
    const point = x.toFixed(2) + ' ' + y.toFixed(2)
    // Start a new segment after missing samples. A zero-length stroke shows isolated points.
    parts.push(sample.timestamp - previous > 2000 ? 'M' + point + 'l0 0' : 'L' + point)
    previous = sample.timestamp
  }
  return parts.join(' ')
}
const lines = computed(() => series.value.map(line => ({ key: line.key, path: plot(line.key) })))
onMounted(() => dialog.value?.showModal())
</script>
<template>
  <dialog ref="dialog" class="site-dialog history-dialog" aria-labelledby="history-title" @cancel.self.prevent="emit('close')">
    <div class="dialog-head"><h2 id="history-title">设备状态历史</h2><button class="icon-btn" type="button" aria-label="关闭历史记录" @click="emit('close')"><Icon name="close" /></button></div>
    <p class="history-period">最近 1 分钟 · 每秒采样</p>
    <div class="history-fields" role="group" aria-label="选择指标">
      <button v-for="group in historyGroups" :key="group.key" type="button" :aria-pressed="selected.key === group.key" @click="selected = group">{{ group.label }}</button>
    </div>
    <p v-if="failed" class="error" role="status">{{ history ? '连接中断，正在重试。下方为上次读取的记录。' : '暂时无法读取历史记录，正在重试。' }}</p>
    <p v-if="!records.length" class="history-placeholder" role="status">{{ history ? '等待首条采样记录…' : failed ? '暂无记录' : '正在读取记录…' }}</p>
    <template v-else-if="history">
      <div class="history-readings">
        <div v-for="line in series" :key="line.key" class="history-reading">
          <div><span :class="['series-label', 'series-' + line.key]">{{ line.label }}</span><strong>{{ formatMetric(line.key, history.current[line.key]) }}</strong></div>
          <span>峰值 {{ formatMetric(line.key, line.peak) }}</span>
        </div>
      </div>
      <div class="history-chart">
        <div class="history-scale" aria-hidden="true"><span>{{ formatMetric(axisKey, ceiling) }}</span><span>{{ formatMetric(axisKey, ceiling / 2) }}</span><span>0</span></div>
        <div class="history-plot" @pointerenter="inspect" @pointermove="inspect" @pointerleave="pointerFraction = null" @pointercancel="pointerFraction = null">
          <svg viewBox="0 0 600 100" preserveAspectRatio="none" role="img" :aria-label="selected.label + '最近一分钟趋势'">
            <path class="chart-grid" d="M0 2H600 M0 50H600 M0 98H600" />
            <path v-for="line in lines" :key="line.key" class="chart-line" :class="'series-' + line.key" :d="line.path" />
          </svg>
          <span v-if="series.every(line => line.peak == null)" class="no-reading">暂无有效读数</span>
          <div v-if="hover" class="chart-inspection" :style="{ '--cursor': hover.fraction * 100 + '%' }">
            <div class="chart-guide" aria-hidden="true"></div>
            <template v-for="reading in hover.readings" :key="reading.key">
              <i v-if="reading.value != null" class="chart-point" :class="'series-' + reading.key" :style="{ top: plotY(reading.value) + '%' }" aria-hidden="true"></i>
            </template>
            <div class="chart-tooltip" :class="{ 'tooltip-left': hover.fraction > 0.5 }" role="tooltip">
              <strong>{{ timeFormat.format(hover.timestamp) }}</strong>
              <div v-for="reading in hover.readings" :key="reading.key"><span class="series-label" :class="'series-' + reading.key">{{ reading.label }}</span><b>{{ formatMetric(reading.key, reading.value) }}</b></div>
              <span v-if="!hover.readings.length">暂无采样</span>
            </div>
          </div>
        </div>
        <div class="history-times"><span>{{ timeFormat.format(history.windowEnd - span) }}</span><span>{{ timeFormat.format(history.windowEnd) }}</span></div>
      </div>
      <details class="history-details">
        <summary>逐秒记录 <span>{{ records.length }} 条</span></summary>
        <div class="history-scroll" tabindex="0" role="region" aria-label="逐秒采样数据">
          <table><thead><tr><th scope="col">时间</th><th v-for="field in historyFields" :key="field.key" scope="col">{{ field.label }}</th></tr></thead>
          <tbody><tr v-for="sample in newestFirst" :key="sample.timestamp"><th scope="row">{{ timeFormat.format(sample.timestamp) }}</th><td v-for="field in historyFields" :key="field.key">{{ formatMetric(field.key, sample[field.key]) }}</td></tr></tbody></table>
        </div>
      </details>
    </template>
  </dialog>
</template>
