<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useRouter, useRoute } from 'vue-router'
import { ref, onMounted, watch, computed } from 'vue'
import { formatDate, formatDateWithDay } from '../utils/date'
import { useTrip } from '../stores/trip'
import { useEvents } from '../stores/events'
import { useAuth } from '../stores/auth'
import EventTimeline from '../components/EventTimeline.vue'

const { t, locale } = useI18n()
const router = useRouter()
const route = useRoute()
const tripId = route.params.id as string
const { trip, loading: tripLoading, error: tripError, saveStatus, fetchTrip, updateTrip, deleteTrip } = useTrip()
const { endEvent, loading: eventsLoading, fetchEvents } = useEvents()
const { user } = useAuth()

// Combine loading states
const loading = computed(() => tripLoading.value || eventsLoading.value)
const error = computed(() => tripError.value)

// Edit state
const isEditing = ref(false)
const showDeleteConfirm = ref(false)
const editableTitle = ref('')

// Computed trip date formatted according to locale - derives from end event's start_time
const formattedDate = computed(() => {
  if (endEvent.value?.start_time) {
    return formatDateWithDay(endEvent.value.start_time, locale.value)
  }
  return trip.value?.date ? formatDateWithDay(trip.value.date, locale.value) : ''
})

// Auto-save status display text
const saveStatusText = computed(() => {
  switch (saveStatus.value) {
    case 'saving': return t('notifications.saving')
    case 'saved': return t('notifications.saved')
    case 'error': return t('notifications.saveError')
    default: return ''
  }
})

// Auto-save status display class
const saveStatusClass = computed(() => {
  switch (saveStatus.value) {
    case 'saving': return 'text-info'
    case 'saved': return 'text-success'
    case 'error': return 'text-error'
    default: return ''
  }
})

// Navigation
const goBackToTrips = () => {
  router.push('/trips')
}

// Toggle edit mode
const toggleEdit = () => {
  if (isEditing.value) {
    isEditing.value = false
  } else {
    editableTitle.value = trip.value?.title || ''
    isEditing.value = true
  }
}

// Save title changes
const saveTitle = async () => {
  if (!trip.value || !editableTitle.value.trim()) return

  // Set editing to false BEFORE updating to ensure smooth transition
  isEditing.value = false

  // Update the trip title - this will trigger save status changes
  updateTrip(trip.value.id, { title: editableTitle.value })
}

// Handle key press in title input
const handleTitleKeydown = (event) => {
  if (event.key === 'Enter') {
    saveTitle()
  } else if (event.key === 'Escape') {
    isEditing.value = false
    editableTitle.value = trip.value?.title || ''
  }
}

// Confirm trip deletion
const confirmDeleteTrip = async () => {
  await deleteTrip()
  showDeleteConfirm.value = false
}

// Load trip data
onMounted(async () => {
  console.log('TripDetailView mounted, tripId:', tripId)
  if (!tripId) {
    console.error('No tripId provided')
    return
  }

  try {
    console.log('Fetching trip data...')
    const tripData = await fetchTrip(tripId)
    console.log('Trip data received:', tripData)

    if (!tripData) {
      console.error('No trip data received')
      return
    }

    console.log('Fetching events data...')
    try {
      await fetchEvents(tripId)
      console.log('Events data received, end event:', endEvent.value)
    } catch (eventsErr) {
      console.error('Error fetching events:', eventsErr)
    }
  } catch (err) {
    console.error('Error in trip detail initialization:', err)
  } finally {
    console.log('Final loading state:', loading.value)
    console.log('Final error state:', error.value)
  }
})

// Watch for locale changes to refresh formatted dates
watch(locale, () => {
  // No need to fetch data again, just let the computed properties update
})
</script>

<template>
  <div class="container mx-auto px-4 py-8">
    <!-- Loading state -->
    <div v-if="loading" class="p-8 flex justify-center">
      <span class="loading loading-spinner loading-lg"></span>
    </div>

    <!-- Error state -->
    <div v-else-if="error" class="alert alert-error mb-6">
      <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
          d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
      </svg>
      <div>
        <h3 class="font-bold">{{ t('errors.title') }}</h3>
        <div class="text-sm">{{ t('errors.fetchTrip') }}</div>
      </div>
    </div>

    <!-- Trip content -->
    <div v-else-if="trip">
      <!-- Trip header with actions -->
      <div class="flex flex-col md:flex-row justify-between items-start md:items-center mb-6">
        <div class="flex items-center gap-4">
          <div class="flex items-center gap-2">
            <!-- Editable title or display title with edit button -->
            <div v-if="isEditing" class="flex items-center gap-2">
              <input v-model="editableTitle" type="text" class="input input-bordered text-2xl font-bold"
                @keydown="handleTitleKeydown" ref="titleInput" autofocus />
              <button @click="saveTitle" class="btn btn-sm btn-primary">
                <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24"
                  stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
                </svg>
              </button>
              <button @click="toggleEdit" class="btn btn-sm btn-ghost">
                <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24"
                  stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <h1 v-else class="text-3xl font-bold mb-0">{{ trip.title }}</h1>

            <!-- Edit button (only shown when not editing) -->
            <button v-if="!isEditing" @click="toggleEdit" class="btn btn-sm btn-ghost btn-circle">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24"
                stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                  d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
              </svg>
            </button>
          </div>

          <!-- Save indicator - now to the right of the title -->
          <div v-if="saveStatus" class="flex items-center">
            <span
              :class="[saveStatusClass, 'text-sm font-medium transition-all duration-300 inline-flex items-center gap-1']">
              <svg v-if="saveStatus === 'saving'" class="animate-spin h-3.5 w-3.5" xmlns="http://www.w3.org/2000/svg"
                fill="none" viewBox="0 0 24 24">
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                <path class="opacity-75" fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z">
                </path>
              </svg>
              <svg v-else-if="saveStatus === 'saved'" class="h-3.5 w-3.5" xmlns="http://www.w3.org/2000/svg" fill="none"
                viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
              </svg>
              {{ saveStatusText }}
            </span>
          </div>
        </div>

        <div class="flex items-center space-x-2 mt-2 md:mt-0">
          <button class="btn btn-outline" @click="goBackToTrips">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-1" fill="none" viewBox="0 0 24 24"
              stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            {{ t('common.back') }}
          </button>

          <button class="btn btn-error" @click="showDeleteConfirm = true">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-1" fill="none" viewBox="0 0 24 24"
              stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
            {{ t('common.delete') }}
          </button>
        </div>
      </div>

      <!-- Trip content -->
      <div class="bg-base-100 rounded-box shadow-sm">
        <!-- Event timeline -->
        <div class="p-6">
          <EventTimeline :tripId="tripId" />
        </div>
      </div>

      <!-- Delete confirmation dialog -->
      <dialog :open="showDeleteConfirm" class="modal">
        <div class="modal-box">
          <h3 class="font-bold text-lg">{{ t('tripDetail.deleteTrip') }}</h3>
          <p class="py-4">{{ t('tripDetail.deleteTripConfirm') }}</p>
          <div class="modal-action">
            <button class="btn btn-ghost" @click="showDeleteConfirm = false">
              {{ t('common.cancel') }}
            </button>
            <button class="btn btn-error" @click="confirmDeleteTrip">
              {{ t('common.delete') }}
            </button>
          </div>
        </div>
        <form method="dialog" class="modal-backdrop" @click="showDeleteConfirm = false">
          <button>close</button>
        </form>
      </dialog>
    </div>
  </div>
</template>