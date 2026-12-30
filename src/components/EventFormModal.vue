<script setup lang="ts">
import { ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import AppModal from './AppModal.vue'
import AppIcon from './AppIcon.vue'
import DurationInput from './DurationInput.vue'

// Add and edit form shared by trip events and default events. Passing `event` makes it an edit form.
const props = defineProps<{
  event?: { title: string; duration: number } | null
  defaultDuration: number
  busy?: boolean
  error?: string
}>()
const emit = defineEmits<{
  submit: [values: { title: string; duration: number }]
  delete: []
}>()
const open = defineModel<boolean>({ required: true })

const { t } = useI18n()
const id = useId()
const title = ref('')
const duration = ref(0)
const titleError = ref('')

watch(open, (isOpen) => {
  if (!isOpen) return
  title.value = props.event?.title ?? ''
  duration.value = props.event?.duration ?? props.defaultDuration
  titleError.value = ''
})

const submit = () => {
  if (!title.value.trim()) {
    titleError.value = t('validation.eventNameRequired')
    document.getElementById(id)?.focus()
    return
  }
  emit('submit', { title: title.value.trim(), duration: duration.value })
}
</script>

<template>
  <AppModal v-model="open" :title="event ? t('tripDetail.editEvent') : t('tripDetail.addEvent')" :busy="busy">
    <form class="grid gap-5" @submit.prevent="submit">
      <div class="field">
        <label class="field-label" :for="id">{{ t('tripDetail.eventName') }}</label>
        <input :id="id" v-model="title" class="input" type="text" autocomplete="off" autofocus
          :aria-invalid="!!titleError" :aria-describedby="`${id}-error`" @input="titleError = ''" />
        <p v-if="titleError" :id="`${id}-error`" class="field-error" role="alert">{{ titleError }}</p>
      </div>

      <DurationInput v-model="duration" />

      <p v-if="error" class="field-error" role="alert">{{ error }}</p>

      <div class="grid grid-cols-2 gap-3 mt-1">
        <button type="button" class="btn btn-secondary" :disabled="busy" @click="open = false">
          {{ t('common.cancel') }}
        </button>
        <button type="submit" class="btn btn-primary" :disabled="busy">
          <span v-if="busy" class="spinner" aria-hidden="true"></span>
          <template v-else>{{ event ? t('common.save') : t('common.add') }}</template>
        </button>
      </div>
    </form>
    <button v-if="event" type="button" class="w-full mt-3 -mb-1 btn btn-quiet-danger" :disabled="busy"
      @click="emit('delete')">
      <AppIcon name="delete" />
      {{ t('tripDetail.deleteEvent') }}
    </button>
  </AppModal>
</template>
