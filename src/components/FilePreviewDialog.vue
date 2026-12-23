<script setup lang="ts">
import { defineAsyncComponent, onMounted, ref } from 'vue'
import { downloadUrl, fileSize, fileTypeIcon, previewType, previewUrl, type LocalEntry } from '../localFiles'
import Icon from './Icon.vue'

const props = defineProps<{ entry: LocalEntry, path: string }>()
const emit = defineEmits<{ close: [] }>()
const MediaPreview = defineAsyncComponent(() => import('./MediaFilePreview.vue'))
const PdfPreview = defineAsyncComponent(() => import('./PdfFilePreview.vue'))
const dialog = ref<HTMLDialogElement>()
const failed = ref(false)
const type = previewType(props.entry.name)
const url = previewUrl(props.path)

onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog ref="dialog" class="site-dialog file-preview" :class="{ unavailable: !type || failed, 'video-preview': type === 'video' && !failed }" aria-labelledby="file-preview-name" @cancel.self.prevent="emit('close')">
    <div class="dialog-head preview-head">
      <i class="fa-solid" :class="fileTypeIcon(entry.name)" aria-hidden="true"></i>
      <h2 id="file-preview-name" :title="entry.name">{{ entry.name }}</h2>
      <button type="button" class="icon-btn" aria-label="关闭预览" autofocus @click="emit('close')"><Icon name="close" /></button>
    </div>
    <div v-if="!type || failed" class="preview-unavailable" role="status">
      <strong>{{ failed ? '无法加载此文件的预览' : '此文件无法预览' }}</strong>
      <p>是否下载该文件？</p>
    </div>
    <div v-else class="preview-content">
      <img v-if="type === 'image'" :src="url" :alt="entry.name" @error="failed = true" />
      <PdfPreview v-else-if="type === 'pdf'" :url="url" @error="failed = true" />
      <MediaPreview v-else :url="url" :type="type" :name="entry.name" @error="failed = true" />
    </div>
    <div class="dialog-foot preview-foot">
      <span>{{ fileSize(entry.size) }}</span>
      <button v-if="!type || failed" type="button" class="secondary" @click="emit('close')">取消</button>
      <a class="primary" :href="downloadUrl(path)" download><Icon name="download" />下载文件</a>
    </div>
  </dialog>
</template>

<style scoped>
.site-dialog.file-preview { width: min(960px, calc(100% - 24px)); max-height: calc(100dvh - 32px); padding: 17px; overflow: hidden }
.site-dialog.file-preview[open] { display: grid; grid-template: auto minmax(0, 1fr) auto / minmax(0, 1fr); gap: 12px }
.site-dialog.file-preview.unavailable { width: min(440px, calc(100% - 24px)) }
.site-dialog.file-preview.video-preview { height: min(740px, calc(100dvh - 32px)) }
.preview-head i { color: var(--on-tint); font-size: 19px }
.preview-head h2 { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 17px }
.preview-content { display: grid; justify-items: center; align-items: center; min-height: 65px; max-height: min(72dvh, 760px); overflow: auto; padding: 10px; border: 1px solid var(--line); border-radius: 10px; background: var(--bg) }
.video-preview .preview-content { grid-template: minmax(0, 1fr) / minmax(0, 1fr); min-height: 0; max-height: none; overflow: hidden }
.preview-content img { max-width: 100%; max-height: 65dvh; object-fit: contain }
.preview-unavailable { padding: 12px 3px }
.preview-unavailable p { margin-top: 4px; color: var(--muted) }
.preview-foot { margin-top: 0 }
.preview-foot > span { margin-right: auto; color: var(--muted); font-size: 13px }
.preview-foot :is(.primary, .secondary) { padding: 7px 12px }
.preview-foot .icon { width: 16px; height: 16px }
@media (max-height: 500px) {
  .site-dialog.file-preview.video-preview { height: calc(100dvh - 12px); max-height: calc(100dvh - 12px); padding: 8px; gap: 6px }
  .video-preview .preview-content { padding: 4px }
}
</style>
