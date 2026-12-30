<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import AppIcon from './AppIcon.vue'
import { useFormat } from '../composables/useFormat'
import type { Trip } from '../types'

defineProps<{
  trip: Trip
  isNext?: boolean
  isPast?: boolean
}>()

const { t } = useI18n()
const { clock, day, month, dayOfMonth, fromNow } = useFormat()
</script>

<template>
  <li>
    <RouterLink :to="`/trip/${trip.id}`" class="trip" :class="{ 'is-next': isNext, 'is-past': isPast }">
      <span class="trip-date" aria-hidden="true">
        <template v-if="trip.end_date">
          <span class="text-[0.8125rem] leading-none">{{ month(trip.end_date) }}</span>
          <span class="text-[1.375rem] leading-none">{{ dayOfMonth(trip.end_date) }}</span>
        </template>
      </span>
      <span class="trip-text">
        <span class="font-semibold trip-title">{{ trip.title }}</span>
        <span v-if="trip.end_date" class="trip-detail">
          {{ day(trip.end_date) }}<span class="trip-event">{{ trip.end_event_name || t('tripDetail.endEvent') }}
            {{ clock(trip.end_date) }}</span>
        </span>
      </span>
      <span v-if="trip.end_date" class="trip-when">{{ fromNow(trip.end_date) }}</span>
      <AppIcon name="forward" class="text-muted" />
    </RouterLink>
  </li>
</template>

<style scoped>
.trip {
  display: flex;
  align-items: center;
  gap: 16px;
  min-height: 80px;
  padding: 12px;
  border-radius: var(--radius-control);
  transition: background-color 140ms ease;
}

.trip:active {
  background: var(--press);
}

@media (hover: hover) and (pointer: fine) {
  .trip:hover {
    background: var(--hover);
  }
}

.trip-date {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  gap: 5px;
  width: 56px;
  height: 56px;
  background: var(--page);
  border-radius: var(--radius-control);
  font-weight: 600;
}

.is-next .trip-date {
  background: var(--signal);
  color: var(--on-signal);
}

.is-past .trip-date,
.is-past .trip-title {
  color: var(--muted);
}

.trip-text {
  flex: 1;
  min-width: 0;
}

.trip-title,
.trip-detail {
  display: block;
  overflow-wrap: anywhere;
}

.trip-title {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
}

.trip-detail {
  color: var(--muted);
  font-size: 0.9375rem;
}

.trip-event {
  display: block;
}

.trip-when {
  display: none;
}

/* Wide rows read across like a timetable */
@media (min-width: 768px) {
  .trip {
    gap: 20px;
  }

  .trip-text {
    display: grid;
    grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
    align-items: center;
    gap: 24px;
  }

  .trip-when {
    display: block;
    width: 8.5rem;
    color: var(--muted);
    text-align: right;
  }

  .is-next .trip-when {
    color: var(--ink);
    font-weight: 600;
  }
}
</style>
