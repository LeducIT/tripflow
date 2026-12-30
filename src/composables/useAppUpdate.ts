import { useRouter } from 'vue-router'
import { useDefaultEvents } from '../stores/defaultEvents'
import { useEvents } from '../stores/events'
import { useTrip } from '../stores/trip'

const RETRIED_KEY = 'tripflow-update-retry'
const QUIET_MS = 10_000

/**
 * Registers the service worker and moves open pages to a new deploy. Call once, from App.vue.
 *
 * Page loads always come from the network, so a fresh start runs the newest version anyway. This is
 * for a page that stays open across a deploy, which is how an installed app usually comes back.
 */
export function useAppUpdate() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return

  const router = useRouter()
  const stores = [useTrip(), useEvents(), useDefaultEvents()]

  let isOutdated = false
  let lastInput = -Infinity
  for (const type of ['pointerdown', 'keydown']) {
    window.addEventListener(type, () => (lastInput = Date.now()), { capture: true, passive: true })
  }

  // Reloading is safe when it cannot lose a form or a save, or happen under someone's finger
  const reloadIfIdle = () => {
    const isSaving = stores.some(({ saving, saveStatus }) => saving.value || saveStatus.value === 'saving')
    const isBusy = isSaving || !!document.querySelector('dialog[open]') || Date.now() - lastInput < QUIET_MS
    if (isOutdated && !isBusy) window.location.reload()
  }

  // A new worker drops the files of older versions. If this page's own script is gone from the
  // cache, then the page is older than the worker.
  navigator.serviceWorker.addEventListener('controllerchange', async () => {
    const worker = navigator.serviceWorker.controller
    if (!worker) return
    if (worker.state === 'activating') {
      await new Promise((resolve) => worker.addEventListener('statechange', resolve, { once: true }))
    }
    isOutdated = !(await caches.match(import.meta.url, { ignoreVary: true }))
    reloadIfIdle()
  })

  // `updateViaCache: 'none'` keeps the HTTP cache out of update checks
  const checkForUpdate = () =>
    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then((registration) => registration.update())
      .catch((err) => console.warn('Could not check for an update:', err)) // Offline, most likely

  checkForUpdate()
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return
    reloadIfIdle()
    checkForUpdate()
  })

  // An outdated page that opens a view it has not loaded yet asks for a file that no longer exists.
  // Load that view as a new page instead, once per view so that this can never loop.
  let chunkError: unknown
  window.addEventListener('vite:preloadError', (event) => (chunkError = event.payload))
  router.onError((err, to) => {
    if (err !== chunkError || sessionStorage.getItem(RETRIED_KEY) === to.fullPath) return
    sessionStorage.setItem(RETRIED_KEY, to.fullPath)
    window.location.assign(to.fullPath)
  })
  router.afterEach((_to, _from, failure) => {
    if (!failure) sessionStorage.removeItem(RETRIED_KEY)
  })
}
