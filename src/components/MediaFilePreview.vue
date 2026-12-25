<script setup lang="ts">
import '@videojs/html/i18n'
import '@videojs/html/i18n/locales/zh-CN/register'
import '@videojs/html/audio/player'
import '@videojs/html/audio/skin'
import '@videojs/html/video/player'
import '@videojs/html/video/skin'
import focusStyles from './media-focus.css?inline'

defineProps<{ url: string, type: 'audio' | 'video', name: string }>()
defineEmits<{ error: [], ready: [] }>()

// Skin controls live in shadow DOM and cannot inherit the app's focus rules.
const vSkinFocus = {
  mounted(skin: HTMLElement) {
    const style = document.createElement('style')
    style.textContent = focusStyles
    skin.shadowRoot?.append(style)
  },
}
</script>

<template>
  <media-i18n lang="zh-CN">
    <audio-player v-if="type === 'audio'" :aria-label="name">
      <audio-skin v-skin-focus>
        <audio :src="url" preload="metadata" @loadedmetadata="$emit('ready')" @error="$emit('error')" />
      </audio-skin>
    </audio-player>
    <video-player v-else :aria-label="name">
      <video-skin v-skin-focus>
        <video :src="url" playsinline preload="metadata" @loadedmetadata="$emit('ready')" @error="$emit('error')" />
      </video-skin>
    </video-player>
  </media-i18n>
</template>

<style scoped>
media-i18n { display: block; width: 100%; min-height: 0 }
media-i18n:has(video-player), video-player, video-skin, video { display: block; width: 100%; height: 100%; object-fit: contain }
audio-player { display: block; width: min(100%, 560px); margin: auto }
</style>
