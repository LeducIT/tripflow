<script setup lang="ts">
import { computed } from 'vue'
import { useLanguage } from '../../stores/language'

const { locale, toggleLanguage } = useLanguage()

// Written in the language it switches to
const target = computed(() =>
  locale.value === 'en' ? { code: 'fr', label: 'Changer en français' } : { code: 'en', label: 'Switch to English' }
)
</script>

<template>
  <button type="button" class="text-[0.9375rem] font-semibold uppercase icon-btn" :lang="target.code"
    :aria-label="target.label" :title="target.label" @click="toggleLanguage">
    {{ target.code }}
  </button>
</template>
