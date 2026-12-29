import { expect, test } from 'bun:test'
import { computed, effectScope, ref } from 'vue'
import { fileCategory, insideSelection, previewType, type LocalEntry } from '../src/localFiles'
import { api } from '../src/api'
import { useFileBrowser, visibleEntries } from '../src/files/useFileBrowser'
import { boxedNames } from '../src/files/useBoxSelection'
import { useSelection } from '../src/files/useSelection'

function item(name: string, size = 1, directory = false): LocalEntry {
  return { name, size, directory, modifiedAt: '2026-12-24T00:00:00Z' }
}

const items = [item('img10.PNG', 10), item('.hidden'), item('img2.png', 2), item('folder.jpg', 0, true)]

test('type, preview and directory handling', () => {
  expect(fileCategory(item('folder.jpg', 0, true))).toBe('folder')
  expect(fileCategory(item('a.HEIC'))).toBe('image')
  expect(previewType('a.HEIC')).toBeUndefined()
  expect(previewType('a.HTML')).toBe('text')
  expect(previewType('a.MOV')).toBe('video')
  expect(previewType('notes.csv')).toBe('text')
})

test('filtering, numeric order and folders first do not mutate the original list', () => {
  const names = (entries: LocalEntry[]) => entries.map(entry => entry.name)
  expect(names(visibleEntries(items, ' IMG ', 'image', true, 'name', 'ascending'))).toEqual(['img2.png', 'img10.PNG'])
  expect(names(visibleEntries(items, '', 'all', false, 'size', 'descending'))).toEqual(['folder.jpg', 'img10.PNG', 'img2.png'])
  expect(names(items)).toEqual(['img10.PNG', '.hidden', 'img2.png', 'folder.jpg'])
})

test('select all and shift ranges use visible order and refresh removes missing items', () => {
  const source = ref(items)
  const visible = computed(() => visibleEntries(source.value, '', 'all', false, 'name', 'ascending'))
  const selection = useSelection(ref('albums'), visible)
  selection.selectAll(true)
  expect(selection.selectionFor()).toEqual({ source: 'albums', names: ['folder.jpg', 'img2.png', 'img10.PNG'] })
  selection.clearSelection()
  selection.selectEntry(visible.value[1]!, true, false)
  selection.selectEntry(visible.value[2]!, true, true)
  expect(selection.selectionFor().names).toEqual(['img2.png', 'img10.PNG'])
  expect(selection.selectionFor(visible.value[0]!).names).toEqual(['folder.jpg'])
  source.value = [item('img2.png')]
  selection.reconcile()
  expect(selection.selectionFor().names).toEqual(['img2.png'])
  expect(selection.allSelected.value).toBe(true)
})

test('box selection intersects rows and grid cells and recomputes from the original selection', () => {
  const cells = [
    { name: 'a', left: 0, right: 40, top: 0, bottom: 40 },
    { name: 'b', left: 50, right: 90, top: 0, bottom: 40 },
    { name: 'c', left: 0, right: 40, top: 50, bottom: 90 },
  ]
  const initial = new Set(['a', 'c'])
  const area = { left: 20, right: 60, top: 20, bottom: 50 }
  expect([...boxedNames(cells, area, initial, 'replace')]).toEqual(['a', 'b'])
  expect([...boxedNames(cells, area, initial, 'add')]).toEqual(['a', 'c', 'b'])
  expect([...boxedNames(cells, area, initial, 'toggle')]).toEqual(['c', 'b'])
  expect([...boxedNames(cells, { ...area, right: 20 }, initial, 'toggle')]).toEqual(['c'])
  expect([...initial]).toEqual(['a', 'c'])
})

test('move and paste exclude descendants without rejecting similar names', () => {
  const selection = { source: 'docs', names: ['assets'] }
  expect(insideSelection('docs/assets', selection)).toBe(true)
  expect(insideSelection('docs/assets/img', selection)).toBe(true)
  expect(insideSelection('docs/assets-old', selection)).toBe(false)
})

test('cancelling a directory upload stops traversal before reading the next file', async () => {
  const { selectedDirectory } = await import('../src/localFiles')
  const controller = new AbortController()
  let read = false
  const directory = {
    name: 'folder',
    async *values() {
      controller.abort()
      yield { kind: 'file', name: 'item.txt', getFile() { read = true } }
    },
  } as unknown as FileSystemDirectoryHandle
  await expect(selectedDirectory(directory, controller.signal)).rejects.toThrow()
  expect(read).toBe(false)
})

test('navigation keeps the current list until the latest request finishes', async () => {
  const scope = effectScope()
  const browser = scope.run(() => useFileBrowser())!
  const adapter = api.defaults.adapter
  const pending: ((data: LocalEntry[]) => void)[] = []
  api.defaults.adapter = config => new Promise(resolve => {
    pending.push(data => resolve({ data, config, status: 200, statusText: 'OK', headers: {} }))
  })
  try {
    const first = browser.load()
    pending.shift()!([item('current.txt')])
    await first
    browser.query.value = 'current'
    browser.selectAll(true)
    const slow = browser.load('slow')
    const next = browser.load('next')
    expect(browser.loading.value).toBe(true)
    expect(browser.directory.value).toBe('')
    expect(browser.sortedEntries.value.map(entry => entry.name)).toEqual(['current.txt'])
    expect(browser.selected.value.has('current.txt')).toBe(true)
    pending.pop()!([item('next.txt')])
    await next
    pending.shift()!([item('stale.txt')])
    await slow
    expect(browser.directory.value).toBe('next')
    expect(browser.sortedEntries.value.map(entry => entry.name)).toEqual(['next.txt'])
    expect(browser.selected.value.size).toBe(0)
    expect(browser.loading.value).toBe(false)
    expect(browser.listError.value).toBe('')
  } finally {
    api.defaults.adapter = adapter
    scope.stop()
  }
})
