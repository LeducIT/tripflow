import { ref, computed } from 'vue'

// Theme state
const theme = ref(localStorage.getItem('theme') || 'light')

// Theme state functions
export function useTheme() {
  // Update the HTML element's data-theme attribute
  const applyTheme = () => {
    document.documentElement.setAttribute('data-theme', theme.value)
    // Match the browser's own bars to the page background
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme.value === 'dark' ? '#111415' : '#f4f5f3')
    // An installed iOS app takes the colour of this element instead (see index.html), but reads it
    // again only when a fixed element is added or removed
    const topEdge = document.querySelector('.top-edge')
    topEdge?.replaceWith(topEdge.cloneNode())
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