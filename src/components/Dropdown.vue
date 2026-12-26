<script setup lang="ts">
import { t } from '../i18n'
import { computed, nextTick, onMounted, onUnmounted, ref, useId, watch } from 'vue'
import Icon from './Icon.vue'

const props = defineProps<{
  id?: string
  label: string
  options: { value: string, label: string }[]
  editable?: boolean
  placeholder?: string
  maxlength?: number
}>()
const model = defineModel<string>({ required: true })
const listId = useId()
const root = ref<HTMLElement>()
const control = ref<HTMLElement>()
const list = ref<HTMLUListElement>()
const open = ref(false)
const active = ref(-1)
const filtering = ref(false)
const visible = computed(() => filtering.value
  ? props.options.filter(option => option.label.toLowerCase().includes(model.value.toLowerCase()))
  : props.options)
const expanded = computed(() => open.value && visible.value.length > 0)
const selectedLabel = computed(() => props.options.find(option => option.value === model.value)?.label)
const activeId = computed(() => expanded.value && active.value >= 0 ? listId + '-' + active.value : undefined)
function show() {
  filtering.value = false
  active.value = props.options.findIndex(option => option.value === model.value)
  open.value = true
}
function choose(index: number) {
  const option = visible.value[index]
  if (!option) return
  model.value = option.value
  open.value = false
}
function input(event: Event) {
  model.value = (event.target as HTMLInputElement).value
  filtering.value = true
  active.value = -1
  open.value = true
}
function keyboard(event: KeyboardEvent) {
  if (event.isComposing) return
  if (event.key === 'Escape' && open.value) {
    event.preventDefault()
    event.stopPropagation()
    open.value = false
  } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    if (!open.value) show()
    const count = visible.value.length
    if (count) active.value = event.key === 'ArrowDown' ? (active.value + 1) % count : (active.value <= 0 ? count - 1 : active.value - 1)
  } else if (expanded.value && event.key === 'Enter') {
    event.preventDefault()
    if (active.value >= 0) choose(active.value)
    else open.value = false
  } else if (expanded.value && !props.editable && (event.key === 'Home' || event.key === 'End')) {
    event.preventDefault()
    active.value = event.key === 'Home' ? 0 : visible.value.length - 1
  }
}
function outside(event: Event) {
  if (!root.value?.contains(event.target as Node)) open.value = false
}
watch(activeId, async id => {
  await nextTick()
  if (id) list.value?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' })
})
onMounted(() => document.addEventListener('pointerdown', outside))
onUnmounted(() => document.removeEventListener('pointerdown', outside))
</script>
<template>
  <div ref="root" class="dropdown" :class="{ 'dropdown-editable': editable }" @focusout="event => { if (!root?.contains(event.relatedTarget as Node)) open = false }">
    <template v-if="editable">
      <input :id="id" ref="control" role="combobox" aria-autocomplete="list" autocomplete="off" :aria-label="label"
        :aria-expanded="expanded" :aria-controls="listId" :aria-activedescendant="activeId" :value="model"
        :maxlength="maxlength" :placeholder="placeholder" @focus="show" @click="show" @input="input" @keydown="keyboard" />
      <button v-if="options.length" type="button" class="dropdown-toggle" :aria-label="t('selectNamed', { name: label })" tabindex="-1"
        @pointerdown.prevent @click="() => { const wasOpen = open; control?.focus(); if (wasOpen) open = false; else show() }"><Icon name="down" /></button>
    </template>
    <button v-else ref="control" type="button" class="dropdown-trigger" role="combobox" :aria-label="label"
      :aria-expanded="expanded" :aria-controls="listId" :aria-activedescendant="activeId"
      @keydown="keyboard" @click="open ? open = false : show()"><slot />{{ selectedLabel }}<Icon class="chevron" name="down" /></button>
    <Transition name="menu">
      <ul v-show="expanded" :id="listId" ref="list" class="dropdown-list" role="listbox" :aria-label="label">
        <li v-for="(option,index) in visible" :id="listId + '-' + index" :key="option.value" role="option"
          :aria-selected="option.value === model" :data-active="active === index"
          @pointerdown.prevent @click="choose(index)">
          {{ option.label }}<Icon v-if="option.value === model" name="check" />
        </li>
      </ul>
    </Transition>
  </div>
</template>
