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
const showNewTripForm = ref(false)
const newTripTitle = ref('')
const newTripDate = ref('')
const isSaving = ref(false)
const formError = ref('')

// Format date for display respecting current locale
const formatTripDate = (dateStr: string) => {
  return formatDate(dateStr, 'PPP', locale.value)
}

// Create a new trip
const handleCreateTrip = async () => {
  formError.value = ''

  if (!newTripTitle.value.trim()) {
    formError.value = t('validation.titleRequired')
    return
  }

  if (!newTripDate.value) {
    formError.value = t('validation.dateRequired')
    return
  }

  isSaving.value = true

  try {
    const trip = await createTrip(newTripTitle.value, newTripDate.value)
    if (trip) {
      // Reset form
      newTripTitle.value = ''
      newTripDate.value = ''
      showNewTripForm.value = false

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
  <div class="container mx-auto px-4 py-8">
    <h1 class="text-2xl font-bold mb-6">{{ t('trips.myTrips') }}</h1>

    <!-- Action bar -->
    <div class="flex justify-between items-center mb-6">
      <div>
        <button v-if="!showNewTripForm" class="btn btn-primary" @click="showNewTripForm = true">
          {{ t('trips.createTrip') }}
        </button>
      </div>
    </div>

    <!-- New Trip Form -->
    <div v-if="showNewTripForm" class="bg-base-200 p-6 rounded-lg mb-6 shadow-sm">
      <h2 class="text-xl font-semibold mb-4">{{ t('trips.createTrip') }}</h2>

      <form @submit.prevent="handleCreateTrip" class="space-y-4">
        <div class="form-control">
          <label class="label">
            <span class="label-text">{{ t('trips.tripTitle') }}</span>
          </label>
          <input v-model="newTripTitle" type="text" class="input input-bordered w-full"
            :placeholder="t('trips.tripTitle')" />
        </div>

        <div class="form-control">
          <label class="label">
            <span class="label-text">{{ t('trips.tripDate') }}</span>
          </label>
          <input v-model="newTripDate" type="date" class="input input-bordered w-full" />
        </div>

        <div v-if="formError" class="text-error text-sm mt-2">
          {{ formError }}
        </div>

        <div class="flex justify-end gap-2 mt-4">
          <button type="button" class="btn btn-ghost" @click="showNewTripForm = false">
            {{ t('common.cancel') }}
          </button>
          <button type="submit" class="btn btn-primary" :disabled="isSaving">
            <span v-if="isSaving" class="loading loading-spinner loading-xs"></span>
            {{ t('common.save') }}
          </button>
        </div>
      </form>
    </div>

    <!-- Loading state -->
    <div v-if="loading && !trips.length" class="p-8 flex justify-center">
      <span class="loading loading-spinner loading-lg"></span>
    </div>

    <!-- Error state -->
    <div v-else-if="error" class="bg-error/10 p-4 rounded-lg text-error">
      {{ t('errors.fetchTrips') }}
    </div>

    <!-- Empty state -->
    <div v-else-if="!loading && !trips.length" class="bg-base-200 p-8 rounded-lg text-center">
      <p class="mb-4">{{ t('trips.noTrips') }}</p>
    </div>

    <!-- Trips list -->
    <div v-else>
      <!-- Upcoming trips -->
      <div v-if="upcomingTrips.length" class="mb-8">
        <h2 class="text-xl font-semibold mb-4 text-primary">{{ t('trips.upcoming') }}</h2>
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div v-for="trip in upcomingTrips" :key="trip.id"
            class="card bg-base-200 shadow hover:shadow-md transition-shadow cursor-pointer" @click="goToTrip(trip.id)">
            <div class="card-body">
              <h3 class="card-title">{{ trip.title }}</h3>
              <p :class="getDateClass(trip.date)">{{ formatTripDate(trip.date) }}</p>
            </div>
          </div>
        </div>
      </div>

      <!-- Past trips -->
      <div v-if="pastTrips.length">
        <h2 class="text-xl font-semibold mb-4 text-base-content/70">{{ t('trips.past') }}</h2>
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div v-for="trip in pastTrips" :key="trip.id"
            class="card bg-base-300/50 shadow hover:shadow-md transition-shadow cursor-pointer opacity-80"
            @click="goToTrip(trip.id)">
            <div class="card-body">
              <h3 class="card-title">{{ trip.title }}</h3>
              <p :class="getDateClass(trip.date)">{{ formatTripDate(trip.date) }}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>