import { ref, computed } from 'vue'
import supabase from '../supabase'
import { useAuth } from './auth'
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
const saving = ref(false)
const error = ref<Error | null>(null)
const saveStatus = ref<'saved' | 'saving' | 'error' | null>(null)

// Default events store
export function useDefaultEvents() {
  const { user } = useAuth()

  // Auto-save debounce timer
  let saveTimer: ReturnType<typeof setTimeout> | null = null

  // Clear events state
  function clearDefaultEvents() {
    defaultEvents.value = []
    error.value = null
    saveStatus.value = null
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

      defaultEvents.value = data || []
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

      // If inserting at the top, we need to shift all other events down
      if (isInsertingAtTop) {
        // Get all other events that need to be shifted
        const eventsToShift = defaultEvents.value
          .filter(e => e.id !== data.id)
          .map(e => ({
            id: e.id,
            order_index: e.order_index + 1
          }))

        // Update local state first
        defaultEvents.value = defaultEvents.value.map(event => {
          if (event.id === data.id) return event
          return {
            ...event,
            order_index: event.order_index + 1
          }
        })

        // Update each event's order_index in the database
        for (const event of eventsToShift) {
          await supabase
            .from('default_events')
            .update({ order_index: event.order_index })
            .eq('id', event.id)
        }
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
        const { data, error: err } = await supabase
          .from('default_events')
          .update(updates)
          .eq('id', eventId)
          .select()
          .single()

        if (err) throw err

        // Update local state with server response
        const index = defaultEvents.value.findIndex(e => e.id === eventId)
        if (index !== -1) {
          defaultEvents.value[index] = data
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
        console.error('Error updating default event:', err)
        error.value = err as Error
        saveStatus.value = 'error'
        return false
      } finally {
        saving.value = false
      }
    }, 1000) // 1 second debounce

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
      defaultEvents.value = defaultEvents.value.filter(e => e.id !== eventId)

      // Update order_index of remaining events
      const updated = sortedDefaultEvents.value.map((event, index) => ({
        id: event.id,
        order_index: index + 1
      }))

      // Batch update order_index
      if (updated.length > 0) {
        for (const update of updated) {
          await supabase
            .from('default_events')
            .update({ order_index: update.order_index })
            .eq('id', update.id)
        }
      }

      return true
    } catch (err) {
      console.error('Error deleting default event:', err)
      error.value = err as Error
      return false
    }
  }

  // Reorder default events by updating order_index
  async function reorderDefaultEvents(orderedIds: string[]) {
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

      // Update local state first
      defaultEvents.value = defaultEvents.value.map(event => {
        if (orderIndices[event.id] !== undefined) {
          return {
            ...event,
            order_index: orderIndices[event.id]
          }
        }
        return event
      })

      // Update each event's order_index in the database
      for (const id of orderedIds) {
        const orderIndex = orderIndices[id]
        if (orderIndex !== undefined) {
          await supabase
            .from('default_events')
            .update({ order_index: orderIndex })
            .eq('id', id)
        }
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
      console.error('Error reordering default events:', err)
      error.value = err as Error
      saveStatus.value = 'error'
      return false
    } finally {
      saving.value = false
    }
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
    saving,
    error,
    saveStatus,
    sortedDefaultEvents,
    totalDuration,
    fetchDefaultEvents,
    createDefaultEvent,
    updateDefaultEvent,
    deleteDefaultEvent,
    reorderDefaultEvents,
    clearDefaultEvents,
    addDefaultEventsToTrip
  }
} 