<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { api, errorMessage } from '../api'
import { filePath, type FileAction } from '../localFiles'
import Icon from './Icon.vue'

const props = defineProps<{ action: FileAction, parent: string }>()
const emit = defineEmits<{ close: [], saved: [message: string] }>()
const dialog = ref<HTMLDialogElement>()
const name = ref(props.action.kind === 'rename' ? props.action.entry.name : '')
const busy = ref(false)
const error = ref('')
const title = { mkdir: '新建文件夹', rename: '重命名', delete: '删除项目' }[props.action.kind]

onMounted(() => dialog.value?.showModal())

function dismiss() {
  if (!busy.value) emit('close')
}

async function submit() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    const { action, parent } = props
    if (action.kind === 'mkdir') {
      await api.post('/files/directories', { name: name.value }, { params: { path: parent || '.' } })
      emit('saved', '文件夹已创建')
    } else if (action.kind === 'rename') {
      await api.patch('/files', { name: name.value }, { params: { path: filePath(parent, action.entry.name) } })
      emit('saved', '已重命名')
    } else if (action.entries.length === 1 && action.entries[0]) {
      await api.delete('/files', {
        params: { path: filePath(parent, action.entries[0].name) },
        timeout: 0,
      })
      emit('saved', '已删除 1 项')
    } else {
      await api.delete('/files/selection', {
        params: { path: parent || '.' },
        data: { names: action.entries.map(entry => entry.name) },
        timeout: 0,
      })
      emit('saved', `已删除 ${action.entries.length} 项`)
    }
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <dialog ref="dialog" class="site-dialog" aria-labelledby="file-action-title" @cancel.self.prevent="dismiss">
    <div class="dialog-head">
      <h2 id="file-action-title">{{ title }}</h2>
      <button type="button" class="icon-btn" aria-label="关闭" @click="dismiss"><Icon name="close" /></button>
    </div>
    <form @submit.prevent="submit">
      <template v-if="action.kind === 'delete'">
        <p v-if="action.entries.length === 1" class="delete-message">
          确定删除「{{ action.entries[0]?.name }}」{{ action.entries[0]?.directory ? '及其所有内容' : '' }}吗？此操作无法撤销。
        </p>
        <template v-else>
          <p class="delete-message">确定删除以下 {{ action.entries.length }} 项吗？文件夹内的内容也会删除。此操作无法撤销。</p>
          <ul class="delete-list">
            <li v-for="entry in action.entries" :key="entry.name" :title="entry.name">{{ entry.name }}</li>
          </ul>
        </template>
      </template>
      <template v-else>
        <label for="local-file-name">名称</label>
        <input id="local-file-name" v-model="name" required :disabled="busy" autofocus />
      </template>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <div class="dialog-foot">
        <button type="button" class="secondary" :disabled="busy" @click="dismiss">取消</button>
        <button :class="action.kind === 'delete' ? 'danger' : 'primary'" :disabled="busy">
          {{ busy ? '处理中…' : action.kind === 'delete' ? '确认删除' : action.kind === 'rename' ? '保存名称' : '创建' }}
        </button>
      </div>
    </form>
  </dialog>
</template>

<style scoped>
.delete-list { margin-top: 10px; padding: 8px 12px; max-height: 160px; overflow: auto; border: 1px solid var(--line); border-radius: 8px; background: var(--soft); }
.delete-list li { padding-block: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
