<script setup lang="ts">
import { ref, onMounted, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import EventItem from './EventItem.vue'
import { useEvents } from '../stores/events'
import { useTrip } from '../stores/trip'
import { calculateEventTimes, formatDuration, formatTime } from '../utils/time'
import { EventType } from '../types'
import type { TripEventCreate, TripEvent } from '../types'

const props = defineProps<{
  tripId: string
}>()

const { t, locale } = useI18n()
const {
  events,
  loading,
  error,
  regularEvents,
  startEvent,
  endEvent,
  totalDuration,
  fetchEvents,
  createEvent,
  reorderEvents
} = useEvents()
const { trip } = useTrip()

// New event form
const showNewEventForm = ref(false)
const newEventTitle = ref('')
const newEventDuration = ref<number>(30) // Default to 30 minutes

// Computed values
const formattedTotalDuration = computed(() => {
  return formatDuration(totalDuration.value, locale.value)
})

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

  // Reset form
  newEventTitle.value = ''
  newEventDuration.value = 30
  showNewEventForm.value = false

  // Recalculate event times
  if (trip.value) {
    await recalculateEventTimes()
  }
}

// Cancel new event form
const cancelNewEvent = () => {
  showNewEventForm.value = false
  newEventTitle.value = ''
  newEventDuration.value = 30
}

// Recalculate event times
const recalculateEventTimes = async () => {
  if (!events.value.length) return

  // Calculate updated events based on durations
  const updatedEvents = calculateEventTimes(events.value)

  // Apply the calculated start times to our local events array for display
  updatedEvents.forEach(updatedEvent => {
    const existingEvent = events.value.find(e => e.id === updatedEvent.id)
    if (existingEvent) {
      existingEvent.start_time = updatedEvent.start_time
    }
  })

  // In Phase 6, we would save these updated times to the database
  // For now, we're just updating the local state for display purposes
}

// Load events when component mounts
onMounted(async () => {
  console.log('EventTimeline mounted, tripId:', props.tripId)
  console.log('Current events length:', events.value.length)

  // Only fetch events if we don't already have them for this trip
  if (events.value.length === 0) {
    console.log('No events found, fetching from API')
    await fetchEvents(props.tripId)
  } else {
    console.log('Events already loaded, skipping fetch')
  }

  console.log('Recalculating event times')
  await recalculateEventTimes()
})

// Watch for locale changes to update formatting
watch(locale, async () => {
  await recalculateEventTimes()
})
</script>

<template>
  <div class="mb-6">
    <h2 class="text-2xl font-bold mb-4">{{ t('tripDetail.events') }}</h2>

    <!-- Loading state -->
    <div v-if="loading" class="flex justify-center my-4">
      <div class="loading loading-spinner loading-lg"></div>
    </div>

    <!-- Error state -->
    <div v-else-if="error" class="alert alert-error">
      <svg xmlns="http://www.w3.org/2000/svg" class="stroke-current shrink-0 h-6 w-6" fill="none" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
          d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
      <span>{{ t('errors.fetchEvents') }}</span>
    </div>

    <!-- Events display -->
    <div v-else>
      <!-- Total duration display -->
      <div class="alert alert-info mb-4" v-if="regularEvents.length > 0">
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" class="stroke-current shrink-0 w-6 h-6">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
            d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
        </svg>
        <span>{{ t('tripDetail.totalDuration', { duration: formattedTotalDuration }) }}</span>
      </div>

      <!-- Trip Start Date and Time Header -->
      <div v-if="startEvent && startEvent.start_time" class="card bg-base-100 shadow-sm p-4 mb-6">
        <h3 class="text-lg font-bold">{{ t('tripDetail.tripStartsAt') }}</h3>
        <div class="text-xl mt-2 flex items-center">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 mr-2 text-primary" fill="none" viewBox="0 0 24 24"
            stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
              d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          <span>{{ formatTime(startEvent.start_time, locale) }}</span>
        </div>
      </div>

      <div class="events-container">
        <!-- Regular events list (without drag and drop for now) -->
        <div class="regular-events space-y-2 my-4">
          <template v-if="regularEvents.length > 0">
            <EventItem v-for="event in regularEvents" :key="event.id" :event="event" />
          </template>

          <!-- No events message -->
          <div v-else class="alert alert-warning">
            <svg xmlns="http://www.w3.org/2000/svg" class="stroke-current shrink-0 h-6 w-6" fill="none"
              viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <span>{{ t('tripDetail.noEvents') }}</span>
          </div>
        </div>

        <!-- End event (always last) -->
        <EventItem v-if="endEvent" :event="endEvent" :isSpecial="true" />
      </div>

      <!-- New event form -->
      <div v-if="showNewEventForm" class="card bg-base-200 my-4 p-4">
        <h3 class="text-lg font-bold mb-2">{{ t('tripDetail.addEvent') }}</h3>

        <div class="form-control mb-2">
          <label class="label">
            <span class="label-text">{{ t('tripDetail.eventName') }}</span>
          </label>
          <input v-model="newEventTitle" type="text" class="input input-bordered w-full" />
        </div>

        <div class="form-control mb-2">
          <label class="label">
            <span class="label-text">{{ t('tripDetail.eventDuration') }}</span>
          </label>
          <input v-model.number="newEventDuration" type="number" min="1" class="input input-bordered w-full" />
          <label class="label">
            <span class="label-text-alt">{{ t('tripDetail.durationMinutes') }}</span>
          </label>
        </div>

        <div class="flex justify-end gap-2 mt-4">
          <button class="btn btn-ghost" @click="cancelNewEvent">
            {{ t('common.cancel') }}
          </button>
          <button class="btn btn-primary" @click="createNewEvent">
            {{ t('common.add') }}
          </button>
        </div>
      </div>

      <!-- Add event button -->
      <div v-if="!showNewEventForm" class="flex justify-end mt-4">
        <button class="btn btn-primary" @click="showNewEventForm = true">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 mr-2" fill="none" viewBox="0 0 24 24"
            stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
          </svg>
          {{ t('tripDetail.addEvent') }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.regular-events {
  margin: 16px 0;
}
</style>