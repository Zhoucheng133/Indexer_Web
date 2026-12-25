import { onUnmounted, ref, useTemplateRef, type Ref } from 'vue'
import { api, errorMessage } from '../api'
import { filePath, selectedDirectory, uploadForm, type UploadEntry, type Feedback } from '../localFiles'

export function useUploads(
  directory: Ref<string>, processing: Ref<string>, feedback: Ref<Feedback | undefined>, refresh: () => void,
) {
  const fileInput = ref<HTMLInputElement>()
  const directoryInput = useTemplateRef<HTMLInputElement>('directoryInput')
  const upload = ref<{ directory: string, percent: number | null, label: string } | null>(null)
  let transferring: AbortController | undefined

  async function startUpload(collect: (signal: AbortSignal) => Promise<UploadEntry[]>) {
    if (upload.value || processing.value) return
    const path = directory.value
    const request = new AbortController()
    transferring = request
    feedback.value = undefined
    upload.value = { directory: path ? filePath('data', path) : 'data', percent: null, label: '正在读取文件…' }
    try {
      const items = await collect(request.signal)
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
      feedback.value = { text: `已上传 ${count} 项` }
      if (path === directory.value) refresh()
    } catch (e) {
      if (request.signal.aborted || (e instanceof DOMException && e.name === 'AbortError')) return
      feedback.value = { text: e instanceof DOMException ? '无法读取所选文件或文件夹' : errorMessage(e), error: true }
    } finally {
      upload.value = null
      transferring = undefined
    }
  }

  function pickDirectory() {
    const browser = window as Window & { showDirectoryPicker?: () => Promise<FileSystemDirectoryHandle> }
    const pick = browser.showDirectoryPicker
    if (pick) {
      void startUpload(async signal => selectedDirectory(await pick.call(browser), signal))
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

  function cancelUpload() {
    if (!transferring || upload.value?.percent === 100) return
    transferring.abort()
    feedback.value = { text: '已取消上传' }
  }

  onUnmounted(() => transferring?.abort())

  return { upload, fileInput, startUpload, picked, pickDirectory, cancelUpload }
}
