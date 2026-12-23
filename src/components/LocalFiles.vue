<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import { api, errorMessage } from '../api'
import { downloadUrl, droppedEntries, filePath, fileSize, fileTypeIcon, selectedDirectory, uploadForm, type FileAction, type LocalEntry, type UploadEntry } from '../localFiles'
import FileActionDialog from './FileActionDialog.vue'
import FilePreviewDialog from './FilePreviewDialog.vue'
import Icon from './Icon.vue'

const directory = ref('')
const opened = ref(false)
const dialog = ref<HTMLDialogElement>()
const trigger = ref<HTMLButtonElement>()
const closeButton = ref<HTMLButtonElement>()
const entries = ref<LocalEntry[]>([])
const loading = ref(true)
const listError = ref('')
const uploadError = ref('')
const notice = ref('')
const action = ref<FileAction | null>(null)
const preview = ref<LocalEntry>()
const contextMenu = ref<{ entry?: LocalEntry, x: number, y: number }>()
const menuElement = ref<HTMLElement>()
const fileList = ref<HTMLElement>()
const fileInput = ref<HTMLInputElement>()
const directoryInput = ref<HTMLInputElement>()
const dragging = ref(false)
const upload = ref<{ directory: string, percent: number | null, label: string } | null>(null)
const columns = [
  { key: 'name', label: '名称' },
  { key: 'size', label: '大小' },
  { key: 'modifiedAt', label: '修改时间' },
] as const
type SortKey = (typeof columns)[number]['key']
const sortKey = ref<SortKey>('name')
const sortDirection = ref<'ascending' | 'descending'>('ascending')
const byName = new Intl.Collator('zh-CN', { numeric: true, sensitivity: 'base' })
const sortedEntries = computed(() => [...entries.value].sort((a, b) => {
  if (a.directory !== b.directory) return a.directory ? -1 : 1
  const comparison = sortKey.value === 'size' ? a.size - b.size
    : sortKey.value === 'modifiedAt' ? Date.parse(a.modifiedAt) - Date.parse(b.modifiedAt)
    : byName.compare(a.name, b.name)
  return (comparison || byName.compare(a.name, b.name)) * (sortDirection.value === 'ascending' ? 1 : -1)
}))
const canAdd = computed(() => !upload.value && !listError.value && !loading.value)
let dragDepth = 0
let listing: AbortController | undefined
let transferring: AbortController | undefined
let actionTrigger: HTMLButtonElement | undefined
let menuTrigger: HTMLElement | undefined

const breadcrumbs = computed(() => {
  const parts = directory.value ? directory.value.split('/') : []
  return [{ name: 'data', path: '' }, ...parts.map((name, i) => ({ name, path: parts.slice(0, i + 1).join('/') }))]
})
const parent = computed(() => breadcrumbs.value.at(-2)?.path ?? '')
const dateFormat = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' })

watch(dialog, element => element?.showModal(), { flush: 'post' })

function openFiles() {
  opened.value = true
  void load()
}

function closeFiles() {
  dismissMenu()
  opened.value = false
  action.value = null
  preview.value = undefined
  dragDepth = 0
  dragging.value = false
}

function restoreFocus() {
  if (!opened.value) trigger.value?.focus()
}

function openAction(next: FileAction, source?: HTMLButtonElement) {
  actionTrigger = source
  action.value = next
}

function restoreActionFocus() {
  if (!opened.value || action.value || preview.value) return
  const button = actionTrigger?.isConnected && !actionTrigger.disabled ? actionTrigger : closeButton.value
  button?.focus()
  actionTrigger = undefined
}

function openEntry(entry: LocalEntry, source?: HTMLButtonElement) {
  if (entry.directory) {
    browse(filePath(directory.value, entry.name))
    return
  }
  actionTrigger = source
  preview.value = entry
}

function sortBy(key: SortKey) {
  sortDirection.value = sortKey.value === key && sortDirection.value === 'ascending' ? 'descending' : 'ascending'
  sortKey.value = key
}

async function showMenu(event: MouseEvent | KeyboardEvent, entry?: LocalEntry) {
  event.preventDefault()
  event.stopPropagation()
  const target = event.currentTarget as HTMLElement
  menuTrigger = entry ? target.querySelector<HTMLButtonElement>('.file-name') ?? target : fileList.value ?? target
  const bounds = menuTrigger.getBoundingClientRect()
  const x = event instanceof MouseEvent ? event.clientX : bounds.left + 8
  const y = event instanceof MouseEvent ? event.clientY : bounds.top + 8
  const menu = { entry, x, y }
  contextMenu.value = menu
  await nextTick()
  const element = menuElement.value
  if (!element || contextMenu.value?.x !== x || contextMenu.value?.y !== y) return
  element.style.left = Math.max(6, Math.min(x, window.innerWidth - element.offsetWidth - 6)) + 'px'
  element.style.top = Math.max(6, Math.min(y, window.innerHeight - element.offsetHeight - 6)) + 'px'
  element.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')?.focus({ preventScroll: true })
}

function keyboardContext(event: KeyboardEvent, entry?: LocalEntry) {
  if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) void showMenu(event, entry)
}

function dismissMenu(restore = false) {
  if (!contextMenu.value) return
  contextMenu.value = undefined
  if (restore) (menuTrigger?.isConnected ? menuTrigger : closeButton.value)?.focus({ preventScroll: true })
  menuTrigger = undefined
}

function outsideMenu(event: PointerEvent) {
  if (!menuElement.value?.contains(event.target as Node)) dismissMenu()
}

function menuKeyboard(event: KeyboardEvent) {
  if (event.key === 'Escape' || event.key === 'Tab') {
    event.preventDefault()
    event.stopPropagation()
    dismissMenu(true)
    return
  }
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
  event.preventDefault()
  const items = Array.from(menuElement.value?.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)') ?? [])
  const index = items.indexOf(document.activeElement as HTMLElement)
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
    : (index + (event.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length
  items[next]?.focus({ preventScroll: true })
}

function menuOpen(entry: LocalEntry) {
  const source = menuTrigger as HTMLButtonElement | undefined
  dismissMenu()
  openEntry(entry, source)
}

function menuAction(next: FileAction) {
  const source = next.kind === 'mkdir' ? undefined : menuTrigger as HTMLButtonElement | undefined
  dismissMenu()
  openAction(next, source)
}

async function load(path = directory.value) {
  dismissMenu()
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
    if (opened.value && path === directory.value) void load()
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

onUnmounted(() => { listing?.abort(); transferring?.abort() })
</script>

<template>
  <button ref="trigger" type="button" class="secondary local-files-trigger" aria-haspopup="dialog" @click="openFiles">
    <Icon name="drive" />本地文件
  </button>
  <Transition name="modal" @after-leave="restoreFocus">
    <dialog v-if="opened" ref="dialog" class="site-dialog local-files" aria-labelledby="local-files-title" @pointerdown.capture="outsideMenu" @cancel.self.prevent="contextMenu ? dismissMenu(true) : closeFiles()">
      <div class="dialog-head file-heading">
        <h2 id="local-files-title"><Icon name="drive" />本地文件</h2>
        <button ref="closeButton" type="button" class="icon-btn file-close" aria-label="关闭本地文件" autofocus @click="closeFiles"><Icon name="close" /></button>
        <div class="file-toolbar">
          <button type="button" class="secondary" :disabled="!canAdd" @click="openAction({ kind: 'mkdir' }, $event.currentTarget as HTMLButtonElement)">
            <Icon name="folderPlus" />新建文件夹
          </button>
          <button type="button" class="secondary" :disabled="!canAdd" @click="pickDirectory">
            <Icon name="folder" />上传文件夹
          </button>
          <button type="button" class="primary" :disabled="!canAdd" @click="fileInput?.click()">
            <Icon name="upload" />上传文件
          </button>
          <input ref="fileInput" type="file" multiple hidden @change="picked" />
          <input ref="directoryInput" type="file" webkitdirectory multiple hidden @change="picked" />
        </div>
      </div>
      <div class="file-browser" @contextmenu="showMenu($event)" @dragenter="dragEnter" @dragover="dragOver" @dragleave="dragLeave" @drop.prevent="drop">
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
        <div v-if="!loading && !listError && entries.length" class="file-mobile-sort" aria-label="排序">
          <button v-for="column in columns" :key="column.key" type="button" :aria-pressed="sortKey === column.key" @click="sortBy(column.key)">
            {{ column.label }} <span v-if="sortKey === column.key" :aria-label="sortDirection === 'ascending' ? '升序' : '降序'">{{ sortDirection === 'ascending' ? '↑' : '↓' }}</span>
          </button>
        </div>
        <div ref="fileList" class="file-list" tabindex="0" aria-label="文件列表" @keydown="keyboardContext($event)" @scroll="dismissMenu(true)">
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
              <tr>
                <th v-for="column in columns" :key="column.key" scope="col" :class="{ 'file-size': column.key === 'size', 'file-date': column.key === 'modifiedAt' }" :aria-sort="sortKey === column.key ? sortDirection : undefined">
                  <button class="file-sort" type="button" @click="sortBy(column.key)">
                    {{ column.label }} <span v-if="sortKey === column.key" aria-hidden="true">{{ sortDirection === 'ascending' ? '↑' : '↓' }}</span>
                  </button>
                </th>
                <th scope="col" class="file-actions-heading">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="entry in sortedEntries" :key="entry.name" @contextmenu="showMenu($event, entry)" @keydown="keyboardContext($event, entry)">
                <td>
                  <button type="button" class="file-name" :title="entry.name" @click="openEntry(entry, $event.currentTarget as HTMLButtonElement)">
                    <i class="fa-solid file-type" :class="entry.directory ? 'fa-folder' : fileTypeIcon(entry.name)" aria-hidden="true"></i><span>{{ entry.name }}</span>
                  </button>
                </td>
                <td class="file-size">{{ entry.directory ? '—' : fileSize(entry.size) }}</td>
                <td class="file-date"><time :datetime="entry.modifiedAt">{{ dateFormat.format(new Date(entry.modifiedAt)) }}</time></td>
                <td>
                  <div class="file-row-actions">
                    <a class="icon-btn" :href="downloadUrl(filePath(directory, entry.name))" download :aria-label="'下载 ' + entry.name" title="下载"><Icon name="download" /></a>
                    <button type="button" class="icon-btn" :aria-label="'重命名 ' + entry.name" title="重命名" :disabled="!!upload" @click="openAction({ kind: 'rename', entry }, $event.currentTarget as HTMLButtonElement)"><Icon name="edit" /></button>
                    <button type="button" class="icon-btn file-delete" :aria-label="'删除 ' + entry.name" title="删除" :disabled="!!upload" @click="openAction({ kind: 'delete', entry }, $event.currentTarget as HTMLButtonElement)"><Icon name="trash" /></button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-if="!loading && !listError && entries.length" class="file-footer">
          <span>{{ entries.length }} 项</span><span>可拖拽上传</span>
        </div>
        <Transition name="file-drop">
          <div v-if="dragging" class="file-drop-target" aria-hidden="true"><Icon name="upload" /><strong>松开以上传到当前文件夹</strong></div>
        </Transition>
      </div>
      <Transition name="menu">
        <div v-if="contextMenu" ref="menuElement" role="menu" class="file-context-menu" :aria-label="contextMenu.entry ? '文件操作' : '文件夹操作'" @contextmenu.prevent @keydown="menuKeyboard">
          <template v-if="contextMenu.entry">
            <button type="button" role="menuitem" @click="menuOpen(contextMenu.entry)"><Icon name="external" />打开</button>
            <a role="menuitem" :href="downloadUrl(filePath(directory, contextMenu.entry.name))" download @click="dismissMenu(true)"><Icon name="download" />下载</a>
            <button type="button" role="menuitem" :disabled="!!upload" @click="menuAction({ kind: 'rename', entry: contextMenu.entry })"><Icon name="edit" />重命名</button>
            <button type="button" role="menuitem" class="file-delete" :disabled="!!upload" @click="menuAction({ kind: 'delete', entry: contextMenu.entry })"><Icon name="trash" />删除</button>
          </template>
          <template v-else>
            <button type="button" role="menuitem" :disabled="!canAdd" @click="dismissMenu(true); fileInput?.click()"><Icon name="upload" />上传文件</button>
            <button type="button" role="menuitem" :disabled="!canAdd" @click="dismissMenu(true); pickDirectory()"><Icon name="folder" />上传目录</button>
            <button type="button" role="menuitem" :disabled="!canAdd" @click="menuAction({ kind: 'mkdir' })"><Icon name="folderPlus" />新建目录</button>
            <button type="button" role="menuitem" @click="dismissMenu(true); load()"><Icon name="refresh" />刷新</button>
          </template>
        </div>
      </Transition>
      <Transition name="modal" @after-leave="restoreActionFocus">
        <FileActionDialog v-if="action" :action="action" :parent="directory" @close="action = null" @saved="saved" />
      </Transition>
      <Transition name="modal" @after-leave="restoreActionFocus">
        <FilePreviewDialog v-if="preview" :entry="preview" :path="filePath(directory, preview.name)" @close="preview = undefined" />
      </Transition>
    </dialog>
  </Transition>
</template>

<style scoped>
.local-files-trigger { margin-top: 16px }
.local-files-trigger .icon, .file-heading h2 .icon { color: var(--on-tint) }
.site-dialog.local-files { width: min(1040px, calc(100% - 32px)); height: min(750px, calc(100dvh - 44px)); max-width: none; max-height: none; padding: 18px 22px 22px; overflow: hidden; overscroll-behavior: contain }
.local-files[open] { display: grid; grid-template-rows: auto minmax(0, 1fr); gap: 14px }
.file-heading { display: grid; grid-template-columns: auto 1fr auto; gap: 9px 14px }
.file-heading h2 { display: flex; align-items: center; gap: 8px }
.file-close { grid-column: 3; grid-row: 1 }
.file-toolbar { grid-column: 2; grid-row: 1; justify-self: end; display: flex; flex-wrap: wrap; gap: 7px }
.file-toolbar button { gap: 6px; padding: 8px 12px; font-size: 13px }
.file-toolbar .icon { width: 16px; height: 16px }
.file-browser { position: relative; display: flex; flex-direction: column; overflow: hidden; border: 1px solid var(--line); border-radius: 12px; background: var(--panel) }
.file-list { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain }
.file-location { display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-bottom: 1px solid var(--line) }
.file-up:disabled { opacity: .35; cursor: default }
.file-breadcrumbs { display: flex; flex: 1; align-items: center; min-width: 0; max-height: 62px; overflow: auto; gap: 4px; flex-wrap: wrap; font-size: 13px }
.file-breadcrumbs :is(button, span) { min-width: 0; max-width: 100%; padding: 3px 6px; border-radius: 5px; overflow-wrap: anywhere }
.file-breadcrumbs button:hover { background: var(--soft) }
.file-breadcrumbs .icon { width: 12px; height: 12px; color: var(--muted) }
.file-breadcrumbs [aria-current] { font-weight: 650; color: var(--on-tint); background: var(--tint) }
.file-empty { min-height: 100%; padding: 18px; display: grid; align-content: center; justify-items: center; gap: 5px; color: var(--muted); font-size: 13px; text-align: center }
.file-empty strong { color: var(--text); font-size: 15px }
.file-empty-icon { display: grid; place-items: center; width: 40px; height: 40px; margin-bottom: 4px; border-radius: 10px; color: var(--on-tint); background: var(--tint) }
.file-table { width: 100%; table-layout: fixed; font-size: 13px }
.file-table th { position: sticky; top: 0; z-index: 1; padding-block: 9px; color: var(--muted); font-size: 12px; font-weight: 600; text-align: left; background: var(--soft) }
.file-table th:first-child { padding-left: 17px }
.file-sort { display: inline-flex; align-items: center; gap: 6px; text-align: left }
.file-sort:hover, th[aria-sort] .file-sort { color: var(--on-tint) }
.file-mobile-sort { display: none }
.file-table tr + tr td { border-top: 1px solid var(--line) }
.file-table tbody tr { transition: background-color .15s }
.file-table tbody tr:hover, .file-table tbody tr:focus-within { background: color-mix(in srgb, var(--soft), transparent 50%) }
.file-name { display: flex; align-items: center; gap: 10px; width: 100%; padding: 9px 16px; text-align: left }
.file-name:hover { color: var(--on-tint) }
.file-type { display: grid; flex: none; place-items: center; width: 29px; height: 29px; border-radius: 7px; font-size: 15px; color: var(--file-icon-color, var(--on-tint)); background: color-mix(in srgb, currentColor 12%, var(--panel)) }
.file-type:is(.fa-file-image, .fa-file-code) { --file-icon-color: light-dark(#545ba3, #aeb5ff) }
.file-type:is(.fa-file-audio, .fa-file-video) { --file-icon-color: light-dark(#8753a2, #dab1eb) }
.file-type:is(.fa-file-word, .fa-file-lines) { --file-icon-color: light-dark(#3a6295, #9dc8ff) }
.file-type:is(.fa-file-excel, .fa-file-csv) { --file-icon-color: light-dark(#347456, #99d7b5) }
.file-type:is(.fa-file-zipper, .fa-file-powerpoint) { --file-icon-color: light-dark(#886326, #e9ca92) }
.file-type.fa-file { --file-icon-color: var(--muted) }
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
.file-drop-target { position: absolute; z-index: 2; inset: 5px; display: grid; align-content: center; justify-items: center; gap: 8px; padding: 16px; pointer-events: none; border: 2px dashed var(--on-tint); border-radius: 10px; color: var(--on-tint); background: color-mix(in srgb, var(--tint) 92%, transparent); text-align: center }
.file-drop-target .icon { width: 26px; height: 26px }
.file-drop-enter-active, .file-drop-leave-active { transition: opacity .16s ease }
.file-drop-enter-from, .file-drop-leave-to { opacity: 0 }
.file-context-menu { position: fixed; z-index: 4; display: grid; width: 160px; padding: 4px; border: 1px solid var(--line); border-radius: 10px; background: var(--panel); box-shadow: 0 8px 25px #101b1724; transform-origin: top left }
.file-context-menu > :is(a, button) { display: flex; align-items: center; gap: 8px; min-height: 34px; padding: 5px 8px; border-radius: 6px; font-size: 13px; text-align: start }
.file-context-menu > :is(a, button):is(:hover, :focus-visible):not(:disabled) { background: var(--soft) }
.file-context-menu .icon { width: 16px; height: 16px }
.file-context-menu.menu-leave-active { pointer-events: none }

@media (max-width: 650px) {
  .site-dialog.local-files { width: calc(100% - 20px); height: min(750px, calc(100dvh - 24px)); padding: 13px }
  .file-heading { grid-template-columns: 1fr auto }
  .file-close { grid-column: 2 }
  .file-toolbar { grid-column: 1/-1; grid-row: 2; justify-self: start }
  .file-date { display: none }
  .file-mobile-sort { display: flex; flex-wrap: wrap; gap: 4px; padding: 5px 10px; border-bottom: 1px solid var(--line) }
  .file-mobile-sort button { padding: 2px 6px; border-radius: 5px; color: var(--muted); font-size: 12px }
  .file-mobile-sort button[aria-pressed="true"] { color: var(--on-tint); background: var(--tint) }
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
