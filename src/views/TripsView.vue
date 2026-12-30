<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import AppIcon from '../components/AppIcon.vue'
import AppModal from '../components/AppModal.vue'
import InstallHint from '../components/InstallHint.vue'
import TripRow from '../components/TripRow.vue'
import { useTrips } from '../stores/trips'

const { t } = useI18n()
const router = useRouter()
const { trips, loading, error, pastTrips, upcomingTrips, fetchTrips, createTrip } = useTrips()

// The store sorts by latest end date first. For what is coming up, the soonest matters most.
const nextTrips = computed(() =>
  [...upcomingTrips.value].sort((a, b) => (a.end_date ?? '9999').localeCompare(b.end_date ?? '9999'))
)

// Past trips start open when there is nothing else to show
const pastToggled = ref<boolean | null>(null)
const showPastTrips = computed(() => pastToggled.value ?? !upcomingTrips.value.length)

const loadFailed = ref(false)
const hasLoaded = ref(false)

const load = async () => {
  await fetchTrips()
  // `error` is also set by other requests, so remember whether this one failed
  loadFailed.value = !!error.value
  hasLoaded.value = true
}
onMounted(load)

// New trip form
const isModalOpen = ref(false)
const isSaving = ref(false)
const newTripTitle = ref('')
const newEndEventName = ref('')
const newEndEventDate = ref('')
const newEndEventTime = ref('')
const titleError = ref('')
const formError = ref('')

const openCreateTripModal = () => {
  newTripTitle.value = ''
  titleError.value = ''
  formError.value = ''
  newEndEventName.value = t('tripDetail.defaultEndEvent')

  // Default to 10:00 tomorrow
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  const month = String(tomorrow.getMonth() + 1).padStart(2, '0')
  const day = String(tomorrow.getDate()).padStart(2, '0')
  newEndEventDate.value = `${tomorrow.getFullYear()}-${month}-${day}`
  newEndEventTime.value = '10:00'

  isModalOpen.value = true
}

const handleCreateTrip = async () => {
  formError.value = ''

  if (!newTripTitle.value.trim()) {
    titleError.value = t('validation.titleRequired')
    document.getElementById('trip-title')?.focus()
    return
  }

  isSaving.value = true
  try {
    const [year, month, day] = newEndEventDate.value.split('-').map(Number)
    const [hours, minutes] = newEndEventTime.value.split(':').map(Number)
    const endDate = new Date(year, month - 1, day, hours, minutes)

    const trip = await createTrip(
      newTripTitle.value.trim(),
      endDate.toISOString(),
      newEndEventName.value.trim() || undefined
    )

    if (trip) {
      isModalOpen.value = false
      router.push(`/trip/${trip.id}`)
    } else {
      formError.value = t('errors.createTrip')
    }
  } catch (err) {
    console.error('Error creating trip:', err)
    formError.value = t('errors.createTrip')
  } finally {
    isSaving.value = false
  }
}
</script>

<template>
  <div class="page">
    <div class="page-head">
      <h1>{{ t('trips.myTrips') }}</h1>
      <div class="action-bar">
        <button type="button" class="btn btn-primary" @click="openCreateTripModal">
          <AppIcon name="plus" />
          {{ t('trips.createTrip') }}
        </button>
      </div>
    </div>

    <!-- Loading: same size as three rows, so nothing jumps -->
    <div v-if="!trips.length && (loading || !hasLoaded)" class="p-2 panel" role="status">
      <span class="sr-only">{{ t('common.loading') }}</span>
      <div v-for="n in 3" :key="n" class="flex items-center gap-4 p-3 h-[80px]" aria-hidden="true">
        <div class="skeleton size-14"></div>
        <div class="flex-1">
          <div class="w-3/5 h-4 max-w-xs skeleton"></div>
          <div class="w-2/5 h-3.5 mt-2.5 max-w-48 skeleton"></div>
        </div>
      </div>
    </div>

    <div v-else-if="loadFailed" class="notice" role="alert">
      <p class="font-medium">{{ t('errors.fetchTrips') }}</p>
      <button type="button" class="btn btn-secondary" @click="load">{{ t('common.retry') }}</button>
    </div>

    <div v-else-if="!trips.length" class="px-6 py-14 text-center panel">
      <p class="mx-auto max-w-[30ch] text-muted text-pretty">{{ t('trips.noTrips') }}</p>
    </div>

    <template v-else>
      <section v-if="nextTrips.length">
        <h2 class="mb-3">{{ t('trips.upcomingTrips') }}</h2>
        <ul class="p-2 panel">
          <TripRow v-for="(trip, index) in nextTrips" :key="trip.id" :trip="trip" :is-next="index === 0" />
        </ul>
      </section>

      <section v-if="pastTrips.length" :class="{ 'mt-6': nextTrips.length }">
        <button type="button" class="-ml-3 btn btn-quiet" :aria-expanded="showPastTrips" aria-controls="past-trips"
          @click="pastToggled = !showPastTrips">
          {{ showPastTrips ? t('trips.hidePastTrips') : t('trips.showPastTrips') }}
          <AppIcon name="down" :class="{ 'rotate-180': showPastTrips }" />
        </button>
        <ul v-if="showPastTrips" id="past-trips" class="p-2 mt-2 panel">
          <TripRow v-for="trip in pastTrips" :key="trip.id" :trip="trip" is-past />
        </ul>
      </section>
    </template>

    <!-- Below the list and after it has loaded, so that it never moves the trips -->
    <InstallHint v-if="hasLoaded && !loadFailed" />

    <AppModal v-model="isModalOpen" :title="t('trips.createTrip')" :busy="isSaving">
      <form class="grid gap-5" @submit.prevent="handleCreateTrip">
        <div class="field">
          <label class="field-label" for="trip-title">{{ t('trips.tripTitle') }}</label>
          <input id="trip-title" v-model="newTripTitle" class="input" type="text" autocomplete="off" autofocus
            :aria-invalid="!!titleError" aria-describedby="trip-title-error" @input="titleError = ''" />
          <p v-if="titleError" id="trip-title-error" class="field-error" role="alert">{{ titleError }}</p>
        </div>

        <div class="grid gap-4 pt-5 border-t border-line" role="group" aria-labelledby="trip-end-heading">
          <p id="trip-end-heading" class="font-semibold">{{ t('tripDetail.endEvent') }}</p>
          <div class="field">
            <label class="field-label" for="trip-end-name">
              {{ t('tripDetail.eventName') }}
              <span class="font-normal text-muted">({{ t('common.optional').toLowerCase() }})</span>
            </label>
            <input id="trip-end-name" v-model="newEndEventName" class="input" type="text" autocomplete="off" />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div class="field">
              <label class="field-label" for="trip-end-date">{{ t('tripDetail.endDate') }}</label>
              <input id="trip-end-date" v-model="newEndEventDate" class="input" type="date" required />
            </div>
            <div class="field">
              <label class="field-label" for="trip-end-time">{{ t('tripDetail.endTime') }}</label>
              <input id="trip-end-time" v-model="newEndEventTime" class="input" type="time" required />
            </div>
          </div>
        </div>

        <p v-if="formError" class="field-error" role="alert">{{ formError }}</p>

        <div class="grid grid-cols-2 gap-3 mt-1">
          <button type="button" class="btn btn-secondary" :disabled="isSaving" @click="isModalOpen = false">
            {{ t('common.cancel') }}
          </button>
          <button type="submit" class="btn btn-primary" :disabled="isSaving">
            <span v-if="isSaving" class="spinner" aria-hidden="true"></span>
            <template v-else>{{ t('common.save') }}</template>
          </button>
        </div>
      </form>
    </AppModal>
  </div>
</template>
