import type { Page } from '@playwright/test'
import { expect, mockSupabase, pages, signIn, test } from './app'

test.use({ serviceWorkers: 'block' })

/** Playwright cannot emulate the display mode in WebKit, so apply those styles everywhere instead */
async function asInstalledApp(page: Page) {
  await page.route(/\/$|\/(login|settings|trip.*)$|\.css$/, async (route) => {
    if (!['document', 'stylesheet'].includes(route.request().resourceType())) return route.fallback()
    const response = await route.fetch()
    const body = (await response.text()).replace(/\(display-mode:\s*standalone\)/g, 'all')
    await route.fulfill({ response, body })
  })
}

/**
 * What iOS 26 needs in order not to blur the top of an installed app: the fixed or sticky element
 * found 4px below the middle of the top edge must be wide, over 10px high and have an opaque
 * background colour. Like WebKit, this ignores `pointer-events`. Returns that colour.
 */
const topEdgeColour = (page: Page) =>
  page.evaluate(() => {
    const style = document.head.appendChild(document.createElement('style'))
    style.textContent = '* { pointer-events: auto !important }'
    let element = document.elementFromPoint(innerWidth / 2, 4)
    style.remove()
    while (element && !/fixed|sticky/.test(getComputedStyle(element).position)) element = element.parentElement
    if (!element) return 'no element'
    const { width, height } = element.getBoundingClientRect()
    return width >= innerWidth * 0.9 && height > 10 ? getComputedStyle(element).backgroundColor : 'too small'
  })

const LIGHT = 'rgb(244, 245, 243)'
const DARK = 'rgb(17, 20, 21)'

test.describe('installed app', () => {
  test.beforeEach(async ({ page }) => {
    await mockSupabase(page)
    await asInstalledApp(page)
  })

  for (const [url, view] of [
    ['/login', 'login'],
    ['/trips', 'trips'],
    ['/trip/trip-1', 'trip'],
    ['/settings', 'settings']
  ] as const) {
    test(`${url} gives iOS a status bar colour in both themes`, async ({ page }) => {
      if (view !== 'login') await signIn(page)
      await page.goto(url)
      await expect(pages(page)[view]).toBeVisible()
      expect(await topEdgeColour(page)).toBe(LIGHT)

      // iOS reads the colour again only when a fixed element is added
      const before = await page.locator('.top-edge').elementHandle()
      await page.getByRole('button', { name: /dark/i }).click()
      expect(await topEdgeColour(page)).toBe(DARK)
      expect(await before!.evaluate((element) => element.isConnected)).toBe(false)
      await expect(page.locator('.top-edge')).toHaveCount(1)
    })
  }

  test('the start error gives iOS a status bar colour', async ({ page }) => {
    await page.route(/\/index-.*\.js/, (route) => route.abort())
    await page.goto('/login')
    await expect(pages(page).failed).toBeVisible()
    expect(await topEdgeColour(page)).toBe(LIGHT)
  })

  test('the login bar stays in place while the page scrolls', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 500 })
    await page.goto('/login')
    await expect(pages(page).login).toBeVisible()
    const bar = page.locator('.login-bar')
    const before = await bar.boundingBox()
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(100)
    expect(await bar.boundingBox()).toEqual(before)
    expect(before).toMatchObject({ x: 0, y: 0, width: 390 })
  })
})

test('a browser tab keeps its layout', async ({ page }) => {
  await page.goto('/login')
  await expect(pages(page).login).toBeVisible()
  await expect(page.locator('.top-edge')).toBeHidden()
  await expect(page.locator('.login-bar')).toHaveCSS('position', 'static')
})
