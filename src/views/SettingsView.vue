# Create the Settings page component with default events tab
<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useDefaultEvents } from '../stores/defaultEvents'
import Draggable from 'vuedraggable'

const { t } = useI18n()
const {
  defaultEvents,
  loading,
  saving,
  error,
  saveStatus,
  sortedDefaultEvents,
  totalDuration,
  fetchDefaultEvents,
  createDefaultEvent,
  updateDefaultEvent,
  deleteDefaultEvent,
  reorderDefaultEvents
} = useDefaultEvents()

// Tab state
const activeTab = ref('default-events')

// Modal state
const isNewEventModalOpen = ref(false)
const newEventName = ref('')
const newEventDuration = ref(60) // Default 1 hour

// Load default events on mount
onMounted(async () => {
  await fetchDefaultEvents()
})

// Handle new event creation
const handleCreateEvent = async () => {
  if (!newEventName.value || newEventDuration.value <= 0) return

  await createDefaultEvent({
    name: newEventName.value,
    duration: newEventDuration.value,
    order_index: sortedDefaultEvents.value.length + 1
  })

  // Reset form
  newEventName.value = ''
  newEventDuration.value = 60
  isNewEventModalOpen.value = false
}

// Handle event reordering
const handleReorder = async (e: any) => {
  const newOrder = e.moved ? e.moved : e
  await reorderDefaultEvents(sortedDefaultEvents.value.map(event => event.id))
}

// Open new event modal
const openNewEventModal = () => {
  isNewEventModalOpen.value = true
}

// Format duration for display
const formatDuration = (minutes: number) => {
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  return `${hours}h${mins ? ` ${mins}m` : ''}`
}

// Format total duration
const formattedTotalDuration = computed(() => {
  return formatDuration(totalDuration.value)
})
</script>

<template>
  <div class="container px-4 mt-4 mx-auto">
    <!-- Tabs -->
    <div class="mb-4 tabs tabs-lift">
      <a class="tab tab-bordered" :class="{ 'tab-active': activeTab === 'default-events' }"
        @click="activeTab = 'default-events'">
        {{ t('settings.defaultEvents') }}
      </a>
    </div>

    <!-- Default Events Tab -->
    <div v-if="activeTab === 'default-events'" class="fade-in">
      <!-- Add Event Button -->
      <button class="mb-4 btn btn-primary" @click="openNewEventModal">
        <svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
        </svg>
        {{ t('tripDetail.addEvent') }}
      </button>

      <!-- Stats card -->
      <div class="w-full mb-8 shadow stats">
        <div class="stat">
          <div class="text-primary stat-title">{{ t('tripDetail.totalDuration') }}</div>
          <div class="stat-value">{{ formattedTotalDuration }}</div>
          <div class="stat-desc">
            <svg xmlns="http://www.w3.org/2000/svg" class="inline-block w-4 h-4 mr-1 translate-y-[-1.5px]" fill="none" viewBox="0 0 24 24"
              stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {{ sortedDefaultEvents.length <= 1 ? 
               `${sortedDefaultEvents.length} ${t('tripDetail.eventSingular')}` : 
               `${sortedDefaultEvents.length} ${t('tripDetail.eventPlural')}` }}
          </div>
        </div>
      </div>

      <!-- Events list -->
      <div class="relative">
        <Draggable
          v-model="sortedDefaultEvents"
          group="events"
          @end="handleReorder"
          item-key="id"
          handle=".drag-handle"
        >
          <template #item="{ element }">
            <div class="relative pl-6 my-4 transition-shadow duration-300 shadow-md card bg-base-100 hover:shadow-lg" :class="[
              'border-l-4',
              'border-l-primary'
            ]">
              <!-- Timeline dot indicator -->
              <div
                class="absolute w-4 h-4 transform -translate-y-1/2 border-2 border-white rounded-full shadow-sm -left-2 top-1/2 bg-primary">
              </div>

              <div class="flex items-center card-body">
                <!-- Event details -->
                <div class="flex-1">
                  <h3 class="card-title">{{ element.name }}</h3>
                  <p class="text-base-content/70">{{ formatDuration(element.duration) }}</p>
                </div>

                <!-- Actions -->
                <div class="flex items-center gap-2">
                  <!-- Drag handle -->
                  <div class="p-2 text-base-content/30 drag-handle">
                    <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 9l4-4 4 4m0 6l-4 4-4-4" />
                    </svg>
                  </div>
                  <button
                    class="btn btn-ghost btn-sm"
                    @click="deleteDefaultEvent(element.id)"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>
          </template>
        </Draggable>

        <!-- Empty state -->
        <div v-if="sortedDefaultEvents.length === 0" class="my-4 alert alert-warning">
          <svg xmlns="http://www.w3.org/2000/svg" class="w-6 h-6 stroke-current shrink-0" fill="none"
            viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <span>{{ t('tripDetail.noEvents') }}</span>
        </div>
      </div>

      <!-- New event modal -->
      <dialog class="modal" :class="{ 'modal-open': isNewEventModalOpen }">
        <div class="modal-box">
          <h3 class="text-lg font-bold">{{ t('defaultEvents.addNew') }}</h3>
          <div class="py-4">
            <div class="form-control">
              <input
                v-model="newEventName"
                type="text"
                :placeholder="t('defaultEvents.namePlaceholder')"
                class="w-full input input-bordered"
              />
            </div>
            <div class="mt-4 form-control">
              <input
                v-model="newEventDuration"
                type="number"
                min="1"
                :placeholder="t('defaultEvents.durationPlaceholder')"
                class="w-full input input-bordered"
              />
            </div>
          </div>
          <div class="modal-action">
            <button class="btn" @click="isNewEventModalOpen = false">
              {{ t('common.cancel') }}
            </button>
            <button
              class="btn btn-primary"
              @click="handleCreateEvent"
              :disabled="!newEventName || newEventDuration <= 0"
            >
              {{ t('common.add') }}
            </button>
          </div>
        </div>
        <form method="dialog" class="modal-backdrop">
          <button @click="isNewEventModalOpen = false">close</button>
        </form>
      </dialog>
    </div>
  </div>
</template>

<style scoped>
.drag-handle {
  cursor: grab;
  touch-action: none;
  -webkit-user-select: none;
  user-select: none;
  min-height: 40px;
  min-width: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.drag-handle:active {
  cursor: grabbing;
}
</style> 