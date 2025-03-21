<script setup lang="ts">
import { ref, onMounted, computed, watch, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import EventItem from './EventItem.vue'
import { useEvents } from '../stores/events'
import { useTrip } from '../stores/trip'
import { calculateEventTimes, formatDuration, formatTime } from '../utils/time'
import { EventType } from '../types'
import type { TripEventCreate, TripEvent } from '../types'
// Import from our fixed version with proper TypeScript support
import { Container, Draggable } from '../vendor/vue3-dndrop-fixed'

const props = defineProps<{
  tripId: string,
  shouldFetchEvents?: boolean
}>()

const { t, locale } = useI18n()
const {
  events,
  loading,
  error,
  regularEvents,
  totalDuration,
  tripStartTime,
  fetchEvents,
  createEvent,
  updateEvent,
  deleteEvent,
  reorderEvents,
  saveStatus,
  saving
} = useEvents()
const { trip, updateTrip } = useTrip()

// New event form
const showNewEventForm = ref(false)
const newEventTitle = ref('')
const newEventDuration = ref<number>(30) // Default to 30 minutes

// Edit and delete state
const editingEventId = ref<string | null>(null)
const showDeleteConfirm = ref<string | null>(null)
const editableTitle = ref('')
const editableDuration = ref<number | null>(null)

// Modal references
const newEventModalRef = ref<HTMLDialogElement | null>(null)
const editEventModalRef = ref<HTMLDialogElement | null>(null)

// Add new state variables for end event editing
const editingEndEvent = ref(false)
const editableEndDate = ref('')
const editableEndTime = ref('')
const editableEndEventName = ref('') // New variable for end event name
const endEventModalRef = ref<HTMLDialogElement | null>(null)

// Computed values
const formattedTotalDuration = computed(() => {
  return formatDuration(totalDuration.value, locale.value)
})

// Create a computed property for start time that works even with no events
const displayStartTime = computed(() => {
  // First try to use the existing tripStartTime from the store
  if (tripStartTime.value) {
    return tripStartTime.value;
  }
  
  // If no tripStartTime (no events), calculate it from the trip end date
  if (trip.value?.end_date) {
    // Default start time is at the end of the day (since we work backwards from end date)
    return trip.value.end_date;
  }
  
  return null;
});

// Create a computed property that includes the regular events plus the trip end event
const displayEvents = computed(() => {
  // Start with regular events
  const events = [...regularEvents.value]
  
  // Add a virtual end event for display purposes if trip has an end date
  if (trip.value?.end_date) {
    // Get the end date from the trip
    const endDate = new Date(trip.value.end_date)
    
    // Create a virtual "End" event
    const endEvent: TripEvent = {
      id: 'end-virtual-event', // Virtual ID that won't conflict with actual events
      trip_id: props.tripId,
      title: trip.value.end_event_name || t('tripDetail.endEvent'), // Use custom name if available
      type: EventType.REGULAR, // We use REGULAR type since we've removed the special types
      duration_minutes: 0,
      order_index: 1000, // High order_index to ensure it comes last
      created_at: new Date().toISOString(),
      start_time: endDate.toISOString() // Convert Date to ISO string
    }
    
    // Add the end event at the end of the array
    events.push(endEvent)
  }
  
  return events
})

// Event editing
const editEvent = (eventId: string) => {
  const event = events.value.find(e => e.id === eventId)
  if (!event) return

  editingEventId.value = eventId
  editableTitle.value = event.title
  editableDuration.value = event.duration_minutes || null
  
  editEventModalRef.value?.showModal()
}

const closeEditEventModal = () => {
  editEventModalRef.value?.close()
}

// Track saving status of individual events with a Map
const eventSavingStatus = ref<Map<string, 'saving' | 'saved' | null>>(new Map())

// Method to set saving status for an event
const setEventSavingStatus = (eventId: string, status: 'saving' | 'saved' | null) => {
  const statusMap = new Map(eventSavingStatus.value)
  statusMap.set(eventId, status)
  eventSavingStatus.value = statusMap
  
  // Auto-clear saved status after a delay
  if (status === 'saved') {
    setTimeout(() => {
      const updatedMap = new Map(eventSavingStatus.value)
      if (updatedMap.get(eventId) === 'saved') {
        updatedMap.set(eventId, null)
        eventSavingStatus.value = updatedMap
      }
    }, 2000)
  }
}

// Regular events for dragging
const draggableEvents = computed(() => {
  // Filter out the end event for draggable
  return regularEvents.value.filter(event => event.id !== 'end-virtual-event')
})

// Function to handle drop event
const onDrop = (dropResult: { removedIndex: number; addedIndex: number }) => {
  if (dropResult.removedIndex !== null && dropResult.addedIndex !== null) {
    // Make a copy of the events array to reorder
    const items = [...draggableEvents.value]
    
    // Get the item to move
    const itemToMove = items[dropResult.removedIndex]
    
    // Remove from the old position
    items.splice(dropResult.removedIndex, 1)
    
    // Add at the new position
    items.splice(dropResult.addedIndex, 0, itemToMove)
    
    // Get ordered ids
    const orderedIds = items.map(event => event.id)
    
    // Find the range of events that were affected by the reordering
    const startIdx = Math.min(dropResult.removedIndex, dropResult.addedIndex)
    const endIdx = Math.max(dropResult.removedIndex, dropResult.addedIndex)
    
    // Set saving status for affected events
    items.slice(startIdx, endIdx + 1).forEach(event => {
      setEventSavingStatus(event.id, 'saving')
    })
    
    // Update the order in the store
    handleReorder(orderedIds)
  }
  
  // Reset the dragging state
  isDragging.value = false
}

// Handle drag start
const onDragStart = () => {
  isDragging.value = true
}

// Handle reordering after drop
const handleReorder = async (orderedIds: string[]) => {
  // Call the reorderEvents function from the store
  const success = await reorderEvents(orderedIds)
  
  // Update saving status based on result
  if (success) {
    // Only update status for events that are currently marked as 'saving'
    orderedIds.forEach(id => {
      if (eventSavingStatus.value.get(id) === 'saving') {
        setEventSavingStatus(id, 'saved')
      }
    })
  }
  
  // Recalculate event times after reordering
  await recalculateEventTimes()
}

// Update the saveEvent function to track individual event saving status
const saveEvent = async () => {
  if (!editingEventId.value || !editableTitle.value.trim()) return

  // Set saving status
  setEventSavingStatus(editingEventId.value, 'saving')

  const success = await updateEvent(editingEventId.value, {
    title: editableTitle.value,
    duration_minutes: editableDuration.value || undefined
  })

  // Update status based on result
  if (success) {
    setEventSavingStatus(editingEventId.value, 'saved')
  }

  // Reset edit state and close modal
  closeEditEventModal()

  // Recalculate event times
  await recalculateEventTimes()
}

// Restore the confirmDeleteEvent function
const confirmDeleteEvent = async (eventId: string) => {
  await deleteEvent(eventId)
  showDeleteConfirm.value = null

  // Recalculate event times after deletion
  await recalculateEventTimes()
}

// New event modal dialog
const openNewEventModal = () => {
  newEventTitle.value = ''
  newEventDuration.value = 30
  newEventModalRef.value?.showModal()
}

const closeNewEventModal = () => {
  newEventModalRef.value?.close()
}

// Create new event
const createNewEvent = async () => {
  // Validate
  if (!newEventTitle.value.trim() || !newEventDuration.value) {
    return
  }

  if (!trip.value) return

  // Get the maximum order_index to place new event at the end
  const maxOrderIndex = Math.max(
    0,
    ...regularEvents.value.map(e => e.order_index)
  )

  const eventData: TripEventCreate = {
    trip_id: props.tripId,
    title: newEventTitle.value,
    duration_minutes: newEventDuration.value,
    type: EventType.REGULAR,
    order_index: maxOrderIndex + 1
  }

  await createEvent(eventData)

  // Close modal
  closeNewEventModal()

  // Recalculate event times
  if (trip.value) {
    await recalculateEventTimes()
  }
}

// Cancel new event form
const cancelNewEvent = () => {
  closeNewEventModal()
}

// Recalculate event times
const recalculateEventTimes = async () => {
  if (!events.value.length) return

  if (trip.value?.end_date) {
    // Calculate updated events based on durations
    const updatedEvents = calculateEventTimes(events.value, trip.value.end_date)

    // Apply the calculated start times to our local events array for display
    updatedEvents.forEach(updatedEvent => {
      const existingEvent = events.value.find(e => e.id === updatedEvent.id)
      if (existingEvent) {
        existingEvent.start_time = updatedEvent.start_time
      }
    })
  }
}

// Add a flag to track if we've already fetched events
const hasInitiallyFetched = ref(false)

// Load events when component mounts, but only if shouldFetchEvents is true
onMounted(async () => {
  console.log('[EventTimeline] mounted, tripId:', props.tripId)
  console.log('[EventTimeline] shouldFetchEvents:', props.shouldFetchEvents)
  console.log('[EventTimeline] loading state:', loading.value)
  console.log('[EventTimeline] events count:', events.value.length)
  console.log('[EventTimeline] has trip with end_date:', trip.value?.end_date ? 'Yes' : 'No')
  
  // Skip fetching if the parent component has disabled fetching
  if (props.shouldFetchEvents === false) {
    console.log('[EventTimeline] Parent disabled fetching, skipping')
    return
  }
  
  // Skip fetching if already loading, already fetched, or if we have events
  if (hasInitiallyFetched.value) {
    console.log('[EventTimeline] Already fetched once, skipping')
    return
  }

  if (!loading.value && events.value.length === 0) {
    console.log('[EventTimeline] Fetching events for the first time')
    hasInitiallyFetched.value = true
    
    try {
      await fetchEvents(props.tripId)
      console.log('[EventTimeline] Fetch complete, events count:', events.value.length)
    } catch (err) {
      console.error('[EventTimeline] Error fetching events:', err)
    }
  } else {
    console.log('[EventTimeline] Skip fetch - already loading or has events')
  }

  // Only recalculate if we have events AND a trip with end_date
  if (events.value.length > 0 && trip.value?.end_date) {
    console.log('[EventTimeline] Recalculating event times')
    await recalculateEventTimes()
  } else {
    console.log('[EventTimeline] Skip recalculation - no events or missing trip end_date')
  }
})

// Reset fetch flag when unmounting to avoid issues with component reuse
onBeforeUnmount(() => {
  console.log('[EventTimeline] Unmounting')
  hasInitiallyFetched.value = false
})

// Watch for locale changes to update formatting
watch(locale, async () => {
  console.log('[EventTimeline] Locale changed')
  // We don't need to recalculate here - this was causing extra re-renders
  // The formatTime and formatDuration functions already use the current locale
  // and will update reactively when locale changes
})

// Add drag state tracking
const isDragging = ref(false)

// Track events being reordered
const reorderedEventIds = ref<string[]>([])

// Function to edit the end event (trip end date)
const editEndEvent = () => {
  if (!trip.value?.end_date) return
  
  // Initialize with current trip end date
  const endDate = new Date(trip.value.end_date)
  
  // Format date for the input (YYYY-MM-DD)
  const year = endDate.getFullYear()
  const month = String(endDate.getMonth() + 1).padStart(2, '0')
  const day = String(endDate.getDate()).padStart(2, '0')
  editableEndDate.value = `${year}-${month}-${day}`
  
  // Format time for the input (HH:MM)
  const hours = String(endDate.getHours()).padStart(2, '0')
  const minutes = String(endDate.getMinutes()).padStart(2, '0')
  editableEndTime.value = `${hours}:${minutes}`
  
  // Initialize name field with current end event name or empty string
  editableEndEventName.value = trip.value.end_event_name || ''
  
  // Show the modal
  endEventModalRef.value?.showModal()
}

const closeEndEventModal = () => {
  endEventModalRef.value?.close()
}

// Save the updated end event (trip end date)
const saveEndEvent = async () => {
  if (!trip.value) return
  
  // Set saving status for the end event
  setEventSavingStatus('end-virtual-event', 'saving')
  
  try {
    // Parse the date and time inputs
    const [year, month, day] = editableEndDate.value.split('-').map(Number)
    const [hours, minutes] = editableEndTime.value.split(':').map(Number)
    
    // Create a new date with the selected date and time
    const newEndDate = new Date(year, month - 1, day, hours, minutes)
    
    // Get the name (trim and set to undefined if empty to save space in DB)
    const endEventName = editableEndEventName.value.trim() || undefined
    
    // Update the trip end date and name
    const success = await updateTrip(trip.value.id, {
      end_date: newEndDate.toISOString(),
      end_event_name: endEventName
    })
    
    if (success) {
      // Mark as saved
      setEventSavingStatus('end-virtual-event', 'saved')
      
      // Recalculate event times with the new end date
      await recalculateEventTimes()
    }
    
    // Close the modal
    closeEndEventModal()
  } catch (err) {
    console.error('Error updating end date:', err)
  }
}
</script>

<template>
  <div class="mb-6">
    <!-- Loading state -->
    <div v-if="loading" class="flex justify-center my-4">
      <div class="loading loading-spinner loading-lg"></div>
    </div>

    <!-- Error state -->
    <div v-else-if="error" class="alert alert-error">
      <svg xmlns="http://www.w3.org/2000/svg" class="w-6 h-6 stroke-current shrink-0" fill="none" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
          d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
      <span>{{ t('errors.fetchEvents') }}</span>
    </div>

    <!-- Events display -->
    <div v-else>
      <!-- Hero section for trip start and duration - Show even when there are no events -->
      <div class="w-[calc(100%-0.5rem)] mx-1 shadow stats stats-vertical md:stats-horizontal">
        <!-- Trip Start Date and Time - Always show if we have trip data -->
        <div v-if="displayStartTime" class="stat">
          <div class="stat-title text-primary">{{ t('tripDetail.tripStartsAt') }}</div>
          <div class="stat-value">{{ formatTime(displayStartTime, locale) }}</div>
          <div class="stat-desc">
            <svg xmlns="http://www.w3.org/2000/svg" class="inline-block w-4 h-4 mr-1 translate-y-[-2px]" fill="none" viewBox="0 0 24 24"
              stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            {{ t('tripDetail.startTimeInfo') }}
          </div>
        </div>

        <!-- Total duration display - Show "0 minutes" when no events -->
        <div class="stat">
          <div class="stat-title text-secondary">{{ t('tripDetail.totalDuration') }}</div>
          <div class="stat-value">
            {{ regularEvents.length > 0 ? formattedTotalDuration : formatDuration(0, locale) }}
          </div>
          <div class="stat-desc">
            <svg xmlns="http://www.w3.org/2000/svg" class="inline-block w-4 h-4 mr-1 translate-y-[-1.5px]" fill="none" viewBox="0 0 24 24"
              stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {{ regularEvents.length <= 1 ? 
               `${regularEvents.length} ${t('tripDetail.eventSingular')}` : 
               `${regularEvents.length} ${t('tripDetail.eventPlural')}` }}
          </div>
        </div>
      </div>

      <!-- Timeline or empty state based on whether we have events -->
      <template v-if="displayEvents.length > 0">
        <!-- DaisyUI Timeline component with drag and drop -->
        <div class="my-4">
          <div class="timeline-wrapper">
            <ul class="timeline timeline-vertical timeline-compact">
              <!-- Regular events with dnd -->
              <Container 
                @drag-start="onDragStart"
                @drop="onDrop"
                drag-handle-selector=".drag-handle"
                drag-class="ghost"
                drop-class="sortable-chosen"
                orientation="vertical"
                :animation-duration="200"
                :auto-scroll-enabled="true"
                :tag="{ value: 'div', props: { class: 'timeline-container' } }"
              >
                <Draggable v-for="(event, index) in draggableEvents" :key="event.id" :tag="{ value: 'div', props: { class: 'timeline-item-wrapper mb-3' } }">
                  <li class="event-item">
                    <hr v-if="index > 0" />
                    <div class="timeline-middle">
                      <div class="w-3 h-3 rounded-full bg-base-content"></div>
                    </div>
                    <div class="timeline-end timeline-box w-full md:w-[calc(100%-40px)] bg-base-100 shadow-md hover:shadow-lg transition-all">
                      <!-- Event content -->
                      <div class="relative">
                        <div class="flex flex-wrap items-center gap-2">
                          <!-- Date/time badge -->
                          <div class="px-4 py-2 text-sm font-medium badge badge-lg bg-primary/10 text-primary border-primary">
                            {{ formatTime(event.start_time, locale) }}
                          </div>
                          <!-- Duration badge for regular events -->
                          <div v-if="event.duration_minutes"
                            class="px-4 py-2 text-sm font-medium badge badge-lg bg-secondary/10 text-secondary border-secondary">
                            {{ formatDuration(event.duration_minutes, locale) }}
                          </div>
                        </div>
                        
                        <!-- Title with saving indicator -->
                        <div class="flex items-center mt-2">
                          <h3 class="text-lg font-bold text-left">{{ event.title }}</h3>
                          
                          <!-- Subtle saving indicator next to title - text hidden on mobile -->
                          <span v-if="eventSavingStatus.get(event.id) === 'saving'" class="flex items-center ml-2 text-xs text-info">
                            <span class="mr-1 loading loading-spinner loading-xs"></span>
                            <span class="hidden sm:inline">{{ t('notifications.saving') }}</span>
                          </span>
                          <span v-else-if="eventSavingStatus.get(event.id) === 'saved'" class="flex items-center ml-2 text-xs text-success">
                            <svg xmlns="http://www.w3.org/2000/svg" class="w-3 h-3 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
                            </svg>
                            <span class="hidden sm:inline">{{ t('notifications.saved') }}</span>
                          </span>
                        </div>

                        <!-- Action buttons -->
                        <div class="flex justify-end gap-2 mt-3">
                          <button class="btn btn-sm btn-ghost" @click="showDeleteConfirm = event.id">
                            <svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5" fill="none" viewBox="0 0 24 24"
                              stroke="currentColor">
                              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                          <button class="btn btn-sm btn-ghost" @click="editEvent(event.id)">
                            <svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5" fill="none" viewBox="0 0 24 24"
                              stroke="currentColor">
                              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                            </svg>
                          </button>
                          <!-- Drag handle -->
                          <button class="btn btn-sm btn-ghost drag-handle cursor-grab active:cursor-grabbing">
                            <svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5" fill="none" viewBox="0 0 24 24"
                              stroke="currentColor">
                              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                d="M4 8h16M4 16h16" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    </div>
                    <hr v-if="index < draggableEvents.length - 1" />
                  </li>
                </Draggable>
              </Container>
              
              <!-- End event - fixed at the end -->
              <li v-if="displayEvents.find(e => e.id === 'end-virtual-event')">
                <div class="timeline-end timeline-box !w-[calc(100%-7px)] bg-base-100 shadow-md hover:shadow-lg transition-all border-l-4 border-primary">
                  <!-- End event content -->
                  <div class="relative">
                    <div class="flex flex-wrap items-center gap-2">
                      <!-- Date/time badge -->
                      <div class="px-4 py-2 text-sm font-medium badge badge-lg bg-primary/10 text-primary border-primary">
                        {{ formatTime(displayEvents.find(e => e.id === 'end-virtual-event')?.start_time, locale) }}
                      </div>
                    </div>
                    
                    <!-- Title with saving indicator -->
                    <div class="flex items-center mt-2">
                      <h3 class="text-lg font-bold text-left">{{ displayEvents.find(e => e.id === 'end-virtual-event')?.title }}</h3>
                      
                      <!-- Subtle saving indicator next to title - text hidden on mobile -->
                      <span v-if="eventSavingStatus.get('end-virtual-event') === 'saving'" class="flex items-center ml-2 text-xs text-info">
                        <span class="mr-1 loading loading-spinner loading-xs"></span>
                        <span class="hidden sm:inline">{{ t('notifications.saving') }}</span>
                      </span>
                      <span v-else-if="eventSavingStatus.get('end-virtual-event') === 'saved'" class="flex items-center ml-2 text-xs text-success">
                        <svg xmlns="http://www.w3.org/2000/svg" class="w-3 h-3 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
                        </svg>
                        <span class="hidden sm:inline">{{ t('notifications.saved') }}</span>
                      </span>
                    </div>
                    
                    <!-- Action buttons -->
                    <div class="flex justify-end gap-2 mt-3">
                      <button class="btn btn-sm btn-ghost" @click="editEndEvent">
                        <svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5" fill="none" viewBox="0 0 24 24"
                          stroke="currentColor">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                            d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            </ul>
          </div>
        </div>
      </template>
      <template v-else>
        <!-- Empty state -->
        <div class="my-4 alert alert-warning">
          <svg xmlns="http://www.w3.org/2000/svg" class="w-6 h-6 stroke-current shrink-0" fill="none"
            viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <span>{{ t('tripDetail.noEvents') }}</span>
        </div>
      </template>

      <!-- New event modal dialog -->
      <dialog ref="newEventModalRef" class="modal">
        <div class="modal-box">
          <h3 class="text-lg font-bold">{{ t('tripDetail.addEvent') }}</h3>
          
          <div class="py-4">
            <div class="mb-4 form-control">
              <input v-model="newEventTitle" type="text" class="w-full input input-bordered focus:border-primary"
                placeholder="Event name" autofocus />
            </div>

            <div class="mb-4 form-control">
              <label class="label">
                <span class="font-medium label-text">{{ t('tripDetail.eventDuration') }}</span>
                <span class="label-text-alt">{{ formatDuration(newEventDuration, locale) }}</span>
              </label>
              <input v-model.number="newEventDuration" type="range" min="5" max="480" step="5"
                class="range range-primary" />
            </div>
          </div>

          <div class="modal-action">
            <button class="btn btn-ghost" @click="closeNewEventModal">
              {{ t('common.cancel') }}
            </button>
            <button class="btn btn-primary" @click="createNewEvent">
              {{ t('common.add') }}
            </button>
          </div>
        </div>
        <form method="dialog" class="modal-backdrop" @click="closeNewEventModal">
          <button>close</button>
        </form>
      </dialog>

      <!-- Edit event modal dialog -->
      <dialog ref="editEventModalRef" class="modal">
        <div class="modal-box">
          <h3 class="text-lg font-bold">{{ t('tripDetail.editEvent') }}</h3>
          
          <div class="py-4">
            <div class="mb-4 form-control">
              <input v-model="editableTitle" type="text" class="w-full input input-bordered focus:border-primary"
                placeholder="Event name" autofocus />
            </div>

            <div class="mb-4 form-control">
              <label class="label">
                <span class="label-text-alt">{{ formatDuration(editableDuration, locale) }}</span>
              </label>
              <br>
              <input v-model.number="editableDuration" type="range" min="5" max="480" step="5"
                class="range range-primary" />
            </div>
          </div>

          <div class="modal-action">
            <button class="btn btn-ghost" @click="closeEditEventModal">
              {{ t('common.cancel') }}
            </button>
            <button class="btn btn-primary" @click="saveEvent">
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
            <button class="btn btn-ghost" @click="showDeleteConfirm = null">
              {{ t('common.cancel') }}
            </button>
            <button class="btn btn-error" @click="showDeleteConfirm && confirmDeleteEvent(showDeleteConfirm)">
              {{ t('common.delete') }}
            </button>
          </div>
        </div>
        <form method="dialog" class="modal-backdrop" @click="showDeleteConfirm = null">
          <button>close</button>
        </form>
      </dialog>

      <!-- Edit end event modal dialog -->
      <dialog ref="endEventModalRef" class="modal">
        <div class="modal-box">
          <h3 class="text-lg font-bold">{{ t('tripDetail.editEndDate') }}</h3>
          
          <div class="py-4">
            <!-- Event name -->
            <div class="mb-4 form-control">
              <input 
                v-model="editableEndEventName" 
                type="text" 
                class="w-full input input-bordered focus:border-primary"
                :placeholder="t('tripDetail.endEvent')"
              />
            </div>
          
            <!-- Date picker -->
            <div class="mb-4 form-control">
              <input 
                v-model="editableEndDate" 
                type="date" 
                class="w-full input input-bordered focus:border-primary"
              />
            </div>

            <!-- Time picker -->
            <div class="mb-4 form-control">
              <input 
                v-model="editableEndTime" 
                type="time" 
                step="300" 
                class="w-full input input-bordered focus:border-primary"
              />
            </div>
          </div>

          <div class="modal-action">
            <button class="btn btn-ghost" @click="closeEndEventModal">
              {{ t('common.cancel') }}
            </button>
            <button class="btn btn-primary" @click="saveEndEvent">
              {{ t('common.save') }}
            </button>
          </div>
        </div>
        <form method="dialog" class="modal-backdrop" @click="closeEndEventModal">
          <button>close</button>
        </form>
      </dialog>
    </div>
  </div>

  <!-- Floating Action Button for adding new event -->
  <button 
    class="fixed z-10 w-16 h-16 text-2xl shadow-lg btn btn-primary btn-circle bottom-8 right-8"
    @click="openNewEventModal"
    aria-label="Add new event">
    <svg xmlns="http://www.w3.org/2000/svg" class="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
    </svg>
  </button>
</template>

<style scoped>
.timeline-box {
  @apply p-4 rounded-lg;
}

/* Remove the timeline-start completely from the compact timeline */
.timeline-compact .timeline-start {
  @apply hidden;
}

/* Make the timeline boxes take up most of the width but leave room for the line */
.timeline-compact .timeline-end {
  @apply w-full;
}

/* Pull the timeline to the left side of the screen */
.timeline-compact {
  @apply ml-0;
}

/* Drag handle styling */
.drag-handle {
  cursor: grab;
}

.drag-handle:active {
  cursor: grabbing;
}

/* Ghost element when dragging */
.ghost {
  opacity: 0.5;
  background: var(--b2, hsl(var(--b2)));
  box-shadow: 0 0 10px rgba(0, 0, 0, 0.1);
}

.sortable-chosen {
  box-shadow: 0 0 15px rgba(0, 0, 0, 0.3);
  z-index: 10;
  position: relative;
  transform: scale(1.01);
  transition: all 0.2s ease;
}

/* Smooth transitions for draggable items */
.event-item {
  transition: transform 0.2s ease, opacity 0.2s ease;
}

/* Vue-dndrop specific styles */
.timeline-wrapper {
  position: relative;
}

.timeline-container {
  /* Reset any flex or grid properties the Container might apply */
  display: block !important;
  position: relative;
  width: 100%;
}

.timeline-item-wrapper {
  /* Force each draggable item to respect the timeline layout */
  position: relative;
  display: block;
  width: 100%;
}

/* Fix for the timeline vertical line */
.smooth-dnd-container.vertical > .smooth-dnd-draggable-wrapper {
  overflow: visible !important;
}

/* Make sure the timeline elements maintain their structure */
.timeline-middle {
  position: absolute;
  left: 0;
  top: 50%;
  transform: translateY(-50%);
  z-index: 1;
  display: none;
}

/* Ensure the draggable items don't break the timeline layout */
.event-item {
  position: relative;
  display: flex;
  width: 100%;
}

/* Override any vue-dndrop styles that might interfere */
.smooth-dnd-container {
  min-height: auto !important;
  position: relative !important;
}

.smooth-dnd-draggable-wrapper {
  margin: 0 !important;
  padding: 0 !important;
  transform: none !important;
}
</style>