import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [vue({ template: { compilerOptions: { isCustomElement: tag => tag.startsWith('media-') } } }), tailwindcss()],
  server: { proxy: { '/api': 'http://127.0.0.1:3000' } },
})
