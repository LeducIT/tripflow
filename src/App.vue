<script setup lang="ts">
import { onMounted, ref, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import AppHeader from './components/layout/AppHeader.vue'
import UnsavedNotice from './components/UnsavedNotice.vue'
import { useAppUpdate } from './composables/useAppUpdate'
import { useAuth } from './stores/auth'
import { useTheme } from './stores/theme'

const { t, locale } = useI18n()
const { user, loading, initializeAuth } = useAuth()

// Applies the saved theme
useTheme()

useAppUpdate()

onMounted(initializeAuth)

// A new key opens the current view again, with the data on the server
const viewKey = ref(0)

// Keep the page language in step, for screen readers and hyphenation
watchEffect(() => {
  document.documentElement.lang = locale.value
})
</script>

<template>
  <AppHeader v-if="user" />
  <UnsavedNotice v-if="user" @discarded="viewKey++" />

  <div v-if="loading" class="grid place-items-center min-h-[80dvh]" role="status">
    <span class="text-2xl spinner text-muted" aria-hidden="true"></span>
    <span class="sr-only">{{ t('common.loading') }}</span>
  </div>
  <main v-else>
    <RouterView :key="viewKey" />
  </main>
</template>
