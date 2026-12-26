<script setup lang="ts">
import { t } from '../i18n'
import { onMounted, onUnmounted, ref } from 'vue'
import { api } from '../api'

const props = defineProps<{ path: string, small?: boolean }>()
const emit = defineEmits<{ error: [], ready: [] }>()
const text = ref<string>()
const truncated = ref(false)
const request = new AbortController()

onMounted(async () => {
  try {
    const response = await api.get<string>(props.small ? '/files/thumbnail' : '/files/preview', {
      params: { path: props.path, format: 'text' },
      signal: request.signal,
      responseType: 'text',
    })
    text.value = response.data
    truncated.value = response.headers['x-preview-truncated'] === 'true'
    if (props.small && !text.value.trim()) emit('error')
    else emit('ready')
  } catch {
    if (!request.signal.aborted) emit('error')
  }
})
onUnmounted(() => request.abort())
</script>

<template>
  <pre v-if="small" class="text-thumb">{{ text }}</pre>
  <p v-else-if="text === ''" role="status">{{ t('emptyFile') }}</p>
  <div v-else-if="text" class="text-preview">
    <p v-if="truncated" role="status">{{ t('truncated') }}</p>
    <pre tabindex="0">{{ text }}</pre>
  </div>
</template>

<style scoped>
.text-preview { width: 100%; min-width: 0; align-self: start }
p { color: var(--muted); font-size: 13px }
.text-preview p { margin-bottom: 10px; color: var(--on-tint) }
pre { white-space: pre-wrap; overflow-wrap: anywhere; tab-size: 4; font: 13px/1.65 ui-monospace, monospace }
.text-thumb { height: 100%; width: 100%; padding: 30px 12px 8px; overflow: hidden; font-size: 8px; font-weight: 400; line-height: 1.55; text-align: left; color: var(--muted) }
</style>
