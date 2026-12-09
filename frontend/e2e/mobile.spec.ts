import { expect, test, type Page } from '@playwright/test'

// Mobile platform rules from docs/UI_UX_AND_BRANDING.md §9, checked on every device project.

const order = {
  id: 'o1',
  orderNumber: '101226-001',
  menuDate: '2026-12-10',
  status: 'CONFIRMED',
  placedAt: '2026-12-10T03:30:00Z',
  confirmedAt: '2026-12-10T04:00:00Z',
  deadlineAt: '2026-12-10T05:00:00Z',
  closingAt: '2026-12-10T06:30:00Z',
  addressId: 'ad1',
  address: {
    id: 'ad1',
    label: 'Home',
    houseNumber: 'B-402',
    buildingOrSociety: 'Shivalik Heights Co-operative Housing Society',
    locality: 'Satellite',
    cityArea: 'West Ahmedabad',
    pincode: '380015',
  },
  deliveryAreaName: 'Satellite',
  locationCharge: 10,
  total: 205,
  note: 'Less spicy please',
  tiffins: [
    {
      id: 't1',
      size: 'FULL',
      quantity: 2,
      standardPrice: 90,
      unitPrice: 85,
      priceNote: 'Regular customer',
      lineTotal: 170,
      pairs: [
        { dishId: 'sev', baseId: 'roti', dishName: 'Sev Tomato', baseName: 'Roti', baseSetSize: 4 },
        { dishId: 'mug', baseId: 'rice', dishName: 'Mug Dal', baseName: 'Rice', baseSetSize: null },
      ],
    },
  ],
  extras: [{ menuItemId: 'jamun', name: 'Gulab Jamun', unitPrice: 15, quantity: 1, lineTotal: 15 }],
  rejectionReason: null,
  cancelReason: null,
  canEdit: false,
  canCancel: false,
  canRequestChange: true,
  changeRequest: null,
}
const contact = { id: 'c1', customerCode: 'C0007', fullName: 'Asha Patel', mobile: '+919876543210' }
const kitchen = {
  orders: 12,
  tiffins: 18,
  half: 7,
  full: 11,
  value: 1530,
  dishes: [
    { menuItemId: 'sev', name: 'Sev Tomato', pairs: 16 },
    { menuItemId: 'mug', name: 'Mug Dal', pairs: 13 },
  ],
  bases: [
    { menuItemId: 'roti', name: 'Roti', pairs: 19, pieces: 76 },
    { menuItemId: 'rice', name: 'Rice', pairs: 10, pieces: null },
  ],
  extras: [{ menuItemId: 'jamun', name: 'Gulab Jamun', quantity: 6 }],
}

const customer = {
  id: 'c1',
  mobile: '+919876543210',
  fullName: 'Asha Patel',
  role: 'CUSTOMER',
  mustChangePassword: false,
  customer: { customerCode: 'C0007', approvalStatus: 'APPROVED', approvalNote: null },
}
const admin = { ...customer, id: 'a1', fullName: 'Kitchen Admin', role: 'ADMIN', customer: null }
const address = {
  id: 'ad1',
  label: 'Home',
  houseNumber: 'B-402',
  buildingOrSociety: 'Shivalik Heights Co-operative Housing Society',
  locality: 'Satellite',
  cityArea: 'West Ahmedabad',
  pincode: '380015',
  isDefault: true,
  pincodeServed: false,
}

type Who = 'guest' | 'customer' | 'admin'

const menuDate = '2026-12-10'
const publicMenu = {
  date: menuDate,
  deadlineAt: `${menuDate}T05:00:00Z`,
  closingAt: `${menuDate}T06:30:00Z`,
  lateOrdersEnabled: true,
  orderingState: 'OPEN',
  standardPrices: { half: 60, full: 80 },
  soldOut: false,
  dishes: [
    { id: 'sev', kind: 'SABJI', name: 'Sev Tomato', description: null, soldOut: false },
    { id: 'mug', kind: 'DAL', name: 'Mug Dal', description: 'Yellow moong dal', soldOut: false },
    { id: 'gobi', kind: 'SABJI', name: 'Pata Gobi', description: null, soldOut: true },
  ],
  bases: [
    { id: 'roti', name: 'Roti', description: null, setSize: 4, soldOut: false },
    { id: 'rice', name: 'Rice', description: null, setSize: null, soldOut: false },
  ],
  extras: [
    { id: 'jamun', name: 'Gulab Jamun', description: '2 pieces', price: 15, soldOut: false },
  ],
}
const catalogue = [
  {
    id: 'c1',
    kind: 'SABJI',
    name: 'Sev Tomato',
    description: null,
    setSize: null,
    price: null,
    active: true,
  },
  {
    id: 'c2',
    kind: 'BASE',
    name: 'Roti',
    description: 'Soft phulka',
    setSize: 4,
    price: null,
    active: true,
  },
  {
    id: 'c3',
    kind: 'EXTRA',
    name: 'Gulab Jamun',
    description: null,
    setSize: null,
    price: 15,
    active: false,
  },
]
const adminMenu = {
  date: menuDate,
  status: 'PUBLISHED',
  deadlineTime: '10:30',
  closingTime: '12:00',
  deadlineAt: publicMenu.deadlineAt,
  closingAt: publicMenu.closingAt,
  lateOrdersEnabled: true,
  tiffinLimit: 60,
  publishedAt: '2026-12-09T10:00:00Z',
  orderingState: 'OPEN',
  editable: true,
  items: [
    {
      id: 'm1',
      catalogueItemId: 'c1',
      kind: 'SABJI',
      name: 'Sev Tomato',
      description: null,
      setSize: null,
      price: null,
      catalogueActive: true,
      itemLimit: 40,
      available: true,
    },
    {
      id: 'm2',
      catalogueItemId: 'c2',
      kind: 'BASE',
      name: 'Roti',
      description: null,
      setSize: 4,
      price: null,
      catalogueActive: true,
      itemLimit: null,
      available: true,
    },
  ],
}

async function mockApi(page: Page, who: Who, withMenu = false) {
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
        return json([
          { ...address, pincodeServed: true, locationCharge: 10 },
          { ...address, id: 'ad2', label: 'Office', isDefault: false, locationCharge: null },
        ])
      case '/api/orders':
        return json([order, { ...order, id: 'o2', status: 'PLACED', menuDate: '2026-12-11' }])
      case '/api/orders/o1':
        return json(order)
      case '/api/notifications':
        return json({
          unread: 1,
          items: [
            {
              id: 'n1',
              type: 'ORDER_CONFIRMED',
              title: 'Order 101226-001 confirmed',
              body: 'Your order for Thu, 10 Dec is confirmed. Total ₹205.',
              link: '/orders/o1',
              readAt: null,
              createdAt: '2026-12-10T04:00:00Z',
            },
          ],
        })
      case '/api/notifications/read-all':
        return route.fulfill({ status: 204 })
      case '/api/admin/orders':
        return json([
          {
            order: { ...order, status: 'PLACED', canRequestChange: false },
            customer: contact,
            history: [],
          },
          {
            order: { ...order, id: 'o3', status: 'LATE_PLACED', orderNumber: '101226-014' },
            customer: contact,
            history: [],
          },
        ])
      case `/api/admin/menus/${menuDate}/kitchen-summary`:
        return json(kitchen)
      case '/api/admin/change-requests':
        return json([
          {
            request: {
              id: 'r1',
              kind: 'EDIT',
              status: 'PENDING',
              proposed: {
                addressId: 'ad1',
                note: null,
                tiffins: [{ size: 'HALF', quantity: 3, pairs: [order.tiffins[0]!.pairs[0]] }],
                extras: [],
              },
              requestedAt: '2026-12-10T04:10:00Z',
              decidedAt: null,
              note: null,
            },
            order: { order, customer: contact, history: [] },
          },
        ])
      case '/api/public/menus':
        return json(
          url.searchParams.get('empty')
            ? []
            : who === 'guest' && withMenu
              ? [{ date: menuDate, orderingState: 'OPEN', soldOut: false }]
              : [],
        )
      case `/api/public/menus/${menuDate}`:
        return json(publicMenu)
      case '/api/admin/dashboard':
        return json({
          today: menuDate,
          orders: {
            unconfirmed: 4,
            confirmed: 12,
            tiffins: 18,
            value: 1530,
            pastDeadline: true,
            pendingChanges: 1,
          },
          customers: { pending: 3, pendingNewPincode: 1, approved: 42, blocked: 1 },
          menuDays: [
            { date: menuDate, status: 'PUBLISHED', orderingState: 'OPEN', itemCount: 6 },
            { date: '2026-12-11', status: 'DRAFT', orderingState: 'OPEN', itemCount: 4 },
            { date: '2026-12-12', status: null, orderingState: null, itemCount: 0 },
          ],
          catalogue: { dishes: 12, bases: 4, extras: 3 },
          activeDeliveryAreas: 5,
        })
      case '/api/admin/menus':
        return json([
          {
            date: menuDate,
            status: 'PUBLISHED',
            itemCount: 2,
            deadlineTime: '10:30',
            closingTime: '12:00',
            orderingState: 'OPEN',
          },
        ])
      case `/api/admin/menus/${menuDate}`:
        return json(adminMenu)
      case '/api/admin/catalogue':
        return json(catalogue)
      case '/api/admin/delivery-areas':
        return json([
          { id: 'd1', pincode: '380015', name: 'Satellite', locationCharge: 0, active: true },
          { id: 'd2', pincode: '380058', name: 'Bopal', locationCharge: 10, active: false },
        ])
      case '/api/admin/settings':
        return json({
          defaultDeadlineTime: '10:30',
          defaultClosingTime: '12:00',
          standardHalfPrice: 60,
          standardFullPrice: 80,
          confirmedByText: '11:00',
          whatsappNumber: '+919876543210',
        })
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
  { path: `/menu/${menuDate}`, who: 'guest', heading: 'Thursday, 10 December' },
  { path: '/cart', who: 'guest', heading: 'Your cart' },
  { path: '/login', who: 'guest', heading: 'Log in' },
  { path: '/signup', who: 'guest', heading: 'Create your account' },
  { path: '/', who: 'customer', heading: 'Narushi Tiffin Service' },
  { path: '/account', who: 'customer', heading: 'My account' },
  { path: '/orders', who: 'customer', heading: 'My orders' },
  { path: '/orders/o1', who: 'customer', heading: 'Thursday, 10 December' },
  { path: '/orders/o1/change', who: 'customer', heading: 'Ask to change order 101226-001' },
  { path: `/checkout/${menuDate}`, who: 'customer', heading: 'Checkout' },
  { path: '/notifications', who: 'customer', heading: 'Notifications' },
  { path: '/change-password', who: 'customer', heading: 'Set a new password' },
  { path: '/admin', who: 'admin', heading: 'Dashboard' },
  { path: '/admin/orders?date=2026-12-10', who: 'admin', heading: 'Orders' },
  { path: '/admin/kitchen?date=2026-12-10', who: 'admin', heading: 'Kitchen' },
  { path: '/admin/change-requests', who: 'admin', heading: 'Change requests' },
  { path: '/admin/menus', who: 'admin', heading: 'Menus' },
  { path: `/admin/menus/${menuDate}`, who: 'admin', heading: 'Menu for Thursday, 10 December' },
  { path: '/admin/catalogue', who: 'admin', heading: 'Catalogue' },
  { path: '/admin/customers', who: 'admin', heading: 'Customers' },
  { path: '/admin/delivery-areas', who: 'admin', heading: 'Delivery areas' },
  { path: '/admin/settings', who: 'admin', heading: 'Settings' },
  { path: '/admin/team', who: 'admin', heading: 'Add an admin' },
  { path: '/admin/account', who: 'admin', heading: 'My account' },
  { path: '/no-such-page', who: 'guest', heading: 'Page not found' },
]

for (const { path, who, heading } of pages) {
  test.describe(`${path} as ${who}`, () => {
    test.beforeEach(async ({ page }) => {
      await mockApi(page, who)
      if (who === 'customer') {
        // A saved cart, so checkout shows its full form.
        await page.addInitScript((date) => {
          const cart = {
            menus: {
              [date]: {
                tiffins: [
                  { key: 'sev+roti', pairs: [{ dishId: 'sev', baseId: 'roti' }], quantity: 2 },
                ],
                extras: [{ extraId: 'jamun', quantity: 1 }],
              },
            },
          }
          localStorage.setItem('nt-cart-v1', JSON.stringify(cart))
        }, menuDate)
      }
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
    await mockApi(page, 'guest', true)
  })

  test('home page shows the next menu and reaches the API', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Thursday, 10 December' })).toBeVisible()
    await expect(page.getByText('Connected to server')).toBeVisible()
  })

  test('viewport supports safe areas and never blocks zoom', async ({ page }) => {
    await page.goto('/')
    const viewport = await page.locator('meta[name="viewport"]').getAttribute('content')
    expect(viewport).toContain('width=device-width')
    expect(viewport).toContain('viewport-fit=cover')
    expect(viewport).not.toMatch(/user-scalable\s*=\s*(no|0)|maximum-scale/)
  })

  test('only the trimmed English + ₹ font is downloaded (UI_UX §9)', async ({ page }) => {
    const fonts: number[] = []
    page.on('response', async (response) => {
      if (response.request().resourceType() === 'font') fonts.push((await response.body()).length)
    })
    await page.goto(`/menu/${menuDate}`)
    await expect(page.getByText('from ₹60')).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    expect(fonts.length).toBeGreaterThan(0)
    expect(fonts.reduce((a, b) => a + b, 0)).toBeLessThan(80_000)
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

  test('a shared menu link lets a guest build a tiffin and keeps the cart for login', async ({
    page,
  }) => {
    await page.goto(`/menu/${menuDate}`)
    const dish = page.getByRole('group', { name: 'Pair 1: Dish' })
    const base = page.getByRole('group', { name: 'Pair 1: Base' })
    await dish.getByRole('button', { name: /^Sev Tomato/ }).click()
    await base.getByRole('button', { name: /^Roti/ }).click()
    await page.getByRole('button', { name: 'Add Half tiffin to cart' }).click()
    await page.getByRole('link', { name: /View cart/ }).click()
    await expect(page.getByText('Sev Tomato + Roti')).toBeVisible()
    await page.getByRole('link', { name: 'Log in to order' }).click()
    await expect(page).toHaveURL(/\/login\?next=%2Fcart$/)
    await page.goto('/cart')
    await expect(page.getByText('Sev Tomato + Roti')).toBeVisible()
  })

  test('the side panel opens as a drawer on phones with the account at the bottom', async ({
    page,
  }) => {
    await page.unroute('**/api/**')
    await mockApi(page, 'admin')
    await page.goto('/admin')
    await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible()
    const panel = page.locator('#side-panel')
    const toggle = page.getByRole('button', { name: 'Open navigation' })
    if (await toggle.isVisible()) {
      await expect(panel).toBeHidden()
      await toggle.click()
    }
    await expect(panel.getByRole('link', { name: 'Delivery areas' })).toBeVisible()
    const account = panel.getByRole('link', { name: /Kitchen Admin/ })
    // Pinned to the bottom of the panel, below the links (which scroll on short screens).
    const panelBox = (await panel.boundingBox())!
    const accountBox = (await account.boundingBox())!
    const firstLink = (await panel.getByRole('link', { name: 'Dashboard' }).boundingBox())!
    expect(accountBox.y).toBeGreaterThan(firstLink.y)
    expect(panelBox.y + panelBox.height - (accountBox.y + accountBox.height)).toBeLessThan(24)
    await panel.getByRole('link', { name: 'Delivery areas' }).click()
    await expect(page.getByRole('heading', { name: 'Delivery areas', exact: true })).toBeVisible()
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
