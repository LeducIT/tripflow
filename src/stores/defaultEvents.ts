import { ref, computed } from 'vue'
import supabase from '../supabase'
import { useAuth } from './auth'
import { dropEditsOf, queueEdit, saveQueued, trackWrite, withEdits } from './edits'
import { v4 as uuidv4 } from 'uuid'

// Types for default events
interface DefaultEvent {
  id: string
  user_id: string
  name: string
  duration: number
  order_index: number
  created_at: string
  updated_at: string
}

interface DefaultEventCreate {
  name: string
  duration: number
  order_index: number
}

interface DefaultEventUpdate {
  name?: string
  duration?: number
  order_index?: number
}

// State
const defaultEvents = ref<DefaultEvent[]>([])
const loading = ref(false)
const error = ref<Error | null>(null)

// Default events store
export function useDefaultEvents() {
  const { user } = useAuth()

  // Clear events state
  function clearDefaultEvents() {
    defaultEvents.value = []
    error.value = null
  }

  // Get sorted events
  const sortedDefaultEvents = computed(() =>
    [...defaultEvents.value].sort((a, b) => a.order_index - b.order_index)
  )

  // Calculate total duration
  const totalDuration = computed(() => {
    return defaultEvents.value.reduce((total, event) => {
      return total + event.duration
    }, 0)
  })

  // Fetch default events for the current user
  async function fetchDefaultEvents() {
    if (!user.value) return

    loading.value = true
    error.value = null

    try {
      const { data, error: err } = await supabase
        .from('default_events')
        .select('*')
        .eq('user_id', user.value.id)
        .order('order_index', { ascending: true })

      if (err) throw err

      defaultEvents.value = (data || []).map(withEdits)
      return defaultEvents.value
    } catch (err) {
      console.error('Error fetching default events:', err)
      error.value = err as Error
      return []
    } finally {
      loading.value = false
    }
  }

  // Create a new default event
  async function createDefaultEvent(eventData: DefaultEventCreate) {
    if (!user.value) return null

    try {
      // Check if we should insert at the top
      const isInsertingAtTop = eventData.order_index === 0

      // Map our data model to the database schema
      const dbEvent = {
        user_id: user.value.id,
        name: eventData.name,
        duration: eventData.duration,
        order_index: eventData.order_index
      }

      const { data, error: err } = await supabase
        .from('default_events')
        .insert(dbEvent)
        .select()
        .single()

      if (err) throw err

      // Add to local state
      defaultEvents.value.push(data)

      // If inserting at the top, shift all other events down
      if (isInsertingAtTop) {
        saveOrder(new Map(
          defaultEvents.value.filter(e => e.id !== data.id).map(e => [e.id, e.order_index + 1])
        ))
      }

      return data
    } catch (err) {
      console.error('Error creating default event:', err)
      error.value = err as Error
      return null
    }
  }

  // Update a default event with auto-save
  async function updateDefaultEvent(eventId: string, updates: DefaultEventUpdate) {
    if (!user.value) return false

    const eventIndex = defaultEvents.value.findIndex(e => e.id === eventId)
    if (eventIndex === -1) return false

    // Apply updates to local state immediately
    defaultEvents.value[eventIndex] = {
      ...defaultEvents.value[eventIndex],
      ...updates
    }

    queueEdit({ table: 'default_events', id: eventId, changes: { ...updates } })

    return true
  }

  // Delete a default event
  async function deleteDefaultEvent(eventId: string) {
    if (!user.value) return false

    const event = defaultEvents.value.find(e => e.id === eventId)
    if (!event) return false

    try {
      const { error: err } = await supabase
        .from('default_events')
        .delete()
        .eq('id', eventId)

      if (err) throw err

      // Remove from local state
      dropEditsOf(eventId)
      defaultEvents.value = defaultEvents.value.filter(e => e.id !== eventId)

      // Update order_index of remaining events
      saveOrder(new Map(sortedDefaultEvents.value.map((e, index) => [e.id, index + 1])))

      return true
    } catch (err) {
      console.error('Error deleting default event:', err)
      error.value = err as Error
      return false
    }
  }

  // Apply a new order_index to each of these events, here and in the database
  function saveOrder(order: Map<string, number>) {
    defaultEvents.value = defaultEvents.value.map(event => {
      const order_index = order.get(event.id) ?? event.order_index
      if (order_index === event.order_index) return event

      queueEdit({ table: 'default_events', id: event.id, changes: { order_index } })
      return { ...event, order_index }
    })
    saveQueued()
  }

  // Reorder default events by updating order_index
  function reorderDefaultEvents(orderedIds: string[]) {
    if (!user.value) return

    saveOrder(new Map(orderedIds.map((id, index) => [id, index + 1])))
  }

  // Add default events to a new trip
  async function addDefaultEventsToTrip(tripId: string) {
    if (!user.value) return false

    // They are only loaded once Settings has been opened, so fetch them if that has not happened yet
    if (defaultEvents.value.length === 0) await fetchDefaultEvents()
    if (defaultEvents.value.length === 0) return false

    try {
      // Map default events to trip events - use sortedDefaultEvents to respect order
      const tripEvents = sortedDefaultEvents.value.map((event, index) => ({
        trip_id: tripId,
        name: event.name,
        duration: event.duration,
        order_index: index + 1
      }))

      // Insert all events at once
      const { data, error: err } = await supabase
        .from('events')
        .insert(tripEvents)
        .select()

      if (err) throw err

      return true
    } catch (err) {
      console.error('Error adding default events to trip:', err)
      error.value = err as Error
      return false
    }
  }

  return {
    defaultEvents,
    loading,
    error,
    sortedDefaultEvents,
    totalDuration,
    fetchDefaultEvents,
    createDefaultEvent: trackWrite(createDefaultEvent),
    updateDefaultEvent,
    deleteDefaultEvent: trackWrite(deleteDefaultEvent),
    reorderDefaultEvents,
    clearDefaultEvents,
    addDefaultEventsToTrip
  }
} 