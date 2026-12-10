import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { order } from '@/test/fixtures'
import { clearCookies, json, mockApi } from '@/test/mock-api'
import { renderRoutes } from '@/test/render'
import { AdminOrdersPage } from './AdminOrdersPage'

const adminOrder = {
  order,
  customer: { id: 'c1', customerCode: 'C0007', fullName: 'Asha Patel', mobile: '+919876543210' },
  history: [],
}
const summary = {
  orders: 1,
  tiffins: 2,
  half: 2,
  full: 0,
  value: 140,
  dishes: [{ menuItemId: 'sev', name: 'Sev Tomato', pairs: 2 }],
  bases: [{ menuItemId: 'roti', name: 'Roti', pairs: 2, pieces: 8 }],
  extras: [],
}
const list = 'GET /api/admin/orders?date=2026-12-10&status=PLACED%2CLATE_PLACED'

describe('AdminOrdersPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    clearCookies()
  })

  it('confirms an order at a changed price', async () => {
    const fetchMock = mockApi({
      [list]: () => json([adminOrder]),
      'POST /api/admin/orders/o1/confirm': () =>
        json({ ...adminOrder, order: { ...order, status: 'CONFIRMED' } }),
    })
    renderRoutes(
      [{ path: '/admin/orders', element: <AdminOrdersPage /> }],
      '/admin/orders?date=2026-12-10',
    )

    const card = await screen.findByRole('article', { name: 'Asha Patel' })
    expect(within(card).getByText(/Order 101226-001/)).toBeVisible()
    expect(within(card).getByRole('link', { name: /98765 43210/ })).toHaveAttribute(
      'href',
      'tel:+919876543210',
    )
    await userEvent.click(within(card).getByRole('button', { name: 'Confirm' }))
    const price = within(card).getByLabelText('Price per tiffin for Half tiffin × 2')
    await userEvent.clear(price)
    await userEvent.type(price, '65')
    await userEvent.type(within(card).getByLabelText('Reason for the price (optional)'), 'Regular')
    await userEvent.click(within(card).getByRole('button', { name: 'Confirm order' }))

    await vi.waitFor(() => {
      const call = fetchMock.mock.calls.find(([url]) => url === '/api/admin/orders/o1/confirm')
      expect(JSON.parse(String(call?.[1]?.body))).toEqual({
        prices: [{ tiffinId: 't1', unitPrice: 65, note: 'Regular' }],
      })
    })
  })

  it('shows the counts before confirming all placed orders', async () => {
    const fetchMock = mockApi({
      [list]: () => json([adminOrder]),
      'GET /api/admin/menus/2026-12-10/confirm-all': () => json({ orderIds: ['o1'], summary }),
      'POST /api/admin/menus/2026-12-10/confirm-all': () => json({ confirmed: 1 }),
    })
    renderRoutes(
      [{ path: '/admin/orders', element: <AdminOrdersPage /> }],
      '/admin/orders?date=2026-12-10',
    )

    await userEvent.click(await screen.findByRole('button', { name: 'Confirm all placed' }))
    const dialog = await screen.findByRole('dialog', { name: 'Confirm 1 placed order?' })
    expect(within(dialog).getByRole('row', { name: /Roti 8 pieces/ })).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Confirm all' }))

    expect(await screen.findByText('1 order confirmed.')).toBeInTheDocument()
    const post = fetchMock.mock.calls.find(
      ([url, init]) => url === '/api/admin/menus/2026-12-10/confirm-all' && init?.method === 'POST',
    )
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({ orderIds: ['o1'] })
  })

  it('cancels a confirmed order only with a reason', async () => {
    const confirmed = { ...adminOrder, order: { ...order, status: 'CONFIRMED' } }
    const fetchMock = mockApi({
      'GET /api/admin/orders?date=2026-12-10&status=CONFIRMED': () => json([confirmed]),
      'POST /api/admin/orders/o1/cancel': () =>
        json({ ...adminOrder, order: { ...order, status: 'CANCELLED' } }),
    })
    renderRoutes(
      [{ path: '/admin/orders', element: <AdminOrdersPage /> }],
      '/admin/orders?date=2026-12-10&show=CONFIRMED',
    )

    await userEvent.click(await screen.findByRole('button', { name: 'Cancel order' }))
    const cancel = screen.getByRole('button', { name: 'Cancel this order' })
    expect(cancel).toBeDisabled()
    await userEvent.type(screen.getByLabelText('Reason (shown to the customer)'), 'Kitchen closed')
    await userEvent.click(cancel)

    await vi.waitFor(() => {
      const call = fetchMock.mock.calls.find(([url]) => url === '/api/admin/orders/o1/cancel')
      expect(JSON.parse(String(call?.[1]?.body))).toEqual({ reason: 'Kitchen closed' })
    })
  })

  it('marks the confirmed orders in view delivered after a check', async () => {
    const confirmed = { ...adminOrder, order: { ...order, status: 'CONFIRMED' } }
    const fetchMock = mockApi({
      'GET /api/admin/orders?date=2026-12-10&status=CONFIRMED': () => json([confirmed]),
      'POST /api/admin/menus/2026-12-10/deliver': () => json({ delivered: 1 }),
    })
    renderRoutes(
      [{ path: '/admin/orders', element: <AdminOrdersPage /> }],
      '/admin/orders?date=2026-12-10&show=CONFIRMED',
    )

    await userEvent.click(await screen.findByRole('button', { name: 'Mark 1 delivered' }))
    const dialog = await screen.findByRole('dialog', { name: 'Mark 1 order delivered?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Mark delivered' }))

    expect(await screen.findByText('1 order marked delivered.')).toBeVisible()
    const call = fetchMock.mock.calls.find(([url]) => url === '/api/admin/menus/2026-12-10/deliver')
    expect(JSON.parse(String(call?.[1]?.body))).toEqual({ orderIds: ['o1'] })
  })

  it('offers Confirm all only for waiting orders and Cancel all for confirmed ones', async () => {
    const confirmed = { ...adminOrder, order: { ...order, status: 'CONFIRMED' } }
    const fetchMock = mockApi({
      [list]: () => json([adminOrder]),
      'GET /api/admin/orders?date=2026-12-10&status=CONFIRMED': () => json([confirmed]),
      'POST /api/admin/menus/2026-12-10/cancel': () => json({ cancelled: 1 }),
    })
    renderRoutes(
      [{ path: '/admin/orders', element: <AdminOrdersPage /> }],
      '/admin/orders?date=2026-12-10',
    )

    expect(await screen.findByRole('button', { name: 'Confirm all placed' })).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Confirmed' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel 1 confirmed' }))
    expect(screen.queryByRole('button', { name: 'Confirm all placed' })).not.toBeInTheDocument()

    const dialog = await screen.findByRole('dialog', { name: 'Cancel 1 confirmed order?' })
    const go = within(dialog).getByRole('button', { name: 'Cancel orders' })
    expect(go).toBeDisabled()
    await userEvent.type(within(dialog).getByLabelText(/Reason/), 'Gas cylinder ran out')
    await userEvent.click(go)

    expect(await screen.findByText('1 order cancelled.')).toBeVisible()
    const call = fetchMock.mock.calls.find(([url]) => url === '/api/admin/menus/2026-12-10/cancel')
    expect(JSON.parse(String(call?.[1]?.body))).toEqual({
      orderIds: ['o1'],
      reason: 'Gas cylinder ran out',
    })
  })

  it('steps through days with the date arrows', async () => {
    mockApi({
      [list]: () => json([]),
      'GET /api/admin/orders?date=2026-12-11&status=PLACED%2CLATE_PLACED': () => json([]),
    })
    const router = renderRoutes(
      [{ path: '/admin/orders', element: <AdminOrdersPage /> }],
      '/admin/orders?date=2026-12-10',
    )
    expect(await screen.findByText('Thu, 10 Dec 2026')).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Next day' }))
    expect(await screen.findByText('Fri, 11 Dec 2026')).toBeVisible()
    expect(router.state.location.search).toContain('date=2026-12-11')
  })
})
