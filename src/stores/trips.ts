import { ref, computed } from 'vue'
import supabase from '../supabase'
import type { Trip } from '../types'
import { useAuth } from './auth'
import { dropEditsOf, trackWrite, withEdits } from './edits'
import { addDays } from 'date-fns'
import { useDefaultEvents } from './defaultEvents'
import { useRouter } from 'vue-router'

// State
const trips = ref<Trip[]>([])
const loading = ref(false)
const error = ref<Error | null>(null)

// Trips store
export function useTrips() {
  const { user } = useAuth()
  const { addDefaultEventsToTrip } = useDefaultEvents()
  const router = useRouter()

  // Computed values
  const pastTrips = computed(() => {
    return trips.value.filter(trip => {
      // Check against trip end_date
      if (!trip.end_date) return false;
      return new Date(trip.end_date) < new Date();
    });
  });

  const upcomingTrips = computed(() => {
    return trips.value.filter(trip => {
      // Check against trip end_date
      if (!trip.end_date) return true;
      return new Date(trip.end_date) >= new Date();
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
        .order('end_date', { ascending: false })

      if (err) throw err

      trips.value = (data || []).map(withEdits)
    } catch (err) {
      console.error('Error fetching trips:', err)
      error.value = err as Error
    } finally {
      loading.value = false
    }
  }

  // Create a new trip with an end_date and optional end_event_name
  async function createTrip(title: string, endDateIsoString?: string, endEventName?: string) {
    if (!user.value) return null

    loading.value = true
    error.value = null

    try {
      // Default time for trip end date if none provided
      let end_date = null
      if (endDateIsoString) {
        end_date = endDateIsoString
      } else {
        const tomorrow = new Date()
        tomorrow.setDate(tomorrow.getDate() + 1)
        end_date = tomorrow.toISOString()
      }

      const { data, error: supabaseError } = await supabase
        .from('trips')
        .insert([
          {
            title,
            user_id: user.value.id,
            end_date,
            end_event_name: endEventName
          }
        ])
        .select('*')
        .single()

      if (supabaseError) throw supabaseError

      if (data) {
        // Add the new trip to the trips array
        trips.value.unshift(data)

        // Add default events to the new trip
        await addDefaultEventsToTrip(data.id)

        return data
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
      dropEditsOf(id)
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
    fetchTrips,
    createTrip: trackWrite(createTrip),
    deleteTrip: trackWrite(deleteTrip)
  }
} 