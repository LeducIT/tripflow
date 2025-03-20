<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { ref, watch, onMounted } from 'vue'

const { locale, t } = useI18n()

// Explicitly track the current locale in a ref
const currentLanguage = ref(locale.value || 'en')

// Update the ref when the i18n locale changes
watch(() => locale.value, (newLocale) => {
  currentLanguage.value = newLocale
})

// Initialize on mount
onMounted(() => {
  currentLanguage.value = locale.value || 'en'
})

const toggleLanguage = () => {
  // Determine the new locale
  const newLocale = currentLanguage.value === 'en' ? 'fr' : 'en'

  // Update both the i18n instance and our local ref
  locale.value = newLocale
  currentLanguage.value = newLocale

  // Store in localStorage
  localStorage.setItem('language', newLocale)
}
</script>

<template>
  <div class="btn btn-ghost btn-circle flex items-center justify-center" @click="toggleLanguage"
    :title="currentLanguage === 'en' ? 'Changer en français' : 'Switch to English'">
    <span class="text-lg">
      <!-- Show French flag when in English mode -->
      <span v-if="currentLanguage === 'en'">🇫🇷</span>
      <!-- Show UK flag when in French mode -->
      <span v-else>🇬🇧</span>
    </span>
  </div>
</template>