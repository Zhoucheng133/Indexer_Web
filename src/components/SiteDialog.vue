<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { api, errorMessage, type Site } from '../api'
import Icon from './Icon.vue'
const props = defineProps<{ mode: 'add' | 'edit' | 'delete', site?: Site, categories: string[] }>()
const emit = defineEmits<{ close: [], saved: [Site], deleted: [number] }>()
const dialog = ref<HTMLDialogElement>()
const draft = reactive<Site>({ id: 0, name: '', url: '', description: '', category: '', ...props.site })
const error = ref('')
const busy = ref(false)
onMounted(() => dialog.value?.showModal())
function dismiss() { if (!busy.value) emit('close') }
async function save() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    if (props.mode === 'delete') {
      await api.delete('/sites/' + draft.id)
      emit('deleted', draft.id)
    } else {
      const site = { ...draft, url: draft.url.trim(), name: draft.name.trim(), category: draft.category.trim(), description: draft.description.trim() }
      if (props.mode === 'add') {
        const { data } = await api.post<Site>('/sites', site)
        emit('saved', data)
      } else {
        await api.put('/sites/' + draft.id, site)
        emit('saved', site)
      }
    }
  } catch (e) { error.value = errorMessage(e) }
  finally { busy.value = false }
}
</script>
<template>
  <dialog ref="dialog" class="site-dialog" aria-labelledby="modal-title" @cancel.prevent="dismiss">
    <div class="dialog-head"><h2 id="modal-title">{{ mode === 'add' ? '添加网站' : mode === 'edit' ? '编辑网站' : '删除网站' }}</h2><button class="icon-btn" aria-label="关闭" @click="dismiss"><Icon name="close" /></button></div>
    <form @submit.prevent="save">
      <p v-if="mode === 'delete'" class="delete-message">确定从收藏中删除「{{ site?.name }}」吗？</p>
      <template v-else>
        <label for="site-name">网站名称</label><input id="site-name" v-model="draft.name" maxlength="100" required placeholder="例如：个人博客" />
        <label for="site-url">网址</label><input id="site-url" v-model="draft.url" type="url" maxlength="2048" required placeholder="https://example.com" />
        <label for="site-category">分类 <small>选填</small></label><input id="site-category" v-model="draft.category" list="categories" maxlength="40" placeholder="选择或输入分类" />
        <datalist id="categories"><option v-for="category in categories" :key="category" :value="category" /></datalist>
        <label for="site-desc">简介 <small>选填</small></label><textarea id="site-desc" v-model="draft.description" maxlength="500" rows="2" placeholder="记录这个网站的用途" />
      </template>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <div class="dialog-foot"><button type="button" class="secondary" :disabled="busy" @click="dismiss">取消</button><button :class="mode === 'delete' ? 'danger' : 'primary'" :disabled="busy">{{ busy ? '处理中…' : mode === 'delete' ? '确认删除' : '保存网站' }}</button></div>
    </form>
  </dialog>
</template>
