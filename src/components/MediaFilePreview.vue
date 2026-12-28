<script setup lang="ts">
import { locale } from '../i18n'
import { nextTick, ref } from 'vue'
import '@videojs/html/i18n'
import '@videojs/html/i18n/locales/zh-CN/register'
import '@videojs/html/i18n/locales/zh-TW/register'
import '@videojs/html/audio/player'
import '@videojs/html/audio/skin'
import '@videojs/html/video/player'
import '@videojs/html/video/neutral-skin'
import skinStyles from './media-skin.css?inline'

defineProps<{ url: string, type: 'audio' | 'video', name: string }>()
const emit = defineEmits<{ error: [], ready: [] }>()
const mediaSkin = ref<HTMLElement>()

async function mediaReady() {
  emit('ready')
  // Wait for the dialog to reveal the player, and respect focus moved during loading.
  await nextTick()
  const skin = mediaSkin.value
  if (skin && document.activeElement?.contains(skin)) {
    skin.shadowRoot?.querySelector<HTMLElement>('media-container')?.focus({ preventScroll: true })
  }
}

// Video.js renders the controls and their styles inside the skin's shadow root.
const vSkin = {
  mounted(skin: HTMLElement) {
    const root = skin.shadowRoot
    if (!root) return
    const style = document.createElement('style')
    style.textContent = skinStyles
    root.append(style)

    // Pointer seeking focuses the thumb, whose arrow keys step by one second.
    // Leave keyboard navigation alone so Tab can still select it for fine seeking.
    const player = root.querySelector<HTMLElement>('media-container')
    player?.addEventListener('pointerup', event => {
      if (event.button === 0 && event.target instanceof Element && event.target.closest('media-time-slider, media-time')) {
        player.focus({ preventScroll: true })
      }
    }, { capture: true }) // Video.js stops pointerup propagation on the slider.

    const controls = root.querySelector('.video-skin media-controls')
    if (!controls) return
    const syncVisibility = () => controls.setAttribute('visibility', root.fullscreenElement ? 'auto' : 'always')
    syncVisibility()
    root.addEventListener('fullscreenchange', syncVisibility)
  },
}
</script>

<template>
  <media-i18n :lang="locale">
    <audio-player v-if="type === 'audio'" :aria-label="name">
      <audio-skin ref="mediaSkin" v-skin>
        <audio :src="url" preload="metadata" @loadedmetadata="mediaReady" @error="$emit('error')" />
        <media-hotkey keys="Enter" action="togglePaused" />
      </audio-skin>
    </audio-player>
    <video-player v-else :aria-label="name">
      <video-neutral-skin ref="mediaSkin" v-skin>
        <video :src="url" playsinline preload="metadata" @loadedmetadata="mediaReady" @error="$emit('error')" />
        <media-hotkey keys="Enter" action="togglePaused" />
      </video-neutral-skin>
    </video-player>
  </media-i18n>
</template>

<style scoped>
media-i18n { display: block; width: 100%; min-height: 0 }
media-i18n:has(video-player), video-player, video-neutral-skin, video { display: block; width: 100%; height: 100%; object-fit: contain }
audio-player { display: block; width: min(100%, 560px); margin: auto }
</style>
