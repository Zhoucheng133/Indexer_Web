import { isAxiosError } from 'axios'
import { computed, ref, type Ref } from 'vue'
import { api, errorMessage } from '../api'
import { downloadUrl, filePath, insideSelection, type FileSelection, type TransferKind, type Feedback } from '../localFiles'

interface TransferContext {
  directory: Ref<string>
  dialog: Ref<HTMLDialogElement | undefined>
  busy: Ref<boolean>
  canAdd: Ref<boolean>
  processing: Ref<string>
  feedback: Ref<Feedback | undefined>
  refresh: () => void
  clearSelection: () => void
  restoreListFocus: () => void
}

export function useTransfers(context: TransferContext) {
  const { directory, dialog, busy, canAdd, processing, feedback, refresh, clearSelection, restoreListFocus } = context
  const clipboard = ref<FileSelection & { kind: TransferKind }>()
  const undo = ref<{ id: string, kind: TransferKind, source: string, destination: string }>()
  const cutNames = computed(() => clipboard.value?.kind === 'move' && clipboard.value.source === directory.value
    ? new Set(clipboard.value.names) : undefined)
  const undoLabel = computed(() => undo.value?.kind === 'move' ? '撤销移动' : '撤销复制')
  const applyLabel = computed(() => clipboard.value?.kind === 'move' ? '移动到此处' : '粘贴到此处')

  function canPaste(destination: string) {
    const pending = clipboard.value
    return !!pending && canAdd.value && (pending.kind !== 'move' || destination !== pending.source) && !insideSelection(destination, pending)
  }

  function setPending(kind: TransferKind, selection: FileSelection) {
    if (busy.value || !selection.names.length) return
    clipboard.value = { ...selection, kind }
    feedback.value = undefined
    clearSelection()
  }

  function cancelPending() {
    clipboard.value = undefined
    feedback.value = { text: '已取消待执行操作' }
    restoreListFocus()
  }

  function paste(destination = directory.value) {
    const pending = clipboard.value
    if (pending && canPaste(destination)) void transfer(pending.kind, pending, destination)
  }

  async function transfer(kind: TransferKind, selection: FileSelection, destination: string) {
    if (busy.value) return
    processing.value = kind === 'copy' ? '正在复制…' : '正在移动…'
    feedback.value = undefined
    restoreListFocus()
    try {
      const response = await api.post('/files/transfer', { source: selection.source || '.', names: selection.names, kind }, {
        params: { path: destination || '.' },
        timeout: 0,
      })
      const id = response.headers['x-file-undo']
      undo.value = typeof id === 'string' ? { id, kind, source: selection.source, destination } : undefined
      clipboard.value = undefined
      if (directory.value === selection.source) clearSelection()
      feedback.value = { text: `${kind === 'copy' ? '已复制' : '已移动'} ${selection.names.length} 项` }
      if (directory.value === selection.source || directory.value === destination) refresh()
    } catch (e) {
      feedback.value = { text: errorMessage(e), error: true }
    } finally {
      processing.value = ''
      restoreListFocus()
    }
  }

  async function undoTransfer() {
    const previous = undo.value
    if (!previous || busy.value) return
    const label = undoLabel.value
    processing.value = '正在撤销…'
    feedback.value = undefined
    try {
      await api.post('/files/transfer/undo', { id: previous.id }, { timeout: 0 })
      undo.value = undefined
      feedback.value = { text: `已${label}` }
      if (directory.value === previous.source || directory.value === previous.destination) refresh()
    } catch (e) {
      if (isAxiosError(e) && e.response?.status === 410) undo.value = undefined
      feedback.value = { text: errorMessage(e), error: true }
    } finally {
      processing.value = ''
      restoreListFocus()
    }
  }

  async function downloadSelection(selection: FileSelection) {
    const { source, names } = selection
    const firstName = names[0]
    if (!firstName || busy.value) return
    processing.value = '正在准备下载…'
    feedback.value = undefined
    try {
      let url: string
      if (names.length === 1) {
        url = downloadUrl(filePath(source, firstName))
      } else {
        const response = await api.post<{ url: string }>('/files/downloads', { names }, { params: { path: source || '.' } })
        url = response.data.url
      }
      const link = document.createElement('a')
      link.href = url
      link.download = ''
      link.hidden = true
      const container = dialog.value ?? document.body
      container.append(link)
      link.click()
      link.remove()
    } catch (e) {
      feedback.value = { text: errorMessage(e), error: true }
    } finally {
      processing.value = ''
    }
  }

  return { clipboard, cutNames, undo, undoLabel, applyLabel, setPending, cancelPending, canPaste, paste,
    transfer, undoTransfer, downloadSelection }
}
