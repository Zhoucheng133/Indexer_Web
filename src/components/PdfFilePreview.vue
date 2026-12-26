<script setup lang="ts">
import { t } from '../i18n'
import { GlobalWorkerOptions, getDocument, type PDFDocumentLoadingTask, type PDFDocumentProxy, type RenderTask } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { onMounted, onUnmounted, ref } from 'vue'

const props = defineProps<{ url: string, small?: boolean }>()
const emit = defineEmits<{ error: [], ready: [], loading: [] }>()
const canvas = ref<HTMLCanvasElement>()
const busy = ref(true)
const current = ref(1)
const total = ref(0)
let loading: PDFDocumentLoadingTask | undefined
let document: PDFDocumentProxy | undefined
let rendering: RenderTask | undefined
let disposed = false

async function renderPage(pageNumber: number) {
  if (!document || !canvas.value) return
  busy.value = true
  emit('loading')
  try {
    const page = await document.getPage(pageNumber)
    const surface = canvas.value
    if (disposed || !surface) return
    const original = page.getViewport({ scale: 1 })
    const scale = props.small ? 360 / Math.max(original.width, original.height)
      : Math.min(1000 / original.width, 1500 / original.height)
    const viewport = page.getViewport({ scale })
    const density = props.small ? 1 : Math.min(window.devicePixelRatio, 2)
    surface.width = Math.ceil(viewport.width * density)
    surface.height = Math.ceil(viewport.height * density)
    rendering = page.render({ canvas: surface, viewport, transform: [density, 0, 0, density, 0, 0] })
    await rendering.promise
    page.cleanup()
    current.value = pageNumber
    if (!disposed) emit('ready')
  } catch {
    if (!disposed) emit('error')
  } finally {
    rendering = undefined
    busy.value = false
  }
}

onMounted(async () => {
  try {
    GlobalWorkerOptions.workerSrc = workerUrl
    loading = getDocument({ url: props.url, disableAutoFetch: props.small, disableStream: props.small })
    document = await loading.promise
    if (disposed) return
    total.value = document.numPages
    await renderPage(1)
    // The grid keeps the rendered canvas, not a PDF worker per visible tile.
    if (props.small && !disposed) {
      document = undefined
      void loading.destroy().catch(() => {})
      loading = undefined
    }
  } catch {
    if (!disposed) emit('error')
  }
})

onUnmounted(() => {
  disposed = true
  rendering?.cancel()
  void loading?.destroy().catch(() => {})
})
</script>

<template>
  <canvas v-if="small" ref="canvas" class="pdf-thumb" />
  <div v-else class="pdf-preview">
    <div v-if="total > 1" class="pdf-pages">
      <button type="button" class="secondary" :disabled="busy || current === 1" @click="renderPage(current - 1)">{{ t('prev') }}</button>
      <span aria-live="polite">{{ current }} / {{ total }}</span>
      <button type="button" class="secondary" :disabled="busy || current === total" @click="renderPage(current + 1)">{{ t('next') }}</button>
    </div>
    <div class="pdf-page">
      <canvas ref="canvas" role="img" :aria-label="t('page', { page: current })"></canvas>
    </div>
  </div>
</template>

<style scoped>
.pdf-preview { display: flex; flex-direction: column; gap: 10px; max-height: 100%; width: 100%; min-height: 0; align-self: stretch }
.pdf-pages { display: flex; align-items: center; justify-content: center; gap: 12px; font-size: 13px; color: var(--muted); font-variant-numeric: tabular-nums }
.pdf-pages button { padding: 5px 10px; font-size: 13px }
.pdf-thumb { width: 100%; height: 100%; object-fit: contain; border: none; background: transparent }
.pdf-page { overflow: auto }
canvas { display: block; max-width: 100%; max-height: none; height: auto; margin: auto; border: 1px solid var(--line); background: white }
</style>
