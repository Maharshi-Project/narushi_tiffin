import { expect, test, type Page } from '@playwright/test'

// Mobile platform rules from docs/UI_UX_AND_BRANDING.md §9, checked on every device project.

const customer = {
  id: 'c1',
  mobile: '+919876543210',
  fullName: 'Asha Patel',
  role: 'CUSTOMER',
  mustChangePassword: false,
  customer: { customerCode: 'C0007', approvalStatus: 'PENDING', approvalNote: null },
}
const admin = { ...customer, id: 'a1', fullName: 'Kitchen Admin', role: 'ADMIN', customer: null }
const address = {
  id: 'ad1',
  houseNumber: 'B-402',
  buildingOrSociety: 'Shivalik Heights Co-operative Housing Society',
  locality: 'Satellite',
  cityArea: 'West Ahmedabad',
  pincode: '380015',
  isDefault: true,
  pincodeServed: false,
}

type Who = 'guest' | 'customer' | 'admin'

async function mockApi(page: Page, who: Who) {
  await page.route('**/api/**', (route) => {
    const url = new URL(route.request().url())
    const json = (body: unknown, status = 200) => route.fulfill({ status, json: body })
    switch (url.pathname) {
      case '/api/health':
        return json({ status: 'UP', database: 'UP', businessTime: '2026-12-10T10:00:00+05:30' })
      case '/api/me':
        if (who === 'guest') return json({ code: 'UNAUTHENTICATED' }, 401)
        return json(who === 'admin' ? admin : customer)
      case '/api/auth/refresh':
        return json({ code: 'SESSION_EXPIRED' }, 401)
      case '/api/me/addresses':
        return json([address, { ...address, id: 'ad2', isDefault: false, pincodeServed: true }])
      case '/api/admin/customers':
        return json([
          {
            id: 'c1',
            customerCode: 'C0007',
            fullName: 'Asha Patel',
            mobile: '+919876543210',
            approvalStatus: 'PENDING',
            approvalNote: null,
            signedUpAt: '2026-12-09T10:00:00Z',
            decidedAt: null,
            defaultAddress: address,
          },
        ])
      default:
        return json({ code: 'NOT_FOUND' }, 404)
    }
  })
}

const pages: { path: string; who: Who; heading: string }[] = [
  { path: '/', who: 'guest', heading: 'Narushi Tiffin Service' },
  { path: '/login', who: 'guest', heading: 'Log in' },
  { path: '/signup', who: 'guest', heading: 'Create your account' },
  { path: '/', who: 'customer', heading: 'Narushi Tiffin Service' },
  { path: '/account', who: 'customer', heading: 'My account' },
  { path: '/change-password', who: 'customer', heading: 'Set a new password' },
  { path: '/admin/customers', who: 'admin', heading: 'Customers' },
  { path: '/admin/team', who: 'admin', heading: 'Add an admin' },
  { path: '/no-such-page', who: 'guest', heading: 'Page not found' },
]

for (const { path, who, heading } of pages) {
  test.describe(`${path} as ${who}`, () => {
    test.beforeEach(async ({ page }) => {
      await mockApi(page, who)
      await page.goto(path)
      await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
    })

    test('nothing scrolls sideways', async ({ page }) => {
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow).toBeLessThanOrEqual(0)
    })

    test('every link, button and field is a comfortable tap target', async ({ page }) => {
      const targets = page.locator(
        'a:visible, button:visible, [role="button"]:visible, input:visible, textarea:visible',
      )
      for (const target of await targets.all()) {
        const box = await target.boundingBox()
        const label =
          (await target.getAttribute('aria-label')) ??
          (await target.textContent()) ??
          (await target.getAttribute('name'))
        expect(box, `${label}`).not.toBeNull()
        expect(box!.height, `"${label}" height`).toBeGreaterThanOrEqual(44)
      }
    })
  })
}

test.describe('whole app', () => {
  test.beforeEach(async ({ page }) => {
    await mockApi(page, 'guest')
  })

  test('home page renders and reaches the API', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByText('Connected to server')).toBeVisible()
  })

  test('viewport supports safe areas and never blocks zoom', async ({ page }) => {
    await page.goto('/')
    const viewport = await page.locator('meta[name="viewport"]').getAttribute('content')
    expect(viewport).toContain('width=device-width')
    expect(viewport).toContain('viewport-fit=cover')
    expect(viewport).not.toMatch(/user-scalable\s*=\s*(no|0)|maximum-scale/)
  })

  test('form fields are at least 16px so iOS does not zoom on focus', async ({ page }) => {
    await page.goto('/signup')
    await expect(page.getByLabel('Full name')).toBeVisible()
    const sizes = await page
      .locator('input, textarea')
      .evaluateAll((els) => els.map((el) => parseFloat(getComputedStyle(el).fontSize)))
    expect(sizes.length).toBeGreaterThan(0)
    for (const size of sizes) expect(size).toBeGreaterThanOrEqual(16)
  })

  test('mobile keyboards: numeric pad for pincode, phone pad for mobile', async ({ page }) => {
    await page.goto('/signup')
    await expect(page.getByLabel('Pincode')).toHaveAttribute('inputmode', 'numeric')
    await expect(page.getByLabel('Mobile number')).toHaveAttribute('inputmode', 'tel')
  })

  test('signed-out visitors are sent to login and come back afterwards', async ({ page }) => {
    await page.goto('/account')
    await expect(page).toHaveURL(/\/login\?next=%2Faccount$/)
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
    expect((await request.get(appleIcon!)).headers()['content-type']).toBe('image/png')
    await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute(
      'content',
      'yes',
    )
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#A71920')
  })
})
