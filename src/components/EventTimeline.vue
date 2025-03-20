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
      <!-- Hero section for trip start and duration -->
      <div class="trip-hero bg-gradient-to-r from-primary/10 to-secondary/10 rounded-xl p-6 mb-8 shadow-md">
        <div class="grid md:grid-cols-2 gap-6">
          <!-- Trip Start Date and Time -->
          <div v-if="startEvent && startEvent.start_time" class="flex flex-col items-center">
            <div class="flex items-center gap-2 mb-3">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-primary" fill="none" viewBox="0 0 24 24"
                stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                  d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <h3 class="text-base uppercase tracking-wider text-primary font-medium">{{ t('tripDetail.tripStartsAt') }}
              </h3>
            </div>
            <span class="text-2xl font-bold">{{ formatTime(startEvent.start_time, locale) }}</span>
          </div>

          <!-- Total duration display -->
          <div v-if="regularEvents.length > 0" class="flex flex-col items-center">
            <div class="flex items-center gap-2 mb-3">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-secondary" fill="none" viewBox="0 0 24 24"
                stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                  d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <h3 class="text-base uppercase tracking-wider text-secondary font-medium">{{ t('tripDetail.totalDuration')
                }}</h3>
            </div>
            <span class="text-2xl font-bold">{{ formattedTotalDuration }}</span>
          </div>
        </div>
      </div>

      <h3 class="text-xl font-bold mb-4 border-b pb-2">{{ t('tripDetail.eventsList') }}</h3>

      <div class="events-container relative">
        <!-- Vertical timeline line -->
        <div class="absolute left-4 top-4 bottom-4 w-0.5 bg-base-300 rounded-full"></div>

        <!-- Regular events list (without drag and drop for now) -->
        <div class="regular-events space-y-4 my-4 relative">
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

      <!-- Add event button -->
      <div v-if="!showNewEventForm" class="flex justify-center mt-6">
        <button class="btn btn-primary px-6 gap-2 shadow-md hover:shadow-lg transition-all"
          @click="showNewEventForm = true">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
          </svg>
          {{ t('tripDetail.addEvent') }}
        </button>
      </div>

      <!-- New event form -->
      <div v-if="showNewEventForm" class="card bg-base-200 mt-6 p-5 border border-base-300 shadow-md rounded-xl">
        <h3 class="text-lg font-bold mb-4 pb-2 border-b">{{ t('tripDetail.addEvent') }}</h3>

        <div class="form-control mb-4">
          <label class="label">
            <span class="label-text font-medium">{{ t('tripDetail.eventName') }}</span>
          </label>
          <input v-model="newEventTitle" type="text" class="input input-bordered w-full focus:border-primary"
            placeholder="Event name" />
        </div>

        <div class="form-control mb-4">
          <label class="label">
            <span class="label-text font-medium">{{ t('tripDetail.eventDuration') }}</span>
          </label>
          <div class="flex items-center">
            <input v-model.number="newEventDuration" type="number" min="1"
              class="input input-bordered w-full focus:border-primary" />
            <span class="ml-3 text-sm text-base-content/70">{{ t('tripDetail.durationMinutes') }}</span>
          </div>
        </div>

        <div class="flex justify-end gap-2 mt-4">
          <button class="btn btn-ghost hover:bg-base-300 transition-colors" @click="cancelNewEvent">
            {{ t('common.cancel') }}
          </button>
          <button class="btn btn-primary shadow-sm" @click="createNewEvent">
            {{ t('common.add') }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.regular-events {
  margin: 16px 0;
}
</style>