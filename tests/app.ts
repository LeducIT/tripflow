import { test as base, expect, type Page } from '@playwright/test'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join } from 'node:path'

export const DIST = join(process.cwd(), 'node_modules/.tmp/test-dist')
export const SUPABASE_URL = 'https://tripflow-test.invalid'
const SESSION_KEY = 'sb-tripflow-test-auth-token'

const TYPES: Record<string, string> = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json'
}

/** Serves the build the way the live host does. */
class Site {
  /** Files that this deploy does not have */
  missing: RegExp | null = null
  url = ''

  private server = createServer((request, response) => {
    const { pathname, search } = new URL(request.url!, 'http://localhost')
    if (pathname === '/index.html') return response.writeHead(308, { location: `/${search}` }).end()

    let file = join(DIST, pathname)
    if (this.missing?.test(pathname) || !existsSync(file) || statSync(file).isDirectory()) {
      file = join(DIST, 'index.html') // Also for a missing script
    }
    response.writeHead(200, {
      'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
      'cache-control': pathname.startsWith('/assets/') ? 'max-age=14400' : 'no-cache'
    })
    response.end(readFileSync(file))
  })

  async start() {
    await new Promise<void>((resolve) => this.server.listen(0, resolve))
    this.url = `http://localhost:${(this.server.address() as AddressInfo).port}`
  }
  stop() {
    this.server.closeAllConnections()
    this.server.close()
  }
}

const user = { id: 'user-1', aud: 'authenticated', email: 'demo@example.com', user_metadata: { full_name: 'Demo' } }
const trip = { id: 'trip-1', user_id: user.id, title: 'Long weekend in Lisbon', end_date: '2099-05-01T10:00:00Z' }

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
const now = () => Math.floor(Date.now() / 1000)
const accessToken = () => `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: user.id, exp: now() + 3600 })}.c2ln`
const session = (expiresIn = 3600) => ({
  access_token: accessToken(),
  refresh_token: 'refresh',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: now() + expiresIn,
  user
})

export const callbackHash = () =>
  `#access_token=${accessToken()}&expires_in=3600&refresh_token=refresh&token_type=bearer`

/** Signs in with an invented session. Call before the first page load. */
export async function signIn(page: Page, { expired = false } = {}) {
  await page.addInitScript(
    ([key, value]) => {
      if (sessionStorage.getItem('signed-in')) return // Not again after a reload or a sign-out
      sessionStorage.setItem('signed-in', '1')
      localStorage.setItem(key, value)
    },
    [SESSION_KEY, JSON.stringify(session(expired ? -60 : 3600))]
  )
}

type Answer = 'ok' | 'offline' | 'rejected'

/** Answers every Supabase request with invented data */
export async function mockSupabase(page: Page, { token = 'ok', user: userAnswer = 'ok' }: { token?: Answer; user?: Answer } = {}) {
  const answers = { token, user: userAnswer }
  const saved = { ...trip }
  await page.route(`${SUPABASE_URL}/**`, (route) => {
    const { pathname } = new URL(route.request().url())
    const isOne = route.request().headers().accept?.includes('pgrst.object')
    const reply = (status: number, json: unknown) =>
      route.fulfill({ status, json, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } })

    if (route.request().method() === 'OPTIONS') return reply(200, {})
    const answer = pathname.endsWith('/token') ? answers.token : pathname.endsWith('/user') ? answers.user : 'ok'
    if (answer === 'offline') return route.abort()
    if (answer === 'rejected') return reply(401, { error_code: 'bad_jwt', msg: 'Rejected' })
    if (pathname.endsWith('/token')) return reply(200, session())
    if (pathname.endsWith('/user')) return reply(200, user)
    if (pathname.endsWith('/trips')) {
      if (route.request().method() === 'PATCH') Object.assign(saved, route.request().postDataJSON())
      return reply(200, isOne ? saved : [saved])
    }
    return reply(200, [])
  })
  return Object.assign(answers, { trip: saved })
}

/**
 * Until `release` is called, a build file does not load, and everything that the app then downloads
 * again gets no answer. `held` lists those downloads.
 */
export async function breakFile(page: Page, file: RegExp) {
  let isReleased = false
  const held: string[] = []
  let release = () => {}
  const released = new Promise<void>((resolve) => {
    release = () => {
      isReleased = true
      resolve()
    }
  })
  await page.route('**/assets/**', async (route) => {
    const request = route.request()
    if (request.resourceType() === 'fetch') {
      held.push(request.url())
      await released
    } else if (!isReleased && file.test(request.url())) {
      return route.abort()
    }
    await route.continue().catch(() => {}) // The page may have given up on it, or be gone
  })
  return { held, release }
}

/** Records every moment at which the page shows nothing at all */
async function watchForEmptyPage(page: Page) {
  const empty: string[] = []
  await page.exposeFunction('reportEmpty', (url: string) => empty.push(url))
  await page.addInitScript(() => {
    const check = () => {
      const app = document.getElementById('app')
      // In the page is not enough: without its styles, a spinner has no size
      const isShown = (element: Element) => {
        const { width, height } = element.getBoundingClientRect()
        const { visibility, borderTopWidth } = getComputedStyle(element)
        if (visibility !== 'visible' || width < 10 || height < 10) return false
        return !element.matches('.spinner') || parseFloat(borderTopWidth) > 0
      }
      if (app && ![...app.querySelectorAll('h1, .page, .spinner, [role=alert]')].some(isShown)) {
        ;(window as any).reportEmpty(location.href)
      }
      requestAnimationFrame(check)
    }
    check() // Not on DOMContentLoaded, which waits for the main script
  })
  return empty
}

export const test = base.extend<{ site: Site; neverEmpty: void }>({
  site: async ({}, use) => {
    const site = new Site()
    await site.start()
    await use(site)
    site.stop()
  },
  baseURL: async ({ site }, use) => use(site.url),
  neverEmpty: [
    async ({ page }, use) => {
      const empty = await watchForEmptyPage(page)
      await use()
      expect(empty, 'the page was empty').toEqual([])
    },
    { auto: true }
  ]
})

export const pages = (page: Page) => ({
  login: page.getByRole('button', { name: 'Sign in with Google' }),
  trips: page.getByRole('heading', { name: 'My Trips' }),
  trip: page.getByRole('heading', { name: trip.title }),
  settings: page.getByRole('heading', { name: 'Settings', exact: true }),
  failed: page.getByRole('alert').filter({ hasText: /could not be loaded/ }),
  retry: page.getByRole('button', { name: 'Try again' }),
  menu: page.getByRole('button', { name: 'Account menu' })
})

export { expect }
