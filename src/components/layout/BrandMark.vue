<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<template>
  <span class="inline-flex items-center gap-2.5 text-[1.1875rem] font-semibold">
    <svg width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="var(--signal)" />
      <path d="M19 16H7m5.5-5.5L7 16l5.5 5.5M24.5 8v16" stroke="var(--on-signal)" stroke-width="3"
        stroke-linecap="round" stroke-linejoin="round" />
    </svg>
    {{ t('common.appName') }}
  </span>
</template>
