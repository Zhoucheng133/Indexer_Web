<script setup lang="ts">
import { locale, t } from '../i18n'
import { computed, nextTick, onMounted, ref, shallowRef } from 'vue'
import { formatMetric, historyFields, historyGroups, type HistoryKey, type MetricHistory } from '../metrics'
import Icon from './Icon.vue'

const props = defineProps<{ history: MetricHistory | null, failed: boolean }>()
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
const selected = shallowRef<(typeof historyGroups)[number]>(historyGroups[0])
const records = computed(() => props.history?.samples ?? [])
const newestFirst = computed(() => [...records.value].reverse())
const axisKey = computed(() => selected.value.fields[0].key)
const ceiling = computed(() => {
  if (selected.value.key !== 'network') return 100
  const range = records.value.reduce((limit, sample) => Math.max(limit, sample.upload ?? 0, sample.download ?? 0), 1024)
  return 2 ** Math.ceil(Math.log2(range))
})
const timeFormat = computed(() => new Intl.DateTimeFormat(locale.value, { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }))
const span = 60000
const windowStart = computed(() => (props.history?.windowEnd ?? 0) - span)
const pointerFraction = ref<number | null>(null)
let resizeAnimation: Animation | undefined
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
const lines = computed(() => selected.value.fields.map(field => ({ key: field.key, path: plot(field.key) })))
async function selectGroup(group: (typeof historyGroups)[number]) {
  if (group.key === selected.value.key) return
  const current = dialog.value
  const previousHeight = current?.offsetHeight
  resizeAnimation?.cancel()
  pointerFraction.value = null
  selected.value = group
  if (!current || previousHeight == null || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  await nextTick()
  if (dialog.value !== current || selected.value !== group) return
  const height = current.offsetHeight
  if (height === previousHeight) return
  resizeAnimation = current.animate(
    [{ height: `${previousHeight}px` }, { height: `${height}px` }],
    { duration: 240, easing: 'cubic-bezier(.22,.61,.36,1)' },
  )
}
onMounted(() => dialog.value?.showModal())
</script>
<template>
  <dialog ref="dialog" class="site-dialog history-dialog" aria-labelledby="history-title" @cancel.self.prevent="emit('close')">
    <div class="dialog-head"><h2 id="history-title">{{ t('historyTitle') }}</h2><button class="icon-btn" type="button" :aria-label="t('closeHistory')" @click="emit('close')"><Icon name="close" /></button></div>
    <p class="history-period">{{ t('interval') }}</p>
    <div class="history-fields" role="group" :aria-label="t('chooseMetric')">
      <button v-for="group in historyGroups" :key="group.key" type="button" :aria-pressed="selected.key === group.key" @click="selectGroup(group)">{{ t(group.label) }}</button>
    </div>
    <p v-if="failed" class="error" role="status">{{ history ? t('disconnected') : t('historyFailed') }}</p>
    <p v-if="!records.length" class="history-placeholder" role="status">{{ history ? t('firstSample') : failed ? t('noRecords') : t('loadingRecords') }}</p>
    <template v-else-if="history">
      <div class="history-tab-panels">
        <Transition name="history-tab" @before-leave="el => el.setAttribute('inert', '')">
          <div :key="selected.key" class="history-tab-content">
            <div class="history-readings">
              <div v-for="field in selected.fields" :key="field.key" class="history-reading">
                <span :class="['series-label', 'series-' + field.key]">{{ t(field.label) }}</span>
                <strong>{{ formatMetric(field.key, history.current[field.key]) }}</strong>
              </div>
            </div>
            <div class="history-chart">
              <div class="history-scale" aria-hidden="true"><span>{{ formatMetric(axisKey, ceiling) }}</span><span>{{ formatMetric(axisKey, ceiling / 2) }}</span><span>0</span></div>
              <div class="history-plot" @pointerenter="inspect" @pointermove="inspect" @pointerleave="pointerFraction = null" @pointercancel="pointerFraction = null">
                <div v-for="y in [2, 50, 98]" :key="y" class="chart-grid" :style="{ top: y + '%' }" aria-hidden="true"></div>
                <svg viewBox="0 0 600 100" preserveAspectRatio="none" role="img" :aria-label="t('trend', { metric: t(selected.label) })">
                  <path v-for="line in lines" :key="line.key" class="chart-line" :class="'series-' + line.key" :d="line.path" />
                </svg>
                <span v-if="lines.every(line => !line.path)" class="no-reading">{{ t('noReadings') }}</span>
                <div v-if="hover" class="chart-inspection" :style="{ '--cursor': hover.fraction * 100 + '%' }">
                  <div class="chart-guide" aria-hidden="true"></div>
                  <template v-for="reading in hover.readings" :key="reading.key">
                    <i v-if="reading.value != null" class="chart-point" :class="'series-' + reading.key" :style="{ top: plotY(reading.value) + '%' }" aria-hidden="true"></i>
                  </template>
                  <div class="chart-tooltip" :class="{ 'tooltip-left': hover.fraction > 0.5 }" role="tooltip">
                    <strong>{{ timeFormat.format(hover.timestamp) }}</strong>
                    <div v-for="reading in hover.readings" :key="reading.key"><span class="series-label" :class="'series-' + reading.key">{{ t(reading.label) }}</span><b>{{ formatMetric(reading.key, reading.value) }}</b></div>
                    <span v-if="!hover.readings.length">{{ t('noSample') }}</span>
                  </div>
                </div>
              </div>
              <div class="history-times"><span>{{ timeFormat.format(history.windowEnd - span) }}</span><span>{{ timeFormat.format(history.windowEnd) }}</span></div>
            </div>
          </div>
        </Transition>
      </div>
      <details class="history-details">
        <summary>{{ t('records') }} <span>{{ t('samples', records.length) }}</span></summary>
        <div class="history-scroll" tabindex="0" role="region" :aria-label="t('sampleData')">
          <table><thead><tr><th scope="col">{{ t('time') }}</th><th v-for="field in historyFields" :key="field.key" scope="col">{{ t(field.label) }}</th></tr></thead>
          <tbody><tr v-for="sample in newestFirst" :key="sample.timestamp"><th scope="row">{{ timeFormat.format(sample.timestamp) }}</th><td v-for="field in historyFields" :key="field.key">{{ formatMetric(field.key, sample[field.key]) }}</td></tr></tbody></table>
        </div>
      </details>
    </template>
  </dialog>
</template>
