<script setup lang="ts">
import { onMounted } from 'vue'
import AppLayout from './components/layout/AppLayout.vue'
import AppHeader from './components/layout/AppHeader.vue'
import { useAuth } from './stores/auth'

// Theme initialization is now handled by the AppHeader component
onMounted(() => {
  // Set initial theme from localStorage or default to light
  const theme = localStorage.getItem('theme') || 'light'
  document.documentElement.setAttribute('data-theme', theme)
  // Initialize auth on app mount
  auth.initializeAuth()
})

const auth = useAuth()
const { user, loading } = auth
</script>

<template>
  <div class="flex flex-col min-h-screen overflow-hidden">
    <!-- Fixed header at the top -->
    <div class="fixed top-0 left-0 right-0 z-50">
      <AppHeader />
    </div>
    
    <!-- Main content area with padding to account for the fixed header -->
    <div class="flex-1 overflow-auto pt-[60px]">
      <!-- Auth check wrapper -->
      <template v-if="!loading">
        <template v-if="user">
          <RouterView />
        </template>
        <template v-else>
          <router-view name="auth" />
        </template>
      </template>
      <template v-else>
        <div class="flex items-center justify-center min-h-screen">
          <div class="loading loading-spinner loading-lg"></div>
        </div>
      </template>
    </div>
  </div>
</template>

<style>
/* Global styles */
</style>
