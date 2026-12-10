import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearCookies, json, mockApi, noContent } from '@/test/mock-api'
import { renderRoutes } from '@/test/render'
import { NotificationsPage } from './NotificationsPage'

const unread = {
  id: 'n1',
  type: 'LATE_ORDER_PLACED',
  title: 'Late order 101226-014',
  body: 'Asha Patel ordered after the deadline for Thu, 10 Dec. Confirm or reject it.',
  link: '/admin/orders?date=2026-12-10',
  readAt: null,
  createdAt: '2026-12-10T05:30:00Z',
}
const read = {
  ...unread,
  id: 'n2',
  type: 'CUSTOMER_SIGNED_UP',
  title: 'New signup',
  body: 'Ravi Shah (C0008) is waiting for approval.',
  link: '/admin/customers',
  readAt: '2026-12-09T12:00:00Z',
}

const routes = [
  { path: '/admin/notifications', element: <NotificationsPage /> },
  { path: '/admin/orders', element: <h1>Orders page</h1> },
]

describe('NotificationsPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    clearCookies()
  })

  it('highlights only unseen notifications and does not mark them read on opening the page', async () => {
    const fetchMock = mockApi({
      'GET /api/notifications': () => json({ unread: 1, items: [unread, read] }),
    })
    renderRoutes(routes, '/admin/notifications')

    const late = await screen.findByRole('button', { name: /Late order 101226-014/ })
    const signup = screen.getByRole('button', { name: /New signup/ })
    expect(late).toHaveAccessibleName(expect.stringContaining('(New)'))
    expect(late.className).toContain('border-primary')
    expect(signup).not.toHaveAccessibleName(expect.stringContaining('(New)'))
    expect(signup.className).toContain('border-border')
    expect(screen.getByText('1 unread')).toBeVisible()
    expect(screen.queryByRole('link', { name: 'View' })).not.toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false)
  })

  it('opens the page a notification is about and marks just that one read', async () => {
    const fetchMock = mockApi({
      'GET /api/notifications': () => json({ unread: 1, items: [unread, read] }),
      'POST /api/notifications/n1/read': () => noContent(),
    })
    const router = renderRoutes(routes, '/admin/notifications')

    await userEvent.click(await screen.findByRole('button', { name: /Late order/ }))

    expect(await screen.findByRole('heading', { name: 'Orders page' })).toBeVisible()
    expect(router.state.location.search).toBe('?date=2026-12-10')
    expect(fetchMock.mock.calls.some(([url]) => url === '/api/notifications/n1/read')).toBe(true)
    expect(fetchMock.mock.calls.some(([url]) => url === '/api/notifications/read-all')).toBe(false)
  })

  it('marks everything read with one button', async () => {
    let items = [unread, read]
    const fetchMock = mockApi({
      'GET /api/notifications': () =>
        json({ unread: items.filter((n) => !n.readAt).length, items }),
      'POST /api/notifications/read-all': () => {
        items = items.map((n) => ({ ...n, readAt: n.readAt ?? '2026-12-10T06:00:00Z' }))
        return noContent()
      },
    })
    renderRoutes(routes, '/admin/notifications')

    await userEvent.click(await screen.findByRole('button', { name: 'Mark all as read' }))

    await vi.waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Mark all as read' })).not.toBeInTheDocument(),
    )
    expect(fetchMock.mock.calls.some(([url]) => url === '/api/notifications/read-all')).toBe(true)
  })
})
