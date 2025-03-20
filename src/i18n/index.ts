import { createI18n } from 'vue-i18n'
import en from './locales/en.json'
import fr from './locales/fr.json'

// Load saved language preference or use browser language
const getBrowserLanguage = () => {
  const browserLang = navigator.language.split('-')[0]
  return browserLang === 'fr' ? 'fr' : 'en' // Default to English if not French
}

// Get saved language from localStorage
const savedLanguage = localStorage.getItem('language')

// Determine initial locale
const defaultLocale = savedLanguage || getBrowserLanguage()

// Create i18n instance
const i18n = createI18n({
  legacy: false, // Use Composition API
  locale: defaultLocale,
  fallbackLocale: 'en',
  messages: {
    en,
    fr
  }
})

// Export instance
export default i18n 