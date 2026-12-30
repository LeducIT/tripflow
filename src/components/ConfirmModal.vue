<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import AppModal from './AppModal.vue'

defineProps<{
  title: string
  message: string
  busy?: boolean
  error?: string
}>()
const emit = defineEmits<{ confirm: [] }>()
const open = defineModel<boolean>({ required: true })

const { t } = useI18n()
</script>

<template>
  <AppModal v-model="open" :title="title" :busy="busy">
    <p class="-mt-2 text-muted">{{ message }}</p>
    <p v-if="error" class="mt-3 field-error" role="alert">{{ error }}</p>
    <div class="grid grid-cols-2 gap-3 mt-6">
      <button type="button" class="btn btn-secondary" :disabled="busy" @click="open = false">
        {{ t('common.cancel') }}
      </button>
      <button type="button" class="btn btn-danger" :disabled="busy" @click="emit('confirm')">
        <span v-if="busy" class="spinner" aria-hidden="true"></span>
        <template v-else>{{ t('common.delete') }}</template>
      </button>
    </div>
  </AppModal>
</template>
