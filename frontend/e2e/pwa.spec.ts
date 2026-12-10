import { expect, test } from '@playwright/test'

/**
 * The installable app (MVP_ROADMAP Milestone 5) with its real service worker. Only in Chromium: Playwright's WebKit
 * does not run service workers. API calls are not answered here; the app shell must still load offline.
 */
test.use({ serviceWorkers: 'allow' })

test.describe('installable app', () => {
  test.skip(
    ({ browserName }) => browserName !== 'chromium',
    'Service workers run in Chromium only.',
  )

  test('has a manifest with app icons', async ({ request }) => {
    const manifest = await (await request.get('/manifest.webmanifest')).json()
    expect(manifest).toMatchObject({
      name: 'Narushi Tiffin Service',
      display: 'standalone',
      start_url: '/',
    })
    const sizes = (manifest.icons as { sizes: string; purpose?: string }[]).map((i) => i.sizes)
    expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512']))
    expect(manifest.icons.some((i: { purpose?: string }) => i.purpose === 'maskable')).toBe(true)
  })

  test('reopens offline from the cached app shell, with the offline banner', async ({
    page,
    context,
  }) => {
    await page.goto('/')
    await page.evaluate(() => navigator.serviceWorker.ready)
    // The page that installed the worker is not controlled by it until the next load.
    await page.reload()
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)

    await context.setOffline(true)
    await page.goto('/menu')
    await expect(page.getByText('You are offline.')).toBeVisible()
    await expect(page.getByRole('banner')).toBeVisible()
    await context.setOffline(false)
  })
})
