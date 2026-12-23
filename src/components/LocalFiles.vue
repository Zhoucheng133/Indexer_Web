<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { api, errorMessage } from '../api'
import { downloadUrl, droppedEntries, filePath, fileSize, selectedDirectory, uploadForm, type FileAction, type LocalEntry, type UploadEntry } from '../localFiles'
import FileActionDialog from './FileActionDialog.vue'
import Icon from './Icon.vue'

const directory = ref('')
const entries = ref<LocalEntry[]>([])
const loading = ref(true)
const listError = ref('')
const uploadError = ref('')
const notice = ref('')
const action = ref<FileAction | null>(null)
const fileInput = ref<HTMLInputElement>()
const directoryInput = ref<HTMLInputElement>()
const dragging = ref(false)
const upload = ref<{ directory: string, percent: number | null, label: string } | null>(null)
let dragDepth = 0
let listing: AbortController | undefined
let transferring: AbortController | undefined

const breadcrumbs = computed(() => {
  const parts = directory.value ? directory.value.split('/') : []
  return [{ name: 'data', path: '' }, ...parts.map((name, i) => ({ name, path: parts.slice(0, i + 1).join('/') }))]
})
const parent = computed(() => breadcrumbs.value.at(-2)?.path ?? '')
const dateFormat = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' })

async function load(path = directory.value) {
  listing?.abort()
  const request = new AbortController()
  listing = request
  directory.value = path
  loading.value = true
  listError.value = ''
  try {
    const response = await api.get<LocalEntry[]>('/files', { params: { path: path || '.' }, signal: request.signal })
    if (!request.signal.aborted) entries.value = response.data
  } catch (e) {
    if (!request.signal.aborted) listError.value = errorMessage(e)
  } finally {
    if (!request.signal.aborted) loading.value = false
  }
}

function browse(path: string) {
  if (path === directory.value) return
  notice.value = ''
  uploadError.value = ''
  void load(path)
}

function saved(message: string) {
  notice.value = message
  action.value = null
  void load()
}

async function startUpload(collect: () => Promise<UploadEntry[]>) {
  if (upload.value) return
  const path = directory.value
  const request = new AbortController()
  transferring = request
  uploadError.value = ''
  notice.value = ''
  upload.value = { directory: path ? filePath('data', path) : 'data', percent: null, label: '正在读取文件…' }
  try {
    const items = await collect()
    if (request.signal.aborted || !items.length) return
    upload.value.label = '正在上传…'
    upload.value.percent = 0
    await api.post('/files/upload', uploadForm(items), {
      params: { path: path || '.' },
      signal: request.signal,
      timeout: 0,
      onUploadProgress({ loaded, total }) {
        if (!upload.value || request.signal.aborted || !total) return
        upload.value.percent = Math.min(100, Math.floor(100 * loaded / total))
        if (loaded >= total) upload.value.label = '正在保存…'
      },
    })
    if (request.signal.aborted) return
    const count = new Set(items.map(item => item.path.split('/')[0])).size
    notice.value = '已上传 ' + count + ' 项'
    if (path === directory.value) void load()
  } catch (e) {
    if (request.signal.aborted || (e instanceof DOMException && e.name === 'AbortError')) return
    uploadError.value = e instanceof DOMException ? '无法读取所选文件或文件夹' : errorMessage(e)
  } finally {
    upload.value = null
    transferring = undefined
  }
}

function pickDirectory() {
  const browser = window as Window & { showDirectoryPicker?: () => Promise<FileSystemDirectoryHandle> }
  const pick = browser.showDirectoryPicker
  if (pick) {
    void startUpload(async () => selectedDirectory(await pick.call(browser)))
  } else {
    directoryInput.value?.click()
  }
}

function picked(event: Event) {
  const input = event.target as HTMLInputElement
  const items = Array.from(input.files ?? [], file => ({ path: file.webkitRelativePath || file.name, file }))
  input.value = ''
  if (items.length) void startUpload(async () => items)
}

function dragEnter(event: DragEvent) {
  if (!event.dataTransfer?.types.includes('Files')) return
  dragDepth++
  dragging.value = !upload.value && !listError.value && !loading.value
}

function dragOver(event: DragEvent) {
  if (!event.dataTransfer?.types.includes('Files')) return
  event.preventDefault()
  event.dataTransfer.dropEffect = upload.value || listError.value || loading.value ? 'none' : 'copy'
}

function dragLeave() {
  dragDepth = Math.max(0, dragDepth - 1)
  if (dragDepth === 0) dragging.value = false
}

function drop(event: DragEvent) {
  dragging.value = false
  dragDepth = 0
  if (event.dataTransfer?.types.includes('Files') && !upload.value && !listError.value && !loading.value) {
    const transfer = event.dataTransfer
    void startUpload(() => droppedEntries(transfer))
  }
}

onMounted(() => { void load() })
onUnmounted(() => { listing?.abort(); transferring?.abort() })
</script>

<template>
  <section class="collection local-files" aria-labelledby="local-files-title">
    <div class="collection-head file-heading">
      <h2 id="local-files-title"><Icon name="drive" />本地文件</h2>
      <div class="file-toolbar">
        <button type="button" class="secondary" :disabled="!!upload || !!listError || loading" @click="action = { kind: 'mkdir' }">
          <Icon name="folderPlus" />新建文件夹
        </button>
        <button type="button" class="secondary" :disabled="!!upload || !!listError || loading" @click="pickDirectory">
          <Icon name="folder" />上传文件夹
        </button>
        <button type="button" class="primary" :disabled="!!upload || !!listError || loading" @click="fileInput?.click()">
          <Icon name="upload" />上传文件
        </button>
        <input ref="fileInput" type="file" multiple hidden @change="picked" />
        <input ref="directoryInput" type="file" webkitdirectory multiple hidden @change="picked" />
      </div>
    </div>
    <div class="file-browser" :class="{ 'is-dragging': dragging }" @dragenter="dragEnter" @dragover="dragOver" @dragleave="dragLeave" @drop.prevent="drop">
      <div class="file-location">
        <button type="button" class="icon-btn file-up" :disabled="!directory" aria-label="返回上一级" title="返回上一级" @click="browse(parent)"><Icon name="up" /></button>
        <nav class="file-breadcrumbs" aria-label="文件路径">
          <template v-for="(crumb, index) in breadcrumbs" :key="crumb.path">
            <Icon v-if="index" name="chevronRight" />
            <span v-if="crumb.path === directory" aria-current="location" :title="crumb.name">{{ crumb.name }}</span>
            <button v-else type="button" :title="crumb.name" @click="browse(crumb.path)">{{ crumb.name }}</button>
          </template>
        </nav>
        <a v-if="!loading && !listError" class="icon-btn" :href="downloadUrl(directory || '.')" download aria-label="下载当前文件夹" title="下载当前文件夹"><Icon name="download" /></a>
        <button type="button" class="icon-btn" aria-label="刷新文件列表" title="刷新文件列表" :disabled="loading" @click="load()"><Icon name="refresh" /></button>
      </div>
      <div v-if="upload" class="file-upload" aria-live="polite">
        <div>
          <span>{{ upload.label }} <small :title="upload.directory">{{ upload.directory }}</small></span>
          <strong v-if="upload.percent != null">{{ upload.percent }}%</strong>
        </div>
        <progress v-if="upload.percent == null" aria-label="上传进度" max="100"></progress>
        <progress v-else aria-label="上传进度" :value="upload.percent" max="100"></progress>
      </div>
      <p v-if="uploadError" class="file-feedback error" role="alert">{{ uploadError }}</p>
      <p v-if="notice" class="file-feedback file-notice" role="status"><Icon name="check" />{{ notice }}</p>
      <div v-if="loading || listError" class="file-empty" role="status">
        <p>{{ loading ? '正在读取文件…' : listError }}</p>
        <button v-if="listError" type="button" class="secondary" @click="load()">重试</button>
      </div>
      <div v-else-if="!entries.length" class="file-empty">
        <span class="file-empty-icon"><Icon name="folder" /></span>
        <strong>这里还没有文件</strong>
        <p>将文件或文件夹拖到这里上传</p>
      </div>
      <table v-else class="file-table">
        <thead>
          <tr><th scope="col">名称</th><th scope="col" class="file-size">大小</th><th scope="col" class="file-date">修改时间</th><th scope="col" class="file-actions-heading">操作</th></tr>
        </thead>
        <tbody>
          <tr v-for="entry in entries" :key="entry.name">
            <td>
              <button v-if="entry.directory" type="button" class="file-name" :title="entry.name" @click="browse(filePath(directory, entry.name))">
                <Icon name="folder" /><span>{{ entry.name }}</span>
              </button>
              <a v-else class="file-name" :title="entry.name" :href="downloadUrl(filePath(directory, entry.name))" download>
                <Icon name="file" /><span>{{ entry.name }}</span>
              </a>
            </td>
            <td class="file-size">{{ entry.directory ? '—' : fileSize(entry.size) }}</td>
            <td class="file-date"><time :datetime="entry.modifiedAt">{{ dateFormat.format(new Date(entry.modifiedAt)) }}</time></td>
            <td>
              <div class="file-row-actions">
                <a class="icon-btn" :href="downloadUrl(filePath(directory, entry.name))" download :aria-label="'下载 ' + entry.name" title="下载"><Icon name="download" /></a>
                <button type="button" class="icon-btn" :aria-label="'重命名 ' + entry.name" title="重命名" :disabled="!!upload" @click="action = { kind: 'rename', entry }"><Icon name="edit" /></button>
                <button type="button" class="icon-btn file-delete" :aria-label="'删除 ' + entry.name" title="删除" :disabled="!!upload" @click="action = { kind: 'delete', entry }"><Icon name="trash" /></button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
      <div v-if="!loading && !listError && entries.length" class="file-footer">
        <span>{{ entries.length }} 项</span><span>可拖拽上传</span>
      </div>
      <Transition name="file-drop">
        <div v-if="dragging" class="file-drop-target" aria-hidden="true"><Icon name="upload" /><strong>松开以上传到当前文件夹</strong></div>
      </Transition>
    </div>
    <Transition name="modal">
      <FileActionDialog v-if="action" :action="action" :parent="directory" @close="action = null" @saved="saved" />
    </Transition>
  </section>
</template>

<style scoped>
.file-heading, .file-toolbar { flex-wrap: wrap }
.file-toolbar { display: flex; gap: 7px }
.file-toolbar button { gap: 6px; padding: 8px 12px; font-size: 13px }
.file-toolbar .icon { width: 16px; height: 16px }
.file-browser { position: relative; margin-top: 15px; border: 1px solid var(--line); border-radius: 14px; background: var(--panel); transition: border-color .2s, box-shadow .2s }
.file-browser:hover { border-color: #a8b3a5; box-shadow: var(--shadow) }
.file-location { display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-bottom: 1px solid var(--line) }
.file-up:disabled { opacity: .35; cursor: default }
.file-breadcrumbs { display: flex; flex: 1; align-items: center; min-width: 0; gap: 4px; flex-wrap: wrap; font-size: 13px }
.file-breadcrumbs :is(button, span) { min-width: 0; max-width: 100%; padding: 3px 6px; border-radius: 5px; overflow-wrap: anywhere }
.file-breadcrumbs button:hover { background: var(--soft) }
.file-breadcrumbs .icon { width: 12px; height: 12px; color: var(--muted) }
.file-breadcrumbs [aria-current] { font-weight: 650; color: var(--on-tint); background: var(--tint) }
.file-empty { min-height: 150px; padding: 18px; display: grid; align-content: center; justify-items: center; gap: 5px; color: var(--muted); font-size: 13px; text-align: center }
.file-empty strong { color: var(--text); font-size: 15px }
.file-empty-icon { display: grid; place-items: center; width: 40px; height: 40px; margin-bottom: 4px; border-radius: 10px; color: var(--on-tint); background: var(--tint) }
.file-table { width: 100%; table-layout: fixed; font-size: 13px }
.file-table th { padding-block: 9px; color: var(--muted); font-size: 12px; font-weight: 600; text-align: left; background: var(--soft) }
.file-table th:first-child { padding-left: 17px }
.file-table tr + tr td { border-top: 1px solid var(--line) }
.file-table tbody tr { transition: background-color .15s }
.file-table tbody tr:hover, .file-table tbody tr:focus-within { background: color-mix(in srgb, var(--soft), transparent 50%) }
.file-name { display: flex; align-items: center; gap: 10px; width: 100%; padding: 9px 16px; text-align: left }
.file-name:hover { color: var(--on-tint) }
.file-name .icon { box-sizing: content-box; width: 17px; height: 17px; padding: 6px; border-radius: 7px; color: var(--on-tint); background: var(--tint) }
.file-name span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600 }
.file-size { width: 100px; color: var(--muted); font-variant-numeric: tabular-nums }
.file-date { width: 170px; color: var(--muted); font-variant-numeric: tabular-nums }
.file-actions-heading { width: 125px; padding-left: 8px }
.file-row-actions { display: flex; align-items: center; gap: 2px }
.file-row-actions .icon-btn { width: 32px; height: 32px }
.file-delete:hover { color: var(--error) }
.file-footer { display: flex; justify-content: space-between; gap: 8px; padding: 7px 16px; border-top: 1px solid var(--line); color: var(--muted); font-size: 12px }
.file-upload { padding: 11px 16px; border-bottom: 1px solid var(--line); background: var(--tint); color: var(--on-tint) }
.file-upload > div { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; font-size: 13px }
.file-upload span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap }
.file-upload small { margin-left: 5px; color: var(--muted) }
.file-upload strong { font-variant-numeric: tabular-nums }
.file-upload progress { display: block; width: 100%; height: 8px; margin-top: 7px; accent-color: var(--accent) }
.file-feedback { display: flex; align-items: center; gap: 6px; margin: 0; padding: 8px 16px; border-bottom: 1px solid var(--line); font-size: 13px; overflow-wrap: anywhere }
.file-notice { color: var(--muted) }
.file-notice .icon { width: 16px; height: 16px; color: var(--on-tint) }
.file-drop-target { position: absolute; inset: 5px; display: grid; align-content: center; justify-items: center; gap: 8px; padding: 16px; pointer-events: none; border: 2px dashed var(--on-tint); border-radius: 10px; color: var(--on-tint); background: color-mix(in srgb, var(--tint) 92%, transparent); text-align: center }
.file-drop-target .icon { width: 26px; height: 26px }
.file-drop-enter-active, .file-drop-leave-active { transition: opacity .16s ease }
.file-drop-enter-from, .file-drop-leave-to { opacity: 0 }

@media (max-width: 650px) {
  .file-date { display: none }
  .file-size { width: 75px }
  .file-name { padding-inline: 10px; gap: 7px }
}
@media (max-width: 420px) {
  .file-size { display: none }
  .file-actions-heading { width: 100px }
  .file-row-actions { gap: 0 }
  .file-row-actions .icon-btn { width: 30px }
  .file-toolbar button { padding: 6px 8px; gap: 4px }
}
</style>
