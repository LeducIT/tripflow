<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useLanguage } from '../../stores/language'

const { t } = useI18n()
const { locale, toggleLanguage } = useLanguage()

// Computed title for tooltip
const getTitle = () => {
  return locale.value === 'en' ? 'Changer en français' : 'Switch to English'
}
</script>

<template>
  <div class="btn btn-ghost btn-circle flex items-center justify-center" @click="toggleLanguage"
    :title="getTitle()">
    <span class="text-lg">
      <!-- Show French flag when in English mode -->
      <span v-if="locale === 'en'">🇫🇷</span>
      <!-- Show UK flag when in French mode -->
      <span v-else>🇬🇧</span>
    </span>
  </div>
</template>