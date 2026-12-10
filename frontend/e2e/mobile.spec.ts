import { expect, test, type Page } from '@playwright/test'

// Mobile platform rules from docs/UI_UX_AND_BRANDING.md §9, checked on every device project.

const order = {
  id: 'o1',
  orderNumber: '101226-001',
  menuDate: '2026-12-10',
  status: 'CONFIRMED',
  placedAt: '2026-12-10T03:30:00Z',
  confirmedAt: '2026-12-10T04:00:00Z',
  deliveredAt: null,
  billId: null,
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
    { menuItemId: 'roti', kind: 'BREAD', name: 'Roti', pairs: 19, pieces: 76 },
    { menuItemId: 'rice', kind: 'RICE', name: 'Jeera Rice', pairs: 10, pieces: null },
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
    { id: 'roti', kind: 'BREAD', name: 'Roti', description: null, setSize: 4, soldOut: false },
    { id: 'rice', kind: 'RICE', name: 'Rice', description: null, setSize: null, soldOut: false },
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
    kind: 'BREAD',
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
      kind: 'BREAD',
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

const bill = {
  id: 'b1',
  billNumber: 'W50-2026-C0007',
  weekStart: '2026-12-07',
  weekEnd: '2026-12-12',
  status: 'FINALISED',
  ordersTotal: 410,
  adjustmentsTotal: -20,
  total: 390,
  paid: 200,
  balance: 190,
  settlement: 'PARTIALLY_PAID',
  finalisedAt: '2026-12-13T05:00:00Z',
}
const billDetail = (forAdmin: boolean) => ({
  bill,
  orders: [
    {
      orderId: 'o1',
      orderNumber: '081226-004',
      menuDate: '2026-12-08',
      status: 'DELIVERED',
      half: 2,
      full: 1,
      extras: 1,
      total: 225,
    },
    {
      orderId: 'o2',
      orderNumber: '091226-011',
      menuDate: '2026-12-09',
      status: 'CANCELLED',
      half: 0,
      full: 2,
      extras: 0,
      total: 185,
    },
  ],
  adjustments: [
    {
      id: 'a1',
      kind: 'MANUAL',
      amount: -20,
      reason: 'Delivered late on Tuesday because of rain',
      createdAt: '2026-12-13T05:00:00Z',
    },
  ],
  payments: [
    {
      paymentId: 'p1',
      paidOn: '2026-12-13',
      method: 'UPI',
      reference: 'UTR 4402 1188',
      amount: 200,
      paymentAmount: 250,
    },
  ],
  customer: forAdmin ? contact : null,
  waitingOrders: 0,
  finaliseBlock: forAdmin ? 'This bill is already finalised.' : null,
})
const payment = {
  id: 'p1',
  customer: contact,
  amount: 250,
  method: 'UPI',
  paidOn: '2026-12-13',
  reference: 'UTR 4402 1188',
  notes: null,
  recordedAt: '2026-12-13T06:00:00Z',
  allocations: [
    { billId: 'b0', billNumber: 'W49-2026-C0007', amount: 50 },
    { billId: 'b1', billNumber: 'W50-2026-C0007', amount: 200 },
  ],
}
// A 1×1 PNG standing in for the uploaded UPI QR.
const qrPng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
)

async function mockApi(page: Page, who: Who, withMenu = false) {
  let signedOut = false
  await page.route('**/api/**', (route) => {
    const url = new URL(route.request().url())
    const json = (body: unknown, status = 200) => route.fulfill({ status, json: body })
    switch (url.pathname) {
      case '/api/health':
        return json({ status: 'UP', database: 'UP', businessTime: '2026-12-10T10:00:00+05:30' })
      case '/api/me':
        if (who === 'guest' || signedOut) return json({ code: 'UNAUTHENTICATED' }, 401)
        return json(who === 'admin' ? admin : customer)
      case '/api/auth/logout':
        signedOut = true
        return route.fulfill({ status: 204 })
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
        if (who === 'admin')
          return json({
            unread: 1,
            items: [
              {
                id: 'na1',
                type: 'LATE_ORDER_PLACED',
                title: 'Late order 101226-014',
                body: 'Asha Patel ordered after the deadline for Thu, 10 Dec. Confirm or reject it.',
                link: '/admin/orders?date=2026-12-10',
                readAt: null,
                createdAt: '2026-12-10T05:30:00Z',
              },
              {
                id: 'na2',
                type: 'CUSTOMER_SIGNED_UP',
                title: 'New signup',
                body: 'Ravi Shah (C0008) is waiting for approval.',
                link: '/admin/customers',
                readAt: '2026-12-09T12:00:00Z',
                createdAt: '2026-12-09T11:00:00Z',
              },
            ],
          })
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
      case '/api/bills':
        return json({
          owed: 260,
          overdue: 190,
          bills: [
            {
              ...bill,
              id: 'b2',
              billNumber: 'W51-2026-C0007',
              weekStart: '2026-12-14',
              weekEnd: '2026-12-19',
              status: 'OPEN',
              ordersTotal: 70,
              adjustmentsTotal: 0,
              total: 70,
              paid: 0,
              balance: 70,
              settlement: 'UNPAID',
              finalisedAt: null,
            },
            bill,
          ],
        })
      case '/api/bills/b1':
        return json(billDetail(false))
      case '/api/payment-info':
        return json({
          enabled: true,
          displayName: 'Narushi Tiffin Service',
          upiId: 'narushitiffin@okaxis',
          hasQr: true,
          qrVersion: 'abcd1234',
          whatsappNumber: '+919876543210',
        })
      case '/api/payment-info/qr':
      case '/api/admin/payment-settings/qr':
        return route.fulfill({ status: 200, contentType: 'image/png', body: qrPng })
      case '/api/admin/payment-settings':
        return json({
          upiId: 'narushitiffin@okaxis',
          displayName: 'Narushi Tiffin Service',
          enabled: true,
          hasQr: true,
          qrFilename: 'upi-qr.png',
          qrVersion: 'abcd1234',
        })
      case '/api/admin/bills':
        return json({
          weekStart: '2026-12-07',
          weekEnd: '2026-12-12',
          total: 1240,
          paid: 400,
          balance: 840,
          bills: [
            {
              bill,
              customer: contact,
              waitingOrders: 0,
              finaliseBlock: 'This bill is already finalised.',
            },
            {
              bill: {
                ...bill,
                id: 'b3',
                billNumber: 'W50-2026-C0012',
                status: 'OPEN',
                total: 850,
                paid: 200,
                balance: 650,
              },
              customer: {
                ...contact,
                id: 'c2',
                customerCode: 'C0012',
                fullName: 'Hemangini Bhattacharya-Desai',
              },
              waitingOrders: 2,
              finaliseBlock: '2 orders from this week are not delivered yet.',
            },
          ],
        })
      case '/api/admin/bills/b1':
        return json(billDetail(true))
      case '/api/admin/debtors':
        return json([
          {
            customer: contact,
            owed: 260,
            overdue: 190,
            oldestUnpaidWeek: '2026-12-07',
            unpaidBills: 2,
          },
          {
            customer: {
              ...contact,
              id: 'c2',
              customerCode: 'C0012',
              fullName: 'Hemangini Bhattacharya-Desai',
            },
            owed: 70,
            overdue: 0,
            oldestUnpaidWeek: '2026-12-14',
            unpaidBills: 1,
          },
        ])
      case '/api/admin/payments':
        return json([payment])
      case '/api/admin/customers/c1/account':
        return json({ customer: contact, owed: 260, bills: [bill], payments: [payment] })
      case '/api/notifications/read-all':
        return route.fulfill({ status: 204 })
      case '/api/admin/orders':
        if (url.searchParams.get('status') === 'CONFIRMED') {
          return json([
            { order, customer: contact, history: [] },
            {
              order: { ...order, id: 'o4', orderNumber: '101226-020' },
              customer: contact,
              history: [],
            },
          ])
        }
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
            : (who === 'guest' && withMenu) || who === 'customer'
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
          undelivered: [{ date: '2026-12-09', orders: 3 }],
          billing: {
            customersOwing: 9,
            owed: 4280,
            overdue: 1650,
            lastWeekStart: '2026-11-30',
            lastWeekOpenBills: 2,
          },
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
  { path: '/', who: 'guest', heading: 'Welcome back' },
  { path: '/menu', who: 'guest', heading: 'Narushi Tiffin Service' },
  { path: `/menu/${menuDate}`, who: 'guest', heading: 'Thursday, 10 December' },
  { path: '/cart', who: 'guest', heading: 'Your cart' },
  { path: '/login', who: 'guest', heading: 'Welcome back' },
  { path: '/signup', who: 'guest', heading: 'Create your account' },
  { path: '/', who: 'customer', heading: 'Hi Asha' },
  { path: '/menu', who: 'customer', heading: 'Thursday, 10 December' },
  { path: '/account', who: 'customer', heading: 'My account' },
  { path: '/orders', who: 'customer', heading: 'My orders' },
  { path: '/orders/o1', who: 'customer', heading: 'Thursday, 10 December' },
  { path: '/orders/o1/change', who: 'customer', heading: 'Ask to change order 101226-001' },
  { path: `/checkout/${menuDate}`, who: 'customer', heading: 'Checkout' },
  { path: '/notifications', who: 'customer', heading: 'Notifications' },
  { path: '/my-bills', who: 'customer', heading: 'My bills' },
  { path: '/my-bills/b1', who: 'customer', heading: 'Mon, 7 Dec to Sat, 12 Dec' },
  { path: '/change-password', who: 'customer', heading: 'Set a new password' },
  { path: '/admin', who: 'admin', heading: 'Dashboard' },
  { path: '/admin/orders?date=2026-12-10', who: 'admin', heading: 'Orders' },
  { path: '/admin/kitchen?date=2026-12-10', who: 'admin', heading: 'Kitchen' },
  { path: '/admin/change-requests', who: 'admin', heading: 'Change requests' },
  { path: '/admin/billing?week=2026-12-07', who: 'admin', heading: 'Bills' },
  { path: '/admin/billing/b1', who: 'admin', heading: 'Asha Patel' },
  { path: '/admin/payments', who: 'admin', heading: 'Payments' },
  { path: '/admin/payments?customer=c1', who: 'admin', heading: 'Payment from Asha Patel' },
  { path: '/admin/orders?date=2026-12-10&show=CONFIRMED', who: 'admin', heading: 'Orders' },
  { path: '/admin/menus', who: 'admin', heading: 'Menus' },
  { path: `/admin/menus/${menuDate}`, who: 'admin', heading: 'Menu for Thursday, 10 December' },
  { path: '/admin/catalogue', who: 'admin', heading: 'Catalogue' },
  { path: '/admin/customers', who: 'admin', heading: 'Customers' },
  { path: '/admin/delivery-areas', who: 'admin', heading: 'Delivery areas' },
  { path: '/admin/settings', who: 'admin', heading: 'Settings' },
  { path: '/admin/notifications', who: 'admin', heading: 'Notifications' },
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

  test('the menu page shows the next menu, with no server status line and no quantity steppers', async ({
    page,
  }) => {
    await page.goto('/menu')
    await expect(page.getByRole('heading', { name: 'Thursday, 10 December' })).toBeVisible()
    await expect(page.getByText('Connected to server')).toHaveCount(0)
    await expect(page.getByRole('button', { name: /^(More|Fewer)/ })).toHaveCount(0)
  })

  test('offline: a banner explains, checkout is blocked and nothing is sent later', async ({
    page,
    context,
  }) => {
    await page.unroute('**/api/**')
    let orderPosts = 0
    page.on('request', (r) => {
      if (r.method() === 'POST' && new URL(r.url()).pathname === '/api/orders') orderPosts++
    })
    await mockApi(page, 'customer')
    await page.goto(`/menu/${menuDate}`)
    await page
      .getByRole('group', { name: 'Sabji or dal' })
      .getByRole('button', { name: /^Sev Tomato/ })
      .click()
    await page.getByRole('group', { name: 'Bread' }).getByRole('button', { name: /^Roti/ }).click()
    await page.getByRole('button', { name: 'Add Half tiffin to cart' }).click()
    await page.goto(`/checkout/${menuDate}`)
    await expect(page.getByRole('button', { name: 'Place order' })).toBeEnabled()

    await context.setOffline(true)
    await expect(page.getByText('Pages already open stay visible.', { exact: false })).toBeVisible()
    await expect(
      page.getByText(/to place this order\. It will not be sent automatically/),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: 'Place order' })).toBeDisabled()

    await context.setOffline(false)
    await expect(page.getByText(/You are offline/)).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Place order' })).toBeEnabled()
    expect(orderPosts).toBe(0)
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
    await expect(page.getByRole('button', { name: /Half tiffin\s*₹60/ })).toBeVisible()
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
    const dish = page.getByRole('group', { name: 'Sabji or dal' })
    const base = page.getByRole('group', { name: 'Bread' })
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

  test('on a laptop the bell sits at the top right of the page, not in the side panel', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    for (const [who, start, target] of [
      ['admin', '/admin', '/admin/notifications'],
      ['customer', '/', '/notifications'],
    ] as const) {
      await page.unroute('**/api/**')
      await mockApi(page, who)
      await page.goto(start)
      await expect(
        page.locator('#side-panel').getByRole('link', { name: /^Notifications/ }),
      ).toHaveCount(0)
      const bell = page.getByRole('link', { name: /^Notifications/ })
      await expect(bell).toBeVisible()
      // Top right of the window.
      const box = (await bell.boundingBox())!
      expect(box.y).toBeLessThan(40)
      expect(1280 - (box.x + box.width)).toBeLessThan(48)
      await bell.click()
      await expect(page).toHaveURL(new RegExp(`${target}$`))
      await expect(page.getByRole('heading', { name: 'Notifications' })).toBeVisible()
    }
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

  test('login and signup are centred pages without the side panel', async ({ page }) => {
    for (const path of ['/login', '/signup']) {
      await page.goto(path)
      await expect(page.getByLabel('Mobile number')).toBeVisible()
      await expect(page.locator('#side-panel')).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Open navigation' })).toHaveCount(0)
      const box = (await page.locator('main').boundingBox())!
      const width = page.viewportSize()!.width
      expect(Math.abs(box.x - (width - box.x - box.width))).toBeLessThan(2)
    }
    await page.goto('/login')
    await page.getByRole('link', { name: 'See the menu' }).click()
    await expect(page.getByRole('heading', { name: 'Thursday, 10 December' })).toBeVisible()
  })

  test('guests browse the menu and cart without the side panel', async ({ page }) => {
    for (const path of ['/menu', `/menu/${menuDate}`, '/cart']) {
      await page.goto(path)
      await expect(page.getByRole('link', { name: 'Log in' })).toBeVisible()
      await expect(page.locator('#side-panel')).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Open navigation' })).toHaveCount(0)
    }
  })

  test('logging out from My account lands on a plain login page', async ({ page }) => {
    await page.unroute('**/api/**')
    await mockApi(page, 'customer')
    await page.goto('/account')
    await page.getByRole('button', { name: 'Log out' }).click()
    await expect(page).toHaveURL(/\/login$/)
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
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
