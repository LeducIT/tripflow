import { ref, computed } from 'vue'
import supabase from '../supabase'
import type { Trip } from '../types'
import { useAuth } from './auth'
import { addDays } from 'date-fns'

// State
const trips = ref<Trip[]>([])
const loading = ref(false)
const error = ref<Error | null>(null)

// Trips store
export function useTrips() {
  const { user } = useAuth()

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

      trips.value = data || []
    } catch (err) {
      console.error('Error fetching trips:', err)
      error.value = err as Error
    } finally {
      loading.value = false
    }
  }

  // Create a new trip with an end_date
  async function createTrip(title: string) {
    if (!user.value) return null

    loading.value = true
    error.value = null

    try {
      // Default time for trip end date
      const tomorrow = new Date()
      tomorrow.setDate(tomorrow.getDate() + 1)
      const endDate = new Date(tomorrow)
      endDate.setHours(15, 0, 0, 0) // 3:00 PM tomorrow

      // Create trip with end_date
      const newTrip = {
        user_id: user.value.id,
        title,
        end_date: endDate.toISOString()
      }

      const { data: tripData, error: tripErr } = await supabase
        .from('trips')
        .insert(newTrip)
        .select()
        .single()

      if (tripErr) throw tripErr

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
    fetchTrips,
    createTrip,
    deleteTrip
  }
} 