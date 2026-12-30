<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { dropFailedEdits, hasFailedEdits, isSavingEdits, saveEdits } from '../stores/edits'

const emit = defineEmits<{ discarded: [] }>()

const { t } = useI18n()

const discard = () => {
  dropFailedEdits()
  emit('discarded')
}
</script>

<template>
  <!-- Under the header on every page, because a save can fail after its page was left -->
  <div v-if="hasFailedEdits" class="unsaved shell">
    <div class="notice" role="alert">
      <p class="font-medium">{{ t('notifications.unsaved') }}</p>
      <div class="flex flex-wrap gap-x-3 gap-y-2">
        <button type="button" class="btn btn-secondary" :disabled="isSavingEdits" @click="saveEdits">
          {{ t('common.retry') }}
        </button>
        <button type="button" class="btn btn-quiet-danger" :disabled="isSavingEdits" @click="discard">
          {{ t('common.discard') }}
        </button>
      </div>
    </div>
  </div>
</template>

<style>
/* Keeps focused controls clear of this notice as well as the header */
html:has(.unsaved) {
  --scroll-clear-top: calc(var(--header-height) + env(safe-area-inset-top) + 180px);
}
</style>

<style scoped>
.unsaved {
  position: sticky;
  z-index: 25;
  top: calc(var(--header-height) + env(safe-area-inset-top));
  padding-block: 12px;
  background: var(--page);
}
</style>
