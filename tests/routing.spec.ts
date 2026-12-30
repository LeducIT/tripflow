import type { Page } from '@playwright/test'
import { breakFile, callbackHash, expect, mockSupabase, pages, signIn, test } from './app'

// Service workers have their own tests below. Playwright cannot intercept requests around them.
test.use({ serviceWorkers: 'block' })

const path = (url: string) => url.replace(/^https?:\/\/[^/]+/, '')

test.describe('signed in', () => {
  test.beforeEach(async ({ page }) => {
    await mockSupabase(page)
    await signIn(page)
  })

  for (const [from, view, to = from] of [
    ['/', 'trips', '/trips'],
    ['/index.html', 'trips', '/trips'],
    ['/?utm=1#top', 'trips', '/trips?utm=1#top'],
    ['/login', 'trips', '/trips'],
    ['/login/', 'trips', '/trips'],
    ['/LOGIN', 'trips', '/trips'],
    ['/trips', 'trips'],
    ['/trips/', 'trips'],
    ['/trip/trip-1', 'trip'],
    ['/trip/trip-1/', 'trip'],
    ['/trip/', 'trips', '/trips'],
    ['/settings', 'settings'],
    ['/unknown/page', 'trips', '/trips']
  ] as const) {
    test(`${from} opens ${view}`, async ({ page }) => {
      await page.goto(from)
      await expect(pages(page)[view]).toBeVisible()
      expect(path(page.url())).toBe(to)

      await page.reload()
      await expect(pages(page)[view]).toBeVisible()
      expect(path(page.url())).toBe(to)
    })
  }

  test('back and forward', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: /Lisbon/ }).click()
    await expect(pages(page).trip).toBeVisible()
    await page.goBack()
    await expect(pages(page).trips).toBeVisible()
    await page.goForward()
    await expect(pages(page).trip).toBeVisible()
  })

  test('signing out opens the login page, and Back does not reopen a page', async ({ page }) => {
    await page.goto('/')
    await pages(page).menu.click()
    await page.getByRole('link', { name: 'Settings' }).click()
    await expect(pages(page).settings).toBeVisible()
    await pages(page).menu.click()
    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(pages(page).login).toBeVisible()
    expect(path(page.url())).toBe('/login')

    await page.goBack()
    await expect(pages(page).login).toBeVisible()
    await expect.poll(() => path(page.url())).toBe('/login')
    await expect(pages(page).menu).toHaveCount(0)
  })
})

test.describe('signed out', () => {
  test.beforeEach(({ page }) => mockSupabase(page).then(() => {}))

  for (const from of ['/', '/index.html', '/?utm=1#top', '/login', '/trips', '/trips/', '/trip/trip-1', '/settings', '/unknown']) {
    test(`${from} opens the login page`, async ({ page }) => {
      await page.goto(from)
      await expect(pages(page).login).toBeVisible()
      expect(path(page.url())).toBe('/login')
      await expect(page.getByRole('alert')).toHaveCount(0)
    })
  }
})

test.describe('sign-in callback', () => {
  for (const from of ['/trips', '/']) {
    test(`tokens on ${from} sign in and leave the URL`, async ({ page }) => {
      const answers = await mockSupabase(page)
      await page.goto(from + callbackHash())
      await expect(pages(page).trips).toBeVisible()
      expect(path(page.url())).toBe('/trips')

      // Read again, the token would now be refused, and that signs the user out
      answers.user = 'rejected'
      await page.reload()
      await expect(pages(page).trips).toBeVisible()
    })
  }

  test('a refused token opens the login page with a message', async ({ page }) => {
    await mockSupabase(page, { user: 'rejected' })
    await page.goto(`/trips${callbackHash()}`)
    await expect(pages(page).login).toBeVisible()
    await expect(page.getByRole('alert')).toHaveText('Sign-in failed. Please try again.')
    expect(path(page.url())).toBe('/login')
  })

  for (const from of ['/trips', '/', '/login']) {
    test(`an error on ${from} opens the login page with a message`, async ({ page }) => {
      await mockSupabase(page)
      const error = 'error=access_denied&error_description=Denied'
      await page.goto(`${from}?${error}#${error}`)
      await expect(pages(page).login).toBeVisible()
      await expect(page.getByRole('alert')).toHaveText('Sign-in failed. Please try again.')
      await expect.poll(() => path(page.url())).toBe('/login')
    })
  }

  test('a leftover ?code= is removed', async ({ page }) => {
    await mockSupabase(page)
    await signIn(page)
    await page.goto('/?code=abc')
    await expect(pages(page).trips).toBeVisible()
    expect(path(page.url())).toBe('/trips')
  })
})

test.describe('expired session', () => {
  test('is refreshed', async ({ page }) => {
    await mockSupabase(page)
    await signIn(page, { expired: true })
    await page.goto('/')
    await expect(pages(page).trips).toBeVisible()
  })

  test('opens the login page if the refresh is refused', async ({ page }) => {
    await mockSupabase(page, { token: 'rejected' })
    await signIn(page, { expired: true })
    await page.goto('/')
    await expect(pages(page).login).toBeVisible()
    expect(path(page.url())).toBe('/login')
  })

  test('offers to try again if there is no connection', async ({ page }) => {
    await page.clock.install()
    const answers = await mockSupabase(page, { token: 'offline' })
    await signIn(page, { expired: true })
    await page.goto('/')
    await expect(page.getByRole('status')).toBeVisible()
    await page.clock.runFor(16_000)
    await expect(pages(page).failed).toBeVisible()

    answers.token = 'ok'
    await pages(page).retry.click()
    await expect(pages(page).trips).toBeVisible()
    expect(path(page.url())).toBe('/trips')
  })

  test('continues by itself if the connection comes back', async ({ page }) => {
    await page.clock.install()
    const answers = await mockSupabase(page, { token: 'offline' })
    await signIn(page, { expired: true })
    await page.goto('/')
    await expect(page.getByRole('status')).toBeVisible()
    await page.clock.runFor(16_000)
    await expect(pages(page).failed).toBeVisible()

    answers.token = 'ok'
    await page.clock.runFor(60_000) // Supabase tries again every 30 seconds
    await expect(pages(page).trips).toBeVisible()
    await expect(pages(page).failed).toHaveCount(0)
  })

  test('keeps the open page if there is no connection', async ({ page }) => {
    await page.clock.install()
    await mockSupabase(page, { token: 'offline' })
    await signIn(page)
    await page.goto('/')
    await expect(pages(page).trips).toBeVisible()

    await page.clock.setSystemTime(Date.now() + 2 * 3600_000)
    await pages(page).menu.click()
    await page.getByRole('link', { name: 'Settings' }).click()
    await page.clock.runFor(16_000)
    await expect(pages(page).failed).toBeVisible()
    await expect(pages(page).trips).toBeVisible()
  })
})

// These do not intercept requests, because that turns the browser's HTTP cache off
test.describe('missing build file', () => {
  for (const [name, file] of [
    ['view', /LoginView.*\.js/],
    ['main script', /\/index-.*\.js/]
  ] as const) {
    test(`${name}: says so, and recovers`, async ({ page, site }) => {
      site.missing = file
      await page.goto('/')
      await expect(pages(page).failed).toBeVisible()
      await page.reload()
      await expect(pages(page).failed).toBeVisible()

      // The browser still has the wrong answer in its cache
      site.missing = null
      await pages(page).retry.click()
      await expect(pages(page).login).toBeVisible()
    })
  }
})

// The app stays in use while the files are downloaded again
test.describe('recovery', () => {
  const rename = async (page: Page, title: string) => {
    await page.getByRole('button', { name: 'Rename trip' }).click()
    await page.getByLabel('Trip title').fill(title)
    await page.getByRole('button', { name: 'Save' }).click()
  }
  const openSettings = async (page: Page) => {
    await pages(page).menu.click()
    await page.getByRole('link', { name: 'Settings' }).click()
  }

  test('keeps a rename that is saved during the wait', async ({ page }) => {
    const { trip } = await mockSupabase(page)
    await signIn(page)
    const files = await breakFile(page, /SettingsView.*\.js/)
    await page.goto('/trip/trip-1')
    await expect(pages(page).trip).toBeVisible()
    await openSettings(page)
    await expect.poll(() => files.held.length).toBeGreaterThan(0)

    await rename(page, 'Renamed')
    files.release()
    await expect(pages(page).settings).toBeVisible()
    expect(trip.title).toBe('Renamed')
  })

  test('keeps a rename that is saved while Try again waits', async ({ page }) => {
    const { trip } = await mockSupabase(page)
    await signIn(page)
    const files = await breakFile(page, /SettingsView.*\.js/)
    await page.goto('/trip/trip-1')
    await expect(pages(page).trip).toBeVisible()
    await page.evaluate(() => sessionStorage.setItem('tripflow-update-retry', '/settings'))
    await openSettings(page)
    await pages(page).retry.click()
    await expect.poll(() => files.held.length).toBeGreaterThan(0)

    await rename(page, 'Renamed')
    files.release()
    await expect(pages(page).settings).toBeVisible()
    expect(trip.title).toBe('Renamed')
  })

  test('stays if a rename cannot be saved', async ({ page }) => {
    await mockSupabase(page)
    await signIn(page)
    await page.route('**/rest/v1/trips*', (route) => (route.request().method() === 'PATCH' ? route.abort() : route.fallback()))
    const files = await breakFile(page, /SettingsView.*\.js/)
    await page.goto('/trip/trip-1')
    await expect(pages(page).trip).toBeVisible()
    await openSettings(page)
    await expect.poll(() => files.held.length).toBeGreaterThan(0)

    await rename(page, 'Renamed')
    files.release()
    await expect(pages(page).failed).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Renamed' })).toBeVisible()
    expect(path(page.url())).toBe('/trip/trip-1')
  })

  test('stays if a form was opened during the wait', async ({ page }) => {
    await mockSupabase(page)
    await signIn(page)
    const files = await breakFile(page, /SettingsView.*\.js/)
    await page.goto('/trip/trip-1')
    await expect(pages(page).trip).toBeVisible()
    await openSettings(page)
    await expect.poll(() => files.held.length).toBeGreaterThan(0)

    await page.getByRole('button', { name: 'Rename trip' }).click()
    await page.getByLabel('Trip title').fill('Not saved yet')
    files.release()
    await expect(page.getByText(/could not be loaded/)).toBeVisible()
    await expect(page.getByLabel('Trip title')).toHaveValue('Not saved yet')
    expect(path(page.url())).toBe('/trip/trip-1')
  })

  test('stops if another page was asked for during the wait', async ({ page }) => {
    await mockSupabase(page)
    await signIn(page)
    const settings = await breakFile(page, /SettingsView.*\.js/)
    await page.goto('/trips')
    await expect(pages(page).trips).toBeVisible()
    let openTrip = () => {}
    const tripMayOpen = new Promise<void>((resolve) => (openTrip = resolve))
    await page.route(/TripDetailView.*\.js/, (route) => tripMayOpen.then(() => route.continue()))
    let loads = 0
    page.on('request', (request) => void (request.isNavigationRequest() && loads++))

    await openSettings(page)
    await expect.poll(() => settings.held.length).toBeGreaterThan(0)
    await page.getByRole('link', { name: /Lisbon/ }).click()
    settings.release() // The trip is still loading
    await page.waitForTimeout(500)
    openTrip()
    await expect(pages(page).trip).toBeVisible()
    expect(path(page.url())).toBe('/trip/trip-1')
    expect(loads).toBe(0)
  })

  test('takes no edits once it is leaving', async ({ page }) => {
    await mockSupabase(page)
    await signIn(page)
    const files = await breakFile(page, /SettingsView.*\.js/)
    await page.goto('/trip/trip-1')
    await expect(pages(page).trip).toBeVisible()
    await page.evaluate(() =>
      window.addEventListener('pagehide', () =>
        sessionStorage.setItem('took-edits', String(!document.getElementById('app')!.inert))
      )
    )

    await openSettings(page)
    await expect.poll(() => files.held.length).toBeGreaterThan(0)
    files.release()
    await expect(pages(page).settings).toBeVisible()
    expect(await page.evaluate(() => sessionStorage.getItem('took-edits'))).toBe('false')
    await pages(page).menu.click() // The new page does
    await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
  })

  test('a late stylesheet does not interrupt an app that has started', async ({ page }) => {
    const { trip } = await mockSupabase(page)
    await signIn(page)
    const files = await breakFile(page, /\/index-.*\.css/)
    await page.goto('/trip/trip-1', { waitUntil: 'commit' })
    await expect(pages(page).trip).toBeVisible()
    await expect.poll(() => files.held.length).toBeGreaterThan(0)
    let loads = 0
    page.on('request', (request) => void (request.isNavigationRequest() && loads++))

    await rename(page, 'Renamed')
    files.release()
    await expect.poll(() => trip.title).toBe('Renamed')
    // The styles arrive in the open page
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).minWidth)).toBe('320px')
    await expect(page.getByRole('heading', { name: 'Renamed' })).toBeVisible()
    expect(loads).toBe(0)
  })

  test('a start without script, styles and answers shows a spinner, then a message', async ({ page }) => {
    await mockSupabase(page)
    await page.route(/\/index-.*\.(js|css)/, (route) => {
      // Requests from the recovery itself never get an answer
      if (route.request().resourceType() === 'fetch') return
      return route.abort()
    })
    await page.goto('/', { waitUntil: 'commit' })
    const spinner = page.locator('#boot .spinner')
    await expect(spinner).toBeVisible()
    expect((await spinner.boundingBox())!.width).toBeGreaterThan(20)
    await expect(pages(page).failed).toBeVisible({ timeout: 15_000 })
    await expect(pages(page).retry).toBeEnabled()
  })

  test('signing out hides the trips at once', async ({ page }) => {
    await mockSupabase(page)
    await signIn(page)
    const files = await breakFile(page, /LoginView.*\.js/)
    await page.goto('/trips')
    const link = page.getByRole('link', { name: /Lisbon/ })
    await expect(link).toBeVisible()
    await pages(page).menu.click()
    await page.getByRole('button', { name: 'Sign out' }).click()

    await expect.poll(() => files.held.length).toBeGreaterThan(0)
    await expect(link).toHaveCount(0)
    await expect(page.getByRole('status')).toBeVisible()
    files.release()
    await expect(pages(page).login).toBeVisible()
  })

  test('signing out offers to try again if the login page cannot load', async ({ page }) => {
    await mockSupabase(page)
    await signIn(page)
    let isMissing = true
    await page.route(/LoginView.*\.js/, (route) => (isMissing ? route.abort() : route.continue()))
    await page.goto('/trips')
    await expect(page.getByRole('link', { name: /Lisbon/ })).toBeVisible()
    await page.evaluate(() => sessionStorage.setItem('tripflow-update-retry', '/login'))
    await pages(page).menu.click()
    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(pages(page).failed).toBeVisible()
    await expect(page.getByRole('link', { name: /Lisbon/ })).toHaveCount(0)

    isMissing = false
    await pages(page).retry.click()
    await expect(pages(page).login).toBeVisible()
  })
})

test.describe('installed app', () => {
  test.use({ serviceWorkers: 'allow' })
  test.skip(({ browserName }) => browserName !== 'chromium', 'Playwright supports service workers in Chromium only')

  test('starts without a connection', async ({ page, context }) => {
    const manifest = await (await page.request.get('/manifest.webmanifest')).json()
    expect(manifest).toMatchObject({ start_url: '/', scope: '/' })

    await signIn(page)
    await page.goto('/')
    await expect(pages(page).trips).toBeVisible()
    await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated')

    await context.setOffline(true)
    for (const [start, view] of [['/', 'trips'], ['/settings', 'settings']] as const) {
      await page.goto(start)
      await expect(pages(page)[view]).toBeVisible()
    }
  })
})
