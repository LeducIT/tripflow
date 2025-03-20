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

// Handle title change (auto-save)
const handleTitleChange = () => {
  if (!trip.value || !editableTitle.value.trim()) return

  updateTrip(trip.value.id, { title: editableTitle.value })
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
    <!-- Back button -->
    <button class="btn btn-ghost mb-6" @click="goBackToTrips">
      <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
        <path fill-rule="evenodd"
          d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z"
          clip-rule="evenodd" />
      </svg>
      {{ t('common.back') }}
    </button>

    <!-- Loading state -->
    <div v-if="loading" class="p-8 flex justify-center">
      <span class="loading loading-spinner loading-lg"></span>
    </div>

    <!-- Error state -->
    <div v-else-if="error" class="alert alert-error">
      <svg xmlns="http://www.w3.org/2000/svg" class="stroke-current shrink-0 h-6 w-6" fill="none" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
          d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
      <div>
        <h3 class="font-bold">{{ t('errors.title') }}</h3>
        <div class="text-sm">{{ t('errors.fetchTrip') }}</div>
      </div>
    </div>

    <!-- Trip not found -->
    <div v-else-if="!trip" class="alert alert-warning">
      <svg xmlns="http://www.w3.org/2000/svg" class="stroke-current shrink-0 h-6 w-6" fill="none" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
          d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
      </svg>
      <span>{{ t('errors.tripNotFound') }}</span>
    </div>

    <!-- Trip content -->
    <div v-else>
      <!-- Title section with edit controls -->
      <div class="mb-6 flex justify-between items-start">
        <div class="flex-1">
          <div v-if="isEditing" class="form-control">
            <label class="label">
              <span class="label-text">{{ t('trips.tripTitle') }}</span>
            </label>
            <input v-model="editableTitle" type="text" class="input input-bordered w-full text-xl font-bold"
              @input="handleTitleChange" />
            <!-- Auto-save status indicator -->
            <div v-if="saveStatus" class="text-sm mt-2" :class="saveStatusClass">
              {{ saveStatusText }}
            </div>
          </div>
          <h1 v-else class="text-2xl font-bold">{{ trip.title }}</h1>
        </div>

        <!-- Action buttons -->
        <div class="dropdown dropdown-end ml-4">
          <button tabindex="0" class="btn btn-ghost btn-sm btn-circle">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z" />
            </svg>
          </button>
          <ul tabindex="0" class="dropdown-content menu p-2 shadow bg-base-200 rounded-box w-52">
            <li>
              <button @click="toggleEdit">
                {{ isEditing ? t('common.cancel') : t('common.edit') }}
              </button>
            </li>
            <li>
              <button class="text-error" @click="showDeleteConfirm = true">
                {{ t('common.delete') }}
              </button>
            </li>
          </ul>
        </div>
      </div>

      <!-- Date section -->
      <div class="mb-8">
        <div class="text-lg flex items-center">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 inline-block mr-2" viewBox="0 0 20 20"
            fill="currentColor">
            <path fill-rule="evenodd"
              d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z"
              clip-rule="evenodd" />
          </svg>
          <span class="flex-1">{{ formattedDate }}</span>
          <div class="text-sm text-base-content/70">
            {{ t('tripDetail.dateFromEndEvent') }}
          </div>
        </div>
      </div>

      <!-- Events timeline -->
      <div class="bg-base-100 rounded-lg shadow-sm">
        <EventTimeline v-if="tripId" :tripId="tripId" />
      </div>
    </div>

    <!-- Delete confirmation modal -->
    <dialog :open="showDeleteConfirm" class="modal">
      <div class="modal-box">
        <h3 class="font-bold text-lg">{{ t('trips.deleteTrip') }}</h3>
        <p class="py-4">{{ t('trips.deleteTripConfirm') }}</p>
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
</template>