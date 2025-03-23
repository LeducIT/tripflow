<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useTrips } from '../stores/trips'
import { ref, onMounted, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { formatDate, getDateClass } from '../utils/date'

const { t, locale } = useI18n()
const router = useRouter()
const { trips, loading, error, pastTrips, upcomingTrips, fetchTrips, createTrip } = useTrips()

// New trip form state
const newTripTitle = ref('')
const isSaving = ref(false)
const formError = ref('')
const modalRef = ref<HTMLDialogElement | null>(null)
const showPastTrips = ref(false)

// End event form state
const newEndEventName = ref('')
const newEndEventDate = ref('')
const newEndEventTime = ref('')

// Format date for display respecting current locale
const formatTripDate = (dateStr: string) => {
  return formatDate(dateStr, 'PPP', locale.value)
}

// Get the display date for a trip
const getTripDate = (trip: any) => {
  return trip.end_date
}

// Get CSS class for date display
const getTripDateClass = (trip: any) => {
  return trip.end_date ? getDateClass(trip.end_date) : ''
}

// Open create trip modal
const openCreateTripModal = () => {
  // Reset the form first
  newTripTitle.value = ''
  formError.value = ''
  
  // Set default end event values
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  tomorrow.setHours(10, 0, 0, 0) // Set to 10:00 AM tomorrow
  
  // Format date (YYYY-MM-DD)
  const year = tomorrow.getFullYear()
  const month = String(tomorrow.getMonth() + 1).padStart(2, '0')
  const day = String(tomorrow.getDate()).padStart(2, '0')
  newEndEventDate.value = `${year}-${month}-${day}`
  
  // Format time (HH:MM)
  const hours = String(tomorrow.getHours()).padStart(2, '0')
  const minutes = String(tomorrow.getMinutes()).padStart(2, '0')
  newEndEventTime.value = `${hours}:${minutes}`
  
  // Default end event name based on locale
  newEndEventName.value = t('tripDetail.defaultEndEvent')
  
  // Show the modal using the ref
  if (modalRef.value) {
    modalRef.value.showModal()
  }
}

// Close create trip modal
const closeModal = () => {
  if (modalRef.value) {
    modalRef.value.close()
  }
}

// Create a new trip
const handleCreateTrip = async () => {
  formError.value = ''

  if (!newTripTitle.value.trim()) {
    formError.value = t('validation.titleRequired')
    return
  }

  isSaving.value = true

  try {
    // Parse the date and time inputs to create a Date object
    const [year, month, day] = newEndEventDate.value.split('-').map(Number)
    const [hours, minutes] = newEndEventTime.value.split(':').map(Number)
    const endDate = new Date(year, month - 1, day, hours, minutes)
    
    // Get the end event name (or undefined if empty)
    const endEventName = newEndEventName.value.trim() || undefined
    
    // Create the trip with all the provided details
    const trip = await createTrip(newTripTitle.value, endDate.toISOString(), endEventName)
    
    if (trip) {
      // Reset form
      newTripTitle.value = ''
      newEndEventName.value = ''
      newEndEventDate.value = ''
      newEndEventTime.value = ''
      
      // Close the modal
      closeModal()

      // Navigate to the new trip
      router.push(`/trip/${trip.id}`)
    }
  } catch (err) {
    console.error('Error creating trip:', err)
    formError.value = t('errors.createTrip')
  } finally {
    isSaving.value = false
  }
}

// Navigate to trip detail
const goToTrip = (id: string) => {
  router.push(`/trip/${id}`)
}

// Fetch trips on component mount
onMounted(async () => {
  await fetchTrips()
})

// Watch for locale changes
watch(locale, () => {
  fetchTrips()
})
</script>

<template>
  <div class="container px-4 mx-auto mt-4">
    <!-- Loading state -->
    <div v-if="loading && !trips.length" class="flex justify-center p-8">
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
        <div class="text-sm">{{ t('errors.fetchTrips') }}</div>
      </div>
    </div>

    <!-- Empty state -->
    <div v-else-if="!trips.length" class="mb-6 alert alert-info">
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" class="w-6 h-6 stroke-current shrink-0">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
          d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
      <span>{{ t('trips.noTrips') }}</span>
    </div>

    <!-- Trips lists -->
    <div v-else>
      <!-- Upcoming trips -->
      <div v-if="upcomingTrips.length" class="mb-6">
        <ul class="shadow-md list bg-base-100 rounded-box">
          <li v-for="trip in upcomingTrips" :key="trip.id" 
              class="transition-all duration-200 cursor-pointer list-row hover:bg-base-200"
              @click="goToTrip(trip.id)">
            <div class="w-2 h-10 mr-2 rounded-full bg-primary"></div>
            <div>
              <div class="font-medium">{{ trip.title }}</div>
              <div v-if="getTripDate(trip)" 
                   :class="[getTripDateClass(trip), 'text-xs uppercase font-semibold opacity-60']">
                {{ formatTripDate(getTripDate(trip)) }}
              </div>
            </div>
            <button class="btn btn-ghost btn-sm">
              <svg xmlns="http://www.w3.org/2000/svg" class="size-[1.2em]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </li>
        </ul>
      </div>

      <!-- Toggle for past trips -->
      <div v-if="pastTrips.length" class="flex justify-center my-6">
        <button @click="showPastTrips = !showPastTrips" class="gap-2 btn btn-ghost">
          <span>{{ showPastTrips ? t('trips.hidePastTrips') : t('trips.showPastTrips') }}</span>
          <svg v-if="showPastTrips" xmlns="http://www.w3.org/2000/svg" class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 15l7-7 7 7" />
          </svg>
          <svg v-else xmlns="http://www.w3.org/2000/svg" class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
          </svg>
        </button>
      </div>

      <!-- Past trips -->
      <div v-if="pastTrips.length && showPastTrips" class="mb-6">
        <ul class="shadow-md list bg-base-100/80 rounded-box">
          <li v-for="trip in pastTrips" :key="trip.id" 
              class="transition-all duration-200 cursor-pointer list-row hover:bg-base-200/50"
              @click="goToTrip(trip.id)">
            <div class="w-2 h-10 mr-2 rounded-full bg-base-content/30"></div>
            <div>
              <div class="font-medium text-base-content/70">{{ trip.title }}</div>
              <div v-if="getTripDate(trip)" 
                   :class="[getTripDateClass(trip), 'text-xs uppercase font-semibold opacity-60']">
                {{ formatTripDate(getTripDate(trip)) }}
              </div>
            </div>
            <button class="btn btn-ghost btn-sm text-base-content/70">
              <svg xmlns="http://www.w3.org/2000/svg" class="size-[1.2em]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </li>
        </ul>
      </div>
    </div>

    <!-- Create Trip Modal -->
    <dialog ref="modalRef" class="modal">
      <div class="modal-box">
        <h3 class="mb-4 text-xl font-semibold">{{ t('trips.createTrip') }}</h3>
        
        <form @submit.prevent="handleCreateTrip" class="space-y-4">
          <div class="form-control">
            <input v-model="newTripTitle" type="text" class="w-full input input-bordered"
              :placeholder="t('trips.tripTitle')" autofocus />
          </div>

          <div class="divider">{{ t('tripDetail.endEvent') }}</div>
          
          <!-- End Event Name -->
          <div class="form-control">
            <input 
              v-model="newEndEventName" 
              type="text" 
              class="w-full input input-bordered"
              :placeholder="t('tripDetail.eventName') + ' (' + t('common.optional') + ')'" 
            />
          </div>
          
          <!-- End Event Date -->
          <div class="form-control">
            <input 
              v-model="newEndEventDate" 
              type="date" 
              class="w-full input input-bordered" 
              :placeholder="t('tripDetail.endDate')"
              required
            />
          </div>
          
          <!-- End Event Time -->
          <div class="form-control">
            <input 
              v-model="newEndEventTime" 
              type="time" 
              class="w-full input input-bordered" 
              :placeholder="t('tripDetail.endTime')"
              required
            />
          </div>

          <div v-if="formError" class="mt-2 text-sm text-error">
            {{ formError }}
          </div>

          <div class="modal-action">
            <button type="button" class="btn btn-ghost" @click="closeModal">
              {{ t('common.cancel') }}
            </button>
            <button type="submit" class="btn btn-primary" :disabled="isSaving">
              <span v-if="isSaving" class="loading loading-spinner loading-xs"></span>
              {{ t('common.save') }}
            </button>
          </div>
        </form>
      </div>
      
      <!-- Backdrop that closes the modal when clicked -->
      <form method="dialog" class="modal-backdrop">
        <button>close</button>
      </form>
    </dialog>
    
    <!-- Floating Action Button for creating new trip -->
    <button 
      class="fixed z-10 w-16 h-16 text-2xl shadow-lg btn btn-primary btn-circle bottom-8 right-8"
      @click="openCreateTripModal"
      aria-label="Create new trip">
      <svg xmlns="http://www.w3.org/2000/svg" class="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
      </svg>
    </button>
  </div>
</template>