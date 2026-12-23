<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { vAutoAnimate } from '@formkit/auto-animate/vue'
import { api, errorMessage, iconUrl, type Site } from '../api'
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
const categories = computed(() => [...new Set(sites.value.map(site => site.category))].sort((a,b) => a.localeCompare(b, 'zh-CN')))
const filtered = computed(() => {
  const term = query.value.trim().toLowerCase()
  return sites.value.filter(site => (category.value === null || site.category === category.value)
    && [site.name, site.url, site.category].some(value => value.toLowerCase().includes(term)))
})
const date = new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' }).format(new Date())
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
  else sites.value.unshift(site)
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
        <p class="date">{{ date }}</p><h1>我的导航台<span>.</span></h1>
        <label class="search"><Icon name="search" /><input ref="search" v-model="query" type="search" aria-label="搜索网站" placeholder="搜索名称、网址或分类" /><kbd>/</kbd></label>
      </div></section>
      <MetricsPanel />
    </div>
    <LocalFiles />
    <section class="collection">
      <div class="collection-head"><h2><Icon name="stack" />网站收藏 <span v-if="!loading && !error" class="count">{{ sites.length }}</span></h2>
        <button class="primary" @click="editor = {mode: 'add'}"><Icon name="plus" />添加网站</button></div>
      <div v-if="sites.length" class="filters" aria-label="按分类筛选">
        <button :class="{selected: category === null}" :aria-pressed="category === null" @click="category = null">全部</button>
        <button v-for="item in categories" :key="item" :class="{selected: category === item}" :aria-pressed="category === item" @click="category = item">{{ item || '未分类' }}</button>
      </div>
      <div v-if="loading || error" class="empty" role="status"><p>{{ loading ? '正在读取收藏…' : error }}</p><button v-if="error" class="secondary" @click="load">重试</button></div>
      <div v-else-if="!filtered.length" class="empty">
        <div class="empty-symbol"><Icon :name="sites.length ? 'search' : 'folder'" /></div>
        <h3>{{ sites.length ? '没有找到匹配的网站' : '还没有收藏网站' }}</h3>
        <p>{{ sites.length ? '试试其他关键词或分类。' : '添加第一个网站，开始整理你的导航台。' }}</p>
        <button v-if="sites.length" class="secondary" @click="resetFilter">清除筛选</button>
      </div>
      <div v-auto-animate="{ duration: 210 }" class="site-grid">
        <article v-for="site in filtered" :key="site.id" class="site-card">
          <a class="site-link" :href="site.url" target="_blank" rel="noopener noreferrer">
            <div class="site-top"><span class="site-mark" :class="'tone-' + site.id % 4"><img v-if="site.icon" :src="iconUrl(site)" alt="" /><template v-else>{{ [...site.name][0]?.toUpperCase() }}</template></span><Icon name="external" /></div>
            <h3 :title="site.name">{{ site.name }}</h3><span class="host" :title="site.url">{{ hostname(site.url) }}</span>
          </a>
          <div class="site-foot"><span class="category-label"><Icon name="folder" /><span :title="site.category">{{ site.category || '未分类' }}</span></span>
            <button class="icon-btn" :aria-label="'编辑 ' + site.name" title="编辑网站" @click="editor = {mode: 'edit', site}"><Icon name="edit" /></button>
            <button class="icon-btn" :aria-label="'删除 ' + site.name" title="删除网站" @click="editor = {mode: 'delete', site}"><Icon name="trash" /></button>
          </div>
        </article>
      </div>
    </section>
  </main>
  <Transition name="modal">
    <SiteDialog v-if="editor" :mode="editor.mode" :site="editor.site" :categories="categories.filter(Boolean)" @close="editor = null" @saved="saved" @deleted="deleted" />
  </Transition>
</template>
