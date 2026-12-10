import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { billSummary, contact } from '@/test/fixtures'
import { clearCookies, json, mockApi } from '@/test/mock-api'
import { renderRoutes } from '@/test/render'
import { AdminPaymentsPage } from './AdminPaymentsPage'

const debtor = {
  customer: contact,
  owed: 90,
  overdue: 90,
  oldestUnpaidWeek: '2026-12-07',
  unpaidBills: 1,
}
const account = { customer: contact, owed: 90, bills: [billSummary], payments: [] }

describe('AdminPaymentsPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    clearCookies()
  })

  it('records a payment for a customer who owes, never more than they owe', async () => {
    const fetchMock = mockApi({
      'GET /api/admin/debtors': () => json([debtor]),
      'GET /api/admin/payments': () => json([]),
      'GET /api/admin/customers/c1/account': () => json(account),
      'POST /api/admin/payments': () =>
        json(
          {
            id: 'p1',
            customer: contact,
            amount: 50,
            method: 'CASH',
            paidOn: '2026-12-10',
            reference: null,
            notes: null,
            recordedAt: '2026-12-10T05:00:00Z',
            allocations: [{ billId: 'b1', billNumber: 'W50-2026-C0007', amount: 50 }],
          },
          201,
        ),
    })
    renderRoutes([{ path: '/admin/payments', element: <AdminPaymentsPage /> }], '/admin/payments')

    expect(await screen.findByText('₹90 from final bills')).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: /Asha Patel/ }))
    expect(await screen.findByText('Owes ₹90 now')).toBeVisible()

    const amount = screen.getByLabelText('Amount received (₹)')
    expect(amount).toHaveValue('90')
    await userEvent.clear(amount)
    await userEvent.type(amount, '95')
    await userEvent.click(screen.getByRole('button', { name: 'Record payment' }))
    expect(await screen.findByText('That is more than they owe.')).toBeVisible()

    await userEvent.clear(amount)
    await userEvent.type(amount, '50')
    await userEvent.click(screen.getByRole('button', { name: 'Cash' }))
    await userEvent.click(screen.getByRole('button', { name: 'Record payment' }))

    await vi.waitFor(() => {
      const call = fetchMock.mock.calls.find(
        ([url, init]) => url === '/api/admin/payments' && init?.method === 'POST',
      )
      expect(JSON.parse(String(call?.[1]?.body))).toMatchObject({
        customerId: 'c1',
        amount: 50,
        method: 'CASH',
        reference: null,
      })
    })
  })

  it('confirms a payment that settles the account, after the form goes away', async () => {
    let owed = 90
    mockApi({
      'GET /api/admin/debtors': () => json([debtor]),
      'GET /api/admin/payments': () => json([]),
      'GET /api/admin/customers/c1/account': () => json({ ...account, owed }),
      'POST /api/admin/payments': () => {
        owed = 0
        return json(
          {
            id: 'p2',
            customer: contact,
            amount: 90,
            method: 'UPI',
            paidOn: '2026-12-10',
            reference: null,
            notes: null,
            recordedAt: '2026-12-10T05:00:00Z',
            allocations: [{ billId: 'b1', billNumber: 'W50-2026-C0007', amount: 90 }],
          },
          201,
        )
      },
    })
    renderRoutes([{ path: '/admin/payments', element: <AdminPaymentsPage /> }], '/admin/payments')

    await userEvent.click(await screen.findByRole('button', { name: /Asha Patel/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Record payment' }))

    expect(await screen.findByText('Owes nothing right now.')).toBeVisible()
    expect(screen.queryByLabelText('Amount received (₹)')).not.toBeInTheDocument()
    expect(
      screen.getByText('Payment of ₹90 recorded. Applied to W50-2026-C0007', { exact: false }),
    ).toBeVisible()
  })
})
