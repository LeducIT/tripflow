<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AppIcon from './AppIcon.vue'
import AppModal from './AppModal.vue'
import ConfirmModal from './ConfirmModal.vue'
import EventFormModal from './EventFormModal.vue'
import StepList from './StepList.vue'
import { useFormat } from '../composables/useFormat'
import { useEvents } from '../stores/events'
import { useTrip } from '../stores/trip'
import { EventType } from '../types'

const props = defineProps<{
  tripId: string
  state: 'loading' | 'ready' | 'failed'
}>()
const emit = defineEmits<{ retry: [] }>()

const { t } = useI18n()
const { clock, shortDay } = useFormat()
const { events, regularEvents, createEvent, updateEvent, deleteEvent, reorderEvents, recalculateEventTimes } =
  useEvents()
const { trip, updateTrip } = useTrip()

const steps = computed(() =>
  regularEvents.value.map(({ id, title, duration_minutes, start_time }) => ({
    id,
    title,
    duration: duration_minutes || 0,
    start_time
  }))
)

// Show the end date only if the day changed since the last step
const endStartsNewDay = computed(() => {
  const last = steps.value[steps.value.length - 1]?.start_time
  const end = trip.value?.end_date
  return !!end && (!last || new Date(last).toDateString() !== new Date(end).toDateString())
})

// Add and edit
const isFormOpen = ref(false)
const isFormBusy = ref(false)
const formError = ref('')
const editingId = ref<string | null>(null)
const editingEvent = computed(() => {
  const step = steps.value.find(({ id }) => id === editingId.value)
  return step ? { title: step.title, duration: step.duration } : null
})

const openForm = (id: string | null) => {
  editingId.value = id
  formError.value = ''
  isFormOpen.value = true
}
const openNewEvent = () => openForm(null)
defineExpose({ openNewEvent })

const submitForm = async ({ title, duration }: { title: string; duration: number }) => {
  if (editingId.value) {
    // Saved in the background. The status next to the heading reports the result.
    updateEvent(editingId.value, { title, duration_minutes: duration })
    recalculateEventTimes()
    isFormOpen.value = false
    return
  }

  isFormBusy.value = true
  const created = await createEvent({
    trip_id: props.tripId,
    title,
    duration_minutes: duration,
    type: EventType.REGULAR,
    order_index: 0 // New events go to the top
  })
  isFormBusy.value = false

  if (created) isFormOpen.value = false
  else formError.value = t('errors.createEvent')
}

// Delete
const deletingId = ref<string | null>(null)
const isDeleteOpen = ref(false)
const isDeleting = ref(false)
const deleteError = ref('')

const askDelete = (id: string | null) => {
  isFormOpen.value = false
  deletingId.value = id
  deleteError.value = ''
  isDeleteOpen.value = true
}

const confirmDelete = async () => {
  if (!deletingId.value) return
  isDeleting.value = true
  if (await deleteEvent(deletingId.value)) isDeleteOpen.value = false
  else deleteError.value = t('errors.deleteEvent')
  isDeleting.value = false
}

// Trip end
const isEndOpen = ref(false)
const endName = ref('')
const endDate = ref('')
const endTime = ref('')

const editEnd = () => {
  if (!trip.value?.end_date) return

  const end = new Date(trip.value.end_date)
  const pad = (value: number) => String(value).padStart(2, '0')
  endDate.value = `${end.getFullYear()}-${pad(end.getMonth() + 1)}-${pad(end.getDate())}`
  endTime.value = `${pad(end.getHours())}:${pad(end.getMinutes())}`
  endName.value = trip.value.end_event_name || ''
  isEndOpen.value = true
}

const saveEnd = () => {
  if (!trip.value) return

  const [year, month, day] = endDate.value.split('-').map(Number)
  const [hours, minutes] = endTime.value.split(':').map(Number)
  updateTrip(trip.value.id, {
    end_date: new Date(year, month - 1, day, hours, minutes).toISOString(),
    end_event_name: endName.value.trim() || undefined
  })
  recalculateEventTimes()
  isEndOpen.value = false
}
</script>

<template>
  <section>
    <div class="flex items-center justify-between gap-4 mb-1">
      <h2>{{ t('tripDetail.eventsList') }}</h2>
      <slot name="status" />
    </div>
    <p class="mb-3 text-[0.9375rem] text-muted">
      {{ state === 'ready' && !events.length ? t('tripDetail.noEvents') : t('tripDetail.timelineHint') }}
    </p>

    <div v-if="state === 'loading'" class="h-[320px] skeleton !rounded-surface" role="status">
      <span class="sr-only">{{ t('common.loading') }}</span>
    </div>

    <div v-else-if="state === 'failed'" class="notice" role="alert">
      <p class="font-medium">{{ t('errors.fetchEvents') }}</p>
      <button type="button" class="btn btn-secondary" @click="emit('retry')">{{ t('common.retry') }}</button>
    </div>

    <div v-else class="panel timeline">
      <StepList :steps="steps" continues @edit="openForm" @delete="askDelete" @reorder="reorderEvents" />

      <!-- The trip's end is fixed at the bottom -->
      <div v-if="trip?.end_date" class="step is-last is-end" :class="{ 'is-first': !steps.length }">
        <button type="button" class="step-main has-time" @click="editEnd">
          <span class="step-time">
            {{ clock(trip.end_date) }}
            <span v-if="endStartsNewDay" class="step-note">{{ shortDay(trip.end_date) }}</span>
          </span>
          <span class="step-rail" aria-hidden="true"></span>
          <span class="font-semibold step-text">
            {{ trip.end_event_name || t('tripDetail.endEvent') }}
            <span v-if="trip.end_event_name" class="step-note">{{ t('tripDetail.endEvent') }}</span>
          </span>
        </button>
        <div class="step-actions">
          <button type="button" class="icon-btn" :aria-label="t('tripDetail.editEndDate')"
            :title="t('tripDetail.editEndDate')" @click="editEnd">
            <AppIcon name="edit" />
          </button>
        </div>
      </div>
    </div>

    <EventFormModal v-model="isFormOpen" :event="editingEvent" :default-duration="30" :busy="isFormBusy"
      :error="formError" @submit="submitForm" @delete="askDelete(editingId)" />

    <ConfirmModal v-model="isDeleteOpen" :title="t('tripDetail.deleteEvent')"
      :message="t('tripDetail.deleteEventConfirm')" :busy="isDeleting" :error="deleteError" @confirm="confirmDelete" />

    <AppModal v-model="isEndOpen" :title="t('tripDetail.editEndDate')">
      <form class="grid gap-5" @submit.prevent="saveEnd">
        <div class="field">
          <label class="field-label" for="end-name">
            {{ t('tripDetail.eventName') }}
            <span class="font-normal text-muted">({{ t('common.optional').toLowerCase() }})</span>
          </label>
          <input id="end-name" v-model="endName" class="input" type="text" autocomplete="off"
            :placeholder="t('tripDetail.endEvent')" autofocus />
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div class="field">
            <label class="field-label" for="end-date">{{ t('tripDetail.endDate') }}</label>
            <input id="end-date" v-model="endDate" class="input" type="date" required />
          </div>
          <div class="field">
            <label class="field-label" for="end-time">{{ t('tripDetail.endTime') }}</label>
            <input id="end-time" v-model="endTime" class="input" type="time" required />
          </div>
        </div>
        <div class="grid grid-cols-2 gap-3 mt-1">
          <button type="button" class="btn btn-secondary" @click="isEndOpen = false">{{ t('common.cancel') }}</button>
          <button type="submit" class="btn btn-primary">{{ t('common.save') }}</button>
        </div>
      </form>
    </AppModal>
  </section>
</template>
