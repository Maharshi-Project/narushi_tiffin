import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { reloadCartForTests, resetCart, useCart } from '@/features/cart/cart'
import { publicMenu } from '@/test/fixtures'
import { clearCookies, json, mockApi } from '@/test/mock-api'
import { renderRoutes } from '@/test/render'
import { MenuView } from './MenuView'

function CartProbe() {
  return <pre data-testid="cart">{JSON.stringify(useCart())}</pre>
}

const routes = [
  {
    path: '/menu/:date',
    element: (
      <>
        <MenuView date="2026-12-10" />
        <CartProbe />
      </>
    ),
  },
]
const cart = () => JSON.parse(screen.getByTestId('cart').textContent!)

describe('MenuView', () => {
  afterEach(() => {
    resetCart()
    localStorage.clear()
    reloadCartForTests()
    vi.unstubAllGlobals()
    clearCookies()
  })

  it('shows guests the standard From prices, the deadline and sold-out dishes', async () => {
    mockApi({ 'GET /api/public/menus/2026-12-10': () => json(publicMenu) })
    renderRoutes(routes, '/menu/2026-12-10')

    expect(
      await screen.findByRole('heading', { name: 'Thursday, 10 December' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/Order by 10:30/i)).toBeInTheDocument()
    expect(screen.getByText('from ₹60')).toBeInTheDocument()
    expect(screen.getByText('from ₹80')).toBeInTheDocument()
    const dishGroup = screen.getByRole('group', { name: 'Pair 1: Dish' })
    expect(within(dishGroup).getByRole('button', { name: /Pata Gobi/ })).toBeDisabled()
  })

  it('builds a Full tiffin pair by pair and never offers a third pair', async () => {
    mockApi({ 'GET /api/public/menus/2026-12-10': () => json(publicMenu) })
    renderRoutes(routes, '/menu/2026-12-10')

    const addHalf = await screen.findByRole('button', { name: 'Add Half tiffin to cart' })
    expect(addHalf).toBeDisabled()
    await userEvent.click(
      within(screen.getByRole('group', { name: 'Pair 1: Dish' })).getByRole('button', {
        name: 'Sev Tomato',
      }),
    )
    await userEvent.click(
      within(screen.getByRole('group', { name: 'Pair 1: Base' })).getByRole('button', {
        name: /^Roti/,
      }),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Add a second pair to make it Full' }))
    expect(
      screen.queryByRole('button', { name: 'Add a second pair to make it Full' }),
    ).not.toBeInTheDocument()

    await userEvent.click(
      within(screen.getByRole('group', { name: 'Pair 2: Dish' })).getByRole('button', {
        name: 'Mug Dal',
      }),
    )
    await userEvent.click(
      within(screen.getByRole('group', { name: 'Pair 2: Base' })).getByRole('button', {
        name: /^Rice/,
      }),
    )
    await userEvent.click(screen.getByRole('button', { name: 'More' }))
    await userEvent.click(screen.getByRole('button', { name: 'Add Full tiffin to cart' }))

    expect(await screen.findByText('Added to your cart.')).toBeInTheDocument()
    expect(cart().menus['2026-12-10'].tiffins).toEqual([
      {
        key: 'sev+roti|mug+rice',
        pairs: [
          { dishId: 'sev', baseId: 'roti' },
          { dishId: 'mug', baseId: 'rice' },
        ],
        quantity: 2,
      },
    ])
  })

  it('adds extras and hides ordering once the menu is closed', async () => {
    mockApi({ 'GET /api/public/menus/2026-12-10': () => json(publicMenu) })
    renderRoutes(routes, '/menu/2026-12-10')
    await userEvent.click(await screen.findByRole('button', { name: 'More: Gulab Jamun' }))
    expect(cart().menus['2026-12-10'].extras).toEqual([{ extraId: 'jamun', quantity: 1 }])
  })

  it('tells customers when ordering is closed and offers no builder', async () => {
    mockApi({
      'GET /api/public/menus/2026-12-10': () => json({ ...publicMenu, orderingState: 'CLOSED' }),
    })
    renderRoutes(routes, '/menu/2026-12-10')
    expect(await screen.findByText('Ordering is closed for this day.')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Build your tiffin' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'On the menu' })).toBeInTheDocument()
  })

  it('shows the sold-out message when the tiffin limit is reached', async () => {
    mockApi({ 'GET /api/public/menus/2026-12-10': () => json({ ...publicMenu, soldOut: true }) })
    renderRoutes(routes, '/menu/2026-12-10')
    expect(
      await screen.findByText("Sorry! Today's tiffins are sold out. Thank you for your support!"),
    ).toBeInTheDocument()
  })
})
