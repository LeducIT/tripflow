<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { EventType } from '../types'
import type { TripEvent } from '../types'
import { formatTime, formatDuration, parseTimeInput } from '../utils/time'
import { useEvents } from '../stores/events'
import { useTrip } from '../stores/trip'

const props = defineProps<{
  event: TripEvent
  isSpecial?: boolean // For start/end events
}>()

const { t, locale } = useI18n()
const { updateEvent, deleteEvent } = useEvents()
const { trip } = useTrip()

// Edit state
const isEditing = ref(false)
const editableTitle = ref('')
const editableDuration = ref<string>('00:30')
const editableTime = ref('')
const showDeleteConfirm = ref(false)
const showTimePicker = ref(false)
// Local save status for this specific event
const localSaveStatus = ref<'saving' | 'saved' | 'error' | null>(null)
let saveStatusTimer: ReturnType<typeof setTimeout> | null = null

// Convert time string (HH:mm) to minutes
const timeToMinutes = (time: string): number => {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

// Convert minutes to time string (HH:mm)
const minutesToTime = (minutes: number): string => {
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`
}

// Initialize editable values
const initEditableValues = () => {
  editableTitle.value = props.event.title
  editableDuration.value = props.event.duration_minutes ? minutesToTime(props.event.duration_minutes) : '00:30'

  // Format time for input
  if (props.event.start_time) {
    const date = new Date(props.event.start_time)
    const hours = date.getHours().toString().padStart(2, '0')
    const minutes = date.getMinutes().toString().padStart(2, '0')
    editableTime.value = `${hours}:${minutes}`
  } else {
    editableTime.value = ''
  }
}

// Auto-save status display text
const saveStatusText = computed(() => {
  switch (localSaveStatus.value) {
    case 'saving': return t('notifications.saving')
    case 'saved': return t('notifications.saved')
    case 'error': return t('notifications.saveError')
    default: return ''
  }
})

// Auto-save status display class
const saveStatusClass = computed(() => {
  switch (localSaveStatus.value) {
    case 'saving': return 'text-info'
    case 'saved': return 'text-success'
    case 'error': return 'text-error'
    default: return ''
  }
})

// Computed values
const eventTime = computed(() => {
  if (!props.event.start_time) return '';

  // Create a date object from the start_time string
  const date = new Date(props.event.start_time);
  // Format the time based on locale
  return formatTime(props.event.start_time, locale.value);
})

const eventDuration = computed(() => {
  if (!props.event.duration_minutes) return ''
  return formatDuration(props.event.duration_minutes, locale.value)
})

const isStartOrEnd = computed(() => {
  return false // No more special events, all events are regular now
})

const eventTypeClass = computed(() => {
  return '' // No special event type classes since all events are regular
})

// Watch for prop changes to update editable values
watch(() => props.event, () => {
  if (isEditing.value) {
    initEditableValues()
  }
}, { deep: true })

// Clear save status after delay
const clearSaveStatus = () => {
  if (saveStatusTimer) {
    clearTimeout(saveStatusTimer)
  }

  saveStatusTimer = setTimeout(() => {
    if (localSaveStatus.value === 'saved') {
      localSaveStatus.value = null
    }
  }, 2000)
}

// Event handlers
const toggleEdit = () => {
  if (isEditing.value) {
    isEditing.value = false
  } else {
    initEditableValues()
    isEditing.value = true
  }
}

const saveChanges = async () => {
  // Validate
  if (!editableTitle.value.trim()) return

  // Update event
  localSaveStatus.value = 'saving'
  try {
    await updateEvent(props.event.id, {
      title: editableTitle.value,
      duration_minutes: timeToMinutes(editableDuration.value),
    })
    localSaveStatus.value = 'saved'
    clearSaveStatus()
  } catch (error) {
    localSaveStatus.value = 'error'
    console.error('Error saving event:', error)
  }

  isEditing.value = false
}

const handleTitleChange = () => {
  if (!isEditing.value || !editableTitle.value.trim()) return

  localSaveStatus.value = 'saving'
  updateEvent(props.event.id, { title: editableTitle.value })
    .then(() => {
      localSaveStatus.value = 'saved'
      clearSaveStatus()
    })
    .catch(() => {
      localSaveStatus.value = 'error'
    })
}

const handleDurationChange = () => {
  if (!editableDuration.value) return

  localSaveStatus.value = 'saving'

  // Make sure we're not losing the start_time
  const currentStartTime = props.event.start_time

  updateEvent(props.event.id, {
    duration_minutes: timeToMinutes(editableDuration.value),
    // Include current start_time to ensure it's preserved
    ...(currentStartTime && { start_time: currentStartTime })
  })
    .then(() => {
      localSaveStatus.value = 'saved'
      clearSaveStatus()
    })
    .catch(() => {
      localSaveStatus.value = 'error'
    })
}

const handleTimeChange = () => {
  if (!editableTime.value || !trip.value) return

  try {
    // Parse time input and create ISO string with trip end date
    const tripEndDate = trip.value.end_date || new Date().toISOString()
    const isoTime = parseTimeInput(editableTime.value, tripEndDate)

    localSaveStatus.value = 'saving'
    updateEvent(props.event.id, {
      start_time: isoTime
    })
      .then(() => {
        localSaveStatus.value = 'saved'
        clearSaveStatus()
      })
      .catch(() => {
        localSaveStatus.value = 'error'
      })
  } catch (error) {
    console.error('Error parsing time input:', error)
    localSaveStatus.value = 'error'
  }
}

const confirmDelete = async () => {
  await deleteEvent(props.event.id)
  showDeleteConfirm.value = false
}
</script>

<template>
  <div class="card bg-base-100 shadow-md hover:shadow-lg transition-shadow duration-300 my-4 pl-6 relative" :class="[
    'border-l-4',
    'border-l-primary'
  ]">
    <!-- Timeline dot indicator -->
    <div
      class="absolute -left-2 top-1/2 transform -translate-y-1/2 w-4 h-4 rounded-full bg-primary border-2 border-white shadow-sm">
    </div>

    <!-- Delete confirmation dialog -->
    <dialog :open="showDeleteConfirm" class="modal">
      <div class="modal-box">
        <h3 class="font-bold text-lg">{{ t('tripDetail.deleteEvent') }}</h3>
        <p class="py-4">{{ t('tripDetail.deleteEventConfirm') }}</p>
        <div class="modal-action">
          <button class="btn btn-ghost" @click="showDeleteConfirm = false">
            {{ t('common.cancel') }}
          </button>
          <button class="btn btn-error" @click="confirmDelete">
            {{ t('common.delete') }}
          </button>
        </div>
      </div>
      <form method="dialog" class="modal-backdrop" @click="showDeleteConfirm = false">
        <button>close</button>
      </form>
    </dialog>

    <!-- Event display -->
    <div class="card-body p-4 relative">
      <!-- Event header with time and edit controls -->
      <div class="flex justify-between items-start mb-2">
        <div class="flex flex-wrap gap-2 items-center">
          <!-- Date and Time badge - always show for all events -->
          <div v-if="event.start_time"
            class="badge badge-lg bg-primary/10 text-primary border-primary px-4 py-4 mb-2 text-sm font-bold">
            {{ eventTime }}
          </div>

          <!-- Duration badge for regular events -->
          <div v-if="event.duration_minutes"
            class="badge badge-lg bg-secondary/10 text-secondary border-secondary px-4 py-4 mb-2 text-sm font-bold">
            {{ eventDuration }}
          </div>

          <!-- Auto-save status indicator -->
          <span v-if="localSaveStatus"
            :class="[saveStatusClass, 'text-xs font-medium transition-all duration-300 inline-flex items-center gap-1']">
            <svg v-if="localSaveStatus === 'saving'" class="animate-spin h-3 w-3" xmlns="http://www.w3.org/2000/svg"
              fill="none" viewBox="0 0 24 24">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
              <path class="opacity-75" fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z">
              </path>
            </svg>
            <svg v-else-if="localSaveStatus === 'saved'" class="h-3 w-3" xmlns="http://www.w3.org/2000/svg" fill="none"
              viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
            </svg>
            <span class="hidden md:inline">{{ saveStatusText }}</span>
          </span>
        </div>

        <!-- Actions -->
        <div>
          <div class="dropdown dropdown-end">
            <button tabindex="0" class="btn btn-sm btn-ghost btn-circle hover:bg-base-200 transition-colors">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path
                  d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z" />
              </svg>
            </button>
            <ul tabindex="0"
              class="dropdown-content z-[1] menu p-2 shadow-lg bg-base-100 rounded-box w-52 border border-base-200">
              <li>
                <a @click="toggleEdit" class="hover:bg-base-200 transition-colors">
                  {{ isEditing ? t('common.cancel') : t('common.edit') }}
                </a>
              </li>
              <li>
                <a @click="showDeleteConfirm = true" class="text-error hover:bg-error/10 transition-colors">
                  {{ t('common.delete') }}
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <!-- Event title when not editing -->
      <h3 v-if="!isEditing" class="text-xl font-bold transition-colors">
        {{ event.title }}
      </h3>

      <!-- Editable event content -->
      <div v-if="isEditing">
        <form @submit.prevent="saveChanges">
          <!-- Time picker (for start/end events) -->
          <div class="form-control mb-2">
            <label class="label">
              <span class="label-text">{{ t('tripDetail.eventTime') }}</span>
            </label>
            <input v-model="editableTime" type="time" class="input input-bordered w-full" @change="handleTimeChange" />
          </div>

          <!-- Title input -->
          <div class="form-control mb-2">
            <label class="label">
              <span class="label-text">{{ t('tripDetail.eventName') }}</span>
            </label>
            <input v-model="editableTitle" type="text" class="input input-bordered w-full" @input="handleTitleChange" />
          </div>

          <!-- Duration input -->
          <div class="form-control mb-2">
            <label class="label">
              <span class="label-text">{{ t('tripDetail.eventDuration') }}</span>
            </label>
            <input
              v-model="editableDuration"
              type="time"
              class="input input-bordered w-full"
              step="300"
              @change="handleDurationChange"
            />
          </div>

          <!-- Save button (for explicit save if needed) -->
          <div class="mt-4 flex justify-end">
            <button type="submit" class="btn btn-primary">
              {{ t('common.save') }}
            </button>
          </div>
        </form>
      </div>

      <!-- Drag handle indicator -->
      <div v-if="!isEditing" class="absolute top-1 right-1 text-base-content/30">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 9l4-4 4 4m0 6l-4 4-4-4" />
        </svg>
      </div>
    </div>
  </div>
</template>