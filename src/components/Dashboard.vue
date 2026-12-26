<script setup lang="ts">
import { locale, t } from '../i18n'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { vAutoAnimate } from '@formkit/auto-animate/vue'
import { api, errorMessage, iconUrl, type Site } from '../api'
import { useSiteOrder } from '../siteOrder'
import ArchiveArt from './ArchiveArt.vue'
import MetricsPanel from './MetricsPanel.vue'
import SiteDialog from './SiteDialog.vue'
import Icon from './Icon.vue'
import LocalFiles from './LocalFiles.vue'

const sites = ref<Site[]>([])
const query = ref('')
const category = ref<string | null>(null)
const loading = ref(true)
const error = ref('')
const search = ref<HTMLInputElement>()
const editor = ref<{ mode: 'add' | 'edit' | 'delete', site?: Site } | null>(null)
const categories = computed(() => [...new Set(sites.value.map(site => site.category))].sort((a,b) => a.localeCompare(b, locale.value)))
const filtered = computed(() => {
  const term = query.value.trim().toLowerCase()
  return sites.value.filter(site => (category.value === null || site.category === category.value)
    && [site.name, site.url, site.category].some(value => value.toLowerCase().includes(term)))
})
const { dragging, target, saving, orderError, start, over, drop, cancel, touchStart, touchMove, step } = useSiteOrder(sites, filtered)
const date = computed(() => new Intl.DateTimeFormat(locale.value, { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' }).format(new Date()))
async function load() {
  loading.value = true
  error.value = ''
  try { sites.value = (await api.get<Site[]>('/sites')).data }
  catch (e) { error.value = errorMessage(e) }
  finally { loading.value = false }
}
function resetFilter() { query.value = ''; category.value = null }
function saved(site: Site) {
  const index = sites.value.findIndex(item => item.id === site.id)
  if (index >= 0) sites.value.splice(index, 1, site)
  else sites.value.push(site)
  resetFilter()
  editor.value = null
}
function deleted(id: number) {
  sites.value = sites.value.filter(site => site.id !== id)
  if (category.value !== null && !categories.value.includes(category.value)) category.value = null
  editor.value = null
}
function shortcut(e: KeyboardEvent) {
  if (e.key === '/' && !document.querySelector('dialog[open]') && !(e.target instanceof HTMLInputElement) && !e.metaKey && !e.ctrlKey && !e.altKey) {
    e.preventDefault()
    search.value?.focus()
  }
}
function hostname(url: string) {
  try { return new URL(url).host } catch { return url }
}
onMounted(() => { load(); window.addEventListener('keydown', shortcut) })
onUnmounted(() => window.removeEventListener('keydown', shortcut))
</script>
<template>
  <main class="dashboard">
    <div class="overview">
      <section class="hero"><ArchiveArt /><div class="hero-content">
        <p class="date">{{ date }}</p><h1>{{ t('home') }}<span>.</span></h1>
        <label class="search"><Icon name="search" /><input ref="search" v-model="query" type="search" :aria-label="t('searchSites')" :placeholder="t('searchHint')" /><kbd>/</kbd></label>
      </div></section>
      <MetricsPanel />
    </div>
    <LocalFiles />
    <section class="collection">
      <div class="collection-head"><h2><Icon name="stack" />{{ t('bookmarks') }} <span v-if="!loading && !error" class="count">{{ sites.length }}</span></h2>
        <button class="primary" :disabled="saving" @click="editor = {mode: 'add'}"><Icon name="plus" />{{ t('addSite') }}</button></div>
      <div v-if="sites.length" class="filters" :aria-label="t('filter')">
        <button :class="{selected: category === null}" :aria-pressed="category === null" @click="category = null">{{ t('all') }}</button>
        <button v-for="item in categories" :key="item" :class="{selected: category === item}" :aria-pressed="category === item" @click="category = item">{{ item || t('uncategorized') }}</button>
      </div>
      <div v-if="loading || error" class="empty" role="status"><p>{{ loading ? t('loadingSites') : error }}</p><button v-if="error" class="secondary" @click="load">{{ t('retry') }}</button></div>
      <div v-else-if="!filtered.length" class="empty">
        <div class="empty-symbol"><Icon :name="sites.length ? 'search' : 'folder'" /></div>
        <h3>{{ sites.length ? t('noMatch') : t('noSites') }}</h3>
        <p>{{ sites.length ? t('tryAgain') : t('addFirst') }}</p>
        <button v-if="sites.length" class="secondary" @click="resetFilter">{{ t('clear') }}</button>
      </div>
      <p v-if="orderError" class="error" role="alert">{{ orderError }}</p>
      <div v-auto-animate="{ duration: 210 }" class="site-grid">
        <article v-for="site in filtered" :key="site.id" class="site-card" :data-site-id="site.id"
          :draggable="filtered.length > 1 && !saving" :class="{ dragging: dragging === site.id, 'drop-target': target === site.id && dragging !== site.id }"
          @dragstart="start($event, site.id)" @dragover="over($event, site.id)" @drop.prevent="drop(site.id)" @dragend="cancel"
          @dragleave="!($event.currentTarget as HTMLElement).contains($event.relatedTarget as Node | null) && (target = undefined)">
          <a draggable="false" class="site-link" :href="site.url" target="_blank" rel="noopener noreferrer">
            <div class="site-top"><span class="site-mark" :class="'tone-' + site.id % 4"><img draggable="false" v-if="site.icon" :src="iconUrl(site)" alt="" /><template v-else>{{ [...site.name][0]?.toUpperCase() }}</template></span><Icon name="external" /></div>
            <h3 :title="site.name">{{ site.name }}</h3><span class="host" :title="site.url">{{ hostname(site.url) }}</span>
          </a>
          <div class="site-foot"><span class="category-label"><Icon name="folder" /><span :title="site.category">{{ site.category || t('uncategorized') }}</span></span>
            <button v-if="filtered.length > 1" class="icon-btn site-grip" :title="t('reorder')" :aria-label="t('reorder') + ' ' + site.name"
              :aria-disabled="saving" @keydown.left.prevent="step(site.id, -1)" @keydown.right.prevent="step(site.id, 1)"
              @pointerdown="touchStart($event, site.id)" @pointermove="touchMove"
              @pointerup="$event.pointerType !== 'mouse' && $event.isPrimary && drop(target)" @pointercancel="cancel"><Icon name="grip" /></button>
            <button class="icon-btn" :aria-label="t('editNamed', { name: site.name })" :title="t('editSite')" :disabled="saving" @click="editor = {mode: 'edit', site}"><Icon name="edit" /></button>
            <button class="icon-btn" :aria-label="t('deleteNamed', { name: site.name })" :title="t('deleteSite')" :disabled="saving" @click="editor = {mode: 'delete', site}"><Icon name="trash" /></button>
          </div>
        </article>
      </div>
    </section>
  </main>
  <Transition name="modal">
    <SiteDialog v-if="editor" :mode="editor.mode" :site="editor.site" :categories="categories.filter(Boolean)" @close="editor = null" @saved="saved" @deleted="deleted" />
  </Transition>
</template>
