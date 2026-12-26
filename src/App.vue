<script setup lang="ts">
import Dropdown from './components/Dropdown.vue'
import { languages, locale, t } from './i18n'
import { onMounted, onUnmounted, ref } from 'vue'
import axios from 'axios'
import { api, errorMessage, type AuthPage } from './api'
import AuthForm from './components/AuthForm.vue'
import Dashboard from './components/Dashboard.vue'
import Icon from './components/Icon.vue'
import ThemeSelect from './components/ThemeSelect.vue'

type Page = AuthPage | 'home' | 'loading' | 'error'
const page = ref<Page>('loading')
const username = ref('')
const error = ref('')
const loggingOut = ref(false)
function enter(next: AuthPage | 'home', name = '') {
  page.value = next
  username.value = name
  error.value = ''
  const path = next === 'home' ? '/' : '/' + next
  if (location.pathname !== path) history.replaceState(null, '', path)
}
async function initialize() {
  page.value = 'loading'
  try {
    const { data } = await api.get('/auth/status')
    enter(data.username ? 'home' : data.registered ? 'login' : 'register', data.username)
  } catch (e) {
    error.value = errorMessage(e)
    page.value = 'error'
  }
}
async function logout() {
  loggingOut.value = true
  try { await api.post('/auth/logout'); enter('login') }
  catch (e) { if (page.value === 'home') error.value = errorMessage(e) }
  finally { loggingOut.value = false }
}
const interceptor = api.interceptors.response.use(undefined, (e) => {
  if (axios.isAxiosError(e) && e.response?.status === 401 && page.value === 'home') enter('login')
  return Promise.reject(e)
})
onMounted(initialize)
onUnmounted(() => api.interceptors.response.eject(interceptor))
</script>
<template>
  <header class="topbar"><div class="topbar-inner">
    <div class="brand"><span class="brand-icon"><Icon name="layers" /></span>Indexer<span class="brand-dot">.</span></div>
    <div class="header-actions"><Dropdown v-model="locale" :label="t('language')" :options="languages" /><ThemeSelect /><template v-if="page === 'home'">
      <span class="account-name">{{ username }}</span><button class="icon-btn" :title="t('logout')" :aria-label="t('logout')" :disabled="loggingOut" @click="logout"><Icon name="logout" /></button>
    </template></div>
  </div></header>
  <p v-if="error && page === 'home'" class="error global-error" role="alert">{{ error }}</p>
  <AuthForm v-if="page === 'login' || page === 'register'" :page="page" @registered="enter('login')" @success="name => enter('home', name)" />
  <Dashboard v-else-if="page === 'home'" />
  <main v-else class="loading" role="status">{{ page === 'loading' ? t('opening') : error }} <button v-if="page === 'error'" class="secondary" @click="initialize">{{ t('reconnect') }}</button></main>
</template>
