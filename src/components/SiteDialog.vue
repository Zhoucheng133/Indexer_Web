<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { api, errorMessage, iconUrl, type Site } from '../api'
import Dropdown from './Dropdown.vue'
import Icon from './Icon.vue'

const props = defineProps<{ mode: 'add' | 'edit' | 'delete', site?: Site, categories: string[] }>()
const emit = defineEmits<{ close: [], saved: [Site], deleted: [number] }>()
const dialog = ref<HTMLDialogElement>()
const draft = reactive({ name: props.site?.name ?? '', url: props.site?.url ?? '', category: props.site?.category ?? '' })
const categories = computed(() => props.categories.map(value => ({ label: value, value })))
const error = ref('')
const busy = ref(false)
const file = ref<File>()
const preview = ref('')
const removed = ref(false)
const currentIcon = computed(() => preview.value || (!removed.value && props.site ? iconUrl(props.site) : ''))
onMounted(() => dialog.value?.showModal())
watch(file, (next, _, onCleanup) => {
  preview.value = ''
  if (!next) return
  const reader = new FileReader()
  reader.onload = () => { preview.value = reader.result as string }
  onCleanup(() => { reader.onload = null; reader.abort() })
  const image = /\.svg$/i.test(next.name) ? next.slice(0, next.size, 'image/svg+xml') : next
  reader.readAsDataURL(image)
})
function dismiss() { if (!busy.value) emit('close') }
function selectIcon(next?: File) {
  file.value = next
  removed.value = !next
}
function picked(event: Event) {
  const input = event.target as HTMLInputElement
  const next = input.files?.[0]
  input.value = ''
  if (!next) return
  if (next.size > 2 * 1024 * 1024) { error.value = '图标文件请控制在 2 MB 以内'; return }
  error.value = ''
  selectIcon(next)
}
async function save() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    if (props.mode === 'delete' && props.site) {
      await api.delete('/sites/' + props.site.id)
      emit('deleted', props.site.id)
    } else {
      const body = new FormData()
      body.set('name', draft.name.trim())
      body.set('url', draft.url.trim())
      body.set('category', draft.category.trim())
      if (file.value) body.set('icon', file.value)
      if (removed.value) body.set('removeIcon', 'true')
      const response = props.mode === 'edit' && props.site
        ? await api.put<Site>('/sites/' + props.site.id, body)
        : await api.post<Site>('/sites', body)
      emit('saved', response.data)
    }
  } catch (e) { error.value = errorMessage(e) }
  finally { busy.value = false }
}
</script>
<template>
  <dialog ref="dialog" class="site-dialog" aria-labelledby="modal-title" @cancel.self.prevent="dismiss">
    <div class="dialog-head"><h2 id="modal-title">{{ mode === 'add' ? '添加网站' : mode === 'edit' ? '编辑网站' : '删除网站' }}</h2><button class="icon-btn" aria-label="关闭" @click="dismiss"><Icon name="close" /></button></div>
    <form @submit.prevent="save">
      <p v-if="mode === 'delete'" class="delete-message">确定从收藏中删除「{{ site?.name }}」吗？</p>
      <template v-else>
        <label for="site-name">网站名称</label><input id="site-name" v-model="draft.name" maxlength="100" required placeholder="例如：个人博客" />
        <label for="site-url">网址</label><input id="site-url" v-model="draft.url" type="url" maxlength="2048" required placeholder="https://example.com" />
        <label for="site-category">分类 <small>选填</small></label>
        <Dropdown id="site-category" v-model="draft.category" editable label="分类" :options="categories" :maxlength="40" placeholder="选择或输入分类" />
        <label for="site-icon">网站图标 <small>选填</small></label>
        <div class="icon-editor">
          <span class="site-mark tone-2"><img v-if="currentIcon" :src="currentIcon" alt="图标预览" /><template v-else>{{ [...draft.name.trim()][0]?.toUpperCase() || '·' }}</template></span>
          <label class="file-picker"><Icon name="upload" />{{ currentIcon ? '更换图标' : '上传图标' }}
            <input id="site-icon" type="file" accept=".svg,image/svg+xml,image/png,image/jpeg,image/gif,image/webp" aria-describedby="icon-hint" @change="picked" />
          </label>
          <button v-if="currentIcon" type="button" class="icon-btn" title="移除图标" aria-label="移除图标" @click="selectIcon()"><Icon name="trash" /></button>
        </div>
        <small id="icon-hint" class="icon-hint">SVG、PNG、JPEG、GIF 或 WebP，最大 2 MB</small>
      </template>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <div class="dialog-foot"><button type="button" class="secondary" :disabled="busy" @click="dismiss">取消</button><button :class="mode === 'delete' ? 'danger' : 'primary'" :disabled="busy">{{ busy ? '处理中…' : mode === 'delete' ? '确认删除' : '保存网站' }}</button></div>
    </form>
  </dialog>
</template>
