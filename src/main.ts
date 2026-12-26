import { watch } from 'vue'
import { i18n, locale, t } from './i18n'
import { createApp } from 'vue'
import './style.css'
import App from './App.vue'
import '@fortawesome/fontawesome-free/css/all.min.css'

watch(locale, (value, previous) => {
  document.documentElement.lang = value
  document.title = 'Indexer · ' + t('dashboard')
  if (previous) {
    try { localStorage.setItem('indexer-locale', value) } catch { /* Storage is optional. */ }
  }
}, { immediate: true })

createApp(App).use(i18n).mount('#app')
