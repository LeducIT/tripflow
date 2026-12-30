const WAIT_MS = 5000

/**
 * Downloads this page's build files again, past the HTTP cache. The host answers a missing file
 * with index.html, and the browser can keep that under the file's URL for hours. Every reload
 * would then fail in the same way.
 */
export async function refreshFiles() {
  const files = performance
    .getEntriesByType('resource')
    .map(({ name }) => name)
    .filter((url) => url.startsWith(`${window.location.origin}/assets/`) && /\.(js|css)$/.test(url))

  await Promise.race([
    Promise.allSettled(
      [...new Set(files)].map(async (url) => (await fetch(url, { cache: 'reload' })).arrayBuffer())
    ),
    new Promise((resolve) => setTimeout(resolve, WAIT_MS))
  ])
}

/**
 * Opens a path of this app as a new page, or loads the current one again. Save the edits first.
 *
 * This page stays on screen until the new one answers, and an edit made by then would be lost. So it
 * takes no more input.
 */
export function openAsNewPage(path?: string) {
  const app = document.getElementById('app')!
  app.inert = true
  // Back can bring this page back as it was left
  window.addEventListener('pageshow', ({ persisted }) => {
    if (persisted) app.inert = false
  })

  const { pathname, search, hash } = window.location
  // Assigning the current URL only scrolls if it has a hash
  if (path === undefined || path === pathname + search + hash) window.location.reload()
  else window.location.assign(path)
}
