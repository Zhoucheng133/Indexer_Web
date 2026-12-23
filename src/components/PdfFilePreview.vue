<script setup lang="ts">
import { GlobalWorkerOptions, getDocument, type PDFDocumentLoadingTask, type PDFDocumentProxy, type RenderTask } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { onMounted, onUnmounted, ref } from 'vue'

const props = defineProps<{ url: string }>()
const emit = defineEmits<{ error: [] }>()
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
  try {
    const page = await document.getPage(pageNumber)
    const surface = canvas.value
    if (disposed || !surface) return
    const original = page.getViewport({ scale: 1 })
    const viewport = page.getViewport({ scale: Math.min(1000 / original.width, 1500 / original.height) })
    const density = Math.min(window.devicePixelRatio, 2)
    surface.width = Math.ceil(viewport.width * density)
    surface.height = Math.ceil(viewport.height * density)
    rendering = page.render({ canvas: surface, viewport, transform: [density, 0, 0, density, 0, 0] })
    await rendering.promise
    current.value = pageNumber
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
    loading = getDocument({ url: props.url })
    document = await loading.promise
    if (disposed) return
    total.value = document.numPages
    await renderPage(1)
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
  <div class="pdf-preview">
    <div v-if="total > 1" class="pdf-pages">
      <button type="button" class="secondary" :disabled="busy || current === 1" @click="renderPage(current - 1)">上一页</button>
      <span aria-live="polite">{{ current }} / {{ total }}</span>
      <button type="button" class="secondary" :disabled="busy || current === total" @click="renderPage(current + 1)">下一页</button>
    </div>
    <p v-if="busy" class="pdf-status" role="status">正在读取 PDF…</p>
    <div class="pdf-page">
      <canvas v-show="!busy" ref="canvas" role="img" :aria-label="'PDF 第 ' + current + ' 页'"></canvas>
    </div>
  </div>
</template>

<style scoped>
.pdf-preview { display: flex; flex-direction: column; gap: 10px; max-height: 100%; width: 100%; min-height: 0; align-self: stretch }
.pdf-pages { display: flex; align-items: center; justify-content: center; gap: 12px; font-size: 13px; color: var(--muted); font-variant-numeric: tabular-nums }
.pdf-pages button { padding: 5px 10px; font-size: 13px }
.pdf-status { margin: auto; color: var(--muted) }
.pdf-page { overflow: auto }
canvas { display: block; max-width: 100%; max-height: none; height: auto; margin: auto; border: 1px solid var(--line); background: white }
</style>
