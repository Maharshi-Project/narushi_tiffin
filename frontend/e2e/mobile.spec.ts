import { expect, test, type Page } from '@playwright/test'

// Mobile platform rules from docs/UI_UX_AND_BRANDING.md §9, checked on every device project.

async function mockApiUp(page: Page) {
  await page.route('**/api/health', (route) =>
    route.fulfill({
      json: { status: 'UP', database: 'UP', businessTime: '2026-12-10T10:00:00+05:30' },
    }),
  )
}

test.beforeEach(async ({ page }) => {
  await mockApiUp(page)
})

test('home page renders and reaches the API', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Narushi Tiffin Service' })).toBeVisible()
  await expect(page.getByText('Connected to server')).toBeVisible()
})

test('nothing scrolls sideways', async ({ page }) => {
  for (const path of ['/', '/no-such-page']) {
    await page.goto(path)
    await expect(page.getByRole('heading').first()).toBeVisible()
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(0)
  }
})

test('viewport supports safe areas and never blocks zoom', async ({ page }) => {
  await page.goto('/')
  const viewport = await page.locator('meta[name="viewport"]').getAttribute('content')
  expect(viewport).toContain('width=device-width')
  expect(viewport).toContain('viewport-fit=cover')
  expect(viewport).not.toMatch(/user-scalable\s*=\s*(no|0)|maximum-scale/)
})

test('every link and button is a comfortable tap target', async ({ page }) => {
  for (const path of ['/', '/no-such-page']) {
    await page.goto(path)
    await expect(page.getByRole('heading').first()).toBeVisible()
    const targets = page.locator('a:visible, button:visible, [role="button"]:visible')
    for (const target of await targets.all()) {
      const box = await target.boundingBox()
      expect(box, `${await target.textContent()} on ${path}`).not.toBeNull()
      expect(
        box!.height,
        `"${await target.textContent()}" height on ${path}`,
      ).toBeGreaterThanOrEqual(44)
    }
  }
})

test('form fields are at least 16px so iOS does not zoom on focus', async ({ page }) => {
  await page.goto('/')
  const sizes = await page.evaluate(() =>
    ['input', 'select', 'textarea'].map((tag) => {
      const el = document.createElement(tag)
      document.body.append(el)
      const size = parseFloat(getComputedStyle(el).fontSize)
      el.remove()
      return size
    }),
  )
  for (const size of sizes) expect(size).toBeGreaterThanOrEqual(16)
})

test('installable on Android and iOS home screens', async ({ page, request }) => {
  await page.goto('/')

  const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href')
  const manifest = await (await request.get(manifestHref!)).json()
  expect(manifest.display).toBe('standalone')
  expect(manifest.start_url).toBe('/')
  const sizes = manifest.icons.map((icon: { sizes: string; purpose?: string }) =>
    icon.purpose === 'maskable' ? `maskable-${icon.sizes}` : icon.sizes,
  )
  expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512', 'maskable-512x512']))
  for (const icon of manifest.icons as { src: string }[]) {
    const response = await request.get(`/${icon.src}`)
    expect(response.headers()['content-type'], icon.src).toBe('image/png')
  }

  const appleIcon = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href')
  const appleResponse = await request.get(appleIcon!)
  expect(appleResponse.headers()['content-type']).toBe('image/png')
  await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute(
    'content',
    'yes',
  )
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#A71920')
})
