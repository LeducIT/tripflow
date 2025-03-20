import { ref, computed } from 'vue'

// Theme state
const theme = ref(localStorage.getItem('theme') || 'light')

// Theme state functions
export function useTheme() {
  // Update the HTML element's data-theme attribute
  const applyTheme = () => {
    document.documentElement.setAttribute('data-theme', theme.value)
  }

  // Initialize theme on load
  applyTheme()

  // Toggle between light and dark
  const toggleTheme = () => {
    theme.value = theme.value === 'light' ? 'dark' : 'light'
    localStorage.setItem('theme', theme.value)
    applyTheme()
  }

  // Set a specific theme
  const setTheme = (newTheme: 'light' | 'dark') => {
    if (newTheme !== theme.value) {
      theme.value = newTheme
      localStorage.setItem('theme', theme.value)
      applyTheme()
    }
  }

  return {
    theme,
    toggleTheme,
    setTheme
  }
} 