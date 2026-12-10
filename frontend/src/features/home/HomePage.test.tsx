import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { approvedCustomer, order, publicMenu } from '@/test/fixtures'
import { clearCookies, json, mockApi } from '@/test/mock-api'
import { renderRoutes } from '@/test/render'
import { AuthLayout } from '../auth/AuthLayout'
import { HomePage } from './HomePage'

const routes = [
  { path: '/', element: <HomePage /> },
  { element: <AuthLayout />, children: [{ path: '/login', element: <p>login form</p> }] },
  { path: '/admin', element: <p>admin dashboard</p> },
]

describe('HomePage', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    clearCookies()
  })

  it('sends visitors who are not logged in to the login page', async () => {
    mockApi({
      'GET /api/me': () => json({ code: 'UNAUTHENTICATED' }, 401),
      'POST /api/auth/refresh': () => json({ code: 'SESSION_EXPIRED' }, 401),
    })
    const router = renderRoutes(routes, '/')
    expect(await screen.findByText('login form')).toBeVisible()
    expect(router.state.location.pathname).toBe('/login')
  })

  it('sends admins to the admin dashboard', async () => {
    mockApi({ 'GET /api/me': () => json({ ...approvedCustomer, role: 'ADMIN', customer: null }) })
    renderRoutes(routes, '/')
    expect(await screen.findByText('admin dashboard')).toBeVisible()
  })

  it("greets a customer with today's menu, an order button and their orders", async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-10T04:00:00Z'))
    mockApi({
      'GET /api/me': () => json(approvedCustomer),
      'GET /api/public/menus': () =>
        json([{ date: '2026-12-10', orderingState: 'OPEN', soldOut: false }]),
      'GET /api/public/menus/2026-12-10': () => json(publicMenu),
      'GET /api/orders': () => json([order]),
      'GET /api/bills': () => json({ owed: 0, overdue: 0, bills: [] }),
      'GET /api/notifications': () => json({ unread: 2, items: [] }),
    })
    renderRoutes(routes, '/')

    expect(await screen.findByRole('heading', { name: 'Hi Asha' })).toBeVisible()
    expect(await screen.findByRole('heading', { name: "Today's menu" })).toBeVisible()
    expect(await screen.findByText('Sev Tomato')).toBeVisible()
    expect(screen.getByRole('link', { name: 'Order now' })).toHaveAttribute(
      'href',
      '/menu/2026-12-10',
    )
    expect(await screen.findByRole('link', { name: /Thu, 10 Dec/ })).toHaveAttribute(
      'href',
      '/orders/o1',
    )
  })

  it('takes someone already logged in away from the login page', async () => {
    mockApi({ 'GET /api/me': () => json({ ...approvedCustomer, role: 'ADMIN', customer: null }) })
    renderRoutes(routes, '/login')
    expect(await screen.findByText('admin dashboard')).toBeVisible()
  })
})
