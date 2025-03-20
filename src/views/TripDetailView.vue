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
  endEvent, 
  loading: eventsLoading, 
  fetchEvents,
  clearEvents
} = useEvents()
const { user } = useAuth()

// Combine loading states
const loading = computed(() => tripLoading.value || eventsLoading.value)
const error = computed(() => tripError.value)

// Delete confirmation state
const showDeleteConfirm = ref(false)

// Computed trip date formatted according to locale - derives from end event's start_time
const formattedDate = computed(() => {
  if (endEvent.value?.start_time) {
    return formatDateWithDay(endEvent.value.start_time, locale.value)
  }
  return trip.value?.date ? formatDateWithDay(trip.value.date, locale.value) : ''
})

// Confirm trip deletion
const confirmDeleteTrip = async () => {
  await deleteTrip()
  showDeleteConfirm.value = false
}

// Load trip and event data in a coordinated way
const loadTripData = async (id: string) => {
  console.log('Loading trip data for ID:', id)
  
  // Only reload trip if needed (determined by the store)
  if (shouldReloadTrip(id)) {
    console.log('Fetching trip data...')
    clearTrip() // Clear before loading to prevent stale data
    clearEvents() // Also clear events
    
    const tripData = await fetchTrip(id)
    if (!tripData) {
      console.error('No trip data received')
      return
    }
  } else {
    console.log('Trip already loaded, skipping fetch')
  }
  
  // Always fetch events as they might have changed
  console.log('Fetching events data...')
  try {
    await fetchEvents(id)
    console.log('Events data received, end event:', endEvent.value)
  } catch (eventsErr) {
    console.error('Error fetching events:', eventsErr)
  }
}

// Watch for route changes to reload data
watch(
  () => route.params.id,
  async (newId, oldId) => {
    if (newId && newId !== oldId) {
      await loadTripData(newId as string)
    }
  },
  { immediate: true }
)

// Initial load on component mount
onMounted(async () => {
  if (tripId.value) {
    await loadTripData(tripId.value)
  }
})

// Cleanup on unmount
onBeforeUnmount(() => {
  clearTrip()
  clearEvents()
})

// Watch for locale changes to refresh formatted dates
watch(locale, () => {
  // No need to fetch data again, just let the computed properties update
})
</script>

<template>
  <div class="container px-4 py-8 mx-auto">
    <!-- Loading state -->
    <div v-if="loading" class="flex justify-center p-8">
      <span class="loading loading-spinner loading-lg"></span>
    </div>

    <!-- Error state -->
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
    <div v-else-if="trip" class="fade-in">
      <!-- Simplified header with just the delete button -->
      <div class="flex justify-end mb-6">
        <button class="btn btn-error" @click="showDeleteConfirm = true">
          <svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
          {{ t('trips.deleteTrip') }}
        </button>
      </div>

      <!-- Event timeline -->
      <EventTimeline :tripId="tripId" />

      <!-- Delete confirmation modal -->
      <dialog :open="showDeleteConfirm" class="modal modal-bottom sm:modal-middle">
        <div class="modal-box">
          <h3 class="text-lg font-bold">{{ t('trips.deleteConfirmTitle') }}</h3>
          <p class="py-4">{{ t('trips.deleteConfirmMessage') }}</p>
          <div class="modal-action">
            <button class="btn" @click="showDeleteConfirm = false">{{ t('common.cancel') }}</button>
            <button class="btn btn-error" @click="confirmDeleteTrip">{{ t('common.delete') }}</button>
          </div>
        </div>
        <form method="dialog" class="modal-backdrop" @click="showDeleteConfirm = false">
          <button>{{ t('common.close') }}</button>
        </form>
      </dialog>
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