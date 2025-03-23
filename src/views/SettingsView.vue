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
const newEventDuration = ref('01:00') // Default 1 hour in HH:mm format

// Edit state
const editingEventId = ref<string | null>(null)
const editableTitle = ref('')
const editableDuration = ref<string>('01:00')
const editEventModalRef = ref<HTMLDialogElement | null>(null)

// Delete confirmation state
const showDeleteConfirm = ref<string | null>(null)
const isDeletingEvent = ref(false)

// Track saving status of individual events with a Map
const eventSavingStatus = ref(new Map<string, 'saving' | 'saved' | null>())

// Local events for drag and drop
const localEvents = ref([...sortedDefaultEvents.value])
const isDragging = ref(false)

// Method to set saving status for an event
const setEventSavingStatus = (eventId: string, status: 'saving' | 'saved' | null) => {
  eventSavingStatus.value.set(eventId, status)
  if (status === 'saved') {
    // Clear saved status after 2 seconds
    setTimeout(() => {
      if (eventSavingStatus.value.get(eventId) === 'saved') {
        eventSavingStatus.value.set(eventId, null)
      }
    }, 2000)
  }
}

// Load default events on mount
onMounted(async () => {
  await fetchDefaultEvents()
  localEvents.value = [...sortedDefaultEvents.value]
})

// Convert time string (HH:mm) to minutes
const timeToMinutes = (time: string): number => {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

// Convert minutes to time string (HH:mm)
const minutesToTime = (minutes: number): string => {
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`
}

// Handle new event creation
const handleCreateEvent = async () => {
  if (!newEventName.value || !newEventDuration.value) return

  try {
    const durationInMinutes = timeToMinutes(newEventDuration.value)
    const newEvent = await createDefaultEvent({
      name: newEventName.value,
      duration: durationInMinutes,
      order_index: 0  // Set to 0 to add at the top
    })

    // Reset form
    newEventName.value = ''
    newEventDuration.value = '01:00'
    isNewEventModalOpen.value = false

    // Update local events list
    localEvents.value = [...sortedDefaultEvents.value]
  } catch (error) {
    console.error('Error creating event:', error)
  }
}

// Edit event functions
const editEvent = (eventId: string) => {
  const event = sortedDefaultEvents.value.find(e => e.id === eventId)
  if (!event) return

  editingEventId.value = eventId
  editableTitle.value = event.name
  editableDuration.value = minutesToTime(event.duration)
  
  editEventModalRef.value?.showModal()
}

const closeEditEventModal = () => {
  editEventModalRef.value?.close()
  editingEventId.value = null
}

const saveEvent = async () => {
  if (!editingEventId.value || !editableTitle.value.trim() || !editableDuration.value) return

  setEventSavingStatus(editingEventId.value, 'saving')

  try {
    const durationInMinutes = timeToMinutes(editableDuration.value)
    const success = await updateDefaultEvent(editingEventId.value, {
      name: editableTitle.value,
      duration: durationInMinutes
    })
    if (success) {
      // Update local events list after successful update
      localEvents.value = [...sortedDefaultEvents.value]
      setEventSavingStatus(editingEventId.value, 'saved')
    }
  } catch (error) {
    console.error('Error updating event:', error)
  }

  closeEditEventModal()
}

// Delete event functions
const confirmDeleteEvent = async (eventId: string) => {
  isDeletingEvent.value = true

  try {
    const success = await deleteDefaultEvent(eventId)
    if (success) {
      // Update local events list after successful deletion
      localEvents.value = [...sortedDefaultEvents.value]
    }
    showDeleteConfirm.value = null
  } finally {
    isDeletingEvent.value = false
  }
}

// Handle event reordering
const handleReorder = async (reorderedIds: string[], affectedIds?: string[]) => {
  try {
    await reorderDefaultEvents(reorderedIds)
    // Only update saving status for affected events
    if (affectedIds) {
      affectedIds.forEach(id => setEventSavingStatus(id, 'saved'))
    }
  } catch (error) {
    console.error('Error reordering events:', error)
    // Reset local events to match store on error
    localEvents.value = [...sortedDefaultEvents.value]
  }
}

// Drag handlers
const onDragStart = () => {
  isDragging.value = true
}

const onDragEnd = (event: any) => {
  // Only update if the item actually moved
  if (event.oldIndex !== event.newIndex) {
    // Get the current reordered array of IDs
    const reorderedIds = localEvents.value.map(event => event.id)
    
    // Set saving status for affected events
    const startIdx = Math.min(event.oldIndex, event.newIndex)
    const endIdx = Math.max(event.oldIndex, event.newIndex)
    
    // Get the IDs of affected events
    const affectedIds = localEvents.value
      .slice(startIdx, endIdx + 1)
      .map(event => event.id)
    
    // Set saving status for affected events
    affectedIds.forEach(id => {
      setEventSavingStatus(id, 'saving')
    })
    
    // Reset drag state
    isDragging.value = false
    
    // Update the store with our locally reordered IDs and pass affected IDs
    handleReorder(reorderedIds, affectedIds)
  } else {
    // Reset drag state even if nothing moved
    isDragging.value = false
  }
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
  <div class="container px-4 mx-auto">
    <!-- Tabs -->
    <div class="mb-4 tabs">
      <a class="tab tab-bordered" :class="{ 'tab-active': activeTab === 'default-events' }"
        @click="activeTab = 'default-events'">
        {{ t('settings.defaultEvents') }}
      </a>
    </div>

    <!-- Default Events Tab -->
    <div v-if="activeTab === 'default-events'" class="fade-in">
      <!-- Stats card -->
      <div class="w-full shadow stats stats-vertical md:stats-horizontal">
        <div class="stat">
          <div class="stat-title text-primary">{{ t('tripDetail.totalDuration') }}</div>
          <div class="stat-value">{{ formattedTotalDuration }}</div>
          <div class="stat-desc">
            <svg xmlns="http://www.w3.org/2000/svg" class="inline-block w-4 h-4 mr-1 translate-y-[-2px]" fill="none" viewBox="0 0 24 24"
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
          v-model="localEvents"
          group="events"
          @start="onDragStart"
          @end="onDragEnd"
          item-key="id"
          handle=".drag-handle"
          ghost-class="ghost-card"
          chosen-class="chosen-card"
          drag-class="dragging-card"
        >
          <template #item="{ element }">
            <div class="mb-4">
              <div class="!pb-3 !pt-4 transition-all shadow-md card bg-base-100 hover:shadow-lg">
                <div class="relative">
                  <div class="flex flex-wrap items-center gap-2">
                    <!-- Duration badge -->
                    <div class="px-4 py-2 text-sm font-medium badge badge-lg bg-secondary/10 text-secondary border-secondary">
                      {{ formatDuration(element.duration) }}
                    </div>
                  </div>
                  
                  <!-- Title with saving indicator -->
                  <div class="flex items-center mt-2">
                    <h3 class="text-lg font-bold text-left">{{ element.name }}</h3>
                    
                    <!-- Subtle saving indicator next to title - text hidden on mobile -->
                    <span v-if="eventSavingStatus.get(element.id) === 'saving'" class="flex items-center ml-2 text-xs text-info">
                      <span class="mr-1 loading loading-spinner loading-xs"></span>
                      <span class="hidden sm:inline">{{ t('notifications.saving') }}</span>
                    </span>
                    <span v-else-if="eventSavingStatus.get(element.id) === 'saved'" class="flex items-center ml-2 text-xs text-success">
                      <svg xmlns="http://www.w3.org/2000/svg" class="w-3 h-3 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
                      </svg>
                      <span class="hidden sm:inline">{{ t('notifications.saved') }}</span>
                    </span>
                  </div>

                  <!-- Action buttons -->
                  <div class="flex justify-end gap-2 mt-3">
                    <button 
                      class="btn btn-sm btn-ghost" 
                      @click="editEvent(element.id)"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5" fill="none" viewBox="0 0 24 24"
                        stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                          d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                      </svg>
                    </button>
                    <button 
                      class="btn btn-sm btn-ghost" 
                      @click="showDeleteConfirm = element.id"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5" fill="none" viewBox="0 0 24 24"
                        stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                          d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                    <!-- Drag handle -->
                    <button class="btn btn-sm btn-ghost drag-handle touch-manipulation cursor-grab active:cursor-grabbing">
                      <svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5" fill="none" viewBox="0 0 24 24"
                        stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                          d="M4 8h16M4 16h16" />
                      </svg>
                    </button>
                  </div>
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

      <!-- Add event FAB -->
      <button 
        class="fixed z-10 w-16 h-16 text-2xl shadow-lg btn btn-primary btn-circle bottom-8 right-8"
        @click="openNewEventModal"
        aria-label="Add new default event"
      >
        <svg xmlns="http://www.w3.org/2000/svg" class="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
        </svg>
      </button>

      <!-- New event modal -->
      <dialog class="modal" :class="{ 'modal-open': isNewEventModalOpen }">
        <div class="modal-box">
          <h3 class="text-lg font-bold">{{ t('tripDetail.addEvent') }}</h3>
          <form @submit.prevent="handleCreateEvent">
            <div class="py-4">
              <div class="mb-4 form-control">
                <input
                  v-model="newEventName"
                  type="text"
                  class="w-full input input-bordered focus:border-primary"
                  :placeholder="t('tripDetail.eventNamePlaceholder')"
                  autofocus
                />
              </div>
              <div class="mb-4 form-control">
                <label class="label">
                  <span class="font-medium label-text">{{ t('tripDetail.eventDuration') }}</span>
                </label>
                <input
                  v-model="newEventDuration"
                  type="time"
                  class="w-full input input-bordered focus:border-primary"
                  step="300"
                />
              </div>
            </div>
            <div class="modal-action">
              <button type="button" class="btn btn-ghost" @click="isNewEventModalOpen = false">
                {{ t('common.cancel') }}
              </button>
              <button
                type="submit"
                class="btn btn-primary"
                :disabled="!newEventName || !newEventDuration"
              >
                {{ t('common.add') }}
              </button>
            </div>
          </form>
        </div>
        <form method="dialog" class="modal-backdrop">
          <button @click="isNewEventModalOpen = false">close</button>
        </form>
      </dialog>

      <!-- Edit event modal -->
      <dialog ref="editEventModalRef" class="modal">
        <div class="modal-box">
          <h3 class="text-lg font-bold">{{ t('tripDetail.editEvent') }}</h3>
          
          <div class="py-4">
            <div class="mb-4 form-control">
              <input
                v-model="editableTitle"
                type="text"
                class="w-full input input-bordered focus:border-primary"
                :placeholder="t('tripDetail.eventNamePlaceholder')"
                autofocus
              />
            </div>

            <div class="mb-4 form-control">
              <label class="label">
                <span class="font-medium label-text">{{ t('tripDetail.eventDuration') }}</span>
              </label>
              <input
                v-model="editableDuration"
                type="time"
                class="w-full input input-bordered focus:border-primary"
                step="300"
              />
            </div>
          </div>

          <div class="modal-action">
            <button class="btn btn-ghost" @click="closeEditEventModal">
              {{ t('common.cancel') }}
            </button>
            <button
              class="btn btn-primary"
              @click="saveEvent"
              :disabled="!editableTitle || !editableDuration"
            >
              {{ t('common.save') }}
            </button>
          </div>
        </div>
        <form method="dialog" class="modal-backdrop" @click="closeEditEventModal">
          <button>close</button>
        </form>
      </dialog>

      <!-- Delete confirmation dialog -->
      <dialog :open="!!showDeleteConfirm" class="modal">
        <div class="modal-box">
          <h3 class="text-lg font-bold">{{ t('tripDetail.deleteEvent') }}</h3>
          <p class="py-4">{{ t('tripDetail.deleteEventConfirm') }}</p>
          <div class="modal-action">
            <button class="btn btn-ghost" @click="showDeleteConfirm = null" :disabled="isDeletingEvent">
              {{ t('common.cancel') }}
            </button>
            <button class="btn btn-error" @click="showDeleteConfirm && confirmDeleteEvent(showDeleteConfirm)" :disabled="isDeletingEvent">
              <span v-if="isDeletingEvent" class="mr-2 loading loading-spinner loading-xs"></span>
              {{ t('common.delete') }}
            </button>
          </div>
        </div>
        <form method="dialog" class="modal-backdrop" @click="showDeleteConfirm = null">
          <button>close</button>
        </form>
      </dialog>
    </div>
  </div>
</template>

<style scoped>
/* Remove timeline-specific styles and add card styles */
.event-cards {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

/* Add visual connection between cards */
.event-cards > div {
  position: relative;
}

.event-cards > div:not(:last-child)::after {
  content: "";
  position: absolute;
  left: 1.5rem;
  top: 100%;
  height: 0.5rem;
  width: 2px;
  background-color: rgba(var(--color-base-300), 0.5);
}

/* Transition effects */
.card {
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.card:hover {
  transform: translateY(-2px);
}

/* Drag handle styling */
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

/* Ghost classes for draggable */
.ghost-card {
  opacity: 0.5;
  background: var(--b2, hsl(var(--b2)));
  box-shadow: 0 0 10px rgba(0, 0, 0, 0.1);
}

.chosen-card {
  box-shadow: 0 0 15px rgba(0, 0, 0, 0.3);
  z-index: 10;
  transform: scale(1.01);
}

.dragging-card {
  opacity: 0.8;
}

/* Mobile responsive touch handling */
@media (max-width: 768px) {
  .drag-handle {
    padding: 0.5rem;
  }
}

.fade-in {
  animation: fadeIn 0.3s ease-in-out;
}

@keyframes fadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
</style> 