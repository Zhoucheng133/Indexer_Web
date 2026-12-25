import { ref, type Ref } from 'vue'
import { droppedEntries, insideSelection, type LocalEntry, type FileSelection, type UploadEntry } from '../localFiles'

export function useFileDrag(
  canAdd: Ref<boolean>, selectionFor: (entry: LocalEntry) => FileSelection,
  move: (selection: FileSelection, destination: string) => void,
  startUpload: (collect: (signal: AbortSignal) => Promise<UploadEntry[]>) => void,
) {
  const uploadingDrag = ref(false)
  const movingDrag = ref<FileSelection>()
  const moveTarget = ref<string>()
  const moveDragType = 'application/x-indexer-files'
  let dragDepth = 0

  function startMove(event: DragEvent, entry: LocalEntry) {
    if (!event.dataTransfer || !canAdd.value) {
      event.preventDefault()
      return
    }
    movingDrag.value = selectionFor(entry)
    event.dataTransfer.setData(moveDragType, 'move')
    event.dataTransfer.effectAllowed = 'move'
  }

  function endMove() {
    movingDrag.value = undefined
    moveTarget.value = undefined
  }

  function destinationAt(event: DragEvent, selection: FileSelection) {
    const target = (event.target as Element).closest<HTMLElement>('[data-move-target]')?.dataset.moveTarget
    if (target == null || target === selection.source || !canAdd.value || insideSelection(target, selection)) return undefined
    return target
  }

  function dragEnter(event: DragEvent) {
    if (!event.dataTransfer?.types.includes('Files')) return
    dragDepth++
    uploadingDrag.value = canAdd.value
  }

  function dragOver(event: DragEvent) {
    const data = event.dataTransfer
    if (!data) return
    if (movingDrag.value && data.types.includes(moveDragType)) {
      event.preventDefault()
      moveTarget.value = destinationAt(event, movingDrag.value)
      data.dropEffect = moveTarget.value === undefined ? 'none' : 'move'
    } else if (data.types.includes('Files')) {
      event.preventDefault()
      data.dropEffect = canAdd.value ? 'copy' : 'none'
    }
  }

  function dragLeave(event: DragEvent) {
    if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)) moveTarget.value = undefined
    if (!event.dataTransfer?.types.includes('Files')) return
    dragDepth = Math.max(0, dragDepth - 1)
    if (dragDepth === 0) uploadingDrag.value = false
  }

  function drop(event: DragEvent) {
    uploadingDrag.value = false
    dragDepth = 0
    const data = event.dataTransfer
    if (!data) return
    const selection = movingDrag.value
    if (selection && data.types.includes(moveDragType)) {
      const destination = destinationAt(event, selection)
      endMove()
      if (destination !== undefined) move(selection, destination)
    } else if (data.types.includes('Files') && canAdd.value) {
      void startUpload(signal => droppedEntries(data, signal))
    }
  }

  function resetDrag() {
    dragDepth = 0
    uploadingDrag.value = false
    endMove()
  }

  return { uploadingDrag, movingDrag, moveTarget, startMove, endMove, dragEnter, dragOver, dragLeave, drop, resetDrag }
}
