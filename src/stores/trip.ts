import { ref, computed } from 'vue'
import supabase from '../supabase'
import type { Trip, TripUpdate } from '../types'
import { useAuth } from './auth'
import { dropEditsOf, queueEdit, trackWrite, withEdits } from './edits'
import { useRouter } from 'vue-router'

// State
const trip = ref<Trip | null>(null)
const loading = ref(false)
const error = ref<Error | null>(null)
const lastLoadedTripId = ref<string | null>(null)

// Single trip store
export function useTrip() {
  const { user } = useAuth()
  const router = useRouter()

  // Check if a trip is currently loaded with the specified ID
  const isTripLoaded = computed(() => {
    return trip.value !== null && lastLoadedTripId.value !== null;
  });

  // Track if we need to reload for the current trip ID
  const shouldReloadTrip = (id: string) => {
    return !isTripLoaded.value || lastLoadedTripId.value !== id;
  };

  // Clear trip data
  function clearTrip() {
    trip.value = null;
    error.value = null;
    lastLoadedTripId.value = null;
  }

  // Fetch a trip by ID
  async function fetchTrip(id: string) {
    // If we already have this trip loaded, don't reload it
    if (!shouldReloadTrip(id) && trip.value) {
      return trip.value;
    }

    if (!user.value) return null;

    loading.value = true;
    error.value = null;

    try {
      const { data, error: err } = await supabase
        .from('trips')
        .select('*')
        .eq('id', id)
        .single();

      if (err) throw err;

      // Verify user owns this trip
      if (data?.user_id !== user.value.id) {
        throw new Error('Unauthorized access to trip');
      }

      trip.value = withEdits(data);
      lastLoadedTripId.value = id;
      return trip.value;
    } catch (err) {
      console.error('Error fetching trip:', err);
      error.value = err as Error;
      return null;
    } finally {
      loading.value = false;
    }
  }

  // Update a trip with auto-save
  async function updateTrip(tripId: string, updates: TripUpdate) {
    if (!user.value || !trip.value) return false;

    // Ensure user owns this trip
    if (trip.value.user_id !== user.value.id) {
      error.value = new Error('Unauthorized access to trip');
      return false;
    }

    // Apply updates to local state immediately
    trip.value = {
      ...trip.value,
      ...updates
    };

    queueEdit({ table: 'trips', id: tripId, changes: updates });

    return true;
  }

  // Delete a trip
  async function deleteTrip() {
    if (!trip.value || !user.value) return false;

    // Ensure user owns this trip
    if (trip.value.user_id !== user.value.id) {
      error.value = new Error('Unauthorized access to trip');
      return false;
    }

    const { id } = trip.value;
    loading.value = true;
    error.value = null;

    try {
      const { error: err } = await supabase
        .from('trips')
        .delete()
        .eq('id', id);

      if (err) throw err;

      dropEditsOf(id);

      // Navigate back to trips list
      router.push('/trips');
      return true;
    } catch (err) {
      console.error('Error deleting trip:', err);
      error.value = err as Error;
      return false;
    } finally {
      loading.value = false;
    }
  }

  return {
    trip,
    loading,
    error,
    isTripLoaded,
    lastLoadedTripId,
    fetchTrip,
    updateTrip,
    deleteTrip: trackWrite(deleteTrip),
    clearTrip,
    shouldReloadTrip
  };
} 