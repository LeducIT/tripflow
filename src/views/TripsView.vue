<script setup lang="ts">
// Trips list view component will be implemented in Phase 3
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<template>
  <div class="container mx-auto px-4 py-8">
    <h1 class="text-2xl font-bold mb-6">{{ t('trips.myTrips') }}</h1>
    <div class="flex justify-between items-center mb-4">
      <div>
        <button class="btn btn-primary">{{ t('trips.createTrip') }}</button>
      </div>
    </div>

    <div class="bg-base-200 p-4 rounded-lg text-center">
      <p>{{ t('trips.noTrips') }}</p>
    </div>
  </div>
</template>