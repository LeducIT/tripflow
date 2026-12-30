import { ref, computed } from 'vue'
import supabase from '../supabase'
import { EventType } from '../types'
import type { TripEvent, TripEventCreate, TripEventUpdate } from '../types'
import { useAuth } from './auth'
import { calculateEventTimes } from '../utils/time'
import { useTrip } from './trip'
import { v4 as uuidv4 } from 'uuid'

// State
const events = ref<TripEvent[]>([])
const loading = ref(false)
const saving = ref(false)
const error = ref<Error | null>(null)
const saveStatus = ref<'saved' | 'saving' | 'error' | null>(null)

// The latest order_index chosen for each event, shared by every reorder that is still saving
const latestOrder: Record<string, number> = {}

// Events store
export function useEvents() {
  const { user } = useAuth()
  const { trip } = useTrip()

  // Auto-save debounce timer
  let saveTimer: ReturnType<typeof setTimeout> | null = null
  let recalcTimer: ReturnType<typeof setTimeout> | null = null

  // Clear events state
  function clearEvents() {
    events.value = []
    error.value = null
    saveStatus.value = null
  }

  // Only regular events are kept now
  const regularEvents = computed(() =>
    events.value.sort((a, b) => a.order_index - b.order_index)
  )

  // All events in order
  const sortedEvents = computed(() => {
    return [...events.value].sort((a, b) => a.order_index - b.order_index)
  })

  // New computed property for trip start time - returns the first event's start time
  const tripStartTime = computed(() => {
    if (events.value.length > 0 && events.value[0].start_time) {
      return events.value[0].start_time
    }
    return null
  })

  // Calculate total duration
  const totalDuration = computed(() => {
    return regularEvents.value.reduce((total, event) => {
      return total + (event.duration_minutes || 0)
    }, 0)
  })

  // Fetch events for a trip
  async function fetchEvents(tripId: string) {
    if (!user.value) return

    // Add log prefix to make it easier to track
    const logPrefix = '[EventsStore]';

    // Prevent duplicate fetches - if already loading, return current events
    if (loading.value) {
      console.log(`${logPrefix} Already loading events, skipping duplicate fetch for tripId:`, tripId);
      return events.value;
    }

    console.log(`${logPrefix} Starting fetchEvents for tripId:`, tripId)
    loading.value = true
    error.value = null

    try {
      console.log(`${logPrefix} Querying Supabase for events`)
      const { data, error: err } = await supabase
        .from('events')
        .select('*')
        .eq('trip_id', tripId)
        .order('order_index', { ascending: true })

      if (err) {
        console.error(`${logPrefix} Supabase query error:`, err)
        throw err
      }

      console.log(`${logPrefix} Events data received:`, data)

      // Transform data to match our TripEvent type
      const transformedData: TripEvent[] = data.map(item => {
        return {
          id: item.id,
          trip_id: item.trip_id,
          title: item.name,
          type: EventType.REGULAR,
          duration_minutes: item.duration,
          order_index: item.order_index,
          created_at: item.created_at
        };
      });

      console.log(`${logPrefix} Transformed data:`, transformedData)

      // Store the events
      events.value = transformedData || []

      // Recalculate event times after setting the events
      // but only if there's a valid trip with an end date
      if (events.value.length > 0 && trip.value?.end_date) {
        console.log(`${logPrefix} Recalculating event times now that events are loaded`)
        recalculateEventTimes()
      } else {
        console.log(`${logPrefix} No events or no trip.end_date, skipping time calculations`)
      }

      return events.value;
    } catch (err) {
      console.error(`${logPrefix} Error fetching events:`, err)
      error.value = err as Error
      return []
    } finally {
      console.log(`${logPrefix} Finishing fetchEvents, setting loading to false`)
      loading.value = false
    }
  }

  // Recalculate event times based on trip end_date
  function recalculateEventTimes() {
    if (!events.value.length || !trip.value?.end_date) {
      console.log('[EventsStore] Cannot recalculate - missing events or trip end date')
      return
    }

    console.log('[EventsStore] Recalculating event times, events:', events.value.length)

    // Calculate updated events based on durations and trip end date
    const updatedEvents = calculateEventTimes(events.value, trip.value.end_date)

    // Apply the calculated start times to our local events array for display
    updatedEvents.forEach(updatedEvent => {
      const existingEvent = events.value.find(e => e.id === updatedEvent.id)
      if (existingEvent && updatedEvent.start_time) {
        existingEvent.start_time = updatedEvent.start_time
      }
    })
  }

  // Create a new event
  async function createEvent(eventData: TripEventCreate) {
    if (!user.value) return null

    try {
      // Check if we should insert at the top
      const isInsertingAtTop = eventData.order_index === 0

      // Map our data model to the database schema
      const dbEvent = {
        trip_id: eventData.trip_id,
        name: eventData.title,
        duration: eventData.duration_minutes || 0,
        order_index: eventData.order_index
      }

      const { data, error: err } = await supabase
        .from('events')
        .insert(dbEvent)
        .select()
        .single()

      if (err) throw err

      // Transform to our app's model
      const newEvent: TripEvent = {
        id: data.id,
        trip_id: data.trip_id,
        title: data.name,
        type: EventType.REGULAR,
        duration_minutes: data.duration,
        order_index: data.order_index,
        created_at: data.created_at
      }

      // Add to local state
      events.value.push(newEvent)

      // If inserting at the top, we need to shift all other events down
      if (isInsertingAtTop) {
        // Get all other events that need to be shifted
        const eventsToShift = events.value
          .filter(e => e.id !== newEvent.id) // exclude the new event
          .map(e => ({
            id: e.id,
            order_index: e.order_index + 1 // increment order_index
          }))

        // Update local state first
        events.value = events.value.map(event => {
          if (event.id === newEvent.id) return event;

          return {
            ...event,
            order_index: event.order_index + 1
          }
        })

        // Update each event's order_index in the database
        for (const event of eventsToShift) {
          await supabase
            .from('events')
            .update({ order_index: event.order_index })
            .eq('id', event.id)
        }
      }

      // Recalculate event times
      await recalculateEventTimes()

      return newEvent
    } catch (err) {
      console.error('Error creating event:', err)
      error.value = err as Error
      return null
    }
  }

  // Update an event with auto-save
  async function updateEvent(eventId: string, updates: TripEventUpdate) {
    if (!user.value) return false

    const eventIndex = events.value.findIndex(e => e.id === eventId)
    if (eventIndex === -1) return false

    // Apply updates to local state immediately
    events.value[eventIndex] = {
      ...events.value[eventIndex],
      ...updates
    }

    // Clear previous timer if it exists
    if (saveTimer) {
      clearTimeout(saveTimer)
    }

    // Show saving status
    saveStatus.value = 'saving'

    // Debounce save to avoid too many API calls
    saveTimer = setTimeout(async () => {
      saving.value = true

      try {
        // Convert our app model updates to database schema
        const dbUpdates: any = {}

        if (updates.title !== undefined) dbUpdates.name = updates.title
        if (updates.duration_minutes !== undefined) dbUpdates.duration = updates.duration_minutes
        if (updates.order_index !== undefined) dbUpdates.order_index = updates.order_index

        const { data, error: err } = await supabase
          .from('events')
          .update(dbUpdates)
          .eq('id', eventId)
          .select()
          .single()

        if (err) throw err

        // Transform response to our app's model
        const updatedEvent: TripEvent = {
          id: data.id,
          trip_id: data.trip_id,
          title: data.name,
          type: EventType.REGULAR,
          duration_minutes: data.duration,
          order_index: data.order_index,
          created_at: data.created_at
        }

        // Update local state with server response
        const index = events.value.findIndex(e => e.id === eventId)
        if (index !== -1) {
          events.value[index] = updatedEvent
        }

        // If we updated the duration, recalculate event times
        if (updates.duration_minutes !== undefined) {
          await recalculateEventTimes()
        }

        saveStatus.value = 'saved'

        // Reset save status after a delay
        setTimeout(() => {
          if (saveStatus.value === 'saved') {
            saveStatus.value = null
          }
        }, 2000)

        return true
      } catch (err) {
        console.error('Error updating event:', err)
        error.value = err as Error
        saveStatus.value = 'error'
        return false
      } finally {
        saving.value = false
      }
    }, 1000) // 1 second debounce

    return true
  }

  // Delete an event
  async function deleteEvent(eventId: string) {
    if (!user.value) return false

    const event = events.value.find(e => e.id === eventId)
    if (!event) return false

    try {
      const { error: err } = await supabase
        .from('events')
        .delete()
        .eq('id', eventId)

      if (err) throw err

      // Remove from local state
      events.value = events.value.filter(e => e.id !== eventId)

      // Update order_index of remaining events
      const updated = regularEvents.value.map((event, index) => ({
        id: event.id,
        order_index: index + 1
      }))

      // Batch update order_index
      if (updated.length > 0) {
        for (const update of updated) {
          await supabase
            .from('events')
            .update({ order_index: update.order_index })
            .eq('id', update.id)
        }
      }

      // Recalculate event times
      await recalculateEventTimes()

      return true
    } catch (err) {
      console.error('Error deleting event:', err)
      error.value = err as Error
      return false
    }
  }

  // Reorder events by updating order_index
  async function reorderEvents(orderedIds: string[]) {
    if (!user.value) return false

    try {
      // Show saving status
      saveStatus.value = 'saving'
      saving.value = true

      // Create a map of event ID to new order_index
      const orderIndices = orderedIds.reduce((acc, id, index) => {
        acc[id] = index + 1
        return acc
      }, {} as Record<string, number>)
      Object.assign(latestOrder, orderIndices)

      // Update local state first
      events.value = events.value.map(event => {
        if (orderIndices[event.id] !== undefined) {
          return {
            ...event,
            order_index: orderIndices[event.id]
          }
        }
        return event
      })

      // Times follow from the order, so update them now. Waiting for the writes below would show the
      // new first event with its old time, which is the wrong alarm.
      recalculateEventTimes()

      // Update each event's order_index in the database. If the events are moved again meanwhile,
      // write the newer position, so that this save cannot overwrite it with an old one.
      for (const id of orderedIds) {
        await supabase
          .from('events')
          .update({ order_index: latestOrder[id] })
          .eq('id', id)
      }

      // Set save status to saved
      saveStatus.value = 'saved'

      // Reset save status after a delay
      setTimeout(() => {
        if (saveStatus.value === 'saved') {
          saveStatus.value = null
        }
      }, 2000)

      return true
    } catch (err) {
      console.error('Error reordering events:', err)
      error.value = err as Error
      saveStatus.value = 'error'
      return false
    } finally {
      saving.value = false
    }
  }

  return {
    events,
    loading,
    saving,
    error,
    saveStatus,
    regularEvents,
    sortedEvents,
    totalDuration,
    tripStartTime,
    fetchEvents,
    createEvent,
    updateEvent,
    deleteEvent,
    reorderEvents,
    clearEvents,
    recalculateEventTimes
  }
} 