import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { publicMenu } from '@/test/fixtures'
import { clearCookies, json, mockApi, problem } from '@/test/mock-api'
import { renderRoutes } from '@/test/render'
import { addTiffin, reloadCartForTests, resetCart, setExtraQuantity, updateCart } from './cart'
import { CartPage } from './CartPage'

const routes = [{ path: '/cart', element: <CartPage /> }]

describe('CartPage', () => {
  afterEach(() => {
    resetCart()
    localStorage.clear()
    reloadCartForTests()
    vi.unstubAllGlobals()
    clearCookies()
  })

  it('lists the tiffins with names and an estimate, and asks guests to log in to order', async () => {
    updateCart((c) =>
      setExtraQuantity(
        addTiffin(c, '2026-12-10', [{ dishId: 'sev', baseId: 'roti' }], 2),
        '2026-12-10',
        'jamun',
        1,
      ),
    )
    mockApi({
      'GET /api/public/menus/2026-12-10': () => json(publicMenu),
      'GET /api/me': () => problem(401, 'UNAUTHENTICATED'),
      'POST /api/auth/refresh': () => problem(401, 'SESSION_EXPIRED'),
    })
    renderRoutes(routes, '/cart')

    expect(await screen.findByText('Sev Tomato + Roti')).toBeInTheDocument()
    expect(screen.getByText('Estimated total ₹135')).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Log in to order' })).toHaveAttribute(
      'href',
      '/login?next=%2Fcart',
    )
  })

  it('stops quantities at 1; Remove takes a line out', async () => {
    updateCart((c) =>
      setExtraQuantity(
        addTiffin(c, '2026-12-10', [{ dishId: 'sev', baseId: 'roti' }], 1),
        '2026-12-10',
        'jamun',
        1,
      ),
    )
    mockApi({
      'GET /api/public/menus/2026-12-10': () => json(publicMenu),
      'GET /api/me': () => problem(401, 'UNAUTHENTICATED'),
      'POST /api/auth/refresh': () => problem(401, 'SESSION_EXPIRED'),
    })
    renderRoutes(routes, '/cart')

    await screen.findByText('Sev Tomato + Roti')
    for (const fewer of screen.getAllByRole('button', { name: 'Fewer' })) {
      expect(fewer).toBeDisabled()
    }
    await userEvent.click(screen.getByRole('button', { name: 'Remove: Sev Tomato + Roti' }))
    expect(screen.queryByText('Sev Tomato + Roti')).not.toBeInTheDocument()
  })

  it('flags lines whose menu is gone', async () => {
    updateCart((c) => addTiffin(c, '2026-12-11', [{ dishId: 'sev', baseId: 'roti' }]))
    mockApi({
      'GET /api/public/menus/2026-12-11': () => problem(404, 'NOT_FOUND'),
      'GET /api/me': () => problem(401, 'UNAUTHENTICATED'),
      'POST /api/auth/refresh': () => problem(401, 'SESSION_EXPIRED'),
    })
    renderRoutes(routes, '/cart')
    expect(await screen.findByText('This menu is no longer available.')).toBeInTheDocument()
  })
})
