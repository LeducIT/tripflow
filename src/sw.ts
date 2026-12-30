import { addPlugins, cleanupOutdatedCaches, matchPrecache, precacheAndRoute } from 'workbox-precaching'
import { registerRoute } from 'workbox-routing'

/*
 * What this worker answers:
 * - page loads: always from the network, and from the stored index.html only when that fails
 * - hashed build files (/assets/*): from the cache
 *
 * It answers nothing else. Requests to other origins (Supabase, Google sign-in, profile pictures)
 * match no route, so the browser handles them as if there were no service worker.
 */
declare const self: ServiceWorkerGlobalScope

// Take over at once, so that a new deploy does not wait for every tab to close
self.addEventListener('install', () => void self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

// The host answers unknown paths with index.html. If a file is missing, fail this install and keep
// the current worker, rather than storing a page under a script's URL.
addPlugins([
  {
    cacheWillUpdate: async ({ request, response }) => {
      const isPage = response.headers.get('content-type')?.includes('text/html') ?? false
      const wantsPage = new URL(request.url).pathname === '/index.html'
      return response.status === 200 && isPage === wantsPage ? response : null
    }
  }
])

// Page responses are not stored, so sign-in redirects never leave a URL with tokens in the cache.
// This route comes before the cached files, so that it also decides requests for /index.html.
registerRoute(
  ({ request, sameOrigin }) => sameOrigin && request.mode === 'navigate',
  async ({ request }) => {
    try {
      return await fetch(request)
    } catch {
      return (await matchPrecache('/index.html')) ?? Response.error()
    }
  }
)

// The build plugin lists the web app manifest as well. Leave that one to the network.
const files = self.__WB_MANIFEST.filter((entry) => typeof entry === 'string' || entry.url !== 'manifest.webmanifest')

cleanupOutdatedCaches()
precacheAndRoute(files, { cleanURLs: false, directoryIndex: '' })
