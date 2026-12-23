export interface LocalEntry {
  name: string
  directory: boolean
  size: number
  modifiedAt: string
}

export type FileAction = { kind: 'mkdir' } | { kind: 'rename' | 'delete', entry: LocalEntry }

export interface UploadEntry {
  path: string
  file?: File
}

export function filePath(parent: string, name: string) {
  return parent ? parent + '/' + name : name
}

export function downloadUrl(path: string) {
  return '/api/files/download?' + new URLSearchParams({ path })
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
