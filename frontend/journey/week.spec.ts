import { type APIRequestContext, type Browser, expect, request, test } from '@playwright/test'

/**
 * The MVP exit journey (MVP_ROADMAP Milestone 5) on a real backend and database: a guest browses and fills a cart,
 * signs up, is approved, orders; the admin confirms and delivers; the bill appears; the admin records the payment;
 * the bill shows paid. Uses today's date in Asia/Kolkata, so it skips on Sundays (no service) and after 23:50.
 */

const ADMIN_MOBILE = '9999999999'
const ADMIN_FIRST_PASSWORD = 'admin-local-only' // application-local.yml, local only
const ADMIN_PASSWORD = 'journey-admin-pass'
const CUSTOMER = { name: 'Journey Customer', mobile: '9876500001', password: 'journey-pass-1' }
const PINCODE = '380015'

const istNow = () => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      weekday: 'short',
      hourCycle: 'h23',
    })
      .formatToParts(new Date())
      .map((p) => [p.type, p.value]),
  )
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
    sunday: parts.weekday === 'Sun',
  }
}

/** A logged-in API session as the browser has one: cookies plus the CSRF header (ADR 0008). */
async function apiSession(baseURL: string, mobile: string, password: string) {
  const api = await request.newContext({ baseURL })
  const csrf = async () => {
    await api.get('/api/auth/csrf')
    const cookie = (await api.storageState()).cookies.find((c) => c.name === 'XSRF-TOKEN')
    return { 'X-XSRF-TOKEN': decodeURIComponent(cookie?.value ?? '') }
  }
  const post = async (url: string, data?: unknown) => {
    const res = await api.post(url, { data, headers: await csrf() })
    expect(res.ok(), `${url}: ${res.status()} ${await res.text()}`).toBeTruthy()
    return res.status() === 204 ? null : res.json()
  }
  const put = async (url: string, data: unknown) => {
    const res = await api.put(url, { data, headers: await csrf() })
    expect(res.ok(), `${url}: ${res.status()} ${await res.text()}`).toBeTruthy()
    return res.json()
  }
  await post('/api/auth/login', { mobile, password })
  return { api, post, put }
}

async function setUpKitchen(baseURL: string, date: string) {
  // The first admin must choose a new password before anything else (ADR 0006).
  const first = await apiSession(baseURL, ADMIN_MOBILE, ADMIN_FIRST_PASSWORD)
  await first.post('/api/me/password', {
    currentPassword: ADMIN_FIRST_PASSWORD,
    newPassword: ADMIN_PASSWORD,
  })
  await first.api.dispose()

  const admin = await apiSession(baseURL, ADMIN_MOBILE, ADMIN_PASSWORD)
  await admin.post('/api/admin/delivery-areas', {
    pincode: PINCODE,
    name: 'Satellite',
    locationCharge: 0,
    active: true,
  })
  const sabji = await admin.post('/api/admin/catalogue', {
    kind: 'SABJI',
    name: 'Sev Tomato',
    active: true,
  })
  const roti = await admin.post('/api/admin/catalogue', {
    kind: 'BREAD',
    name: 'Roti',
    setSize: 4,
    active: true,
  })
  await admin.put(`/api/admin/menus/${date}`, {
    deadlineTime: '23:58',
    closingTime: '23:59',
    lateOrdersEnabled: false,
    items: [sabji, roti].map((i: { id: string }) => ({ catalogueItemId: i.id, available: true })),
  })
  await admin.post(`/api/admin/menus/${date}/publish`)
  await admin.api.dispose()
}

async function adminPage(browser: Browser, baseURL: string) {
  const context = await browser.newContext({ baseURL, timezoneId: 'Asia/Kolkata' })
  const page = await context.newPage()
  await page.goto('/login')
  await page.getByLabel('Mobile number').fill(ADMIN_MOBILE)
  await page.getByLabel('Password', { exact: true }).fill(ADMIN_PASSWORD)
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page).toHaveURL(/\/admin/)
  return page
}

let halfPrice = ''

test.describe.configure({ mode: 'serial' })

test('a guest orders, is approved, gets confirmed and delivered, and pays the weekly bill', async ({
  page,
  browser,
  baseURL,
}) => {
  const now = istNow()
  test.skip(now.sunday, 'No service on Sundays (BUSINESS_RULES §9).')
  test.skip(now.minutes > 23 * 60 + 50, "Too close to today's 23:58 deadline.")
  const date = now.date
  await setUpKitchen(baseURL!, date)

  // 1. A guest opens the menu link and builds a Half tiffin.
  await page.goto('/menu')
  await page
    .getByRole('group', { name: 'Sabji or dal' })
    .getByRole('button', { name: /^Sev Tomato/ })
    .click()
  await page.getByRole('group', { name: 'Bread' }).getByRole('button', { name: /^Roti/ }).click()
  const half = page.getByRole('button', { name: /^Half tiffin/ })
  halfPrice = /₹\d+/.exec((await half.textContent()) ?? '')![0]
  await page.getByRole('button', { name: 'Add Half tiffin to cart' }).click()

  // 2. The cart asks them to log in; they create an account instead. It waits for approval.
  await page.goto('/cart')
  await expect(page.getByText('Sev Tomato + Roti')).toBeVisible()
  await page.getByRole('link', { name: 'New? Create an account' }).click()
  await page.getByLabel('Full name').fill(CUSTOMER.name)
  await page.getByLabel('Mobile number').fill(CUSTOMER.mobile)
  await page.getByLabel('Password', { exact: true }).fill(CUSTOMER.password)
  await page.getByLabel('House / flat number').fill('12')
  await page.getByLabel('Building, society or company').fill('Shanti Apartments')
  await page.getByLabel('Locality').fill('Jodhpur Gam')
  await page.getByLabel('City area').fill('Satellite')
  await page.getByLabel('Pincode').fill(PINCODE)
  await page.getByRole('button', { name: 'Create account' }).click()
  // Signup logs them in and returns them to the cart (the `next` link).
  await expect(page).toHaveURL(/\/cart$/)
  await expect(page.getByText('Your account is waiting for approval.')).toBeVisible()

  // 3. The admin sees the signup notification and approves the customer.
  const admin = await adminPage(browser, baseURL!)
  await admin.goto('/admin/notifications')
  await expect(admin.getByText(CUSTOMER.name).first()).toBeVisible()
  await admin.goto('/admin/customers')
  const card = admin.getByRole('article').filter({ hasText: CUSTOMER.name })
  await card.getByRole('button', { name: 'Approve', exact: true }).click()
  await expect(card).toHaveCount(0) // leaves the Waiting list
  await admin
    .getByRole('group', { name: 'Customers' })
    .getByRole('button', { name: 'Approved', exact: true })
    .click()
  await expect(admin.getByRole('article').filter({ hasText: CUSTOMER.name })).toBeVisible()

  // 4. The customer checks out; the cart survived signup.
  await page.goto('/cart')
  await page.getByRole('link', { name: 'Continue to checkout' }).click()
  await expect(page.getByText(`Total ${halfPrice}`)).toBeVisible()
  await page.getByRole('button', { name: 'Place order' }).click()
  await expect(page.getByText('Your order is placed.')).toBeVisible()

  // 5. The admin confirms the order, then marks it delivered.
  await admin.goto(`/admin/orders?date=${date}`)
  const order = admin.getByRole('article').filter({ hasText: CUSTOMER.name })
  await order.getByRole('button', { name: 'Confirm', exact: true }).click()
  await order.getByRole('button', { name: 'Confirm order' }).click()
  await expect(order).toHaveCount(0) // leaves the Waiting list
  await admin.goto(`/admin/orders?date=${date}&show=CONFIRMED`)
  await order.getByRole('button', { name: 'Mark delivered' }).click()
  await expect(order).toHaveCount(0) // leaves the Confirmed list
  await admin.goto(`/admin/orders?date=${date}&show=DELIVERED`)
  await expect(order).toBeVisible()

  // 6. The customer's running bill has the delivered tiffin.
  await page.goto('/my-bills')
  await expect(page.getByText('Running').first()).toBeVisible()
  await expect(page.getByText(halfPrice).first()).toBeVisible()
  await expect(page.getByText('Unpaid').first()).toBeVisible()

  // 7. The admin records the UPI payment; more than owed is refused first.
  await admin.goto('/admin/payments')
  await admin.getByRole('button', { name: new RegExp(CUSTOMER.name) }).click()
  const amount = admin.getByLabel('Amount received (₹)')
  await amount.fill(String(Number(halfPrice.slice(1)) + 1))
  await admin.getByRole('button', { name: 'Record payment' }).click()
  await expect(admin.getByText(/more than/i).first()).toBeVisible()
  await amount.fill(halfPrice.slice(1))
  await admin.getByRole('button', { name: 'Record payment' }).click()
  await expect(admin.getByText(`Payment of ${halfPrice} recorded.`)).toBeVisible()

  // 8. The customer sees the bill paid.
  await page.goto('/my-bills')
  await expect(page.getByText('Paid', { exact: true }).first()).toBeVisible()
  await admin.context().close()
})

test('public menu data never includes customer, order or billing details', async ({ baseURL }) => {
  const now = istNow()
  test.skip(now.sunday || !halfPrice, 'Runs after the week journey.')
  const guest: APIRequestContext = await request.newContext({ baseURL })
  const body = await (await guest.get(`/api/public/menus/${now.date}`)).text()
  for (const secret of [CUSTOMER.mobile, CUSTOMER.name, PINCODE, 'Shanti', ADMIN_MOBILE]) {
    expect(body).not.toContain(secret)
  }
  for (const path of ['/api/admin/customers', '/api/orders', '/api/bills', '/api/me']) {
    expect((await guest.get(path)).status(), path).toBe(401)
  }
  await guest.dispose()
})
