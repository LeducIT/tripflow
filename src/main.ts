import { createApp } from 'vue'
import './style.css'
import App from './App.vue'
import router from './router'
import i18n from './i18n'
import './stores/install'

// Initialize language from localStorage
const savedLanguage = localStorage.getItem('language')
if (savedLanguage && (savedLanguage === 'en' || savedLanguage === 'fr')) {
  i18n.global.locale.value = savedLanguage
}

createApp(App)
  .use(router)
  .use(i18n)
  .mount('#app')

// It started, so index.html may retry again next time
sessionStorage.removeItem('tripflow-start-retry')
