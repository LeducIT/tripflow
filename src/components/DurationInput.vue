<script setup lang="ts">
import { ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'

// Hours and minutes as plain numbers. A time picker would show a duration as a time of day ("1:00 AM").
const total = defineModel<number>({ required: true })

const { t } = useI18n()
const id = useId()
const hours = ref<number | ''>(0)
const minutes = ref<number | ''>(0)

const sum = () => (hours.value || 0) * 60 + (minutes.value || 0)

watch(
  total,
  (value) => {
    if (value === sum()) return
    hours.value = Math.floor(value / 60)
    minutes.value = value % 60
  },
  { immediate: true }
)

const update = () => {
  total.value = sum()
}
const selectAll = (event: FocusEvent) => (event.target as HTMLInputElement).select()
</script>

<template>
  <fieldset class="min-w-0">
    <legend class="mb-1.5 field-label">{{ t('tripDetail.eventDuration') }}</legend>
    <div class="grid grid-cols-2 gap-3">
      <div class="relative">
        <input :id="`${id}-h`" v-model.number="hours" class="input" type="number" inputmode="numeric" min="0" max="99"
          step="1" @input="update" @focus="selectAll" />
        <label :for="`${id}-h`" class="unit">{{ t('tripDetail.hours') }}</label>
      </div>
      <div class="relative">
        <input :id="`${id}-m`" v-model.number="minutes" class="input" type="number" inputmode="numeric" min="0" max="59"
          step="1" @input="update" @focus="selectAll" />
        <label :for="`${id}-m`" class="unit">{{ t('tripDetail.minutes') }}</label>
      </div>
    </div>
  </fieldset>
</template>

<style scoped>
.unit {
  position: absolute;
  inset: 0 14px 0 auto;
  display: flex;
  align-items: center;
  color: var(--muted);
  font-size: 0.9375rem;
  pointer-events: none;
}

.input {
  padding-right: 84px;
  -moz-appearance: textfield;
  appearance: textfield;
}

.input::-webkit-inner-spin-button {
  -webkit-appearance: none;
}
</style>
