import { computed, ref, shallowRef } from 'vue'

/** Chromium only, so it is missing from TypeScript's DOM types */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const DISMISSED_KEY = 'install-hint-dismissed'

const isStandalone =
  window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

// iPadOS calls itself a Mac, but no Mac has a touch screen. Other iOS browsers and in-app browsers
// are left out, because their menus differ or cannot install at all.
const { userAgent, maxTouchPoints } = navigator
const isIos = /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)
const isIosSafari = isIos && /Version\/.+Safari\//.test(userAgent) && !/CriOS|FxiOS|EdgiOS|OPT\/|GSA\//.test(userAgent)

// Install state
const promptEvent = shallowRef<BeforeInstallPromptEvent | null>(null)
const isHidden = ref(isStandalone || localStorage.getItem(DISMISSED_KEY) === 'true')

// The browser may offer this before any view has loaded, so main.ts imports this file early
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  promptEvent.value = event as BeforeInstallPromptEvent
})
window.addEventListener('appinstalled', () => (isHidden.value = true))

export function useInstall() {
  // 'prompt' opens the browser's own dialog, 'ios' needs written steps
  const method = computed(() => {
    if (isHidden.value) return null
    if (promptEvent.value) return 'prompt'
    return isIosSafari ? 'ios' : null
  })

  const dismiss = () => {
    isHidden.value = true
    localStorage.setItem(DISMISSED_KEY, 'true')
  }

  const install = async () => {
    const event = promptEvent.value
    if (!event) return
    // Each event can open the dialog once
    promptEvent.value = null
    const { outcome } = await event.prompt()
    if (outcome === 'dismissed') dismiss()
  }

  return { method, install, dismiss }
}
