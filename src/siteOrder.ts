import { ref, type Ref } from 'vue'
import { api, errorMessage, type Site } from './api'

// Refill only the visible slots so filters never displace hidden bookmarks.
export function reorderSites(all: Site[], visible: Site[], from: number, to: number) {
  const source = visible.findIndex(site => site.id === from)
  const target = visible.findIndex(site => site.id === to)
  if (source < 0 || target < 0 || source === target) return all
  const ordered = visible.slice()
  ordered.splice(target, 0, ...ordered.splice(source, 1))
  const ids = new Set(visible.map(site => site.id))
  let index = 0
  return all.map(site => ids.has(site.id) ? ordered[index++]! : site)
}

export function useSiteOrder(sites: Ref<Site[]>, visible: Readonly<Ref<Site[]>>) {
  const dragging = ref<number>()
  const target = ref<number>()
  const saving = ref(false)
  const orderError = ref('')

  function cancel() {
    dragging.value = target.value = undefined
  }

  async function move(from: number, to: number) {
    if (saving.value) return
    const previous = sites.value
    const next = reorderSites(previous, visible.value, from, to)
    if (next === previous) return
    saving.value = true
    orderError.value = ''
    sites.value = next
    try {
      await api.put('/sites/order', next.map(site => site.id))
    } catch (e) {
      sites.value = previous
      orderError.value = errorMessage(e)
    } finally {
      saving.value = false
    }
  }

  function start(event: DragEvent, id: number) {
    if (!event.dataTransfer || saving.value) return event.preventDefault()
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('application/x-indexer-site', String(id))
    dragging.value = id
  }

  function over(event: DragEvent, id: number) {
    if (!dragging.value || !event.dataTransfer) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    target.value = id
  }

  function drop(id?: number) {
    const from = dragging.value
    cancel()
    if (from && id) void move(from, id)
  }

  function touchStart(event: PointerEvent, id: number) {
    if (event.pointerType === 'mouse' || !event.isPrimary || saving.value) return
    const handle = event.currentTarget as HTMLElement
    handle.setPointerCapture(event.pointerId)
    dragging.value = id
  }

  function touchMove(event: PointerEvent) {
    if (!(event.currentTarget as HTMLElement).hasPointerCapture(event.pointerId)) return
    const card = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-site-id]')
    target.value = card ? Number(card.dataset.siteId) : undefined
  }

  function step(id: number, delta: number) {
    const neighbor = visible.value[visible.value.findIndex(site => site.id === id) + delta]
    if (neighbor) return move(id, neighbor.id)
  }

  return { dragging, target, saving, orderError, start, over, drop, cancel, touchStart, touchMove, step }
}
