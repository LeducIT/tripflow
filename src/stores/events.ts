import { ref, computed } from 'vue'
import supabase from '../supabase'
import { EventType } from '../types'
import type { TripEvent, TripEventCreate, TripEventUpdate } from '../types'
import { useAuth } from './auth'
import { calculateEventTimes } from '../utils/time'
import { v4 as uuidv4 } from 'uuid'

// State
const events = ref<TripEvent[]>([])
const loading = ref(false)
const saving = ref(false)
const error = ref<Error | null>(null)
const saveStatus = ref<'saved' | 'saving' | 'error' | null>(null)

// Events store
export function useEvents() {
  const { user } = useAuth()

  // Auto-save debounce timer
  let saveTimer: ReturnType<typeof setTimeout> | null = null

  // Clear events state
  function clearEvents() {
    events.value = []
    error.value = null
    saveStatus.value = null
  }

  // Computed events by type - we don't need startEvent anymore
  const endEvent = computed(() =>
    events.value.find(event => event.type === EventType.END)
  )

  const regularEvents = computed(() =>
    events.value.filter(event => event.type === EventType.REGULAR)
      .sort((a, b) => a.position - b.position)
  )

  // All events in order
  const sortedEvents = computed(() => {
    return [...events.value].sort((a, b) => a.position - b.position)
  })

  // New computed property for trip start time - returns the first regular event's start time
  const tripStartTime = computed(() => {
    if (regularEvents.value.length > 0 && regularEvents.value[0].start_time) {
      return regularEvents.value[0].start_time
    } else if (endEvent.value && endEvent.value.start_time) {
      return endEvent.value.start_time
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

    console.log('Starting fetchEvents for tripId:', tripId)
    loading.value = true
    error.value = null

    try {
      console.log('Querying Supabase for events')
      const { data, error: err } = await supabase
        .from('events')
        .select('*')
        .eq('trip_id', tripId)
        .order('order_index', { ascending: true })

      if (err) {
        console.error('Supabase query error:', err)
        throw err
      }

      console.log('Events data received:', data)

      // Transform data to match our TripEvent type
      const transformedData: TripEvent[] = data.map(item => {
        let eventType: EventType;
        if (item.is_end) eventType = EventType.END;
        else eventType = EventType.REGULAR;

        return {
          id: item.id,
          trip_id: item.trip_id,
          title: item.name,
          type: eventType,
          start_time: item.start_time,
          duration_minutes: item.duration,
          position: item.order_index,
          created_at: item.created_at
        };
      });

      console.log('Transformed data:', transformedData)

      // Store the events, filtering out any start events that may exist in the database
      events.value = transformedData.filter(event => event.type !== EventType.START) || []

      // Check for existing end event
      const hasEndEvent = events.value.some(event => event.type === EventType.END);

      console.log('Has end event:', hasEndEvent)

      // Create default end event if it doesn't exist
      if (!hasEndEvent) {
        console.log('No end event found, creating default end event')
        await createDefaultEvent(tripId, 'end')
      } else if (endEvent.value && endEvent.value.start_time === null) {
        // Update existing end event with start_time if it's null
        console.log('End event exists but has null start_time, updating it')
        await updateEventStartTime(endEvent.value.id);
      }

      // Calculate all event times based on the end event
      if (events.value.length > 0) {
        const calculatedEvents = calculateEventTimes(events.value);

        // Update local state with calculated times
        calculatedEvents.forEach(calculatedEvent => {
          const existingEvent = events.value.find(e => e.id === calculatedEvent.id);
          if (existingEvent) {
            existingEvent.start_time = calculatedEvent.start_time;
          }
        });
      }

      return events.value;
    } catch (err) {
      console.error('Error fetching events:', err)
      error.value = err as Error
      return []
    } finally {
      console.log('Finishing fetchEvents, setting loading to false')
      loading.value = false
    }
  }

  // Update start_time for an existing end event
  async function updateEventStartTime(eventId: string) {
    try {
      // Get current date
      const now = new Date()
      const tomorrow = new Date(now)
      tomorrow.setDate(tomorrow.getDate() + 1)

      // Set default time for end event
      const endTime = new Date(tomorrow)
      endTime.setHours(15, 0, 0, 0) // 3:00 PM tomorrow

      const start_time = endTime.toISOString()

      console.log(`Updating end event ${eventId} with start_time: ${start_time}`)

      const { data, error: err } = await supabase
        .from('events')
        .update({ start_time })
        .eq('id', eventId)
        .select()
        .single()

      if (err) {
        console.error(`Error updating end event start_time:`, err)
        throw err
      }

      console.log(`Updated end event:`, data)

      // Update local state
      const index = events.value.findIndex(e => e.id === eventId)
      if (index !== -1) {
        events.value[index] = {
          ...events.value[index],
          start_time
        }
      }

      return true
    } catch (err) {
      console.error(`Error updating end event start_time:`, err)
      return false
    }
  }

  // Create default end event
  async function createDefaultEvent(tripId: string, type: 'end') {
    if (!user.value) {
      console.log('Cannot create default event, missing user')
      return
    }

    console.log(`Creating default ${type} event for trip ${tripId}`)
    try {
      const order_index = 999
      const name = 'Trip End'

      // Get current date
      const now = new Date()
      const tomorrow = new Date(now)
      tomorrow.setDate(tomorrow.getDate() + 1)

      // Set default time for end event
      const endTime = new Date(tomorrow)
      endTime.setHours(15, 0, 0, 0) // 3:00 PM tomorrow

      // Map our data model to the database schema
      const dbEvent = {
        trip_id: tripId,
        name,
        duration: 0, // Default duration for end event
        order_index,
        is_start: false,
        is_end: true,
        start_time: endTime.toISOString()
      }

      console.log('Inserting default event into database:', dbEvent)
      const { data, error: err } = await supabase
        .from('events')
        .insert(dbEvent)
        .select()
        .single()

      if (err) {
        console.error('Error creating default event:', err)
        throw err
      }

      console.log('Default event created:', data)
      // Transform to our app's model
      const newEvent: TripEvent = {
        id: data.id,
        trip_id: data.trip_id,
        title: data.name,
        type: EventType.END,
        duration_minutes: data.duration,
        position: data.order_index,
        created_at: data.created_at,
        start_time: data.start_time
      }

      // Add to local state
      events.value.push(newEvent)
      console.log('Added new event to local state. Total events:', events.value.length)

      return newEvent
    } catch (err) {
      console.error(`Error creating default ${type} event:`, err)
      return null
    }
  }

  // Create a new event
  async function createEvent(eventData: Omit<TripEventCreate, 'position'>) {
    if (!user.value) return null

    try {
      // Determine position (after last regular event)
      const maxPosition = Math.max(
        0,
        ...regularEvents.value.map(e => e.position)
      )

      // Map our data model to the database schema
      const dbEvent = {
        trip_id: eventData.trip_id,
        name: eventData.title,
        duration: eventData.duration_minutes || 0,
        order_index: maxPosition + 1,
        is_start: false,
        is_end: eventData.type === EventType.END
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
        type: data.is_end ? EventType.END : EventType.REGULAR,
        duration_minutes: data.duration,
        position: data.order_index,
        created_at: data.created_at
      }

      // Add to local state
      events.value.push(newEvent)

      // Recalculate event times
      const calculatedEvents = calculateEventTimes(events.value);
      calculatedEvents.forEach(calculatedEvent => {
        const existingEvent = events.value.find(e => e.id === calculatedEvent.id);
        if (existingEvent && calculatedEvent.start_time) {
          existingEvent.start_time = calculatedEvent.start_time;
        }
      });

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
        if (updates.position !== undefined) dbUpdates.order_index = updates.position
        if (updates.start_time !== undefined) dbUpdates.start_time = updates.start_time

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
          type: data.is_end ? EventType.END : EventType.REGULAR,
          duration_minutes: data.duration,
          position: data.order_index,
          start_time: data.start_time,
          created_at: data.created_at
        }

        // Update local state with server response
        const index = events.value.findIndex(e => e.id === eventId)
        if (index !== -1) {
          events.value[index] = updatedEvent
        }

        // If we updated the duration, recalculate event times
        if (updates.duration_minutes !== undefined) {
          const calculatedEvents = calculateEventTimes(events.value);

          // Apply the calculated times to our events
          calculatedEvents.forEach(calculatedEvent => {
            const existingEvent = events.value.find(e => e.id === calculatedEvent.id);
            if (existingEvent && calculatedEvent.start_time) {
              existingEvent.start_time = calculatedEvent.start_time;
            }
          });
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

    // Don't allow deleting end events
    if (event.type === EventType.END) {
      return false
    }

    try {
      const { error: err } = await supabase
        .from('events')
        .delete()
        .eq('id', eventId)

      if (err) throw err

      // Remove from local state
      events.value = events.value.filter(e => e.id !== eventId)

      // Update positions of remaining events
      const updated = regularEvents.value.map((event, index) => ({
        id: event.id,
        order_index: index + 1
      }))

      // Batch update positions
      if (updated.length > 0) {
        for (const update of updated) {
          await supabase
            .from('events')
            .update({ order_index: update.order_index })
            .eq('id', update.id)
        }
      }

      // Recalculate event times
      const calculatedEvents = calculateEventTimes(events.value);
      calculatedEvents.forEach(calculatedEvent => {
        const existingEvent = events.value.find(e => e.id === calculatedEvent.id);
        if (existingEvent && calculatedEvent.start_time) {
          existingEvent.start_time = calculatedEvent.start_time;
        }
      });

      return true
    } catch (err) {
      console.error('Error deleting event:', err)
      error.value = err as Error
      return false
    }
  }

  // Reorder events by updating positions
  async function reorderEvents(orderedIds: string[]) {
    if (!user.value) return false

    try {
      // Create a map of event ID to new position
      const positions = orderedIds.reduce((acc, id, index) => {
        acc[id] = index + 1
        return acc
      }, {} as Record<string, number>)

      // Update local state
      events.value = events.value.map(event => {
        if (positions[event.id] !== undefined) {
          return { ...event, position: positions[event.id] }
        }
        return event
      })

      // Update each event's position in the database
      for (const id of orderedIds) {
        await supabase
          .from('events')
          .update({ order_index: positions[id] })
          .eq('id', id)
      }

      // Recalculate event times after reordering
      const calculatedEvents = calculateEventTimes(events.value);
      calculatedEvents.forEach(calculatedEvent => {
        const existingEvent = events.value.find(e => e.id === calculatedEvent.id);
        if (existingEvent && calculatedEvent.start_time) {
          existingEvent.start_time = calculatedEvent.start_time;
        }
      });

      return true
    } catch (err) {
      console.error('Error reordering events:', err)
      error.value = err as Error
      return false
    }
  }

  return {
    events,
    loading,
    saving,
    error,
    saveStatus,
    endEvent,
    regularEvents,
    sortedEvents,
    totalDuration,
    tripStartTime,
    fetchEvents,
    createEvent,
    updateEvent,
    deleteEvent,
    reorderEvents,
    clearEvents
  }
} 