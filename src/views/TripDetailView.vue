<script setup lang="ts">
// Trip detail/editor view component will be implemented in Phase 4
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<template>
  <div class="container mx-auto px-4 py-8">
    <div class="flex items-center mb-6">
      <button class="btn btn-ghost">← {{ t('trips.backToTrips') }}</button>
    </div>

    <h1 class="text-2xl font-bold mb-4">{{ t('tripDetail.tripDetails') }}</h1>

    <div class="bg-base-200 p-4 rounded-lg text-center">
      <p>{{ t('tripDetail.noEvents') }}</p>
    </div>
  </div>
</template>