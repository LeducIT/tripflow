<script setup lang="ts">
import AppHeader from './AppHeader.vue'
import { useAuth } from '../../stores/auth'
import { onMounted } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()
const { initializeAuth } = useAuth()

// Initialize authentication when app is mounted
onMounted(async () => {
  await initializeAuth()
})
</script>

<template>
  <div class="min-h-screen bg-base-100 flex flex-col">
    <AppHeader v-if="route.meta.requiresAuth !== false" />

    <div class="flex-grow">
      <slot></slot>
    </div>
  </div>
</template>