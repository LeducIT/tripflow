import { ref, computed } from 'vue'
import supabase from '../supabase'
import type { Trip } from '../types'
import { useAuth } from './auth'
import { addDays } from 'date-fns'

// State
const trips = ref<Trip[]>([])
const tripEndDates = ref<Record<string, string>>({}) // Map of trip ID to end event start_time
const loading = ref(false)
const error = ref<Error | null>(null)

// Trips store
export function useTrips() {
  const { user } = useAuth()

  // Computed values
  const pastTrips = computed(() => {
    return trips.value.filter(trip => {
      // Get the end event date for this trip
      const endDate = tripEndDates.value[trip.id]

      // If no end event date, fall back to trip date or consider future
      if (!endDate) {
        if (!trip.date) return false;
        return new Date(trip.date) < new Date();
      }

      return new Date(endDate) < new Date();
    });
  });

  const upcomingTrips = computed(() => {
    return trips.value.filter(trip => {
      // Get the end event date for this trip
      const endDate = tripEndDates.value[trip.id]

      // If no end event date, fall back to trip date or consider future
      if (!endDate) {
        if (!trip.date) return true;
        return new Date(trip.date) >= new Date();
      }

      return new Date(endDate) >= new Date();
    });
  });

  // Fetch trips for the current user
  async function fetchTrips() {
    if (!user.value) return

    loading.value = true
    error.value = null

    try {
      // Fetch trips
      const { data, error: err } = await supabase
        .from('trips')
        .select('*')
        .eq('user_id', user.value.id)
        .order('date', { ascending: true })

      if (err) throw err

      trips.value = data || []

      // Fetch end events for each trip
      if (trips.value.length > 0) {
        const tripIds = trips.value.map(trip => trip.id)

        const { data: eventData, error: eventErr } = await supabase
          .from('events')
          .select('*')
          .in('trip_id', tripIds)
          .eq('is_end', true)

        if (eventErr) throw eventErr

        // Create a map of trip ID to end event date
        const endDatesMap: Record<string, string> = {}

        eventData.forEach(event => {
          if (event.start_time) {
            endDatesMap[event.trip_id] = event.start_time
          }
        })

        tripEndDates.value = endDatesMap
      }
    } catch (err) {
      console.error('Error fetching trips:', err)
      error.value = err as Error
    } finally {
      loading.value = false
    }
  }

  // Create a new trip with start and end events
  async function createTrip(title: string) {
    if (!user.value) return null

    loading.value = true
    error.value = null

    try {
      // Start a transaction by using a single batch operation
      // Create trip first
      const newTrip = {
        user_id: user.value.id,
        title,
      }

      const { data: tripData, error: tripErr } = await supabase
        .from('trips')
        .insert(newTrip)
        .select()
        .single()

      if (tripErr) throw tripErr

      // Get current date for events
      const today = new Date()
      const tomorrow = addDays(today, 1)

      // Default time for end event only
      const endDate = new Date(tomorrow);
      endDate.setHours(15, 0, 0, 0); // 3:00 PM tomorrow

      // Create start event (without start_time)
      const startEvent = {
        trip_id: tripData.id,
        name: 'Trip Start',
        duration: 0,
        order_index: 0,
        is_start: true,
        is_end: false
      }

      // Create end event (with start_time)
      const endEvent = {
        trip_id: tripData.id,
        name: 'Trip End',
        duration: 0,
        order_index: 999,
        is_start: false,
        is_end: true,
        start_time: endDate.toISOString()
      }

      // Insert both events
      const { error: eventsErr } = await supabase
        .from('events')
        .insert([startEvent, endEvent])

      if (eventsErr) throw eventsErr

      // Add to local trips array
      if (tripData) {
        trips.value = [...trips.value, tripData]
        return tripData
      }

      return null
    } catch (err) {
      console.error('Error creating trip:', err)
      error.value = err as Error
      return null
    } finally {
      loading.value = false
    }
  }

  // Delete a trip
  async function deleteTrip(id: string) {
    loading.value = true
    error.value = null

    try {
      const { error: err } = await supabase
        .from('trips')
        .delete()
        .eq('id', id)

      if (err) throw err

      // Remove from local trips array
      trips.value = trips.value.filter(trip => trip.id !== id)
      return true
    } catch (err) {
      console.error('Error deleting trip:', err)
      error.value = err as Error
      return false
    } finally {
      loading.value = false
    }
  }

  return {
    trips,
    loading,
    error,
    pastTrips,
    upcomingTrips,
    tripEndDates,
    fetchTrips,
    createTrip,
    deleteTrip
  }
} 