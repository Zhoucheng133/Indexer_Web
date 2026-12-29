<script setup lang="ts">
import { locale, t } from '../i18n'
import { computed, nextTick, ref, watch } from 'vue'
import { downloadUrl, filePath, fileSize, fileTypeIcon, previewType, type Feedback, type FileAction, type LocalEntry, type TransferKind } from '../localFiles'
import { columns, useFileBrowser } from '../files/useFileBrowser'
import { useFileMenu } from '../files/useFileMenu'
import { useBoxSelection } from '../files/useBoxSelection'
import { useFileDrag } from '../files/useFileDrag'
import { useUploads } from '../files/useUploads'
import { useTransfers } from '../files/useTransfers'
import FileThumbnail from './FileThumbnail.vue'
import FileFilters from './FileFilters.vue'
import FileActionDialog from './FileActionDialog.vue'
import FilePreviewDialog from './FilePreviewDialog.vue'
import Icon from './Icon.vue'

const opened = ref(false)
const dialog = ref<HTMLDialogElement>()
const trigger = ref<HTMLButtonElement>()
const closeButton = ref<HTMLButtonElement>()
const feedback = ref<Feedback>()
const action = ref<FileAction | null>(null)
const preview = ref<LocalEntry>()
const fileList = ref<HTMLElement>()
const processing = ref('')
let actionTrigger: HTMLButtonElement | undefined
const dateFormat = computed(() => new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeStyle: 'short' }))

const { directory, breadcrumbs, parent, entries, sortedEntries, loading, initialized, cancelLoad, listError, query, category,
  showHidden, grid, resetFilters, sortKey, sortDirection, sortBy, load, selected, allSelected,
  clearSelection, replaceSelection, selectAll, selectEntry, clickCheckbox, selectionFor } = useFileBrowser()
const { box, startBox } = useBoxSelection(fileList, sortedEntries, grid, selected, replaceSelection)
const { contextMenu, showMenu, keyboardContext, dismissMenu, outsideMenu, menuKeyboard, takeTrigger }
  = useFileMenu(fileList, closeButton)
const { upload, fileInput, startUpload, picked, pickDirectory, cancelUpload }
  = useUploads(directory, processing, feedback, refresh)
const busy = computed(() => !!upload.value || !!processing.value)
const canAdd = computed(() => !busy.value && !listError.value)
const { clipboard, cutNames, undo, undoLabel, applyLabel, setPending: prepare, cancelPending, canPaste,
  paste: applyPending, transfer, undoTransfer, downloadSelection: download }
  = useTransfers({ directory, dialog, busy, canAdd, processing, feedback, refresh, clearSelection, restoreListFocus })
const { uploadingDrag, movingDrag, moveTarget, startMove, endMove, dragEnter, dragOver, dragLeave, drop, resetDrag }
  = useFileDrag(canAdd, selectionFor, (selection, destination) => transfer('move', selection, destination), startUpload)
const menuCount = computed(() => selectionFor(contextMenu.value?.entry).names.length)
const menuCountLabel = computed(() => menuCount.value > 1 ? ` ${t('items', menuCount.value)}` : '')
const status = computed(() => {
  if (upload.value) return `${upload.value.label} ${upload.value.directory}`
  if (processing.value) return processing.value
  if (feedback.value?.error) return feedback.value.text
  if (movingDrag.value) return t('dragItems', movingDrag.value.names.length)
  if (clipboard.value) {
    const key = clipboard.value.kind === 'move' ? 'movePending' : 'copyPending'
    return t(key, clipboard.value.names.length)
  }
  if (selected.value.size) return t('selected', selected.value.size)
  if (feedback.value) return feedback.value.text
  if (!initialized.value || listError.value) return ''
  return sortedEntries.value.length === entries.value.length ? t('items', entries.value.length)
    : t('showing', { shown: sortedEntries.value.length, total: entries.value.length })
})

function pinLeavingEntry(element: Element) {
  const row = element as HTMLTableRowElement
  const { offsetTop, offsetLeft, offsetWidth, offsetHeight } = row
  const widths = Array.from(row.cells, cell => cell.offsetWidth)
  row.inert = true
  Object.assign(row.style, {
    top: offsetTop + 'px', left: offsetLeft + 'px',
    width: offsetWidth + 'px', height: offsetHeight + 'px',
  })
  if (!grid.value) widths.forEach((width, index) => { row.cells[index]!.style.width = width + 'px' })
}

function refresh() {
  if (opened.value) void load()
}

function setPending(kind: TransferKind, entry?: LocalEntry) {
  dismissMenu(true)
  prepare(kind, selectionFor(entry))
  restoreListFocus()
}

function paste(destination = directory.value) {
  dismissMenu(true)
  applyPending(destination)
}

function downloadSelection(entry?: LocalEntry) {
  dismissMenu(true)
  void download(selectionFor(entry))
}

watch([loading, movingDrag, query, category, showHidden, grid], () => dismissMenu())

watch([directory, query, category, showHidden, grid], () => {
  feedback.value = undefined
  fileList.value?.scrollTo(0, 0)
})
watch(dialog, element => element?.showModal(), { flush: 'post' })

function openFiles() {
  opened.value = true
  void load()
}

function closeFiles() {
  cancelLoad()
  dismissMenu()
  opened.value = false
  action.value = null
  preview.value = undefined
  resetDrag()
}

function cancelFiles() {
  if (contextMenu.value) dismissMenu(true)
  else if (clipboard.value && !busy.value) cancelPending()
  else closeFiles()
}

function restoreFocus() {
  if (!opened.value) trigger.value?.focus()
}

function restoreListFocus() {
  void nextTick(() => {
    if (opened.value && document.activeElement === document.body) fileList.value?.focus({ preventScroll: true })
  })
}

// A dialog always acts on the directory that was visible when opened.
function cancelNavigation() {
  if (initialized.value && loading.value) cancelLoad()
}

function openAction(next: FileAction, source?: HTMLButtonElement) {
  cancelNavigation()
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
  cancelNavigation()
  actionTrigger = source
  preview.value = entry
}

function clickEntry(entry: LocalEntry, event: MouseEvent) {
  if (!(event.target instanceof Element) || event.target.closest('input, a, button:not(.file-name)')) return
  if (grid.value && !event.target.closest('.file-name')) return
  if (event.shiftKey || event.ctrlKey || event.metaKey) {
    selectEntry(entry, event.shiftKey || !selected.value.has(entry.name), event.shiftKey)
    return
  }
  openEntry(entry, (event.currentTarget as HTMLElement).querySelector<HTMLButtonElement>('.file-name') ?? undefined)
}

function deleteSelection(entry?: LocalEntry, trigger?: HTMLButtonElement) {
  const names = new Set(selectionFor(entry).names)
  const items = sortedEntries.value.filter(item => names.has(item.name))
  if (!items.length || busy.value) return
  if (contextMenu.value) menuAction({ kind: 'delete', entries: items })
  else openAction({ kind: 'delete', entries: items }, trigger)
}

function selectionKeyboard(event: KeyboardEvent) {
  if (event.target instanceof HTMLInputElement && event.target.type !== 'checkbox') return
  if (action.value || preview.value || !event.ctrlKey && !event.metaKey || event.altKey) return
  const key = event.key.toLowerCase()
  if (key === 'a' && !loading.value && !listError.value) {
    event.preventDefault()
    selectAll(true)
  } else if ((key === 'c' || key === 'x') && selected.value.size && !busy.value) {
    event.preventDefault()
    setPending(key === 'c' ? 'copy' : 'move')
  } else if (key === 'v' && canPaste(directory.value)) {
    event.preventDefault()
    paste()
  } else if (key === 'z' && !event.shiftKey && undo.value && !clipboard.value && !busy.value) {
    event.preventDefault()
    void undoTransfer()
  }
}

function menuOpen(entry: LocalEntry) {
  openEntry(entry, takeTrigger())
}

function menuAction(next: FileAction) {
  const source = takeTrigger()
  openAction(next, next.kind === 'mkdir' ? undefined : source)
}

function browse(path: string) {
  if (path === directory.value && !loading.value) return
  feedback.value = undefined
  void load(path)
}

function saved(message: string) {
  if (action.value?.kind === 'delete') clearSelection()
  feedback.value = { text: message }
  action.value = null
  void load()
}
</script>

<template>
  <button ref="trigger" type="button" class="secondary local-files-trigger" aria-haspopup="dialog" @click="openFiles">
    <Icon name="drive" />{{ t('files') }}
  </button>
  <Transition name="modal" @after-leave="restoreFocus">
    <dialog v-if="opened" ref="dialog" class="site-dialog local-files" aria-labelledby="local-files-title" @pointerdown.capture="outsideMenu" @keydown="selectionKeyboard" @cancel.self.prevent="cancelFiles">
      <div class="dialog-head file-heading">
        <h2 id="local-files-title"><Icon name="drive" />{{ t('files') }}</h2>
        <button ref="closeButton" type="button" class="icon-btn file-close" :aria-label="t('closeFiles')" autofocus @click="closeFiles"><Icon name="close" /></button>
        <div class="file-toolbar">
          <button type="button" class="secondary" :disabled="!canAdd" @click="openAction({ kind: 'mkdir' }, $event.currentTarget as HTMLButtonElement)">
            <Icon name="folderPlus" />{{ t('mkdir') }}
          </button>
          <button type="button" class="secondary" :disabled="!canAdd" @click="pickDirectory">
            <Icon name="folder" />{{ t('uploadFolder') }}
          </button>
          <button type="button" class="primary" :disabled="!canAdd" @click="fileInput?.click()">
            <Icon name="upload" />{{ t('uploadFiles') }}
          </button>
          <input ref="fileInput" type="file" multiple hidden @change="picked" />
          <input ref="directoryInput" type="file" webkitdirectory multiple hidden @change="picked" />
        </div>
      </div>
      <div class="file-browser" @contextmenu="showMenu($event)" @dragenter="dragEnter" @dragover="dragOver" @dragleave="dragLeave" @drop.prevent="drop">
        <div class="file-location">
          <button type="button" class="icon-btn file-up" :disabled="!directory" :data-move-target="directory ? parent : undefined" :class="{ 'file-move-target': directory && moveTarget === parent }" :aria-label="t('parent')" :title="t('parent')" @click="browse(parent)"><Icon name="up" /></button>
          <nav class="file-breadcrumbs" :aria-label="t('path')">
            <template v-for="(crumb, index) in breadcrumbs" :key="crumb.path">
              <Icon v-if="index" name="chevronRight" />
              <span v-if="crumb.path === directory" aria-current="location" :title="crumb.name">{{ crumb.name }}</span>
              <button v-else type="button" :title="crumb.name" :data-move-target="crumb.path" :class="{ 'file-move-target': moveTarget === crumb.path }" @click="browse(crumb.path)">{{ crumb.name }}</button>
            </template>
          </nav>
          <a class="icon-btn" :href="downloadUrl(directory || '.')" download :aria-label="t('downloadFolder')" :title="t('downloadFolder')"><Icon name="download" /></a>
          <button type="button" class="icon-btn" :aria-label="t('refreshFiles')" :title="t('refreshFiles')" @click="load()"><Icon name="refresh" :class="{ refreshing: initialized && loading }" /></button>
          <FileFilters v-model:query="query" v-model:category="category" v-model:show-hidden="showHidden" v-model:grid="grid" />
        </div>
        <div ref="fileList" class="file-list" @pointerdown="startBox" :aria-busy="loading" tabindex="0" :aria-label="t('fileList')" @keydown="keyboardContext($event)" @scroll="dismissMenu(true)">
          <table class="file-table" :class="{ 'file-grid': grid }">
            <thead>
              <tr>
                <th class="file-check" scope="col"><input type="checkbox" :aria-label="t('selectAll')" :disabled="!sortedEntries.length" :checked="allSelected" :indeterminate.prop="selected.size > 0 && !allSelected" @change="selectAll(($event.target as HTMLInputElement).checked)" /></th>
                <th v-for="column in columns" :key="column.key" scope="col" :class="{ 'file-size': column.key === 'size', 'file-date': column.key === 'modifiedAt' }" :aria-sort="sortKey === column.key ? sortDirection : undefined">
                  <button class="file-sort" type="button" @click="sortBy(column.key)">
                    {{ t(column.label) }} <Icon v-if="sortKey === column.key" :name="sortDirection === 'ascending' ? 'up' : 'arrowDown'" />
                  </button>
                </th>
                <th scope="col" class="file-actions-heading">{{ t('actions') }}</th>
              </tr>
            </thead>
            <TransitionGroup tag="tbody" name="entry" appear :key="grid + ':' + directory" @before-leave="pinLeavingEntry">
              <tr v-for="entry in sortedEntries" :key="entry.name" :data-name="entry.name" :data-move-target="entry.directory ? filePath(directory, entry.name) : undefined"
                :class="{ 'file-selected': selected.has(entry.name), 'file-cut': cutNames?.has(entry.name), 'file-move-target': entry.directory && moveTarget === filePath(directory, entry.name) }"
                @click="clickEntry(entry, $event)" @contextmenu="showMenu($event, entry)" @keydown="keyboardContext($event, entry)" @dragstart="startMove($event, entry)" @dragend="endMove">
                <td class="file-check">
                  <input type="checkbox" :aria-label="t('selectNamed', { name: entry.name })" :checked="selected.has(entry.name)" @click="clickCheckbox(entry, $event)" />
                </td>
                <td>
                  <button type="button" class="file-name" :title="entry.name" :aria-label="entry.name" :draggable="canAdd">
                    <span v-if="grid" class="grid-art">
                      <FileThumbnail v-if="!entry.directory && entry.size && previewType(entry.name)"
                        :key="entry.modifiedAt + ':' + entry.size" :path="filePath(directory, entry.name)">
                        <i class="fa-solid file-type" :class="fileTypeIcon(entry.name)" aria-hidden="true"></i>
                      </FileThumbnail>
                      <i v-else class="fa-solid file-type" :class="entry.directory ? 'fa-folder' : fileTypeIcon(entry.name)" aria-hidden="true"></i>
                    </span>
                    <i v-else class="fa-solid file-type" :class="entry.directory ? 'fa-folder' : fileTypeIcon(entry.name)" aria-hidden="true"></i>
                    <span class="entry-label">{{ entry.name }}</span>
                  </button>
                </td>
                <td class="file-size">{{ entry.directory ? '—' : fileSize(entry.size) }}</td>
                <td class="file-date"><time :datetime="entry.modifiedAt">{{ dateFormat.format(new Date(entry.modifiedAt)) }}</time></td>
                <td>
                  <div class="file-row-actions">
                    <a class="icon-btn" :href="downloadUrl(filePath(directory, entry.name))" draggable="false" download :aria-label="t('downloadNamed', { name: entry.name })" :title="t('download')"><Icon name="download" /></a>
                    <button type="button" class="icon-btn" :aria-label="t('renameNamed', { name: entry.name })" :title="t('rename')" :disabled="busy" @click="openAction({ kind: 'rename', entry }, $event.currentTarget as HTMLButtonElement)"><Icon name="edit" /></button>
                    <button type="button" class="icon-btn file-delete" :aria-label="t('deleteNamed', { name: entry.name })" :title="t('delete')" :disabled="busy" @click="openAction({ kind: 'delete', entries: [entry] }, $event.currentTarget as HTMLButtonElement)"><Icon name="trash" /></button>
                  </div>
                </td>
              </tr>
            </TransitionGroup>
          </table>
          <div v-if="box" class="selection-box" :style="box" aria-hidden="true"></div>
          <div v-if="listError" class="file-empty" role="status">
            <p>{{ listError }}</p>
            <button type="button" class="secondary" @click="load()">{{ t('retry') }}</button>
          </div>
          <div v-else-if="!initialized" class="file-empty initial-load" role="status" :aria-label="t('loadingFiles')">
            <Icon name="refresh" class="refreshing" />
          </div>
          <div v-else-if="!entries.length" class="file-empty">
            <span class="file-empty-icon"><Icon name="folder" /></span>
            <strong>{{ t('empty') }}</strong>
            <p>{{ t('drag') }}</p>
          </div>
          <div v-else-if="!sortedEntries.length" class="file-empty" role="status">
            <span class="file-empty-icon"><Icon name="search" /></span>
            <strong>{{ t('noItems') }}</strong>
            <button type="button" class="secondary" @click="resetFilters(); showHidden = true">{{ t('showAll') }}</button>
          </div>
        </div>
        <footer class="file-footer">
          <div class="file-footer-status">
            <span class="file-status-text" :class="{ 'status-error': feedback?.error }" :role="feedback?.error ? 'alert' : 'status'" :title="status">{{ status }}</span>
            <template v-if="upload">
              <progress :aria-label="t('progress')" :value="upload.percent ?? undefined" max="100"></progress>
              <strong v-if="upload.percent != null">{{ upload.percent }}%</strong>
              <button v-if="upload.percent !== 100" type="button" class="file-undo" @click="cancelUpload">{{ t('cancelUpload') }}</button>
            </template>
            <button v-if="undo && !clipboard && !upload" type="button" class="file-undo" :disabled="busy" @click="undoTransfer">
              <Icon name="undo" />{{ undoLabel }}
            </button>
          </div>
          <div v-if="clipboard || selected.size" class="file-footer-actions" role="group" :aria-label="t('selection')">
            <template v-if="clipboard && !processing">
              <button type="button" class="secondary" :disabled="busy" @click="cancelPending">{{ t('cancel') }}</button>
              <button type="button" class="primary" :disabled="!canPaste(directory)" @click="paste()">
                <Icon :name="clipboard.kind === 'move' ? 'move' : 'paste'" />{{ applyLabel }}
              </button>
            </template>
            <template v-else-if="selected.size && !clipboard">
              <button type="button" class="secondary" :disabled="busy" @click="setPending('copy')"><Icon name="copy" />{{ t('copy') }}</button>
              <button type="button" class="secondary" :disabled="busy" @click="setPending('move')"><Icon name="move" />{{ t('move') }}</button>
              <button type="button" class="secondary" :disabled="busy" @click="downloadSelection()"><Icon name="download" />{{ t('download') }}</button>
              <button type="button" class="secondary file-delete" :disabled="busy" @click="deleteSelection(undefined, $event.currentTarget as HTMLButtonElement)"><Icon name="trash" />{{ t('delete') }}</button>
              <button type="button" class="icon-btn file-clear" :aria-label="t('deselect')" :title="t('deselect')" @click="clearSelection(); restoreListFocus()"><Icon name="close" /></button>
            </template>
          </div>
        </footer>
        <Transition name="file-drop">
          <div v-if="uploadingDrag" class="file-drop-target" aria-hidden="true"><Icon name="upload" /><strong>{{ t('drop') }}</strong></div>
        </Transition>
      </div>
      <Transition name="menu">
        <div v-if="contextMenu" ref="menuElement" role="menu" class="file-context-menu" :aria-label="contextMenu.entry ? t('fileActions') : t('folderActions')" @contextmenu.prevent @keydown="menuKeyboard">
          <template v-if="contextMenu.entry">
            <button v-if="menuCount === 1" type="button" role="menuitem" @click="menuOpen(contextMenu.entry)"><Icon name="external" />{{ t('open') }}</button>
            <button type="button" role="menuitem" :disabled="busy" @click="downloadSelection(contextMenu.entry)"><Icon name="download" />{{ t('download') }}{{ menuCountLabel }}</button>
            <button type="button" role="menuitem" :disabled="busy" @click="setPending('copy', contextMenu.entry)"><Icon name="copy" />{{ t('copy') }}{{ menuCountLabel }}</button>
            <button type="button" role="menuitem" :disabled="busy" @click="setPending('move', contextMenu.entry)"><Icon name="move" />{{ t('move') }}{{ menuCountLabel }}</button>
            <button v-if="clipboard && contextMenu.entry.directory" type="button" role="menuitem" :disabled="!canPaste(filePath(directory, contextMenu.entry.name))" @click="paste(filePath(directory, contextMenu.entry.name))">
              <Icon :name="clipboard.kind === 'move' ? 'move' : 'paste'" />{{ clipboard.kind === 'move' ? t('moveTo') : t('pasteTo') }}
            </button>
            <button v-if="menuCount === 1" type="button" role="menuitem" :disabled="busy" @click="menuAction({ kind: 'rename', entry: contextMenu.entry })"><Icon name="edit" />{{ t('rename') }}</button>
            <button type="button" role="menuitem" class="file-delete" :disabled="busy" @click="deleteSelection(contextMenu.entry)"><Icon name="trash" />{{ t('delete') }}{{ menuCountLabel }}</button>
          </template>
          <template v-else>
            <button v-if="clipboard" type="button" role="menuitem" :disabled="!canPaste(directory)" @click="paste()"><Icon :name="clipboard.kind === 'move' ? 'move' : 'paste'" />{{ applyLabel }}</button>
            <button type="button" role="menuitem" :disabled="!canAdd" @click="dismissMenu(true); fileInput?.click()"><Icon name="upload" />{{ t('uploadFiles') }}</button>
            <button type="button" role="menuitem" :disabled="!canAdd" @click="dismissMenu(true); pickDirectory()"><Icon name="folder" />{{ t('uploadDir') }}</button>
            <button type="button" role="menuitem" :disabled="!canAdd" @click="menuAction({ kind: 'mkdir' })"><Icon name="folderPlus" />{{ t('newDir') }}</button>
            <button type="button" role="menuitem" @click="dismissMenu(true); load()"><Icon name="refresh" />{{ t('refresh') }}</button>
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
.selection-box { position: absolute; pointer-events: none; border: 1px solid var(--on-tint); background: color-mix(in srgb, var(--on-tint) 15%, transparent); border-radius: 3px }
.file-list { position: relative; flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain }
.file-location { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 8px 12px; border-bottom: 1px solid var(--line) }
.file-up:disabled { opacity: .35; cursor: default }
.file-breadcrumbs { display: flex; flex: 1; align-items: center; min-width: 0; max-height: 62px; overflow: auto; gap: 4px; flex-wrap: wrap; font-size: 13px }
.file-breadcrumbs :is(button, span) { min-width: 0; max-width: 100%; padding: 3px 6px; border-radius: 5px; overflow-wrap: anywhere }
.file-breadcrumbs button:hover { background: var(--soft) }
.file-breadcrumbs .icon { width: 12px; height: 12px; color: var(--muted) }
.file-breadcrumbs [aria-current] { font-weight: 650; color: var(--on-tint); background: var(--tint) }
.file-empty { min-height: calc(100% - 40px); padding: 18px; display: grid; align-content: center; justify-items: center; gap: 5px; color: var(--muted); font-size: 13px; text-align: center }
.file-empty strong { color: var(--text); font-size: 15px }
.file-empty-icon { display: grid; place-items: center; width: 40px; height: 40px; margin-bottom: 4px; border-radius: 10px; color: var(--on-tint); background: var(--tint) }
.file-table { width: 100%; table-layout: fixed; font-size: 13px }
.file-table th { position: sticky; top: 0; z-index: 1; padding-block: 9px; color: var(--muted); font-size: 12px; font-weight: 600; text-align: left; background: var(--soft) }
.file-table th:nth-child(2) { padding-left: 12px }
.file-table .file-check { width: 40px; padding-inline: 0; text-align: center }
.file-check input { width: 16px; height: 16px; padding: 0; vertical-align: middle; accent-color: var(--accent); cursor: pointer }
.file-sort { display: inline-flex; align-items: center; gap: 6px; text-align: left }
.file-sort .icon { width: 13px; height: 13px }
.file-sort:hover, th[aria-sort] .file-sort { color: var(--on-tint) }
.file-table:not(.file-grid) tbody tr { position: relative; cursor: pointer }
/* Anchor to the row, but generate inside a cell to avoid an anonymous table column. */
.file-table:not(.file-grid) tbody tr:not(:last-child) > .file-check::after {
  content: "";
  position: absolute;
  inset: auto 0 0;
  height: 1px;
  background: var(--line);
  pointer-events: none;
  transition: opacity .15s ease;
}
.file-table:not(.file-grid) tbody tr.entry-move > .file-check::after { opacity: .25 }
.file-table tbody tr { transition: background-color .15s }
.file-table tbody tr:is(:hover, :active) { background: color-mix(in srgb, var(--soft), transparent 50%) }
.file-table tbody tr:is(.file-selected, .file-move-target), .file-browser .file-move-target { background: var(--tint); color: var(--on-tint) }
.file-table tbody tr.file-cut .file-name { opacity: .55 }
.file-browser .file-move-target { outline: 1px dashed var(--on-tint); outline-offset: -1px }
.file-name { display: flex; align-items: center; gap: 10px; width: 100%; padding: 9px 12px; text-align: left }
.file-table:not(.file-grid) .file-name { width: fit-content; max-width: 100% }
.file-name:hover { color: var(--on-tint) }
.file-type { display: grid; flex: none; place-items: center; width: 29px; height: 29px; border-radius: 7px; font-size: 15px; color: var(--file-icon-color, var(--on-tint)); background: color-mix(in srgb, currentColor 12%, var(--panel)) }
.file-type:is(.fa-file-image, .fa-file-code) { --file-icon-color: light-dark(#545ba3, #aeb5ff) }
.file-type:is(.fa-file-audio, .fa-file-video) { --file-icon-color: light-dark(#8753a2, #dab1eb) }
.file-type:is(.fa-file-word, .fa-file-lines) { --file-icon-color: light-dark(#3a6295, #9dc8ff) }
.file-type:is(.fa-file-excel, .fa-file-csv) { --file-icon-color: light-dark(#347456, #99d7b5) }
.file-type:is(.fa-file-zipper, .fa-file-powerpoint) { --file-icon-color: light-dark(#886326, #e9ca92) }
.file-type.fa-file { --file-icon-color: var(--muted) }
.file-name .entry-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600 }
.file-size { width: 100px; color: var(--muted); font-variant-numeric: tabular-nums }
.file-date { width: 170px; color: var(--muted); font-variant-numeric: tabular-nums }
.file-actions-heading { width: 125px; padding-left: 8px }
.file-row-actions { display: flex; align-items: center; gap: 2px }
.file-row-actions .icon-btn { width: 32px; height: 32px }
.file-delete:hover { color: var(--error) }
.file-footer { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 8px; flex: 0 0 54px; padding-inline: 12px; border-top: 1px solid var(--line); background: var(--soft); font-size: 13px }
.file-footer-status, .file-footer-actions { display: flex; align-items: center; gap: 7px; min-width: 0 }
.file-footer-status { color: var(--muted) }
.file-footer-actions { justify-content: flex-end }
.file-status-text { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; min-width: 0; overflow: hidden; overflow-wrap: anywhere; line-height: 1.3 }
.file-status-text.status-error { color: var(--error) }
.file-footer :is(.secondary, .primary) { min-height: 32px; padding: 4px 9px; gap: 5px; font-size: 13px; white-space: nowrap }
.file-footer .icon { width: 15px; height: 15px }
.file-footer .file-delete:hover { color: var(--error) }
.file-footer .file-clear { width: 32px; height: 32px }
.file-footer .file-clear:hover { background: var(--panel) }
.file-footer progress { width: min(180px, 30%); height: 7px; flex: none; accent-color: var(--accent) }
.file-footer strong { font-variant-numeric: tabular-nums }
.file-undo { display: inline-flex; flex: none; align-items: center; gap: 4px; padding: 4px 6px; border-radius: 6px; color: var(--on-tint); font-weight: 650 }
.file-undo:hover:not(:disabled) { background: var(--tint) }
.file-drop-target { position: absolute; z-index: 2; inset: 5px; display: grid; align-content: center; justify-items: center; gap: 8px; padding: 16px; pointer-events: none; border: 2px dashed var(--on-tint); border-radius: 10px; color: var(--on-tint); background: color-mix(in srgb, var(--tint) 92%, transparent); text-align: center }
.file-drop-target .icon { width: 26px; height: 26px }
.file-drop-enter-active, .file-drop-leave-active { transition: opacity .16s ease }
.file-drop-enter-from, .file-drop-leave-to { opacity: 0 }
.file-context-menu { position: fixed; z-index: 4; display: grid; width: 160px; padding: 4px; border: 1px solid var(--line); border-radius: 10px; background: var(--panel); box-shadow: 0 8px 25px #101b1724; transform-origin: top left }
.file-context-menu > :is(a, button) { display: flex; align-items: center; gap: 8px; min-height: 34px; padding: 5px 8px; border-radius: 6px; font-size: 13px; text-align: start }
.file-context-menu > :is(a, button):is(:hover, :active):not(:disabled) { background: var(--soft) }
.file-context-menu .icon { width: 16px; height: 16px }
.file-context-menu.menu-leave-active { pointer-events: none }

@media (max-width: 650px) {
  .site-dialog.local-files { width: calc(100% - 20px); height: min(750px, calc(100dvh - 24px)); padding: 13px }
  .file-heading { grid-template-columns: 1fr auto }
  .file-close { grid-column: 2 }
  .file-toolbar { grid-column: 1/-1; grid-row: 2; justify-self: start }
  .file-date { display: none }
  .file-size { width: 75px }
  .file-name { padding-inline: 10px; gap: 7px }
  .file-footer { grid-template-columns: minmax(0, 1fr); gap: 2px; flex-basis: auto; min-height: 44px; padding-block: 5px }
  .file-footer-actions { justify-content: flex-start }
}
@media (max-width: 420px) {
  .file-table .file-check { width: 26px }
  .file-size { display: none }
  .file-actions-heading { width: 100px }
  .file-row-actions { gap: 0 }
  .file-row-actions .icon-btn { width: 30px }
  .file-toolbar button { padding: 6px 8px; gap: 4px }
  .file-footer { padding-inline: 8px }
  .file-footer-actions { gap: 4px }
  .file-footer :is(.secondary, .primary) { padding-inline: 6px }
}

@media (max-width: 650px) {
  .file-table:not(.file-grid) tbody { display: block }
  .file-table:not(.file-grid) tbody tr { display: grid; grid-template-columns: 38px minmax(0, 1fr) 75px 115px }
  .file-table:not(.file-grid) tbody td { min-width: 0; align-content: center }
}
@media (max-width: 420px) {
  .file-table:not(.file-grid) tbody tr { grid-template-columns: 26px minmax(0, 1fr) 100px }
}
.file-grid { display: block }
.file-grid thead { display: block; position: sticky; top: 0; z-index: 1; background: var(--soft) }
.file-grid thead tr { display: flex; align-items: center; gap: 12px }
.file-grid thead th { display: block; width: auto; padding: 8px 4px }
.file-grid thead .file-check { width: 40px }
.file-grid thead .file-actions-heading { display: none }
@media (max-width: 650px) {
  .file-table { display: block }
  .file-table thead { display: block; position: sticky; top: 0; z-index: 1; background: var(--soft) }
  .file-table thead tr { display: flex; align-items: center; gap: 12px }
  .file-table thead th { display: block; width: auto; padding: 8px 4px }
  .file-table thead .file-check { width: 38px }
  .file-table thead .file-actions-heading { display: none }
}
.file-grid tbody { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(145px, 100%), 1fr)); gap: 12px; padding: 12px }
.file-grid tbody:empty { padding: 0 }
.file-grid tbody tr { position: relative; display: flex; flex-direction: column; min-width: 0; padding: 8px 6px 4px; border: 1px solid var(--line); border-radius: 10px }
.file-grid tbody .file-check { position: absolute; z-index: 1; top: 10px; left: 10px; width: 24px; height: 24px; border-radius: 6px; background: var(--panel); display: grid; place-items: center }
.file-grid .file-name { flex-direction: column; gap: 8px; padding: 0 1px 2px }
.file-grid .file-name .entry-label { max-width: 100% }
.file-grid .grid-art { display: grid; place-items: center; width: 100%; height: 132px; overflow: hidden; border-radius: 8px; background: var(--bg); pointer-events: none }
.file-grid .file-type { width: 68px; height: 68px; font-size: 34px; border-radius: 12px }
.file-grid td.file-size { display: block; text-align: center; width: auto; font-size: 12px }
.file-grid td.file-date { display: none }
.file-grid .file-row-actions { justify-content: center }
@media (max-width: 480px) {
  .file-grid tbody { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; padding: 7px }
  .file-table thead tr { gap: 4px }
  .file-table thead .file-check { width: 26px }
  .file-grid .grid-art { height: 110px }
  .file-grid .file-type { width: 54px; height: 54px; font-size: 26px }
  .file-location { gap: 5px; padding: 6px 8px }
}

.file-heading, .file-location, .file-empty:not(.initial-load) { animation: files-in .22s ease-out both }
.file-location { position: relative; z-index: 2 }
.file-table tbody { position: relative }
.file-table tbody tr:is(.entry-enter-active, .entry-leave-active, .entry-move) { transition: opacity .18s ease, transform .2s ease }
.entry-enter-from, .entry-leave-to { opacity: 0; transform: translateY(5px) }
.file-table tbody tr.entry-leave-active { position: absolute; pointer-events: none }
.refreshing { animation: files-spin .85s linear .14s infinite }
.initial-load { animation: files-in .18s ease .14s backwards }
@keyframes files-spin { to { transform: rotate(360deg) } }
@keyframes files-in { from { opacity: 0; transform: translateY(6px) } }
</style>
