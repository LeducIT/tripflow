<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import ThemeToggle from './ThemeToggle.vue'
import LanguageToggle from './LanguageToggle.vue'
import { useAuth } from '../../stores/auth'
import { ref } from 'vue'

const { t } = useI18n()
const { signOut } = useAuth()
const isSigningOut = ref(false)

// Handle sign out with loading state
const handleSignOut = async () => {
  if (isSigningOut.value) return

  isSigningOut.value = true
  try {
    await signOut()
  } finally {
    isSigningOut.value = false
  }
}
</script>

<template>
  <div class="navbar bg-base-200 px-4 shadow-sm">
    <div class="flex-1">
      <router-link to="/trips" class="btn btn-ghost text-xl">{{ t('common.appName') }}</router-link>
    </div>
    <div class="flex-none flex items-center">
      <!-- Sign out button -->
      <button class="btn btn-ghost btn-sm px-4 hover:bg-base-300" @click="handleSignOut" :disabled="isSigningOut">
        <span class="flex items-center gap-2">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
              d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
          <span v-if="isSigningOut" class="loading loading-spinner loading-xs"></span>
          <span class="hidden md:inline">{{ t('auth.signOut') }}</span>
        </span>
      </button>

      <!-- Divider -->
      <div class="divider divider-horizontal mx-1 h-6"></div>

      <!-- Settings group with toggles -->
      <div class="flex items-center gap-1">
        <!-- Language toggle -->
        <LanguageToggle />

        <!-- Theme toggle -->
        <ThemeToggle />
      </div>
    </div>
  </div>
</template>