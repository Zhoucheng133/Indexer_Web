<script setup lang="ts">
import { categories, type Category } from '../localFiles'
import Dropdown from './Dropdown.vue'
import Icon from './Icon.vue'

const options = Object.entries(categories).map(([value, label]) => ({ value, label }))
const query = defineModel<string>('query', { required: true })
const category = defineModel<Category>('category', { required: true })
const showHidden = defineModel<boolean>('showHidden', { required: true })
const grid = defineModel<boolean>('grid', { required: true })
</script>

<template>
  <div class="file-filters" @contextmenu.stop>
    <label class="file-search">
      <Icon name="search" />
      <input v-model="query" type="search" aria-label="搜索当前目录" placeholder="搜索当前目录" autocomplete="off" />
    </label>
    <Dropdown v-model="category" label="文件类型" :options="options" />
    <button type="button" class="icon-btn" :aria-pressed="showHidden" aria-label="显示隐藏文件"
      :title="showHidden ? '隐藏点号开头的项目' : '显示隐藏文件'" @click="showHidden = !showHidden">
      <Icon :name="showHidden ? 'eye' : 'hidden'" />
    </button>
    <div class="views" role="group" aria-label="显示方式">
      <button type="button" class="icon-btn" aria-label="列表视图" title="列表视图" :aria-pressed="!grid" @click="grid = false"><Icon name="list" /></button>
      <button type="button" class="icon-btn" aria-label="网格视图" title="网格视图" :aria-pressed="grid" @click="grid = true"><Icon name="grid" /></button>
    </div>
  </div>
</template>

<style scoped>
.file-filters, .views { display: flex; align-items: center }
.file-filters { gap: 6px; min-width: 0 }
.file-search { position: relative; flex: 1; min-width: 0; max-width: 240px }
.file-search .icon { position: absolute; left: 9px; top: 8px; width: 16px; height: 16px; color: var(--muted) }
.file-filters :deep(.dropdown-trigger) { width: 104px; height: 33px; padding: 0 9px; justify-content: space-between }
.file-filters :deep(.dropdown-list) { max-height: min(340px, 40dvh) }
.file-search input { height: 33px; font-size: 13px; border: 1px solid var(--line); border-radius: 8px; background: var(--bg); padding: 0 6px }
.file-search input { padding-left: 30px; min-width: 0 }
.views { border-radius: 8px; padding: 2px; background: var(--soft) }
.views button { width: 30px; height: 29px }
.views button[aria-pressed=true] { background: var(--panel); color: var(--on-tint); box-shadow: 0 1px 3px #0002 }
@media (max-width: 820px) {
  .file-filters { flex-basis: 100%; gap: 4px }
  .file-search { max-width: none }
}
@media (max-width: 390px) {
  .file-search .icon { display: none }
  .file-filters :deep(.dropdown-trigger) { width: 84px }
  .file-search input, .file-filters :deep(.dropdown-trigger) { font-size: 12px; padding-inline: 4px }
}
</style>
