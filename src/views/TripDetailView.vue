<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { ref, onMounted, watch, computed, onBeforeUnmount } from 'vue'
import { formatDateWithDay } from '../utils/date'
import { useTrip } from '../stores/trip'
import { useEvents } from '../stores/events'
import { useAuth } from '../stores/auth'
import EventTimeline from '../components/EventTimeline.vue'

const { t, locale } = useI18n()
const route = useRoute()
const tripId = computed(() => route.params.id as string)
const { 
  trip, 
  loading: tripLoading, 
  error: tripError, 
  fetchTrip, 
  deleteTrip, 
  clearTrip,
  shouldReloadTrip
} = useTrip()
const { 
  loading: eventsLoading, 
  fetchEvents,
  clearEvents,
  events
} = useEvents()
const { user } = useAuth()

// Combine loading states
const loading = computed(() => tripLoading.value || eventsLoading.value)
const error = computed(() => tripError.value)

// Delete confirmation state
const showDeleteConfirm = ref(false)

// Track if we've fetched events for the current trip ID
const eventsFetchedForTrip = ref<string | null>(null)

// Computed trip date formatted according to locale - uses trip end_date
const formattedDate = computed(() => {
  return trip.value?.end_date ? formatDateWithDay(trip.value.end_date, locale.value) : ''
})

// Confirm trip deletion
const confirmDeleteTrip = async () => {
  await deleteTrip()
  showDeleteConfirm.value = false
}

// Load trip and event data in a coordinated way
const loadTripData = async (id: string) => {
  console.log('[TripDetailView] Loading trip data for ID:', id)
  console.log('[TripDetailView] Current loading states - trip:', tripLoading.value, 'events:', eventsLoading.value)
  
  // Only reload trip if needed (determined by the store)
  if (shouldReloadTrip(id)) {
    console.log('[TripDetailView] Need to reload trip')
    clearTrip() // Clear before loading to prevent stale data
    clearEvents() // Also clear events
    eventsFetchedForTrip.value = null // Reset the events fetched flag
    
    const tripData = await fetchTrip(id)
    if (!tripData) {
      console.error('[TripDetailView] No trip data received')
      return
    }
    console.log('[TripDetailView] Trip data loaded:', tripData.title)
  } else {
    console.log('[TripDetailView] Trip already loaded, skipping fetch')
  }
  
  // Only fetch events if we're not already loading them and haven't fetched for this trip yet
  if (!eventsLoading.value && eventsFetchedForTrip.value !== id) {
    console.log('[TripDetailView] Fetching events for trip:', id)
    try {
      await fetchEvents(id)
      console.log('[TripDetailView] Events data received, count:', events.value?.length || 0)
      eventsFetchedForTrip.value = id // Mark that we've fetched events for this trip
    } catch (eventsErr) {
      console.error('[TripDetailView] Error fetching events:', eventsErr)
    }
  } else {
    console.log('[TripDetailView] Events already loading or already fetched for this trip, skipping fetch')
  }
}

// Watch for route changes to reload data
watch(
  () => route.params.id,
  async (newId, oldId) => {
    console.log('[TripDetailView] Route param changed from', oldId, 'to', newId)
    if (newId && newId !== oldId) {
      await loadTripData(newId as string)
    }
  },
  { immediate: true }
)

// Initial load on component mount
onMounted(async () => {
  console.log('[TripDetailView] Component mounted')
  if (tripId.value) {
    await loadTripData(tripId.value)
  }
})

// Cleanup on unmount
onBeforeUnmount(() => {
  console.log('[TripDetailView] Component unmounting, clearing trip and events')
  clearTrip()
  clearEvents()
})

// Watch for locale changes to refresh formatted dates
watch(locale, () => {
  // No need to fetch data again, just let the computed properties update
})
</script>

<template>
  <div class="pt-4">
    <!-- Loading indicator -->
    <div v-if="loading && !trip" class="flex justify-center p-8">
      <span class="loading loading-spinner loading-lg"></span>
    </div>

    <!-- Error message -->
    <div v-else-if="error" class="mb-6 alert alert-error">
      <svg xmlns="http://www.w3.org/2000/svg" class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
          d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
      </svg>
      <div>
        <h3 class="font-bold">{{ t('errors.title') }}</h3>
        <div class="text-sm">{{ t('errors.fetchTrip') }}</div>
      </div>
    </div>

    <!-- Trip content -->
    <div v-else-if="trip" class="container px-4 mx-auto fade-in">
      <!-- Timeline Component -->
      <EventTimeline 
        :tripId="tripId" 
        :trip="trip"
        :key="tripId"
      />

      <!-- Delete trip confirmation modal -->
      <dialog class="modal" :open="showDeleteConfirm">
        <div class="modal-box">
          <h3 class="text-lg font-bold">{{ t('trips.deleteTrip') }}</h3>
          <p class="py-4">{{ t('trips.deleteTripConfirm') }}</p>
          <div class="modal-action">
            <button class="btn" @click="showDeleteConfirm = false">{{ t('common.cancel') }}</button>
            <button class="btn btn-error" @click="confirmDeleteTrip">{{ t('common.delete') }}</button>
          </div>
        </div>
        <form method="dialog" class="modal-backdrop" @click="showDeleteConfirm = false">
          <button>{{ t('common.close') }}</button>
        </form>
      </dialog>

      <!-- Simplified header with just the delete button -->
      <div class="flex justify-start mb-6">
        <button class="btn btn-error" @click="showDeleteConfirm = true">
          <svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
          {{ t('trips.deleteTrip') }}
        </button>
      </div>

    </div>
  </div>
</template>

<style scoped>
.fade-in {
  animation: fadeIn 0.3s ease-in-out;
}

@keyframes fadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
</style>