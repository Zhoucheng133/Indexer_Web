<script setup lang="ts">
import { t } from '../i18n'
import { ref, watch } from 'vue'
import { api } from '../api'
import { formatMetric, usageFields, type MetricHistory, type Metrics } from '../metrics'
import Icon from './Icon.vue'
import MetricHistoryDialog from './MetricHistoryDialog.vue'

const metrics = ref<Metrics | null>(null)
const history = ref<MetricHistory | null>(null)
const showHistory = ref(false)
const failed = ref(false)
const trigger = ref<HTMLButtonElement>()
const systems: Record<string, string> = { darwin: 'macOS', linux: 'Linux', windows: 'Windows' }

watch(showHistory, (expanded, _, onCleanup) => {
  const controller = new AbortController()
  let pending = false
  if (expanded) history.value = null
  async function poll() {
    if (pending) return
    pending = true
    try {
      if (expanded) {
        const { data } = await api.get<MetricHistory>('/metrics?history=1', { signal: controller.signal })
        if (controller.signal.aborted) return
        history.value = data
        metrics.value = data.current
      } else {
        const { data } = await api.get<Metrics>('/metrics', { signal: controller.signal })
        if (controller.signal.aborted) return
        metrics.value = data
      }
      failed.value = false
    } catch {
      if (controller.signal.aborted) return
      metrics.value = null
      failed.value = true
    } finally { pending = false }
  }
  poll()
  const timer = window.setInterval(poll, 1000)
  onCleanup(() => { controller.abort(); window.clearInterval(timer) })
}, { immediate: true })
</script>
<template>
  <section class="metrics-panel">
    <div class="section-title"><h2><Icon name="activity" />{{ t('status') }}</h2><div class="metrics-actions">
      <span class="os">{{ metrics && (systems[metrics.os] || metrics.os) }}</span>
      <button ref="trigger" type="button" class="history-trigger" :aria-label="t('viewHistory')" aria-haspopup="dialog" @click="showHistory = true">{{ t('history') }}<Icon name="history" /></button>
    </div></div>
    <div v-for="field in usageFields" :key="field.key" class="metric" :class="field.key">
      <div><span>{{ t(field.label) }}</span><strong>{{ metrics?.[field.key] == null ? (metrics || failed ? t('unavailable') : t('reading')) : formatMetric(field.key, metrics[field.key]) }}</strong></div>
      <div class="track"><i :style="{width: (metrics?.[field.key] ?? 0) + '%'}"></i></div>
    </div>
    <div class="network-row">
      <div><span><Icon name="up" />{{ t('up') }}</span><strong>{{ formatMetric('upload', metrics?.upload) }}</strong></div>
      <div><span><Icon name="download" />{{ t('down') }}</span><strong>{{ formatMetric('download', metrics?.download) }}</strong></div>
    </div>
  </section>
  <Transition name="modal" @after-leave="trigger?.focus({ preventScroll: true })">
    <MetricHistoryDialog v-if="showHistory" :history="history" :failed="failed" @close="showHistory = false" />
  </Transition>
</template>
