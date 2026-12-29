import { computed, ref, type ComputedRef, type Ref } from 'vue'
import type { FileSelection, LocalEntry } from '../localFiles'

export function useSelection(directory: Ref<string>, entries: ComputedRef<LocalEntry[]>) {
  const selected = ref(new Set<string>())
  const selectionAnchor = ref<string>()
  const allSelected = computed(() => entries.value.length > 0 && selected.value.size === entries.value.length)

  function replaceSelection(names: Set<string>) {
    selected.value = names
    selectionAnchor.value = undefined
  }

  function clearSelection() {
    replaceSelection(new Set())
  }

  function selectAll(checked: boolean) {
    replaceSelection(new Set(checked ? entries.value.map(entry => entry.name) : []))
  }

  function selectEntry(entry: LocalEntry, checked: boolean, range: boolean) {
    const start = range ? entries.value.findIndex(item => item.name === selectionAnchor.value) : -1
    const end = entries.value.indexOf(entry)
    const names = start >= 0 && end >= 0
      ? entries.value.slice(Math.min(start, end), Math.max(start, end) + 1).map(item => item.name)
      : [entry.name]
    for (const name of names) {
      if (checked) selected.value.add(name)
      else selected.value.delete(name)
    }
    if (start < 0) selectionAnchor.value = entry.name
  }

  function clickCheckbox(entry: LocalEntry, event: MouseEvent) {
    selectEntry(entry, event.shiftKey || !selected.value.has(entry.name), event.shiftKey)
    // A shift-click on an already selected checkbox keeps that checkbox checked.
    const checkbox = event.currentTarget as HTMLInputElement
    checkbox.checked = selected.value.has(entry.name)
  }

  function selectionFor(entry?: LocalEntry): FileSelection {
    const names = entry && !selected.value.has(entry.name) ? [entry.name] : [...selected.value]
    return { source: directory.value, names }
  }

  function reconcile() {
    const names = new Set(entries.value.map(entry => entry.name))
    selected.value = new Set([...selected.value].filter(name => names.has(name)))
    if (selectionAnchor.value && !names.has(selectionAnchor.value)) selectionAnchor.value = undefined
  }

  return { selected, allSelected, replaceSelection, selectAll, selectEntry, clickCheckbox, selectionFor, clearSelection, reconcile }
}
