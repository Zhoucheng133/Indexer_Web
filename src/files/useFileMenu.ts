import { nextTick, ref, useTemplateRef, type Ref } from 'vue'
import type { LocalEntry } from '../localFiles'

export function useFileMenu(fileList: Ref<HTMLElement | undefined>, closeButton: Ref<HTMLButtonElement | undefined>) {
  const contextMenu = ref<{ entry?: LocalEntry, x: number, y: number }>()
  const menuElement = useTemplateRef<HTMLElement>('menuElement')
  let menuTrigger: HTMLElement | undefined

  async function showMenu(event: MouseEvent | KeyboardEvent, entry?: LocalEntry) {
    event.preventDefault()
    event.stopPropagation()
    const target = event.currentTarget as HTMLElement
    menuTrigger = entry ? target.querySelector<HTMLButtonElement>('.file-name') ?? target : fileList.value ?? target
    const bounds = menuTrigger.getBoundingClientRect()
    const x = event instanceof MouseEvent ? event.clientX : bounds.left + 8
    const y = event instanceof MouseEvent ? event.clientY : bounds.top + 8
    const menu = { entry, x, y }
    contextMenu.value = menu
    await nextTick()
    const element = menuElement.value
    if (!element || contextMenu.value?.x !== x || contextMenu.value?.y !== y) return
    element.style.left = Math.max(6, Math.min(x, window.innerWidth - element.offsetWidth - 6)) + 'px'
    element.style.top = Math.max(6, Math.min(y, window.innerHeight - element.offsetHeight - 6)) + 'px'
    element.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')?.focus({ preventScroll: true })
  }

  function keyboardContext(event: KeyboardEvent, entry?: LocalEntry) {
    if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) void showMenu(event, entry)
  }

  function dismissMenu(restore = false) {
    if (!contextMenu.value) return
    contextMenu.value = undefined
    if (restore) (menuTrigger?.isConnected ? menuTrigger : closeButton.value)?.focus({ preventScroll: true })
    menuTrigger = undefined
  }

  function outsideMenu(event: PointerEvent) {
    if (!menuElement.value?.contains(event.target as Node)) dismissMenu()
  }

  function menuKeyboard(event: KeyboardEvent) {
    if (event.key === 'Escape' || event.key === 'Tab') {
      event.preventDefault()
      event.stopPropagation()
      dismissMenu(true)
      return
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const items = Array.from(menuElement.value?.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)') ?? [])
    const index = items.indexOf(document.activeElement as HTMLElement)
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
      : (index + (event.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length
    items[next]?.focus({ preventScroll: true })
  }

  function takeTrigger() {
    const source = menuTrigger as HTMLButtonElement | undefined
    dismissMenu()
    return source
  }

  return { contextMenu, showMenu, keyboardContext, dismissMenu, outsideMenu, menuKeyboard, takeTrigger }
}
