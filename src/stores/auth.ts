import { ref, computed } from 'vue'
import { isAuthRetryableFetchError, type User } from '@supabase/supabase-js'
import supabase from '../supabase'
import { dropAllEdits, saveEdits } from './edits'

const SESSION_TIMEOUT_MS = 15_000

// User state
const user = ref<User | null>(null)
const loading = ref(false)
const error = ref<Error | null>(null)

/**
 * Resolves to the signed-in user, or null. An expired session is refreshed first. Throws if that
 * gets no answer, because the user may well still be signed in.
 */
export async function loadUser() {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error('No answer about the session')), SESSION_TIMEOUT_MS)
  })
  try {
    const { data, error: sessionError } = await Promise.race([supabase.auth.getSession(), timeout])
    if (isAuthRetryableFetchError(sessionError)) throw sessionError

    user.value = data.session?.user ?? null
    return user.value
  } finally {
    clearTimeout(timer)
  }
}

// Auth state functions
export function useAuth() {
  const isAuthenticated = computed(() => !!user.value)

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

  // Sign out. The router opens the login page once Supabase reports it.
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
    signInWithGoogle,
    signOut
  }
}

// Supabase reads the sign-in callback URL when it starts. If that failed, the login page says so.
supabase.auth.initialize().then(({ error: callbackError }) => {
  if (callbackError) error.value = callbackError
})

// Listen for auth changes
supabase.auth.onAuthStateChange((event, session) => {
  user.value = session?.user || null
  if (event === 'SIGNED_OUT') dropAllEdits()
})
