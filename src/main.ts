import { createApp } from 'vue'
import './style.css'
import App from './App.vue'
import router from './router'
import i18n from './i18n'

// Initialize theme from localStorage
const theme = localStorage.getItem('theme') || 'light'
document.documentElement.setAttribute('data-theme', theme)

// Initialize language from localStorage
const savedLanguage = localStorage.getItem('language')
if (savedLanguage && (savedLanguage === 'en' || savedLanguage === 'fr')) {
  i18n.global.locale.value = savedLanguage
}

createApp(App)
  .use(router)
  .use(i18n)
  .mount('#app')
