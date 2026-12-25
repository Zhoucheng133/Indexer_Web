<script setup lang="ts">
import { defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue'
import { previewType, previewUrl } from '../localFiles'
import TextFilePreview from './TextFilePreview.vue'

const props = defineProps<{ path: string }>()
const PdfPreview = defineAsyncComponent(() => import('./PdfFilePreview.vue'))
const type = previewType(props.path)
const heavy = type === 'pdf' || type === 'audio' || type === 'video'
const frame = ref<HTMLElement>()
const visible = ref(false)
const ready = ref(false)
const failed = ref(false)
const duration = ref('')
const url = type === 'image'
  ? '/api/files/thumbnail?' + new URLSearchParams({ path: props.path })
  : previewUrl(props.path)

function metadata(event: Event) {
  const seconds = (event.currentTarget as HTMLMediaElement).duration
  if (Number.isFinite(seconds)) {
    duration.value = Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0')
  }
  if (type === 'audio') ready.value = true
}

let observer: IntersectionObserver | undefined
onMounted(() => {
  if (!window.IntersectionObserver || !frame.value) {
    visible.value = true
    return
  }
  observer = new IntersectionObserver(([entry]) => {
    if (entry?.isIntersecting) {
      visible.value = true
      if (!heavy) observer?.disconnect()
    } else if (heavy) {
      visible.value = false
      ready.value = false
    }
  }, { rootMargin: '100px' })
  observer.observe(frame.value)
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <span ref="frame" class="thumbnail" :class="{ ready, loading: visible && !ready && !failed }" aria-hidden="true">
    <slot v-if="failed" />
    <template v-else-if="visible">
      <img v-if="type === 'image'" :src="url" alt="" draggable="false" decoding="async" @load="ready = true" @error="failed = true" />
      <PdfPreview v-else-if="type === 'pdf'" :url="url" small @ready="ready = true" @error="failed = true" />
      <TextFilePreview v-else-if="type === 'text'" :path="path" small @ready="ready = true" @error="failed = true" />
      <template v-else>
        <slot v-if="type === 'audio'" />
        <component :is="type" :src="url + (type === 'video' ? '#t=0.1' : '')" preload="metadata" muted playsinline
          @loadedmetadata="metadata" @loadeddata="ready = true" @error="failed = true" />
        <small v-if="ready && duration">{{ duration }}</small>
      </template>
    </template>
  </span>
</template>

<style scoped>
.thumbnail { display: grid; place-items: center; grid-template: minmax(0, 1fr) / minmax(0, 1fr); position: relative; width: 100%; height: 100%; overflow: hidden; pointer-events: none }
.thumbnail.loading { animation: pulse 1.2s ease-in-out infinite }
.thumbnail.loading > * { opacity: 0 }
.thumbnail.ready > * { animation: appear .3s ease }
.thumbnail :is(img, video) { width: 100%; height: 100%; object-fit: cover }
.thumbnail small { position: absolute; right: 6px; bottom: 6px; padding: 1px 5px; font-size: 11px; background: #101619cc; color: white; border-radius: 4px }
@keyframes pulse { 50% { background-color: var(--line) } }
@keyframes appear { from { opacity: 0 } }
</style>
