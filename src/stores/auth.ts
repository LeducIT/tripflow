import { ref, computed } from 'vue'
import supabase from '../supabase'
import type { User } from '@supabase/supabase-js'
import { useRouter } from 'vue-router'
import router from '../router'
import { dropAllEdits, saveEdits } from './edits'

// User state
const user = ref<User | null>(null)
const loading = ref(false)
const error = ref<Error | null>(null)

// Auth state functions
export function useAuth() {
  const router = useRouter()
  const isAuthenticated = computed(() => !!user.value)

  // Set initial user from session
  async function initializeAuth() {
    loading.value = true
    try {
      const { data: { session } } = await supabase.auth.getSession()
      user.value = session?.user || null

      // If user is authenticated and on login page, redirect to trips
      if (user.value && window.location.pathname === '/login') {
        router.push('/trips')
      }
    } catch (err) {
      error.value = err as Error
      console.error('Error initializing auth:', err)
    } finally {
      loading.value = false
    }
  }

  // Google sign in
  async function signInWithGoogle() {
    loading.value = true
    error.value = null
    try {
      const { error: signInError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/trips`
        }
      })

      if (signInError) {
        throw signInError
      }
    } catch (err) {
      error.value = err as Error
      console.error('Error signing in with Google:', err)
    } finally {
      loading.value = false
    }
  }

  // Sign out
  async function signOut() {
    // Edits cannot be saved once signed out. If one fails, stay, so that it can be retried or discarded.
    if (!(await saveEdits())) return

    loading.value = true
    error.value = null
    try {
      const { error: signOutError } = await supabase.auth.signOut()

      if (signOutError) {
        throw signOutError
      }

      user.value = null

      // Navigate to login page after sign out
      router.push('/login')
    } catch (err) {
      error.value = err as Error
      console.error('Error signing out:', err)
    } finally {
      loading.value = false
    }
  }

  return {
    user,
    loading,
    error,
    isAuthenticated,
    initializeAuth,
    signInWithGoogle,
    signOut
  }
}

// Listen for auth changes
supabase.auth.onAuthStateChange((event, session) => {
  user.value = session?.user || null

  // Handle auth events for redirecting
  if (event === 'SIGNED_IN' && window.location.pathname === '/login') {
    router.push('/trips')
  } else if (event === 'SIGNED_OUT') {
    dropAllEdits()
    router.push('/login')
  }
}) 