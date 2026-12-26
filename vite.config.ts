import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

const mediaElements = new Set(['media-i18n', 'media-hotkey', 'audio-player', 'audio-skin', 'video-player', 'video-neutral-skin'])

export default defineConfig({
  plugins: [vue({ template: { compilerOptions: { isCustomElement: tag => mediaElements.has(tag) } } }), tailwindcss()],
  server: { proxy: { '/api': 'http://127.0.0.1:3000' } },
})
