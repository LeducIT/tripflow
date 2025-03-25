<script setup lang="ts">
import { ref, onMounted, computed, watch, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import EventItem from './EventItem.vue'
import { useEvents } from '../stores/events'
import { useTrip } from '../stores/trip'
import { calculateEventTimes, formatDuration, formatTime } from '../utils/time'
import { EventType } from '../types'
import type { TripEventCreate, TripEvent } from '../types'
// Import Vue.Draggable
import draggable from 'vuedraggable'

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
const newEventDuration = ref('00:30') // Default to 30 minutes in HH:mm format

// Edit and delete state
const editingEventId = ref<string | null>(null)
const showDeleteConfirm = ref<string | null>(null)
const editableTitle = ref('')
const editableDuration = ref<string>('00:30')

// Modal references
const newEventModalRef = ref<HTMLDialogElement | null>(null)
const editEventModalRef = ref<HTMLDialogElement | null>(null)

// Add new state variables for end event editing
const editingEndEvent = ref(false)
const editableEndDate = ref('')
const editableEndTime = ref('')
const editableEndEventName = ref('') // New variable for end event name
const endEventModalRef = ref<HTMLDialogElement | null>(null)

// Loading states for buttons
const isAddingEvent = ref(false)
const isSavingEvent = ref(false)
const isDeletingEvent = ref(false)
const isSavingEndEvent = ref(false)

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

// Event editing
const editEvent = (eventId: string) => {
  const event = events.value.find(e => e.id === eventId)
  if (!event) return

  editingEventId.value = eventId
  editableTitle.value = event.title
  editableDuration.value = event.duration_minutes ? minutesToTime(event.duration_minutes) : '00:30'
  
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

// Add a local copy of the events for draggable to work with
const localEvents = ref<TripEvent[]>([])

// Update localEvents whenever regularEvents changes (except during drag)
watch(regularEvents, (newEvents) => {
  if (!isDragging.value) {
    localEvents.value = [...newEvents]
  }
}, { deep: true })

// Initialize local events on component mount
onMounted(() => {
  localEvents.value = [...regularEvents.value]
})

// Track drag state
const isDragging = ref(false)

// Handle drag start
const onDragStart = () => {
  isDragging.value = true
}

// Handle reordering after drop
const handleReorder = async (orderedIds: string[]) => {
  try {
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
      
      // Recalculate event times after reordering
      await recalculateEventTimes()
    } else {
      // If unsuccessful, revert local events to match regularEvents
      localEvents.value = [...regularEvents.value]
      
      // Clear saving status for all events
      orderedIds.forEach(id => {
        setEventSavingStatus(id, null)
      })
    }
  } catch (error) {
    console.error('Error reordering events:', error)
    
    // If error occurs, revert local events to match regularEvents
    localEvents.value = [...regularEvents.value]
    
    // Clear saving status for all events
    orderedIds.forEach(id => {
      setEventSavingStatus(id, null)
    })
  }
}

// Update the saveEvent function to track individual event saving status
const saveEvent = async () => {
  if (!editingEventId.value || !editableTitle.value.trim() || !editableDuration.value) return

  // Set loading state
  isSavingEvent.value = true

  try {
    const durationInMinutes = timeToMinutes(editableDuration.value)
    await updateEvent(editingEventId.value, {
      title: editableTitle.value,
      duration_minutes: durationInMinutes
    })

    // Close modal
    closeEditEventModal()

    // Recalculate event times
    if (trip.value) {
      await recalculateEventTimes()
    }
  } finally {
    // Reset loading state
    isSavingEvent.value = false
  }
}

// Restore the confirmDeleteEvent function
const confirmDeleteEvent = async (eventId: string) => {
  // Set loading state for delete button
  isDeletingEvent.value = true

  try {
    await deleteEvent(eventId)
    showDeleteConfirm.value = null

    // Recalculate event times after deletion
    await recalculateEventTimes()
  } finally {
    // Reset loading state
    isDeletingEvent.value = false
  }
}

// New event modal dialog
const openNewEventModal = () => {
  newEventTitle.value = ''
  newEventDuration.value = '00:30'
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
  
  // Set loading state for add button
  isAddingEvent.value = true

  // Set order_index to 0 to place the new event at the top
  const newOrderIndex = 0

  // Create the event data with order_index 0
  const eventData: TripEventCreate = {
    trip_id: props.tripId,
    title: newEventTitle.value,
    duration_minutes: timeToMinutes(newEventDuration.value),
    type: EventType.REGULAR,
    order_index: newOrderIndex
  }

  try {
    // Create the new event
    await createEvent(eventData)

    // Close modal
    closeNewEventModal()

    // Recalculate event times
    if (trip.value) {
      await recalculateEventTimes()
    }
  } finally {
    // Reset loading state
    isAddingEvent.value = false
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
  
  // Set loading state
  isSavingEndEvent.value = true
  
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
  } finally {
    // Reset loading state
    isSavingEndEvent.value = false
  }
}

// Function to handle drop event (now using Vue.Draggable)
const onDragEnd = (event: any) => {
  // Only update if the item actually moved
  if (event.oldIndex !== event.newIndex) {
    // Get the current reordered array of IDs
    const reorderedIds = localEvents.value.map(event => event.id)
    
    // Set saving status for affected events
    const startIdx = Math.min(event.oldIndex, event.newIndex)
    const endIdx = Math.max(event.oldIndex, event.newIndex)
    
    localEvents.value.slice(startIdx, endIdx + 1).forEach(event => {
      setEventSavingStatus(event.id, 'saving')
    })
    
    // Reset drag state
    isDragging.value = false
    
    // Update the store with our locally reordered IDs
    handleReorder(reorderedIds)
  } else {
    // Reset drag state even if nothing moved
    isDragging.value = false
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
      <div class="w-full shadow stats stats-vertical md:stats-horizontal mb-2">
        <!-- Trip Start Date and Time - Always show if we have trip data -->
        <div v-if="displayStartTime" class="stat py-2">
          <div class="stat-title text-primary">{{ t('tripDetail.tripStartsAt') }}</div>
          <div class="stat-value text-2xl">{{ formatTime(displayStartTime, locale) }}</div>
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
        <div class="stat py-2">
          <div class="stat-title text-secondary">{{ t('tripDetail.totalDuration') }}</div>
          <div class="stat-value text-2xl">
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
        <!-- Cards instead of timeline -->
        <div class="event-cards">
          <!-- Regular event cards with draggable -->
          <draggable 
            v-model="localEvents" 
            item-key="id"
            :animation="200"
            handle=".drag-handle"
            ghost-class="ghost-card"
            chosen-class="chosen-card"
            drag-class="dragging-card"
            :auto-scroll-enabled="true"
            :scroll-sensitivity="80"
            :scroll-speed="15"
            @start="onDragStart"
            @end="onDragEnd"
          >
            <template #item="{ element: event, index }">
              <div class="mb-2">
                <div class="!py-2 transition-all shadow-md card bg-base-100 hover:shadow-lg">
                  <div class="p-0 card-body">
                    <!-- Event content -->
                    <div class="relative px-4">
                      <div class="flex flex-wrap items-center gap-2">
                        <!-- Date/time badge -->
                        <div class="px-3 py-1 text-sm font-medium badge badge-lg bg-primary/10 text-primary border-primary">
                          {{ formatTime(event.start_time, locale) }}
                        </div>
                        <!-- Duration badge for regular events -->
                        <div v-if="event.duration_minutes"
                          class="px-3 py-1 text-sm font-medium badge badge-lg bg-secondary/10 text-secondary border-secondary">
                          {{ formatDuration(event.duration_minutes, locale) }}
                        </div>
                      </div>
                      
                      <!-- Title with saving indicator -->
                      <div class="flex items-center mt-1">
                        <h3 class="text-base font-bold text-left">{{ event.title }}</h3>
                        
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
                      <div class="flex justify-end gap-1 mt-1">
                        <button class="btn btn-sm btn-ghost btn-square" @click="showDeleteConfirm = event.id">
                          <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" fill="none" viewBox="0 0 24 24"
                            stroke="currentColor">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                        <button class="btn btn-sm btn-ghost btn-square" @click="editEvent(event.id)">
                          <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" fill="none" viewBox="0 0 24 24"
                            stroke="currentColor">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                              d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                          </svg>
                        </button>
                        <!-- Drag handle - enabled now -->
                        <button class="btn btn-sm btn-ghost btn-square drag-handle touch-manipulation cursor-grab active:cursor-grabbing">
                          <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" fill="none" viewBox="0 0 24 24"
                            stroke="currentColor">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                              d="M4 8h16M4 16h16" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </template>
          </draggable>
          
          <!-- End event card - fixed at the end -->
          <div v-if="displayEvents.find(e => e.id === 'end-virtual-event')" class="mb-2">
            <div class="!py-2 transition-all border-b-4 shadow-md card bg-base-100 hover:shadow-lg border-primary">
              <div class="p-0 card-body">
                <!-- End event content -->
                <div class="relative px-4">
                  <div class="flex flex-wrap items-center gap-2">
                    <!-- Date/time badge -->
                    <div class="px-3 py-1 text-sm font-medium badge badge-lg bg-primary/10 text-primary border-primary">
                      {{ formatTime(displayEvents.find(e => e.id === 'end-virtual-event')?.start_time, locale) }}
                    </div>
                  </div>
                  
                  <!-- Title with saving indicator -->
                  <div class="flex items-center mt-1">
                    <h3 class="text-base font-bold text-left">{{ displayEvents.find(e => e.id === 'end-virtual-event')?.title }}</h3>
                    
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
                  <div class="flex justify-end gap-1 mt-1">
                    <button class="btn btn-sm btn-ghost btn-square" @click="editEndEvent">
                      <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" fill="none" viewBox="0 0 24 24"
                        stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                          d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            </div>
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
          
          <form @submit.prevent="createNewEvent">
            <div class="py-4">
              <div class="mb-4 form-control">
                <input v-model="newEventTitle" type="text" class="w-full input input-bordered focus:border-primary"
                  placeholder="Event name" autofocus />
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
              <button type="button" class="btn btn-ghost" @click="closeNewEventModal" :disabled="isAddingEvent">
                {{ t('common.cancel') }}
              </button>
              <button
                type="submit"
                class="btn btn-primary"
                :disabled="isAddingEvent || !newEventTitle || !newEventDuration"
              >
                <span v-if="isAddingEvent" class="mr-2 loading loading-spinner loading-xs"></span>
                {{ t('common.add') }}
              </button>
            </div>
          </form>
        </div>
        <form method="dialog" class="modal-backdrop" @click="closeNewEventModal">
          <button>close</button>
        </form>
      </dialog>

      <!-- Edit event modal dialog -->
      <dialog ref="editEventModalRef" class="modal">
        <div class="modal-box">
          <h3 class="text-lg font-bold">{{ t('tripDetail.editEvent') }}</h3>
          
          <form @submit.prevent="saveEvent">
            <div class="py-4">
              <div class="mb-4 form-control">
                <input v-model="editableTitle" type="text" class="w-full input input-bordered focus:border-primary"
                  placeholder="Event name" autofocus />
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
              <button type="button" class="btn btn-ghost" @click="closeEditEventModal" :disabled="isSavingEvent">
                {{ t('common.cancel') }}
              </button>
              <button
                type="submit"
                class="btn btn-primary"
                :disabled="isSavingEvent || !editableTitle || !editableDuration"
              >
                <span v-if="isSavingEvent" class="mr-2 loading loading-spinner loading-xs"></span>
                {{ t('common.save') }}
              </button>
            </div>
          </form>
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

      <!-- Edit end event modal dialog -->
      <dialog ref="endEventModalRef" class="modal">
        <div class="modal-box">
          <h3 class="text-lg font-bold">{{ t('tripDetail.editEndDate') }}</h3>
          
          <form @submit.prevent="saveEndEvent">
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
              <button type="button" class="btn btn-ghost" @click="closeEndEventModal" :disabled="isSavingEndEvent">
                {{ t('common.cancel') }}
              </button>
              <button type="submit" class="btn btn-primary" :disabled="isSavingEndEvent">
                <span v-if="isSavingEndEvent" class="mr-2 loading loading-spinner loading-xs"></span>
                {{ t('common.save') }}
              </button>
            </div>
          </form>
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
/* Remove timeline-specific styles and add card styles */
.event-cards {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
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
  height: 0.25rem;
  width: 2px;
  background-color: rgba(var(--color-base-300), 0.5);
}

/* Transition effects */
.card {
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.card:hover {
  transform: translateY(-1px);
}

/* Drag handle styling */
.drag-handle {
  cursor: grab;
  touch-action: none;
  -webkit-user-select: none;
  user-select: none;
  min-height: 32px;
  min-width: 32px;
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
    padding: 0.25rem;
  }
}
</style>