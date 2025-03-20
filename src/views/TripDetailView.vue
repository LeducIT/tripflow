<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useRouter, useRoute } from 'vue-router'
import { ref, onMounted, watch, computed } from 'vue'
import { formatDate, formatDateWithDay } from '../utils/date'
import { useTrip } from '../stores/trip'
import { useAuth } from '../stores/auth'
import EventTimeline from '../components/EventTimeline.vue'

const { t, locale } = useI18n()
const router = useRouter()
const route = useRoute()
const tripId = route.params.id as string
const { trip, loading, error, saveStatus, fetchTrip, updateTrip, deleteTrip } = useTrip()
const { user } = useAuth()

// Edit state
const isEditing = ref(false)
const showDeleteConfirm = ref(false)
const editableTitle = ref('')
const editableDate = ref('')

// Computed trip date formatted according to locale
const formattedDate = computed(() => {
  if (!trip.value?.date) return ''
  return formatDateWithDay(trip.value.date, locale.value)
})

// Format date for input field
const inputDate = computed(() => {
  if (!trip.value?.date) return ''
  return trip.value.date // ISO date string works for input[type="date"]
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
const toggleEditMode = () => {
  if (isEditing.value) {
    // Cancel editing
    isEditing.value = false
  } else {
    // Start editing
    editableTitle.value = trip.value?.title || ''
    editableDate.value = trip.value?.date || ''
    isEditing.value = true
  }
}

// Save changes
const saveChanges = async () => {
  if (!trip.value) return

  // Validate inputs
  if (!editableTitle.value.trim()) {
    return // Don't save if title is empty
  }

  // Update trip
  await updateTrip({
    title: editableTitle.value,
    date: editableDate.value
  })

  // Exit edit mode
  isEditing.value = false
}

// Handle title change with auto-save
const handleTitleChange = () => {
  if (!isEditing.value || !editableTitle.value.trim()) return

  updateTrip({
    title: editableTitle.value
  })
}

// Handle date change with auto-save
const handleDateChange = () => {
  if (!isEditing.value || !editableDate.value) return

  updateTrip({
    date: editableDate.value
  })
}

// Confirm and delete trip
const confirmDelete = async () => {
  await deleteTrip()
  showDeleteConfirm.value = false
  // Router navigation is handled in the deleteTrip function
}

// Initialize data
onMounted(async () => {
  if (tripId) {
    await fetchTrip(tripId)
    editableTitle.value = trip.value?.title || ''
    editableDate.value = trip.value?.date || ''
  }
})

// Watch for changes to trip and update editable fields
watch(() => trip.value, (newTrip) => {
  if (newTrip) {
    editableTitle.value = newTrip.title
    editableDate.value = newTrip.date
  }
})
</script>

<template>
  <div class="container mx-auto px-4 py-8">
    <!-- Header with back button and actions -->
    <div class="flex justify-between items-center mb-6">
      <button class="btn btn-ghost" @click="goBackToTrips">
        ← {{ t('trips.backToTrips') }}
      </button>

      <div class="flex gap-2 items-center">
        <!-- Save status indicator -->
        <span v-if="saveStatus" :class="saveStatusClass" class="text-sm animate-pulse">
          {{ saveStatusText }}
        </span>

        <!-- Edit/Delete buttons -->
        <div class="dropdown dropdown-end">
          <button tabindex="0" class="btn btn-ghost btn-circle">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z" />
            </svg>
          </button>
          <ul tabindex="0" class="dropdown-content menu p-2 shadow bg-base-200 rounded-box w-52">
            <li>
              <button @click="toggleEditMode">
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
    </div>

    <!-- Loading state -->
    <div v-if="loading" class="p-8 flex justify-center">
      <span class="loading loading-spinner loading-lg"></span>
    </div>

    <!-- Error state -->
    <div v-else-if="error" class="bg-error/10 p-4 rounded-lg text-error">
      {{ t('errors.fetchTrip') }}
    </div>

    <!-- Trip not found -->
    <div v-else-if="!trip" class="bg-base-200 p-8 rounded-lg text-center">
      <p>{{ t('trips.tripNotFound') }}</p>
      <button class="btn btn-primary mt-4" @click="goBackToTrips">
        {{ t('trips.backToTrips') }}
      </button>
    </div>

    <!-- Trip details -->
    <div v-else>
      <!-- Title section -->
      <div class="mb-6">
        <div v-if="isEditing" class="form-control">
          <label class="label">
            <span class="label-text">{{ t('trips.tripTitle') }}</span>
          </label>
          <input v-model="editableTitle" type="text" class="input input-bordered w-full text-xl font-bold"
            @input="handleTitleChange" />
        </div>
        <h1 v-else class="text-2xl font-bold">{{ trip.title }}</h1>
      </div>

      <!-- Date section -->
      <div class="mb-8">
        <div v-if="isEditing" class="form-control">
          <label class="label">
            <span class="label-text">{{ t('trips.tripDate') }}</span>
          </label>
          <input v-model="editableDate" type="date" class="input input-bordered w-full" @change="handleDateChange" />
        </div>
        <div v-else class="text-lg">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 inline-block mr-2" viewBox="0 0 20 20"
            fill="currentColor">
            <path fill-rule="evenodd"
              d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z"
              clip-rule="evenodd" />
          </svg>
          {{ formattedDate }}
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
          <button class="btn btn-error" @click="confirmDelete">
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