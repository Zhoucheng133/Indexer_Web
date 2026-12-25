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

const fileTypeExtensions = {
  'fa-file-image': 'apng avif bmp gif heic heif ico jpeg jpg png psd raw svg tif tiff webp',
  'fa-file-audio': 'aac aiff flac m4a mid mp3 oga ogg opus wav wma',
  'fa-file-video': 'avi flv m4v mkv mov mp4 mpeg mpg ogv webm wmv',
  'fa-file-zipper': '7z bz2 gz rar tar tgz xz zip zst',
  'fa-file-pdf': 'pdf',
  'fa-file-word': 'doc docm docx odt rtf',
  'fa-file-excel': 'ods xls xlsm xlsx',
  'fa-file-csv': 'csv tsv',
  'fa-file-powerpoint': 'odp ppt pptm pptx',
  'fa-file-lines': 'log markdown md txt',
  'fa-file-code': 'c cpp cs css go h hpp html java js json jsx kt lua php py rb rs sh sql toml ts tsx vue xml yaml yml',
}

const fileTypeIcons = new Map(Object.entries(fileTypeExtensions).flatMap(([icon, extensions]) =>
  extensions.split(' ').map(extension => [extension, icon] as const),
))

export function fileTypeIcon(name: string) {
  const dot = name.lastIndexOf('.')
  return (dot >= 0 && fileTypeIcons.get(name.slice(dot + 1).toLowerCase())) || 'fa-file'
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

const previewTypes = {
  image: /\.(apng|avif|bmp|gif|ico|jpe?g|png|svg|webp)$/i,
  video: /\.(m4v|mov|mp4|ogv|webm)$/i,
  audio: /\.(aac|flac|m4a|mp3|oga|ogg|opus|wav)$/i,
  pdf: /\.pdf$/i,
} as const

export function previewType(name: string) {
  return (Object.keys(previewTypes) as (keyof typeof previewTypes)[]).find(type => previewTypes[type].test(name))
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

async function collectDrop(entry: FileSystemEntry, parent: string, output: UploadEntry[]) {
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
    const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject))
    if (!batch.length) return
    for (const child of batch) await collectDrop(child, path, output)
  }
}

export async function droppedEntries(transfer: DataTransfer): Promise<UploadEntry[]> {
  const items = Array.from(transfer.items).filter(item => item.kind === 'file')
  if (!items.length) return Array.from(transfer.files, file => ({ path: file.name, file }))
  const selected = items.map(item => {
    const entry = item.webkitGetAsEntry?.()
    return entry || item.getAsFile()
  })
  const result: UploadEntry[] = []
  for (const item of selected) {
    if (item instanceof File) result.push({ path: item.name, file: item })
    else if (item) await collectDrop(item, '', result)
  }
  return result
}

export async function selectedDirectory(directory: FileSystemDirectoryHandle): Promise<UploadEntry[]> {
  const result: UploadEntry[] = []
  async function collect(handle: FileSystemDirectoryHandle, parent: string) {
    const path = filePath(parent, handle.name)
    result.push({ path })
    for await (const child of handle.values()) {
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
