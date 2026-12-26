export interface LocalEntry {
  name: string
  directory: boolean
  size: number
  modifiedAt: string
}

export type FileAction = { kind: 'mkdir' } | { kind: 'rename', entry: LocalEntry } | { kind: 'delete', entries: LocalEntry[] }

export interface UploadEntry {
  path: string
  file?: File
}

export type FileSelection = { source: string, names: string[] }
export type TransferKind = 'copy' | 'move'
export type Feedback = { text: string, error?: boolean }

export const categories = {
  all: 'allTypes', folder: 'folder', image: 'image', video: 'video', audio: 'audio',
  document: 'document', code: 'code', archive: 'archive', other: 'other',
}
export type Category = keyof typeof categories

type FileType = {
  category: Exclude<Category, 'all' | 'folder'>
  icon: string
  preview?: 'image' | 'video' | 'audio' | 'pdf' | 'text'
}

const fileTypes = new Map<string, FileType>()
function register(extensions: string, category: FileType['category'], icon: string, preview?: FileType['preview']) {
  for (const ext of extensions.split(' ')) fileTypes.set(ext, { category, icon, preview })
}

register('apng avif bmp gif ico jfif jpeg jpg png svg webp', 'image', 'fa-file-image', 'image')
register('heic heif psd raw tif tiff', 'image', 'fa-file-image')
register('aac flac m4a mp3 oga ogg opus wav', 'audio', 'fa-file-audio', 'audio')
register('aiff mid wma', 'audio', 'fa-file-audio')
register('m4v mov mp4 ogv webm', 'video', 'fa-file-video', 'video')
register('avi flv mkv mpeg mpg wmv', 'video', 'fa-file-video')
register('7z bz2 gz rar tar tgz xz zip zst', 'archive', 'fa-file-zipper')
register('pdf', 'document', 'fa-file-pdf', 'pdf')
register('doc docm docx odt rtf', 'document', 'fa-file-word')
register('ods xls xlsm xlsx', 'document', 'fa-file-excel')
register('csv tsv', 'document', 'fa-file-csv', 'text')
register('odp ppt pptm pptx', 'document', 'fa-file-powerpoint')
register('log markdown md txt ini srt vtt', 'document', 'fa-file-lines', 'text')
register('c cpp cs css dart go h hpp htm html java js json jsx kt lua mjs php py rb rs scss sh sql swift toml ts tsx vue xml yaml yml',
  'code', 'fa-file-code', 'text')

function fileType(name: string) {
  const dot = name.lastIndexOf('.')
  return dot >= 0 ? fileTypes.get(name.slice(dot + 1).toLowerCase()) : undefined
}

export function fileTypeIcon(name: string) {
  return fileType(name)?.icon ?? 'fa-file'
}

export function fileCategory(entry: LocalEntry): Category {
  return entry.directory ? 'folder' : fileType(entry.name)?.category ?? 'other'
}

export function previewType(name: string) {
  return fileType(name)?.preview
}

export function filePath(parent: string, name: string) {
  return parent ? parent + '/' + name : name
}

export function downloadUrl(path: string) {
  return '/api/files/download?' + new URLSearchParams({ path })
}

export function previewUrl(path: string) {
  return '/api/files/preview?' + new URLSearchParams({ path })
}

export function fileSize(bytes: number) {
  if (bytes < 1024) return bytes + ' B'
  const units = ['KiB', 'MiB', 'GiB', 'TiB']
  let unit = 0
  bytes /= 1024
  while (bytes >= 1024 && unit < units.length - 1) {
    bytes /= 1024
    unit++
  }
  return bytes.toFixed(1) + ' ' + units[unit]
}

async function collectDrop(entry: FileSystemEntry, parent: string, output: UploadEntry[], signal: AbortSignal) {
  signal.throwIfAborted()
  const path = filePath(parent, entry.name)
  if (!entry.isDirectory) {
    const file = await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject))
    output.push({ path, file })
    return
  }
  output.push({ path })
  const reader = (entry as FileSystemDirectoryEntry).createReader()
  // Browsers may return directory entries in batches.
  for (;;) {
    signal.throwIfAborted()
    const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject))
    if (!batch.length) return
    for (const child of batch) await collectDrop(child, path, output, signal)
  }
}

export async function droppedEntries(transfer: DataTransfer, signal: AbortSignal): Promise<UploadEntry[]> {
  const items = Array.from(transfer.items).filter(item => item.kind === 'file')
  if (!items.length) return Array.from(transfer.files, file => ({ path: file.name, file }))
  const selected = items.map(item => {
    const entry = item.webkitGetAsEntry?.()
    return entry || item.getAsFile()
  })
  const result: UploadEntry[] = []
  for (const item of selected) {
    if (item instanceof File) result.push({ path: item.name, file: item })
    else if (item) await collectDrop(item, '', result, signal)
  }
  return result
}

export async function selectedDirectory(directory: FileSystemDirectoryHandle, signal: AbortSignal): Promise<UploadEntry[]> {
  const result: UploadEntry[] = []
  async function collect(handle: FileSystemDirectoryHandle, parent: string) {
    const path = filePath(parent, handle.name)
    result.push({ path })
    for await (const child of handle.values()) {
      signal.throwIfAborted()
      if (child.kind === 'directory') await collect(child, path)
      else result.push({ path: filePath(path, child.name), file: await child.getFile() })
    }
  }
  await collect(directory, '')
  return result
}

export function uploadForm(entries: UploadEntry[]) {
  const form = new FormData()
  for (const entry of entries) {
    const path = encodeURIComponent(entry.path)
    if (entry.file) form.append('file:' + path, entry.file, 'upload')
    else form.append('dir:' + path, '')
  }
  return form
}

export function insideSelection(destination: string, selection: FileSelection) {
  return selection.names.some(name => {
    const source = filePath(selection.source, name)
    return destination === source || destination.startsWith(source + '/')
  })
}
