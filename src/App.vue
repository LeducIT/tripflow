<script setup lang="ts">
import { computed, ref, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import AppHeader from './components/layout/AppHeader.vue'
import UnsavedNotice from './components/UnsavedNotice.vue'
import { useAppUpdate } from './composables/useAppUpdate'
import { failedPage } from './router'
import { useAuth } from './stores/auth'
import { saveEdits } from './stores/edits'
import { useTheme } from './stores/theme'
import { openAsNewPage, refreshFiles } from './utils/reload'

const { t, locale } = useI18n()
const route = useRoute()
const { user, loading } = useAuth()

// Applies the saved theme
useTheme()

useAppUpdate()

// Until the first page has opened, RouterView renders nothing
const hasPage = computed(() => route.matched.length > 0)

const isRetrying = ref(false)
const retry = async () => {
  const page = failedPage.value
  if (!page) return

  isRetrying.value = true
  if (await saveEdits()) {
    await refreshFiles()
    // Before the first page, the URL is still the one that was asked for, with any sign-in tokens
    if (hasPage.value) openAsNewPage(page.fullPath)
    else window.location.reload()
  }
  isRetrying.value = false
}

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

  <div v-if="failedPage" class="load-failed shell">
    <div class="notice" role="alert">
      <p class="font-medium">{{ t('errors.loadPage') }}</p>
      <button type="button" class="btn btn-secondary" :disabled="isRetrying" @click="retry">
        {{ t('common.retry') }}
      </button>
    </div>
  </div>

  <div v-if="loading || (!hasPage && !failedPage)" class="grid place-items-center min-h-[80dvh]" role="status">
    <span class="text-2xl spinner text-muted" aria-hidden="true"></span>
    <span class="sr-only">{{ t('common.loading') }}</span>
  </div>
  <main v-else>
    <RouterView :key="viewKey" />
  </main>
</template>

<style scoped>
.load-failed {
  padding-top: 20px;
}

/* Without the header above it */
.load-failed:first-child {
  padding-top: calc(20px + env(safe-area-inset-top));
}
</style>
