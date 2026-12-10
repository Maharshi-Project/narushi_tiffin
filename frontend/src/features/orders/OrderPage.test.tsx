import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { order, publicMenu } from '@/test/fixtures'
import { clearCookies, json, mockApi } from '@/test/mock-api'
import { renderRoutes } from '@/test/render'
import { OrderPage } from './OrderPage'

describe('OrderPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    clearCookies()
  })

  it('confirms the order was placed and when orders are confirmed', async () => {
    mockApi({
      'GET /api/orders/o1': () => json(order),
      'GET /api/public/menus/2026-12-10': () => json(publicMenu),
    })
    renderRoutes([{ path: '/orders/:id', element: <OrderPage /> }], '/orders/o1?placed=1')
    expect(await screen.findByText('Your order is placed.')).toBeInTheDocument()
    expect(await screen.findByText('Orders are usually confirmed by 11:00.')).toBeInTheDocument()
    expect(screen.getByText('Waiting for confirmation')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Change order' })).toHaveAttribute(
      'href',
      '/orders/o1/edit',
    )
  })

  it('cancels an unconfirmed order after asking', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const fetchMock = mockApi({
      'GET /api/orders/o1': () => json(order),
      'POST /api/orders/o1/cancel': () =>
        json({ ...order, status: 'CANCELLED', canCancel: false, canEdit: false }),
    })
    renderRoutes([{ path: '/orders/:id', element: <OrderPage /> }], '/orders/o1')
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel order' }))
    expect(await screen.findByText('This order is cancelled.')).toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([url]) => url === '/api/orders/o1/cancel')).toBe(true)
  })

  it('offers change and cancel requests for a confirmed order', async () => {
    mockApi({
      'GET /api/orders/o1': () =>
        json({
          ...order,
          status: 'CONFIRMED',
          canEdit: false,
          canCancel: false,
          canRequestChange: true,
        }),
    })
    renderRoutes([{ path: '/orders/:id', element: <OrderPage /> }], '/orders/o1')
    expect(await screen.findByRole('link', { name: 'Ask to change' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ask to cancel' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancel order' })).not.toBeInTheDocument()
  })
})
