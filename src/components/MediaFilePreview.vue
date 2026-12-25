<script setup lang="ts">
import 'media-chrome'

defineProps<{ url: string, type: 'audio' | 'video', name: string }>()
defineEmits<{ error: [], ready: [] }>()
</script>

<template>
  <media-controller :audio="type === 'audio'" :class="'preview-' + type" :aria-label="name">
    <video v-if="type === 'video'" slot="media" :src="url" playsinline preload="metadata" @loadedmetadata="$emit('ready')" @error="$emit('error')" />
    <audio v-else slot="media" :src="url" preload="metadata" @loadedmetadata="$emit('ready')" @error="$emit('error')" />
    <media-loading-indicator slot="centered-chrome"></media-loading-indicator>
    <media-control-bar noautohide>
      <media-play-button></media-play-button>
      <media-time-range></media-time-range>
      <media-time-display showduration></media-time-display>
      <media-mute-button></media-mute-button>
      <media-volume-range></media-volume-range>
      <media-fullscreen-button v-if="type === 'video'"></media-fullscreen-button>
    </media-control-bar>
  </media-controller>
</template>

<style scoped>
media-controller { display: block; width: 100%; --media-primary-color: #fff; --media-secondary-color: #232b29; --media-accent-color: #f49669; --media-focus-box-shadow: none; border-radius: 9px; overflow: clip }
media-control-bar > :focus-visible { box-shadow: none }
.preview-audio { max-width: 560px }
.preview-video { display: grid; grid-template: minmax(0, 1fr) auto / minmax(0, 1fr); height: 100%; min-height: 0 }
.preview-video::part(vertical-layer) { display: contents }
.preview-video media-control-bar { z-index: 1; background: var(--media-secondary-color) }
video { display: block; width: 100%; height: 100%; object-fit: contain; background: #101614 }
media-time-range { flex: 1; min-width: 30px }
@media (max-width: 480px) { media-volume-range { display: none } }
</style>
