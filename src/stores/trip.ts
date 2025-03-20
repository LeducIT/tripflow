import { ref, computed } from 'vue'
import supabase from '../supabase'
import type { Trip, TripUpdate } from '../types'
import { useAuth } from './auth'
import { useRouter } from 'vue-router'

// State
const trip = ref<Trip | null>(null)
const loading = ref(false)
const saving = ref(false)
const error = ref<Error | null>(null)
const saveStatus = ref<'saved' | 'saving' | 'error' | null>(null)

// Single trip store
export function useTrip() {
  const { user } = useAuth()
  const router = useRouter()

  // Auto-save debounce timer
  let saveTimer: ReturnType<typeof setTimeout> | null = null;

  // Fetch a trip by ID
  async function fetchTrip(id: string) {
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

      trip.value = data;
      return data;
    } catch (err) {
      console.error('Error fetching trip:', err);
      error.value = err as Error;
      return null;
    } finally {
      loading.value = false;
    }
  }

  // Update trip with auto-save
  async function updateTrip(updates: Partial<TripUpdate>) {
    if (!trip.value || !user.value) return false;

    // Ensure user owns this trip
    if (trip.value.user_id !== user.value.id) {
      error.value = new Error('Unauthorized access to trip');
      return false;
    }

    // Clear previous timer if it exists
    if (saveTimer) {
      clearTimeout(saveTimer);
    }

    // Apply updates to local state immediately for UI responsiveness
    trip.value = { ...trip.value, ...updates };

    // Show saving status
    saveStatus.value = 'saving';

    // Debounce save to avoid too many API calls
    saveTimer = setTimeout(async () => {
      saving.value = true;

      try {
        const { data, error: err } = await supabase
          .from('trips')
          .update(updates)
          .eq('id', trip.value!.id)
          .select()
          .single();

        if (err) throw err;

        // Update local state with server response
        trip.value = data;
        saveStatus.value = 'saved';

        // Reset save status after a delay
        setTimeout(() => {
          if (saveStatus.value === 'saved') {
            saveStatus.value = null;
          }
        }, 2000);

        return true;
      } catch (err) {
        console.error('Error updating trip:', err);
        error.value = err as Error;
        saveStatus.value = 'error';
        return false;
      } finally {
        saving.value = false;
      }
    }, 1000); // 1 second debounce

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

    loading.value = true;
    error.value = null;

    try {
      const { error: err } = await supabase
        .from('trips')
        .delete()
        .eq('id', trip.value.id);

      if (err) throw err;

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
    saving,
    error,
    saveStatus,
    fetchTrip,
    updateTrip,
    deleteTrip
  };
} 