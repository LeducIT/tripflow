import { ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'

// Language state functions
export function useLanguage() {
  const { locale } = useI18n()

  // Toggle between languages
  const toggleLanguage = () => {
    const newLocale = locale.value === 'en' ? 'fr' : 'en'
    locale.value = newLocale
    localStorage.setItem('language', newLocale)
  }

  // Set a specific language
  const setLanguage = (newLocale: 'en' | 'fr') => {
    if (newLocale !== locale.value) {
      locale.value = newLocale
      localStorage.setItem('language', newLocale)
    }
  }

  return {
    locale,
    toggleLanguage,
    setLanguage
  }
} 