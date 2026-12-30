import { useRouter, type RouteLocationNormalized } from 'vue-router'
import { failedPage, isLatest } from '../router'
import { saveEdits } from '../stores/edits'
import { openAsNewPage, refreshFiles } from '../utils/reload'

const RETRIED_KEY = 'tripflow-update-retry'
const QUIET_MS = 10_000

// Leaving the page loses an open form, a drag, and any edit that is not saved
const isEditing = () => !!document.querySelector('dialog[open], .is-dragging')

/**
 * Downloads the build files again, then calls `leave` to open `page` as a new page. Resolves to false
 * if this page has to stay: an edit is not saved, a form is open, or another page was asked for.
 */
export async function recoverPage(page: RouteLocationNormalized, leave: () => void) {
  await refreshFiles()
  // The app stays in use during that wait, so all of this comes after it, and nothing may wait
  // between the last check and leaving.
  if (!(await saveEdits()) || isEditing() || !isLatest(page)) return false
  leave()
  return true
}

/**
 * Registers the service worker and moves open pages to a new deploy. Call once, from App.vue.
 *
 * Page loads always come from the network, so a fresh start runs the newest version anyway. This is
 * for a page that stays open across a deploy, which is how an installed app usually comes back.
 */
export function useAppUpdate() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return

  const router = useRouter()

  let isOutdated = false
  let lastInput = -Infinity
  for (const type of ['pointerdown', 'keydown']) {
    window.addEventListener(type, () => (lastInput = Date.now()), { capture: true, passive: true })
  }

  const reloadIfIdle = async () => {
    const canReload = () => isOutdated && !isEditing() && Date.now() - lastInput >= QUIET_MS
    if (canReload() && (await saveEdits()) && canReload()) openAsNewPage()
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
  // Load that view as a new page instead, once per view so that this can never loop. After that,
  // App.vue shows that the page failed.
  let chunkError: unknown
  window.addEventListener('vite:preloadError', (event) => (chunkError = event.payload))
  router.onError(async (err, to) => {
    if (err !== chunkError || !isLatest(to) || sessionStorage.getItem(RETRIED_KEY) === to.fullPath) return

    failedPage.value = null
    const hasLeft = await recoverPage(to, () => {
      sessionStorage.setItem(RETRIED_KEY, to.fullPath)
      openAsNewPage(to.fullPath)
    })
    if (!hasLeft && isLatest(to)) failedPage.value = to
  })
  router.afterEach((_to, _from, failure) => {
    if (!failure) sessionStorage.removeItem(RETRIED_KEY)
  })
}
