import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { reloadCartForTests, resetCart, useCart } from '@/features/cart/cart'
import { publicMenu } from '@/test/fixtures'
import { clearCookies, json, mockApi, problem } from '@/test/mock-api'
import { renderRoutes } from '@/test/render'
import { MenuPage } from './MenuPage'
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

  it('shows guests the Half and Full prices, the deadline and sold-out dishes', async () => {
    mockApi({ 'GET /api/public/menus/2026-12-10': () => json(publicMenu) })
    renderRoutes(routes, '/menu/2026-12-10')

    expect(
      await screen.findByRole('heading', { name: 'Thursday, 10 December' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/Order by 10:30/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Half tiffin\s*₹60/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Full tiffin\s*₹80/ })).toBeInTheDocument()
    const main = screen.getByRole('group', { name: 'Sabji or dal' })
    expect(within(main).getByRole('button', { name: /Pata Gobi/ })).toBeDisabled()
    // Category names match the catalogue.
    expect(within(main).getByText('Sabji')).toBeVisible()
    expect(within(main).getByText('Dal')).toBeVisible()
    expect(screen.getByRole('group', { name: 'Bread' })).toBeVisible()
    expect(screen.queryByRole('group', { name: 'Rice' })).not.toBeInTheDocument()
  })

  it('builds a Half from a sabji or dal with a bread; tapping a picked item clears it', async () => {
    mockApi({ 'GET /api/public/menus/2026-12-10': () => json(publicMenu) })
    renderRoutes(routes, '/menu/2026-12-10')

    const addHalf = await screen.findByRole('button', { name: 'Add Half tiffin to cart' })
    const main = screen.getByRole('group', { name: 'Sabji or dal' })
    const sev = within(main).getByRole('button', { name: 'Sev Tomato' })
    await userEvent.click(sev)
    expect(sev).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(sev)
    expect(sev).toHaveAttribute('aria-pressed', 'false')

    await userEvent.click(within(main).getByRole('button', { name: 'Mug Dal' }))
    await userEvent.click(
      within(screen.getByRole('group', { name: 'Bread' })).getByRole('button', { name: /^Roti/ }),
    )
    await userEvent.click(addHalf)

    expect(cart().menus['2026-12-10'].tiffins).toEqual([
      { key: 'mug+roti', pairs: [{ dishId: 'mug', baseId: 'roti' }], quantity: 1 },
    ])
  })

  it('builds a Full as the Half plus a dal and a rice', async () => {
    mockApi({ 'GET /api/public/menus/2026-12-10': () => json(publicMenu) })
    renderRoutes(routes, '/menu/2026-12-10')

    await userEvent.click(await screen.findByRole('button', { name: /Full tiffin/ }))
    await userEvent.click(
      within(screen.getByRole('group', { name: 'Sabji or dal' })).getByRole('button', {
        name: 'Sev Tomato',
      }),
    )
    await userEvent.click(
      within(screen.getByRole('group', { name: 'Bread' })).getByRole('button', { name: /^Roti/ }),
    )
    const addFull = screen.getByRole('button', { name: 'Add Full tiffin to cart' })
    expect(addFull).toBeDisabled()
    await userEvent.click(
      within(screen.getByRole('group', { name: 'Dal' })).getByRole('button', { name: 'Mug Dal' }),
    )
    await userEvent.click(
      within(screen.getByRole('group', { name: 'Rice' })).getByRole('button', { name: /^Rice/ }),
    )
    expect(screen.queryByRole('button', { name: 'More' })).not.toBeInTheDocument()
    await userEvent.click(addFull)

    expect(await screen.findByText('Added to your cart.')).toBeInTheDocument()
    expect(cart().menus['2026-12-10'].tiffins).toEqual([
      {
        key: 'sev+roti|mug+rice',
        pairs: [
          { dishId: 'sev', baseId: 'roti' },
          { dishId: 'mug', baseId: 'rice' },
        ],
        quantity: 1,
      },
    ])
  })

  it('offers only Half when the menu has no dal or no rice', async () => {
    mockApi({
      'GET /api/public/menus/2026-12-10': () =>
        json({ ...publicMenu, bases: publicMenu.bases.filter((b) => b.kind === 'BREAD') }),
    })
    renderRoutes(routes, '/menu/2026-12-10')
    expect(await screen.findByRole('button', { name: /Full tiffin/ })).toBeDisabled()
    expect(screen.getByText('Not today: needs dal and rice on the menu')).toBeVisible()
  })

  it('adds extras and hides ordering once the menu is closed', async () => {
    mockApi({ 'GET /api/public/menus/2026-12-10': () => json(publicMenu) })
    renderRoutes(routes, '/menu/2026-12-10')
    const add = await screen.findByRole('button', { name: 'Add Gulab Jamun' })
    await userEvent.click(add)
    await userEvent.click(add)
    expect(cart().menus['2026-12-10'].extras).toEqual([{ extraId: 'jamun', quantity: 2 }])
    expect(screen.getByText('2 in cart')).toBeVisible()
    expect(screen.queryByRole('button', { name: /Fewer/ })).not.toBeInTheDocument()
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

  it('moves between days with the day stepper and says when a day has no menu', async () => {
    mockApi({
      'GET /api/public/menus/2026-12-10': () => json(publicMenu),
      'GET /api/public/menus/2026-12-11': () => problem(404, 'NOT_FOUND'),
    })
    const router = renderRoutes(
      [{ path: '/menu/:date', element: <MenuPage /> }],
      '/menu/2026-12-10',
    )
    await screen.findByRole('heading', { name: 'Thursday, 10 December' })
    await userEvent.click(screen.getByRole('button', { name: 'Next day' }))

    expect(router.state.location.pathname).toBe('/menu/2026-12-11')
    expect(
      await screen.findByText('No menu for Friday, 11 December yet. Try another day.'),
    ).toBeVisible()
  })
})
