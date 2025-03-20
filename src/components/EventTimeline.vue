<script setup lang="ts">
import { ref, onMounted, computed, watch, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import EventItem from './EventItem.vue'
import { useEvents } from '../stores/events'
import { useTrip } from '../stores/trip'
import { calculateEventTimes, formatDuration, formatTime } from '../utils/time'
import { EventType } from '../types'
import type { TripEventCreate, TripEvent } from '../types'

const props = defineProps<{
  tripId: string,
  shouldFetchEvents?: boolean
}>()

const { t, locale } = useI18n()
const {
  events,
  loading,
  error,
  regularEvents,
  totalDuration,
  tripStartTime,
  fetchEvents,
  createEvent,
  updateEvent,
  deleteEvent,
  reorderEvents
} = useEvents()
const { trip } = useTrip()

// New event form
const showNewEventForm = ref(false)
const newEventTitle = ref('')
const newEventDuration = ref<number>(30) // Default to 30 minutes

// Edit and delete state
const editingEventId = ref<string | null>(null)
const showDeleteConfirm = ref<string | null>(null)
const editableTitle = ref('')
const editableDuration = ref<number | null>(null)

// Modal references
const newEventModalRef = ref<HTMLDialogElement | null>(null)
const editEventModalRef = ref<HTMLDialogElement | null>(null)

// Computed values
const formattedTotalDuration = computed(() => {
  return formatDuration(totalDuration.value, locale.value)
})

// Create a computed property for start time that works even with no events
const displayStartTime = computed(() => {
  // First try to use the existing tripStartTime from the store
  if (tripStartTime.value) {
    return tripStartTime.value;
  }
  
  // If no tripStartTime (no events), calculate it from the trip end date
  if (trip.value?.end_date) {
    // Default start time is at the end of the day (since we work backwards from end date)
    return trip.value.end_date;
  }
  
  return null;
});

// Create a computed property that includes the regular events plus the trip end event
const displayEvents = computed(() => {
  // Start with regular events
  const events = [...regularEvents.value]
  
  // Add a virtual end event for display purposes if trip has an end date
  if (trip.value?.end_date) {
    // Get the end date from the trip
    const endDate = new Date(trip.value.end_date)
    
    // Create a virtual "End" event
    const endEvent: TripEvent = {
      id: 'end-virtual-event', // Virtual ID that won't conflict with actual events
      trip_id: props.tripId,
      title: t('tripDetail.endEvent'),
      type: EventType.REGULAR, // We use REGULAR type since we've removed the special types
      duration_minutes: 0,
      position: 1000, // High position to ensure it comes last
      created_at: new Date().toISOString(),
      start_time: endDate.toISOString() // Convert Date to ISO string
    }
    
    // Add the end event at the end of the array
    events.push(endEvent)
  }
  
  return events
})

// Event editing
const editEvent = (eventId: string) => {
  const event = events.value.find(e => e.id === eventId)
  if (!event) return

  editingEventId.value = eventId
  editableTitle.value = event.title
  editableDuration.value = event.duration_minutes || null
  
  editEventModalRef.value?.showModal()
}

const closeEditEventModal = () => {
  editEventModalRef.value?.close()
}

const saveEvent = async () => {
  if (!editingEventId.value || !editableTitle.value.trim()) return

  await updateEvent(editingEventId.value, {
    title: editableTitle.value,
    duration_minutes: editableDuration.value || undefined
  })

  // Reset edit state and close modal
  closeEditEventModal()

  // Recalculate event times
  await recalculateEventTimes()
}

const confirmDeleteEvent = async (eventId: string) => {
  await deleteEvent(eventId)
  showDeleteConfirm.value = null

  // Recalculate event times after deletion
  await recalculateEventTimes()
}

// New event modal dialog
const openNewEventModal = () => {
  newEventTitle.value = ''
  newEventDuration.value = 30
  newEventModalRef.value?.showModal()
}

const closeNewEventModal = () => {
  newEventModalRef.value?.close()
}

// Create new event
const createNewEvent = async () => {
  // Validate
  if (!newEventTitle.value.trim() || !newEventDuration.value) {
    return
  }

  if (!trip.value) return

  const eventData: Omit<TripEventCreate, 'position'> = {
    trip_id: props.tripId,
    title: newEventTitle.value,
    duration_minutes: newEventDuration.value,
    type: EventType.REGULAR
  }

  await createEvent(eventData)

  // Close modal
  closeNewEventModal()

  // Recalculate event times
  if (trip.value) {
    await recalculateEventTimes()
  }
}

// Cancel new event form
const cancelNewEvent = () => {
  closeNewEventModal()
}

// Recalculate event times
const recalculateEventTimes = async () => {
  if (!events.value.length) return

  if (trip.value?.end_date) {
    // Calculate updated events based on durations
    const updatedEvents = calculateEventTimes(events.value, trip.value.end_date)

    // Apply the calculated start times to our local events array for display
    updatedEvents.forEach(updatedEvent => {
      const existingEvent = events.value.find(e => e.id === updatedEvent.id)
      if (existingEvent) {
        existingEvent.start_time = updatedEvent.start_time
      }
    })
  }
}

// Add a flag to track if we've already fetched events
const hasInitiallyFetched = ref(false)

// Load events when component mounts, but only if shouldFetchEvents is true
onMounted(async () => {
  console.log('[EventTimeline] mounted, tripId:', props.tripId)
  console.log('[EventTimeline] shouldFetchEvents:', props.shouldFetchEvents)
  console.log('[EventTimeline] loading state:', loading.value)
  console.log('[EventTimeline] events count:', events.value.length)
  console.log('[EventTimeline] has trip with end_date:', trip.value?.end_date ? 'Yes' : 'No')
  
  // Skip fetching if the parent component has disabled fetching
  if (props.shouldFetchEvents === false) {
    console.log('[EventTimeline] Parent disabled fetching, skipping')
    return
  }
  
  // Skip fetching if already loading, already fetched, or if we have events
  if (hasInitiallyFetched.value) {
    console.log('[EventTimeline] Already fetched once, skipping')
    return
  }

  if (!loading.value && events.value.length === 0) {
    console.log('[EventTimeline] Fetching events for the first time')
    hasInitiallyFetched.value = true
    
    try {
      await fetchEvents(props.tripId)
      console.log('[EventTimeline] Fetch complete, events count:', events.value.length)
    } catch (err) {
      console.error('[EventTimeline] Error fetching events:', err)
    }
  } else {
    console.log('[EventTimeline] Skip fetch - already loading or has events')
  }

  // Only recalculate if we have events AND a trip with end_date
  if (events.value.length > 0 && trip.value?.end_date) {
    console.log('[EventTimeline] Recalculating event times')
    await recalculateEventTimes()
  } else {
    console.log('[EventTimeline] Skip recalculation - no events or missing trip end_date')
  }
})

// Reset fetch flag when unmounting to avoid issues with component reuse
onBeforeUnmount(() => {
  console.log('[EventTimeline] Unmounting')
  hasInitiallyFetched.value = false
})

// Watch for locale changes to update formatting
watch(locale, async () => {
  console.log('[EventTimeline] Locale changed')
  // We don't need to recalculate here - this was causing extra re-renders
  // The formatTime and formatDuration functions already use the current locale
  // and will update reactively when locale changes
})
</script>

<template>
  <div class="mb-6">
    <!-- Loading state -->
    <div v-if="loading" class="flex justify-center my-4">
      <div class="loading loading-spinner loading-lg"></div>
    </div>

    <!-- Error state -->
    <div v-else-if="error" class="alert alert-error">
      <svg xmlns="http://www.w3.org/2000/svg" class="w-6 h-6 stroke-current shrink-0" fill="none" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
          d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
      <span>{{ t('errors.fetchEvents') }}</span>
    </div>

    <!-- Events display -->
    <div v-else>
      <!-- Hero section for trip start and duration - Show even when there are no events -->
      <div class="p-6 mb-8 shadow-md trip-hero bg-gradient-to-r from-primary/10 to-secondary/10 rounded-xl">
        <div class="grid gap-6 md:grid-cols-2">
          <!-- Trip Start Date and Time - Always show if we have trip data -->
          <div v-if="displayStartTime" class="flex flex-col items-center">
            <div class="flex items-center gap-2 mb-3">
              <svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5 text-primary" fill="none" viewBox="0 0 24 24"
                stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                  d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <h3 class="text-base font-medium tracking-wider uppercase text-primary">{{ t('tripDetail.tripStartsAt') }}
              </h3>
            </div>
            <span class="text-2xl font-bold">{{ formatTime(displayStartTime, locale) }}</span>
          </div>

          <!-- Total duration display - Show "0 minutes" when no events -->
          <div class="flex flex-col items-center">
            <div class="flex items-center gap-2 mb-3">
              <svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5 text-secondary" fill="none" viewBox="0 0 24 24"
                stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                  d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <h3 class="text-base font-medium tracking-wider uppercase text-secondary">{{ t('tripDetail.totalDuration')
                }}</h3>
            </div>
            <span class="text-2xl font-bold">
              {{ regularEvents.length > 0 ? formattedTotalDuration : formatDuration(0, locale) }}
            </span>
          </div>
        </div>
      </div>

      <!-- Timeline or empty state based on whether we have events -->
      <template v-if="displayEvents.length > 0">
        <!-- DaisyUI Timeline component -->
        <div class="my-6">
          <ul class="timeline timeline-vertical timeline-compact">
            <!-- Regular events + end event -->
            <li v-for="(event, index) in displayEvents" :key="event.id">
              <hr v-if="index > 0" />
              <div class="timeline-middle">
                <div class="w-3 h-3 rounded-full bg-primary" 
                     :class="event.id === 'end-virtual-event' ? 'bg-primary opacity-80' : 'bg-base-content'"></div>
              </div>
              <div class="timeline-end timeline-box w-full md:w-[calc(100%-40px)]" :class="[
                'bg-base-100 shadow-md hover:shadow-lg transition-all',
                event.id === 'end-virtual-event' ? 'border-l-4 border-primary' : ''
              ]">
                <!-- Event content -->
                <div>
                  <div class="flex flex-wrap items-center gap-2">
                    <!-- Date/time badge -->
                    <div class="px-4 py-2 text-sm font-medium badge badge-lg bg-primary/10 text-primary border-primary">
                      {{ formatTime(event.start_time, locale) }}
                    </div>
                    <!-- Duration badge for regular events (not end event) -->
                    <div v-if="event.duration_minutes && event.id !== 'end-virtual-event'"
                      class="px-4 py-2 text-sm font-medium badge badge-lg bg-secondary/10 text-secondary border-secondary">
                      {{ formatDuration(event.duration_minutes, locale) }}
                    </div>
                  </div>
                  <h3 class="mt-2 text-lg font-bold">{{ event.title }}</h3>

                  <!-- Action buttons - Only for actual events, not for virtual end event -->
                  <div v-if="event.id !== 'end-virtual-event'" class="flex justify-end gap-2 mt-3">
                    <button class="btn btn-sm btn-ghost" @click="showDeleteConfirm = event.id">
                      <svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5" fill="none" viewBox="0 0 24 24"
                        stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                          d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                    <button class="btn btn-sm btn-ghost" @click="editEvent(event.id)">
                      <svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5" fill="none" viewBox="0 0 24 24"
                        stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                          d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
              <hr v-if="index < displayEvents.length - 1" />
            </li>
          </ul>
        </div>
      </template>
      <template v-else>
        <!-- Empty state -->
        <div class="my-6 alert alert-warning">
          <svg xmlns="http://www.w3.org/2000/svg" class="w-6 h-6 stroke-current shrink-0" fill="none"
            viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <span>{{ t('tripDetail.noEvents') }}</span>
        </div>
      </template>

      <!-- Add event button -->
      <div class="flex justify-center mt-6">
        <button class="gap-2 px-6 transition-all shadow-md btn btn-primary hover:shadow-lg"
          @click="openNewEventModal">
          <svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
          </svg>
          {{ t('tripDetail.addEvent') }}
        </button>
      </div>

      <!-- New event modal dialog -->
      <dialog ref="newEventModalRef" class="modal">
        <div class="modal-box">
          <h3 class="text-lg font-bold">{{ t('tripDetail.addEvent') }}</h3>
          
          <div class="py-4">
            <div class="mb-4 form-control">
              <input v-model="newEventTitle" type="text" class="w-full input input-bordered focus:border-primary"
                placeholder="Event name" autofocus />
            </div>

            <div class="mb-4 form-control">
              <label class="label">
                <span class="font-medium label-text">{{ t('tripDetail.eventDuration') }}</span>
                <span class="label-text-alt">{{ formatDuration(newEventDuration, locale) }}</span>
              </label>
              <input v-model.number="newEventDuration" type="range" min="5" max="480" step="5"
                class="range range-primary" />
            </div>
          </div>

          <div class="modal-action">
            <button class="btn btn-ghost" @click="closeNewEventModal">
              {{ t('common.cancel') }}
            </button>
            <button class="btn btn-primary" @click="createNewEvent">
              {{ t('common.add') }}
            </button>
          </div>
        </div>
        <form method="dialog" class="modal-backdrop" @click="closeNewEventModal">
          <button>close</button>
        </form>
      </dialog>

      <!-- Edit event modal dialog -->
      <dialog ref="editEventModalRef" class="modal">
        <div class="modal-box">
          <h3 class="text-lg font-bold">{{ t('tripDetail.editEvent') }}</h3>
          
          <div class="py-4">
            <div class="mb-4 form-control">
              <input v-model="editableTitle" type="text" class="w-full input input-bordered focus:border-primary"
                placeholder="Event name" autofocus />
            </div>

            <div class="mb-4 form-control">
              <label class="label">
                <span class="font-medium label-text">{{ t('tripDetail.duration') }}</span>
                <span class="label-text-alt">{{ formatDuration(editableDuration, locale) }}</span>
              </label>
              <input v-model.number="editableDuration" type="range" min="5" max="480" step="5"
                class="range range-primary" />
            </div>
          </div>

          <div class="modal-action">
            <button class="btn btn-ghost" @click="closeEditEventModal">
              {{ t('common.cancel') }}
            </button>
            <button class="btn btn-primary" @click="saveEvent">
              {{ t('common.save') }}
            </button>
          </div>
        </div>
        <form method="dialog" class="modal-backdrop" @click="closeEditEventModal">
          <button>close</button>
        </form>
      </dialog>

      <!-- Delete confirmation dialog -->
      <dialog :open="!!showDeleteConfirm" class="modal">
        <div class="modal-box">
          <h3 class="text-lg font-bold">{{ t('tripDetail.deleteEvent') }}</h3>
          <p class="py-4">{{ t('tripDetail.deleteEventConfirm') }}</p>
          <div class="modal-action">
            <button class="btn btn-ghost" @click="showDeleteConfirm = null">
              {{ t('common.cancel') }}
            </button>
            <button class="btn btn-error" @click="showDeleteConfirm && confirmDeleteEvent(showDeleteConfirm)">
              {{ t('common.delete') }}
            </button>
          </div>
        </div>
        <form method="dialog" class="modal-backdrop" @click="showDeleteConfirm = null">
          <button>close</button>
        </form>
      </dialog>
    </div>
  </div>
</template>

<style scoped>
.timeline-box {
  @apply p-4 rounded-lg;
}

/* Make the timeline boxes take up most of the width but leave room for the line */
.timeline-compact {
  @apply !ml-1;
}

/* Remove the timeline-start completely from the compact timeline */
.timeline-compact .timeline-start {
  @apply hidden;
}

/* Make the timeline boxes take up most of the width but leave room for the line */
.timeline-compact .timeline-end {
  @apply w-[calc(100%-1rem)] ml-4;
}

/* Pull the timeline to the left side of the screen */
.timeline-compact {
  @apply ml-0;
}
</style>