import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { billDetail, paymentInfo } from '@/test/fixtures'
import { clearCookies, json, mockApi } from '@/test/mock-api'
import { renderRoutes } from '@/test/render'
import { BillPage } from './BillPage'

describe('BillPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    clearCookies()
  })

  it('shows the bill like a receipt with the original QR to pay the balance', async () => {
    mockApi({
      'GET /api/bills/b1': () => json(billDetail),
      'GET /api/payment-info': () => json(paymentInfo),
    })
    renderRoutes([{ path: '/my-bills/:id', element: <BillPage /> }], '/my-bills/b1')

    expect(await screen.findByRole('heading', { name: 'Mon, 7 Dec to Sat, 12 Dec' })).toBeVisible()
    expect(screen.getByText('Late delivery on Tuesday')).toBeVisible()
    expect(screen.getByText('Balance to pay').nextElementSibling).toHaveTextContent('₹90')

    const qr = await screen.findByRole('img', { name: 'UPI QR code for Narushi Tiffin' })
    expect(qr).toHaveAttribute('src', '/api/payment-info/qr?v=abcd1234')
    expect(screen.getByRole('link', { name: 'Download QR' })).toHaveAttribute(
      'href',
      '/api/payment-info/qr?v=abcd1234&download=true',
    )
    expect(screen.getByRole('link', { name: 'Send screenshot on WhatsApp' })).toHaveAttribute(
      'href',
      `https://wa.me/919800000000?text=${encodeURIComponent('Hi, I paid ₹90 for bill W50-2026-C0007. Screenshot attached.')}`,
    )
  })

  it('shows no payment panel when nothing is left to pay', async () => {
    mockApi({
      'GET /api/bills/b1': () =>
        json({
          ...billDetail,
          bill: { ...billDetail.bill, paid: 190, balance: 0, settlement: 'PAID' },
        }),
    })
    renderRoutes([{ path: '/my-bills/:id', element: <BillPage /> }], '/my-bills/b1')

    expect(await screen.findByText('Fully paid')).toBeVisible()
    expect(screen.queryByText('How to pay')).not.toBeInTheDocument()
  })
})
