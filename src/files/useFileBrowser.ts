import { locale } from '../i18n'
import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue'
import { api, errorMessage } from '../api'
import { fileCategory, type Category, type LocalEntry } from '../localFiles'
import { useSelection } from './useSelection'

export const columns = [
  { key: 'name', label: 'name' },
  { key: 'size', label: 'size' },
  { key: 'modifiedAt', label: 'modified' },
] as const
type SortKey = (typeof columns)[number]['key']
const byName = computed(() => new Intl.Collator(locale.value, { numeric: true, sensitivity: 'base' }))

export function visibleEntries(entries: LocalEntry[], query: string, category: Category, showHidden: boolean,
  sortKey: SortKey, sortDirection: 'ascending' | 'descending') {
  const term = query.trim().toLowerCase()
  return entries.filter(entry =>
    (showHidden || !entry.name.startsWith('.')) &&
    (category === 'all' || fileCategory(entry) === category) &&
    entry.name.toLowerCase().includes(term),
  ).sort((a, b) => {
    if (a.directory !== b.directory) return a.directory ? -1 : 1
    const comparison = sortKey === 'size' ? a.size - b.size
      : sortKey === 'modifiedAt' ? Date.parse(a.modifiedAt) - Date.parse(b.modifiedAt)
      : byName.value.compare(a.name, b.name)
    return (comparison || byName.value.compare(a.name, b.name)) * (sortDirection === 'ascending' ? 1 : -1)
  })
}

export function useFileBrowser() {
  const directory = ref('')
  const entries = shallowRef<LocalEntry[]>([])
  const loading = ref(false)
  const initialized = ref(false)
  const listError = ref('')
  let listing: AbortController | undefined

  const breadcrumbs = computed(() => {
    const parts = directory.value ? directory.value.split('/') : []
    return [{ name: 'data', path: '' }, ...parts.map((name, i) => ({ name, path: parts.slice(0, i + 1).join('/') }))]
  })
  const parent = computed(() => breadcrumbs.value.at(-2)?.path ?? '')

  const query = ref('')
  const category = ref<Category>('all')
  const showHidden = ref(true)
  const grid = ref(false)
  function resetFilters() {
    query.value = ''
    category.value = 'all'
  }

  const sortKey = ref<SortKey>('name')
  const sortDirection = ref<'ascending' | 'descending'>('ascending')
  const sortedEntries = computed(() => visibleEntries(entries.value, query.value, category.value, showHidden.value, sortKey.value, sortDirection.value))
  const selection = useSelection(directory, sortedEntries)
  watch([query, category, showHidden], selection.clearSelection, { flush: 'sync' })

  function sortBy(key: SortKey) {
    sortDirection.value = sortKey.value === key && sortDirection.value === 'ascending' ? 'descending' : 'ascending'
    sortKey.value = key
  }

  async function load(path = directory.value) {
    listing?.abort()
    const request = new AbortController()
    listing = request
    loading.value = true
    try {
      const response = await api.get<LocalEntry[]>('/files', { params: { path: path || '.' }, signal: request.signal })
      if (!request.signal.aborted) {
        // Commit the path and rows together, never show old rows under a new path.
        if (path !== directory.value) {
          directory.value = path
          selection.clearSelection()
          resetFilters()
        }
        listError.value = ''
        initialized.value = true
        entries.value = response.data
        selection.reconcile()
      }
    } catch (e) {
      if (!request.signal.aborted) {
        directory.value = path
        entries.value = []
        selection.clearSelection()
        listError.value = errorMessage(e)
      }
    } finally {
      if (!request.signal.aborted) loading.value = false
    }
  }

  function cancelLoad() {
    listing?.abort()
    loading.value = false
  }
  onScopeDispose(cancelLoad)

  return { directory, breadcrumbs, parent, entries, sortedEntries, loading, initialized, cancelLoad, listError, query, category,
    showHidden, grid, resetFilters, sortKey, sortDirection, sortBy, load, ...selection }
}
