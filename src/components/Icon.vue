<script setup lang="ts">
const paths = {
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  list: 'M3 5h1m4 0h13M3 12h1m4 0h13M3 19h1m4 0h13',
  layers: 'm3 8 9-5 9 5-9 5-9-5Zm0 5 9 5 9-5M3 18l9 5 9-5',
  monitor: 'M3 4h18v13H3zM8 21h8m-4-4v4',
  down: 'm6 9 6 6 6-6',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  external: 'M6 17 18 5M8 5h10v10',
  user: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 8 0 0 1 16 0',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 5v2',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  hidden: 'm3 3 18 18M9 5.5c5.7-2 10.1 3.3 13 6.5a24 24 0 0 1-3.1 3.5M6.5 6.5A25 25 0 0 0 2 12s4 7 10 7a10 10 0 0 0 4.2-1',
  key: 'M14 4a5 5 0 1 1 1 9L7 21H3v-4l8-8a5 5 0 0 1 3-5Zm2 3h.01',
  search: 'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-2 5 6 6',
  check: 'm5 12 4 4L19 6',
  upload: 'M12 16V3m-5 5 5-5 5 5M4 16v4h16v-4',
  up: 'M12 20V4m-6 6 6-6 6 6',
  download: 'M12 4v16m-6-6 6 6 6-6',
  plus: 'M12 5v14M5 12h14',
  logout: 'M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5',
  history: 'M3 11a9 9 0 1 1 2 7M3 4v7h7m2-5v6l4 2',
  activity: 'M2 12h5l3-7 4 14 3-7h5',
  stack: 'M4 8h16v13H4zM7 5h10m-7-3h4',
  edit: 'm14 5 5 5M4 20l5-1L21 7l-4-4L5 15z',
  trash: 'M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15m-9 4v7m4-7v7',
  close: 'm6 6 12 12M18 6 6 18',
  folder: 'M3 6h6l2 3h10v11H3z',
  folderPlus: 'M3 6h6l2 3h10v11H3zm9 6v5m-2.5-2.5h5',
  drive: 'M6 4h12l3 10v5H3v-5zm-3 10h18m-14 2.5h.01m3 0h.01',
  chevronRight: 'm9 6 6 6-6 6',
  refresh: 'M20 5v5h-5m5 0A8 8 0 1 0 20 15',
  copy: 'M8 8h12v12H8zM4 16V4h12',
  paste: 'M9 5H5v16h14V5h-4M9 3h6v5H9z',
  move: 'M3 7V5h6l2 2h10v12H3V7m5 6h8m-3-3 3 3-3 3',
  undo: 'M9 9H4V4m0 5 4-4m-4 4h10a6 6 0 0 1 0 12h-2',
  sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  moon: 'M20 15.5A9 9 0 0 1 8.5 4 9 9 0 1 0 20 15.5Z',
}
defineProps<{name: keyof typeof paths}>()
</script>
<template>
  <svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path :d="paths[name]" /></svg>
</template>
