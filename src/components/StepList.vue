<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import draggable from 'vuedraggable'
import AppIcon from './AppIcon.vue'
import { useFormat } from '../composables/useFormat'
import { calculateEndTime } from '../utils/time'

export interface Step {
  id: string
  title: string
  duration: number
  start_time?: string
}

// Ordered steps on a rail, reordered by dragging the handle or with the arrow keys while it has focus.
// Used with start times on a trip, and without them for default events.
const props = defineProps<{
  steps: Step[]
  continues?: boolean // The rail carries on into a row rendered after this list
}>()
const emit = defineEmits<{
  edit: [id: string]
  delete: [id: string]
  reorder: [orderedIds: string[]]
}>()

const { t } = useI18n()
const { clock, shortDay, duration } = useFormat()

// Local copy, so that rows can move before the store is updated
const localSteps = ref<Step[]>([])
const isDragging = ref(false)
let keyboardTimer: ReturnType<typeof setTimeout> | null = null

watch(
  () => props.steps,
  (steps) => {
    if (!isDragging.value && !keyboardTimer) localSteps.value = [...steps]
  },
  { immediate: true }
)

const emitOrder = () => emit('reorder', localSteps.value.map((step) => step.id))

const onDragEnd = (event: { oldIndex: number; newIndex: number }) => {
  isDragging.value = false
  if (event.oldIndex !== event.newIndex) emitOrder()
}

const flushKeyboardMove = () => {
  if (!keyboardTimer) return
  clearTimeout(keyboardTimer)
  keyboardTimer = null
  emitOrder()
}
onBeforeUnmount(flushKeyboardMove)

// Moving a step changes neither the total nor the end, so the list still starts at the same time and
// each step starts when the one before it ends
const retime = (steps: Step[], firstStart?: string) => {
  let next = firstStart
  return steps.map((step) => {
    const start_time = next
    next = next && calculateEndTime(next, step.duration)
    return { ...step, start_time }
  })
}

const move = async (index: number, offset: number) => {
  const target = index + offset
  if (target < 0 || target >= localSteps.value.length) return

  const reordered = [...localSteps.value]
  const [step] = reordered.splice(index, 1)
  reordered.splice(target, 0, step)
  localSteps.value = retime(reordered, localSteps.value[0].start_time)

  // Moving the row in the page drops focus, so give it back to the same handle
  await nextTick()
  document.getElementById(`handle-${step.id}`)?.focus()

  // Save once the row has settled, not on every key press
  if (keyboardTimer) clearTimeout(keyboardTimer)
  keyboardTimer = setTimeout(flushKeyboardMove, 500)
}

// Show the date only where the day changes
const startsNewDay = (index: number) => {
  const current = localSteps.value[index].start_time
  const previous = localSteps.value[index - 1]?.start_time
  return !!current && (!previous || new Date(current).toDateString() !== new Date(previous).toDateString())
}

const animation = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 180
</script>

<template>
  <draggable v-model="localSteps" item-key="id" tag="ol" handle=".drag-handle" :animation="animation"
    :force-fallback="true" :fallback-tolerance="3" ghost-class="is-ghost" fallback-class="is-dragging"
    :scroll-sensitivity="80" :scroll-speed="15" @start="isDragging = true" @end="onDragEnd">
    <template #item="{ element: step, index }">
      <li class="step" :class="{ 'is-first': index === 0, 'is-last': !continues && index === localSteps.length - 1 }">
        <button type="button" class="step-main" :class="{ 'has-time': step.start_time }" @click="emit('edit', step.id)">
          <span v-if="step.start_time" class="step-time">
            {{ clock(step.start_time) }}
            <span v-if="startsNewDay(index)" class="step-note">{{ shortDay(step.start_time) }}</span>
          </span>
          <span class="step-rail" aria-hidden="true"></span>
          <span class="step-text">
            {{ step.title }}
            <span class="step-note">{{ duration(step.duration) }}</span>
          </span>
        </button>
        <div class="step-actions">
          <button type="button" class="icon-btn pointer-only" :aria-label="`${t('common.edit')}: ${step.title}`"
            @click="emit('edit', step.id)">
            <AppIcon name="edit" />
          </button>
          <button type="button" class="icon-btn pointer-only" :aria-label="`${t('common.delete')}: ${step.title}`"
            @click="emit('delete', step.id)">
            <AppIcon name="delete" />
          </button>
          <button :id="`handle-${step.id}`" type="button" class="icon-btn drag-handle"
            :aria-label="t('tripDetail.moveEvent', { name: step.title })" @keydown.up.prevent="move(index, -1)"
            @keydown.down.prevent="move(index, 1)">
            <AppIcon name="drag" />
          </button>
        </div>
      </li>
    </template>
  </draggable>
</template>

<style scoped>
.drag-handle {
  cursor: grab;
  touch-action: none;
}

.drag-handle:active {
  cursor: grabbing;
}

/* On phones the row itself opens the edit form, which also has the delete action */
@media (max-width: 767.98px) {
  .pointer-only {
    display: none;
  }
}

.is-ghost {
  opacity: 0.35;
}

.is-dragging {
  opacity: 1 !important;
  outline: 1px solid var(--field-line);
  box-shadow: 0 8px 24px rgb(0 0 0 / 0.18);
}
</style>
