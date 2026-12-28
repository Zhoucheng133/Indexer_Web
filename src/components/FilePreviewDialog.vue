<script setup lang="ts">
import { t } from '../i18n'
import { computed, defineAsyncComponent, nextTick, onMounted, ref } from 'vue'
import { downloadUrl, fileSize, fileTypeIcon, previewType, previewUrl, type LocalEntry } from '../localFiles'
import TextFilePreview from './TextFilePreview.vue'
import Icon from './Icon.vue'

const props = defineProps<{ entry: LocalEntry, path: string }>()
const emit = defineEmits<{ close: [] }>()
const MediaPreview = defineAsyncComponent(() => import('./MediaFilePreview.vue'))
const PdfPreview = defineAsyncComponent(() => import('./PdfFilePreview.vue'))
const dialog = ref<HTMLDialogElement>()
const fullscreen = ref(false)
const sizeLabel = computed(() => t(fullscreen.value ? 'restoreWindow' : 'maximizeWindow'))
const ready = ref(false)
const failed = ref(false)
const type = previewType(props.entry.name)
const isMedia = type === 'audio' || type === 'video'
const url = previewUrl(props.path)

let resizeAnimation: Animation | undefined

async function toggleSize() {
  const el = dialog.value
  if (!el) return
  // Capture the current frame before cancelling, even halfway through a resize.
  const frame = () => {
    const { width, height, borderRadius, padding } = getComputedStyle(el)
    return { width, height, borderRadius, padding, maxHeight: 'none' }
  }
  const from = frame()
  resizeAnimation?.cancel()
  fullscreen.value = !fullscreen.value
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  await nextTick()
  resizeAnimation = el.animate([from, frame()], {
    duration: 240,
    easing: 'cubic-bezier(.2, .8, .2, 1)',
  })
}

onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog ref="dialog" class="site-dialog file-preview" :class="{ fullscreen, compact: !type || failed || type === 'audio', 'media-preview': type === 'video' || type === 'image' }" aria-labelledby="file-preview-name" @cancel.self.prevent="emit('close')">
    <div class="dialog-head preview-head">
      <i class="fa-solid" :class="fileTypeIcon(entry.name)" aria-hidden="true"></i>
      <h2 id="file-preview-name" :title="entry.name">{{ entry.name }}</h2>
      <button type="button" class="icon-btn" :aria-label="sizeLabel" :title="sizeLabel" @click="toggleSize">
        <Icon :name="fullscreen ? 'restore' : 'maximize'" />
      </button>
      <button type="button" class="icon-btn" :aria-label="t('closePreview')" :autofocus="!isMedia" @click="emit('close')"><Icon name="close" /></button>
    </div>
    <div v-if="!type || failed" class="preview-unavailable" role="status">
      <strong>{{ failed ? t('previewFailed') : t('noPreview') }}</strong>
      <p>{{ t('askDownload') }}</p>
    </div>
    <div v-else class="preview-content" :class="{ ready }" :aria-busy="!ready" :tabindex="isMedia ? -1 : undefined" :autofocus="isMedia">
      <span v-if="!ready" class="preview-spinner" role="status" :aria-label="t('loadingPreview')"></span>
      <img v-if="type === 'image'" :src="url" :alt="entry.name" @load="ready = true" @error="failed = true" />
      <PdfPreview v-else-if="type === 'pdf'" :url="url" @loading="ready = false" @ready="ready = true" @error="failed = true" />
      <TextFilePreview v-else-if="type === 'text'" :path="path" @ready="ready = true" @error="failed = true" />
      <MediaPreview v-else :url="url" :type="type" :name="entry.name" @ready="ready = true" @error="failed = true" />
    </div>
    <div class="dialog-foot preview-foot">
      <span>{{ fileSize(entry.size) }}</span>
      <button v-if="!type || failed" type="button" class="secondary" @click="emit('close')">{{ t('cancel') }}</button>
      <a class="primary" :href="downloadUrl(path)" download><Icon name="download" />{{ t('downloadFile') }}</a>
    </div>
  </dialog>
</template>

<style scoped>
.site-dialog.file-preview {
  inset: 0;
  margin: auto;
  max-width: none;
  width: min(960px, calc(100% - 24px));
  height: min(740px, calc(100dvh - 32px));
  max-height: none;
  border: 0;
  padding: 0;
  overflow: hidden;
}
.site-dialog.file-preview.compact:not(.fullscreen) {
  width: min(600px, calc(100% - 24px));
  height: fit-content;
  max-height: calc(100dvh - 32px);
}
.site-dialog.file-preview.fullscreen {
  width: 100%;
  height: 100dvh;
  border-radius: 0;
  padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
}
.site-dialog.file-preview[open] { display: grid; grid-template: auto minmax(0, 1fr) auto / minmax(0, 1fr) }
.preview-head, .preview-foot { padding: 8px clamp(12px, 2vw, 24px) }
.preview-head i { color: var(--on-tint); font-size: 19px }
.preview-head h2 { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 17px }
.preview-content {
  position: relative;
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  place-items: center;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  padding: 12px;
  background: var(--bg);
}
.media-preview .preview-content { padding: 0; overflow: hidden }
/* Keep the seek time above the audio bar inside the scrollable preview. */
.compact:not(.fullscreen) .preview-content { padding-top: 3rem }
.preview-content:not(.ready) > :not(.preview-spinner) { visibility: hidden }
.preview-content.ready > * { animation: preview-in .3s ease }
.preview-spinner { position: absolute; inset: 0; margin: auto; width: 32px; height: 32px; border-radius: 50%; border: 3px solid var(--line); border-top-color: var(--on-tint); animation: preview-turn .8s linear infinite }
@keyframes preview-turn { to { transform: rotate(360deg) } }
@keyframes preview-in { from { opacity: 0 } }
.preview-content img { max-width: 100%; max-height: 100%; object-fit: contain }
.preview-unavailable { place-self: center; text-align: center; padding: 12px }
.preview-unavailable p { margin-top: 4px; color: var(--muted) }
.preview-foot { margin-top: 0; flex-wrap: wrap }
.preview-foot > span { margin-right: auto; color: var(--muted); font-size: 13px }
.preview-foot :is(.primary, .secondary) { padding: 7px 12px }
.preview-foot .icon { width: 16px; height: 16px }
@media (max-width: 480px) {
  .preview-head { gap: 5px; padding-inline: 8px }
  .preview-head i { display: none }
}
@media (max-height: 500px) {
  .preview-head, .preview-foot { padding-block: 3px }
}
</style>
