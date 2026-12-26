<script setup lang="ts">
import { t } from '../i18n'
import { computed, onMounted, ref } from 'vue'
import { api, errorMessage } from '../api'
import { filePath, type FileAction } from '../localFiles'
import Icon from './Icon.vue'

const props = defineProps<{ action: FileAction, parent: string }>()
const emit = defineEmits<{ close: [], saved: [message: string] }>()
const dialog = ref<HTMLDialogElement>()
const name = ref(props.action.kind === 'rename' ? props.action.entry.name : '')
const busy = ref(false)
const error = ref('')
const title = computed(() => ({ mkdir: t('mkdir'), rename: t('rename'), delete: t('deleteItems') })[props.action.kind])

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
      emit('saved', t('created'))
    } else if (action.kind === 'rename') {
      await api.patch('/files', { name: name.value }, { params: { path: filePath(parent, action.entry.name) } })
      emit('saved', t('renamed'))
    } else if (action.entries.length === 1 && action.entries[0]) {
      await api.delete('/files', {
        params: { path: filePath(parent, action.entries[0].name) },
        timeout: 0,
      })
      emit('saved', t('deleted', 1))
    } else {
      await api.delete('/files/selection', {
        params: { path: parent || '.' },
        data: { names: action.entries.map(entry => entry.name) },
        timeout: 0,
      })
      emit('saved', t('deleted', action.entries.length))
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
      <button type="button" class="icon-btn" :aria-label="t('close')" @click="dismiss"><Icon name="close" /></button>
    </div>
    <form @submit.prevent="submit">
      <template v-if="action.kind === 'delete'">
        <p v-if="action.entries.length === 1" class="delete-message">
          {{ t(action.entries[0]?.directory ? 'removeFolder' : 'removeFile', { name: action.entries[0]?.name }) }}
        </p>
        <template v-else>
          <p class="delete-message">{{ t('removeMany', action.entries.length) }}</p>
          <ul class="delete-list">
            <li v-for="entry in action.entries" :key="entry.name" :title="entry.name">{{ entry.name }}</li>
          </ul>
        </template>
      </template>
      <template v-else>
        <label for="local-file-name">{{ t('name') }}</label>
        <input id="local-file-name" v-model="name" required :disabled="busy" autofocus />
      </template>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <div class="dialog-foot">
        <button type="button" class="secondary" :disabled="busy" @click="dismiss">{{ t('cancel') }}</button>
        <button :class="action.kind === 'delete' ? 'danger' : 'primary'" :disabled="busy">
          {{ busy ? t('busy') : action.kind === 'delete' ? t('confirmDelete') : action.kind === 'rename' ? t('saveName') : t('create') }}
        </button>
      </div>
    </form>
  </dialog>
</template>

<style scoped>
.delete-list { margin-top: 10px; padding: 8px 12px; max-height: 160px; overflow: auto; border: 1px solid var(--line); border-radius: 8px; background: var(--soft); }
.delete-list li { padding-block: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
