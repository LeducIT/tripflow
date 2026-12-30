<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AppIcon from '../components/AppIcon.vue'
import ConfirmModal from '../components/ConfirmModal.vue'
import EventFormModal from '../components/EventFormModal.vue'
import SaveStatus from '../components/SaveStatus.vue'
import StepList from '../components/StepList.vue'
import { useFormat } from '../composables/useFormat'
import { useDefaultEvents } from '../stores/defaultEvents'

const { t } = useI18n()
const { duration, eventCount } = useFormat()
const {
  sortedDefaultEvents,
  totalDuration,
  error,
  saveStatus,
  fetchDefaultEvents,
  createDefaultEvent,
  updateDefaultEvent,
  deleteDefaultEvent,
  reorderDefaultEvents
} = useDefaultEvents()

const state = ref<'loading' | 'ready' | 'failed'>('loading')

const load = async () => {
  state.value = 'loading'
  await fetchDefaultEvents()
  state.value = error.value ? 'failed' : 'ready'
}
onMounted(load)

const steps = computed(() => sortedDefaultEvents.value.map(({ id, name, duration }) => ({ id, title: name, duration })))

// Add and edit
const isFormOpen = ref(false)
const isFormBusy = ref(false)
const formError = ref('')
const editingId = ref<string | null>(null)
const editingEvent = computed(() => steps.value.find(({ id }) => id === editingId.value) ?? null)

const openForm = (id: string | null) => {
  editingId.value = id
  formError.value = ''
  isFormOpen.value = true
}

const submitForm = async (values: { title: string; duration: number }) => {
  if (editingId.value) {
    // Saved in the background. The status next to the heading reports the result.
    updateDefaultEvent(editingId.value, { name: values.title, duration: values.duration })
    isFormOpen.value = false
    return
  }

  isFormBusy.value = true
  const created = await createDefaultEvent({
    name: values.title,
    duration: values.duration,
    order_index: 0 // New events go to the top
  })
  isFormBusy.value = false

  if (created) isFormOpen.value = false
  else formError.value = t('errors.createEvent')
}

// Delete
const deletingId = ref<string | null>(null)
const isDeleteOpen = ref(false)
const isDeleting = ref(false)
const deleteError = ref('')

const askDelete = (id: string | null) => {
  isFormOpen.value = false
  deletingId.value = id
  deleteError.value = ''
  isDeleteOpen.value = true
}

const confirmDelete = async () => {
  if (!deletingId.value) return
  isDeleting.value = true
  if (await deleteDefaultEvent(deletingId.value)) isDeleteOpen.value = false
  else deleteError.value = t('errors.deleteEvent')
  isDeleting.value = false
}
</script>

<template>
  <div class="page">
    <div class="page-head">
      <h1>{{ t('settings.title') }}</h1>
      <div class="action-bar">
        <button type="button" class="btn btn-primary" @click="openForm(null)">
          <AppIcon name="plus" />
          {{ t('tripDetail.addEvent') }}
        </button>
      </div>
    </div>

    <div class="split">
      <div class="split-side">
        <h2>{{ t('settings.defaultEvents') }}</h2>
        <p class="mt-1 text-muted text-pretty">{{ t('settings.defaultEventsDescription') }}</p>
        <dl class="total" :class="{ invisible: state !== 'ready' }">
          <dt>{{ t('tripDetail.totalDuration') }}</dt>
          <dd class="text-[0.9375rem] text-muted">{{ eventCount(steps.length) }}</dd>
          <dd class="font-semibold">{{ duration(totalDuration) }}</dd>
        </dl>
      </div>

      <section>
        <div class="flex items-start justify-between gap-4 mb-3">
          <p class="text-[0.9375rem] text-muted">
            {{ state === 'ready' && !steps.length ? t('tripDetail.noEvents') : t('tripDetail.timelineHint') }}
          </p>
          <SaveStatus :status="saveStatus" />
        </div>

        <div v-if="state === 'loading'" class="h-[344px] skeleton !rounded-surface" role="status">
          <span class="sr-only">{{ t('common.loading') }}</span>
        </div>

        <div v-else-if="state === 'failed'" class="notice" role="alert">
          <p class="font-medium">{{ t('errors.fetchEvents') }}</p>
          <button type="button" class="btn btn-secondary" @click="load">{{ t('common.retry') }}</button>
        </div>

        <div v-else-if="steps.length" class="panel timeline">
          <StepList :steps="steps" @edit="openForm" @delete="askDelete" @reorder="reorderDefaultEvents" />
        </div>
      </section>
    </div>

    <EventFormModal v-model="isFormOpen" :event="editingEvent" :default-duration="60" :busy="isFormBusy"
      :error="formError" @submit="submitForm" @delete="askDelete(editingId)" />

    <ConfirmModal v-model="isDeleteOpen" :title="t('tripDetail.deleteEvent')"
      :message="t('tripDetail.deleteEventConfirm')" :busy="isDeleting" :error="deleteError" @confirm="confirmDelete" />
  </div>
</template>
