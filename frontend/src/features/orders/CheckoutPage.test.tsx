import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { addTiffin, reloadCartForTests, resetCart, updateCart, useCart } from '@/features/cart/cart'
import { approvedCustomer, order, publicMenu, servedAddress } from '@/test/fixtures'
import { clearCookies, json, mockApi } from '@/test/mock-api'
import { renderRoutes } from '@/test/render'
import { CheckoutPage } from './CheckoutPage'

function CartProbe() {
  return <pre data-testid="cart">{JSON.stringify(useCart())}</pre>
}

describe('CheckoutPage', () => {
  afterEach(() => {
    resetCart()
    localStorage.clear()
    sessionStorage.clear()
    reloadCartForTests()
    vi.unstubAllGlobals()
    clearCookies()
  })

  it('prices tiffins with the chosen area, places the order once and empties that day', async () => {
    updateCart((c) => addTiffin(c, '2026-12-10', [{ dishId: 'sev', baseId: 'roti' }], 2))
    const fetchMock = mockApi({
      'GET /api/me': () => json(approvedCustomer),
      'GET /api/public/menus/2026-12-10': () => json(publicMenu),
      'GET /api/me/addresses': () =>
        json([
          servedAddress,
          {
            ...servedAddress,
            id: 'ad2',
            label: 'Office',
            isDefault: false,
            pincodeServed: false,
            locationCharge: null,
            pincode: '382210',
          },
        ]),
      'POST /api/orders': () => json(order, 201),
    })
    const router = renderRoutes(
      [
        {
          path: '/checkout/:date',
          element: (
            <>
              <CheckoutPage />
              <CartProbe />
            </>
          ),
        },
        {
          path: '/orders/:id',
          element: (
            <>
              <p>order page</p>
              <CartProbe />
            </>
          ),
        },
      ],
      '/checkout/2026-12-10',
    )

    expect(await screen.findByText('Total ₹140')).toBeInTheDocument()
    expect(screen.getByText('₹70 each')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Office/ })).toBeDisabled()
    expect(
      screen.getByText('No payment now. You pay through your weekly bill.'),
    ).toBeInTheDocument()

    await userEvent.type(screen.getByLabelText('Note for the kitchen (optional)'), 'Less spicy')
    await userEvent.click(screen.getByRole('button', { name: 'Place order' }))

    expect(await screen.findByText('order page')).toBeInTheDocument()
    expect(router.state.location.search).toBe('?placed=1')
    expect(JSON.parse(screen.getByTestId('cart').textContent!)).toEqual({ menus: {} })
    const post = fetchMock.mock.calls.find(
      ([url, init]) => url === '/api/orders' && init?.method === 'POST',
    )!
    const body = JSON.parse(String(post[1]?.body))
    expect(body).toMatchObject({
      menuDate: '2026-12-10',
      order: {
        addressId: 'ad1',
        note: 'Less spicy',
        tiffins: [{ pairs: [{ dishId: 'sev', baseId: 'roti' }], quantity: 2 }],
        extras: [],
      },
    })
    expect(body.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/)
  })

  it('shows the server reason when an order is refused', async () => {
    updateCart((c) => addTiffin(c, '2026-12-10', [{ dishId: 'sev', baseId: 'roti' }], 1))
    mockApi({
      'GET /api/me': () => json(approvedCustomer),
      'GET /api/public/menus/2026-12-10': () => json(publicMenu),
      'GET /api/me/addresses': () => json([servedAddress]),
      'POST /api/orders': () =>
        json(
          {
            status: 409,
            code: 'SOLD_OUT',
            detail: "Sorry! Today's tiffins are sold out. Thank you for your support!",
          },
          409,
        ),
    })
    renderRoutes([{ path: '/checkout/:date', element: <CheckoutPage /> }], '/checkout/2026-12-10')
    await userEvent.click(await screen.findByRole('button', { name: 'Place order' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Sorry! Today's tiffins are sold out.",
    )
  })
})
