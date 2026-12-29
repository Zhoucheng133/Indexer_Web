import { onScopeDispose, ref, watch, type CSSProperties, type Ref } from 'vue'
import type { LocalEntry } from '../localFiles'

type Bounds = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>

export function boxedNames(items: (Bounds & { name: string })[], area: Bounds,
  initial: Set<string>, mode: 'replace' | 'add' | 'toggle') {
  const names = new Set(mode === 'replace' ? [] : initial)
  for (const item of items) {
    if (item.top >= area.bottom || item.bottom <= area.top || item.left >= area.right || item.right <= area.left) continue
    if (mode === 'toggle' && initial.has(item.name)) names.delete(item.name)
    else names.add(item.name)
  }
  return names
}

export function useBoxSelection(list: Ref<HTMLElement | undefined>, entries: Ref<LocalEntry[]>,
  grid: Ref<boolean>, selected: Ref<Set<string>>, replaceSelection: (names: Set<string>) => void) {
  const box = ref<CSSProperties>()
  let stop: (() => void) | undefined

  function startBox(event: PointerEvent) {
    const el = list.value
    if (!el || stop || !entries.value.length || !event.isPrimary || event.pointerType === 'touch' || event.button !== 0) return
    if (!(event.target instanceof Element) || event.target.closest('thead, button, input, a')) return
    const mode = event.ctrlKey || event.metaKey ? 'toggle' : event.shiftKey ? 'add' : 'replace'
    const bounds = el.getBoundingClientRect()
    if (event.clientX >= bounds.left + el.clientWidth || event.clientY >= bounds.top + el.clientHeight) return

    event.preventDefault()
    el.focus({ preventScroll: true })
    // Keep clicks on the row until a drag transfers capture to the list.
    const row = grid.value ? null : event.target.closest('tbody tr')
    const origin = row ?? el
    origin.setPointerCapture(event.pointerId)
    const controller = new AbortController()
    const options = { signal: controller.signal }
    const initial = new Set(selected.value)
    const startX = event.clientX - bounds.left
    const startY = event.clientY - bounds.top + el.scrollTop
    const header = el.querySelector('thead')?.offsetHeight ?? 0
    let x = startX
    let y = event.clientY - bounds.top
    let frame = 0
    // Cache content coordinates once, so scrolling doesn't require measuring every row again.
    const measure = () => Array.from(el.querySelectorAll<HTMLElement>('tbody tr[data-name]:not(.entry-leave-active)'), row => {
      const rect = row.getBoundingClientRect()
      const top = rect.top - bounds.top + el.scrollTop
      return { name: row.dataset.name!, top, bottom: top + rect.height, left: rect.left - bounds.left, right: rect.right - bounds.left }
    })

    let items: ReturnType<typeof measure> | undefined
    const update = () => {
      items ??= measure()
      const endX = Math.max(0, Math.min(x, el.clientWidth))
      const endY = el.scrollTop + Math.max(header, Math.min(y, el.clientHeight))
      const left = Math.min(startX, endX), right = Math.max(startX, endX)
      const top = Math.min(startY, endY), bottom = Math.max(startY, endY)
      box.value = { left: left + 'px', top: top + 'px', width: (right - left) + 'px', height: (bottom - top) + 'px' }
      const names = boxedNames(items, { left, right, top, bottom }, initial, mode)
      if (names.size !== selected.value.size || [...names].some(name => !selected.value.has(name))) replaceSelection(names)
    }

    const draw = () => {
      frame = 0
      const before = el.scrollTop
      const speed = Math.min(0, y - header - 24) + Math.max(0, y - el.clientHeight + 24)
      el.scrollTop += Math.max(-18, Math.min(18, speed * .5))
      update()
      if (before !== el.scrollTop) frame = requestAnimationFrame(draw)
    }

    const move = (e: PointerEvent) => {
      if (e.pointerId !== event.pointerId) return
      if (!box.value && !frame && Math.hypot(e.clientX - event.clientX, e.clientY - event.clientY) < 4) return
      if (e.type === 'pointermove' && !el.hasPointerCapture(e.pointerId)) el.setPointerCapture(e.pointerId)
      x = e.clientX - bounds.left
      y = e.clientY - bounds.top
      if (!frame) frame = requestAnimationFrame(draw)
    }

    stop = () => {
      controller.abort()
      cancelAnimationFrame(frame)
      if (row?.hasPointerCapture(event.pointerId)) row.releasePointerCapture(event.pointerId)
      if (el.hasPointerCapture(event.pointerId)) el.releasePointerCapture(event.pointerId)
      box.value = undefined
      stop = undefined
    }
    el.addEventListener('pointermove', move, options)
    el.addEventListener('pointerup', e => {
      if (e.pointerId !== event.pointerId) return
      move(e)
      if (box.value || frame) update()
      else if (!row && mode === 'replace') replaceSelection(new Set())
      stop?.()
    }, options)
    el.addEventListener('lostpointercapture', e => {
      if (e.pointerId === event.pointerId && !el.hasPointerCapture(e.pointerId)) stop?.()
    }, options)
    el.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      replaceSelection(initial)
      stop?.()
    }, options)
    el.addEventListener('scroll', () => { if (box.value && !frame) update() }, options)
  }

  watch([list, entries, grid], () => stop?.())
  onScopeDispose(() => stop?.())
  return { box, startBox }
}
