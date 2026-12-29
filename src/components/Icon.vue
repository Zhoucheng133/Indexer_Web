<script setup lang="ts">
const icons = {
  grip: 'fa-grip-vertical',
  grid: 'fa-table-cells-large',
  list: 'fa-list',
  layers: 'fa-layer-group',
  monitor: 'fa-desktop',
  down: 'fa-chevron-down',
  arrow: 'fa-arrow-right',
  external: 'fa-arrow-up-right-from-square',
  user: 'fa-user',
  lock: 'fa-lock',
  eye: 'fa-eye',
  hidden: 'fa-eye-slash',
  key: 'fa-key',
  search: 'fa-magnifying-glass',
  check: 'fa-check',
  upload: 'fa-upload',
  up: 'fa-arrow-up',
  download: 'fa-download',
  plus: 'fa-plus',
  logout: 'fa-right-from-bracket',
  history: 'fa-clock-rotate-left',
  server: 'fa-server',
  stack: 'fa-bookmark',
  edit: 'fa-pen-to-square',
  trash: 'fa-trash-can',
  maximize: 'fa-window-maximize',
  restore: 'fa-window-restore',
  close: 'fa-xmark',
  folder: 'fa-folder',
  folderPlus: 'fa-folder-plus',
  drive: 'fa-hard-drive',
  chevronRight: 'fa-chevron-right',
  refresh: 'fa-rotate',
  copy: 'fa-copy',
  paste: 'fa-paste',
  move: 'fa-file-export',
  undo: 'fa-arrow-rotate-left',
  sun: 'fa-sun',
  moon: 'fa-moon',
  arrowDown: 'fa-arrow-down',
} as const

defineProps<{ name: keyof typeof icons }>()
</script>

<template>
  <i class="icon fa-solid" :class="icons[name]" aria-hidden="true"></i>
</template>
