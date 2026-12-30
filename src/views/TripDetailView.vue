<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import AppIcon from '../components/AppIcon.vue'
import AppModal from '../components/AppModal.vue'
import ConfirmModal from '../components/ConfirmModal.vue'
import EventTimeline from '../components/EventTimeline.vue'
import SaveStatus from '../components/SaveStatus.vue'
import { useFormat } from '../composables/useFormat'
import { useTrip } from '../stores/trip'
import { useEvents } from '../stores/events'

const { t } = useI18n()
const { clock, day, duration, eventCount } = useFormat()
const route = useRoute()
const tripId = computed(() => route.params.id as string)
const { trip, saveStatus: tripSaveStatus, fetchTrip, updateTrip, deleteTrip, clearTrip, shouldReloadTrip } = useTrip()
const {
  regularEvents,
  totalDuration,
  error: eventsError,
  saveStatus: eventsSaveStatus,
  fetchEvents,
  clearEvents
} = useEvents()

const saveStatus = computed(() => {
  const statuses = [tripSaveStatus.value, eventsSaveStatus.value]
  return (['error', 'saving', 'saved'] as const).find((status) => statuses.includes(status)) ?? null
})

// Loading
const state = ref<'loading' | 'ready' | 'failed'>('loading')
const eventsState = ref<'loading' | 'ready' | 'failed'>('loading')

const loadEvents = async (id: string) => {
  eventsState.value = 'loading'
  await fetchEvents(id)
  // Ignore the result if another trip was opened in the meantime
  if (id === tripId.value) eventsState.value = eventsError.value ? 'failed' : 'ready'
}

const loadTripData = async (id: string) => {
  state.value = 'loading'
  if (shouldReloadTrip(id)) {
    clearTrip() // Clear before loading to prevent stale data
    clearEvents()
    if (!(await fetchTrip(id))) {
      state.value = 'failed'
      return
    }
  }
  state.value = 'ready'
  await loadEvents(id)
}

watch(tripId, (id) => id && loadTripData(id), { immediate: true })

onBeforeUnmount(() => {
  clearTrip()
  clearEvents()
})

// The first step's start time, or the end of the trip while there are no steps
const alarmTime = computed(() => regularEvents.value[0]?.start_time || trip.value?.end_date)

// Rename
const isRenaming = ref(false)
const editableTitle = ref('')
const titleError = ref('')

const startRename = () => {
  editableTitle.value = trip.value?.title || ''
  titleError.value = ''
  isRenaming.value = true
}

const saveTitle = async () => {
  if (!trip.value) return
  if (!editableTitle.value.trim()) {
    titleError.value = t('validation.titleRequired')
    await nextTick()
    document.getElementById('rename-title')?.focus()
    return
  }
  updateTrip(trip.value.id, { title: editableTitle.value.trim() })
  isRenaming.value = false
}

// Delete
const showDeleteConfirm = ref(false)
const isDeleting = ref(false)
const deleteError = ref('')

const confirmDeleteTrip = async () => {
  isDeleting.value = true
  deleteError.value = ''
  // On success the store goes back to the trips list
  if (await deleteTrip()) showDeleteConfirm.value = false
  else deleteError.value = t('errors.deleteTrip')
  isDeleting.value = false
}

const timeline = ref<InstanceType<typeof EventTimeline> | null>(null)
</script>

<template>
  <div class="page">
    <div v-if="state === 'failed'" class="notice" role="alert">
      <p class="font-medium">{{ t('errors.fetchTrip') }}</p>
      <button type="button" class="btn btn-secondary" @click="loadTripData(tripId)">{{ t('common.retry') }}</button>
    </div>

    <!-- Loading: the same layout as the loaded page -->
    <div v-else-if="!trip" role="status">
      <span class="sr-only">{{ t('common.loading') }}</span>
      <div class="page-head">
        <div class="w-3/5 h-11 max-w-sm skeleton"></div>
      </div>
      <div class="split">
        <div class="h-[236px] skeleton !rounded-surface"></div>
        <div class="h-[420px] skeleton !rounded-surface"></div>
      </div>
    </div>

    <template v-else>
      <div class="page-head">
        <div class="flex items-start min-w-0 gap-1">
          <h1 class="pt-1 md:pt-0">{{ trip.title }}</h1>
          <button type="button" class="icon-btn" :aria-label="t('trips.renameTrip')" :title="t('trips.renameTrip')"
            @click="startRename">
            <AppIcon name="edit" />
          </button>
        </div>
        <div class="action-bar">
          <button type="button" class="btn btn-primary" @click="timeline?.openNewEvent()">
            <AppIcon name="plus" />
            {{ t('tripDetail.addEvent') }}
          </button>
        </div>
      </div>

      <div class="split">
        <div class="split-side">
          <section class="board">
            <h2 class="text-[1.0625rem]">{{ t('tripDetail.tripStartsAt') }}</h2>
            <!-- Hold the space while events load, rather than showing a time that is about to change -->
            <div v-if="eventsState !== 'ready'" class="mt-2 h-[82px]"></div>
            <template v-else-if="alarmTime">
              <p class="mt-2 board-time">{{ clock(alarmTime) }}</p>
              <p class="mt-1 font-medium">{{ day(alarmTime) }}</p>
            </template>
            <dl class="total !border-[color:var(--board-line)]" :class="{ invisible: eventsState !== 'ready' }">
              <dt>{{ t('tripDetail.totalDuration') }}</dt>
              <dd class="text-[0.9375rem]">{{ eventCount(regularEvents.length) }}</dd>
              <dd class="font-semibold text-[color:var(--board-value)]">{{ duration(totalDuration) }}</dd>
            </dl>
          </section>

          <button type="button" class="hidden mt-4 -ml-3 btn btn-quiet-danger split-delete"
            @click="showDeleteConfirm = true">
            <AppIcon name="delete" />
            {{ t('trips.deleteTrip') }}
          </button>
        </div>

        <EventTimeline ref="timeline" :key="tripId" :trip-id="tripId" :state="eventsState" @retry="loadEvents(tripId)">
          <template #status>
            <SaveStatus :status="saveStatus" />
          </template>
        </EventTimeline>
      </div>

      <!-- Waits for the events above it, so that it never moves under a finger -->
      <button v-if="eventsState !== 'loading'" type="button" class="w-full mt-6 btn btn-quiet-danger page-delete"
        @click="showDeleteConfirm = true">
        <AppIcon name="delete" />
        {{ t('trips.deleteTrip') }}
      </button>

      <AppModal v-model="isRenaming" :title="t('trips.renameTrip')">
        <form class="grid gap-5" @submit.prevent="saveTitle">
          <div class="field">
            <label class="field-label" for="rename-title">{{ t('trips.tripTitle') }}</label>
            <input id="rename-title" v-model="editableTitle" class="input" type="text" autocomplete="off" autofocus
              :aria-invalid="!!titleError" aria-describedby="rename-title-error" @input="titleError = ''" />
            <p v-if="titleError" id="rename-title-error" class="field-error" role="alert">{{ titleError }}</p>
          </div>
          <div class="grid grid-cols-2 gap-3 mt-1">
            <button type="button" class="btn btn-secondary" @click="isRenaming = false">
              {{ t('common.cancel') }}
            </button>
            <button type="submit" class="btn btn-primary">{{ t('common.save') }}</button>
          </div>
        </form>
      </AppModal>

      <ConfirmModal v-model="showDeleteConfirm" :title="t('trips.deleteTrip')" :message="t('trips.deleteTripConfirm')"
        :busy="isDeleting" :error="deleteError" @confirm="confirmDeleteTrip" />
    </template>
  </div>
</template>

<style scoped>
/* Delete sits under the summary when there is a side column, and at the end of the page otherwise */
@media (min-width: 960px) {
  .split-delete {
    display: inline-flex;
  }

  .page-delete {
    display: none;
  }
}
</style>
