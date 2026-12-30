<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import AppIcon from './AppIcon.vue'

defineProps<{ status: 'saving' | 'saved' | 'error' | null }>()

const { t } = useI18n()
</script>

<template>
  <!-- Always rendered, so that screen readers announce changes and nothing moves when it fills in -->
  <span class="inline-flex items-center gap-1.5 h-6 text-[0.9375rem] font-medium shrink-0" role="status"
    :class="status === 'error' ? 'text-danger' : status === 'saved' ? 'text-success' : 'text-muted'">
    <template v-if="status === 'saving'">
      <span class="spinner" aria-hidden="true"></span>{{ t('notifications.saving') }}
    </template>
    <template v-else-if="status === 'saved'">
      <AppIcon name="check" />{{ t('notifications.saved') }}
    </template>
    <template v-else-if="status === 'error'">
      <AppIcon name="alert" />{{ t('notifications.saveError') }}
    </template>
  </span>
</template>
