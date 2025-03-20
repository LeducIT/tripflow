<script setup lang="ts">
// Trip detail/editor view component will be implemented in Phase 4
import { useI18n } from 'vue-i18n'
import { useRouter, useRoute } from 'vue-router'
import { ref, onMounted } from 'vue'
import { formatDate } from '../utils/date'

const { t, locale } = useI18n()
const router = useRouter()
const route = useRoute()
const tripId = route.params.id as string

// Format date for display respecting current locale
const formatTripDate = (dateStr: string) => {
  return formatDate(dateStr, 'PPP', locale.value)
}

// Navigation
const goBackToTrips = () => {
  router.push('/trips')
}
</script>

<template>
  <div class="container mx-auto px-4 py-8">
    <div class="flex items-center mb-6">
      <button class="btn btn-ghost" @click="goBackToTrips">← {{ t('trips.backToTrips') }}</button>
    </div>

    <h1 class="text-2xl font-bold mb-4">{{ t('tripDetail.tripDetails') }}</h1>

    <div class="bg-base-200 p-4 rounded-lg text-center">
      <p>{{ t('tripDetail.noEvents') }}</p>
    </div>
  </div>
</template>