import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearCookies, json, mockApi, noContent } from '@/test/mock-api'
import { renderRoutes } from '@/test/render'
import { AdminCustomersPage } from './AdminCustomersPage'

const pending = {
  id: 'c1',
  customerCode: 'C0007',
  fullName: 'Asha Patel',
  mobile: '+919876543210',
  approvalStatus: 'PENDING',
  approvalNote: null,
  signedUpAt: '2026-12-09T10:00:00Z',
  decidedAt: null,
  defaultAddress: {
    id: 'a1',
    houseNumber: 'B-402',
    buildingOrSociety: 'Shivalik Heights',
    locality: 'Satellite',
    cityArea: 'West Ahmedabad',
    pincode: '380061',
    isDefault: true,
    pincodeServed: false,
  },
}

const routes = [{ path: '/admin/customers', element: <AdminCustomersPage /> }]

describe('AdminCustomersPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    clearCookies()
  })

  it('flags a pincode that is not served yet and approves with one tap', async () => {
    let list = [pending]
    const fetchMock = mockApi({
      'GET /api/admin/customers?status=PENDING': () => json(list),
      'POST /api/admin/customers/c1/approve': () => {
        list = []
        return noContent()
      },
    })
    renderRoutes(routes, '/admin/customers')

    const card = await screen.findByRole('article', { name: 'Asha Patel' })
    expect(within(card).getByText('New pincode — add it before approving')).toBeInTheDocument()
    expect(within(card).getByRole('link', { name: /98765 43210/ })).toHaveAttribute(
      'href',
      'tel:+919876543210',
    )

    await userEvent.click(within(card).getByRole('button', { name: 'Approve' }))

    expect(await screen.findByText('No customers here.')).toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([url]) => url === '/api/admin/customers/c1/approve')).toBe(
      true,
    )
  })

  it('asks for an optional reason before rejecting', async () => {
    const fetchMock = mockApi({
      'GET /api/admin/customers?status=PENDING': () => json([pending]),
      'POST /api/admin/customers/c1/reject': () => noContent(),
    })
    renderRoutes(routes, '/admin/customers')

    await userEvent.click(await screen.findByRole('button', { name: 'Reject' }))
    await userEvent.type(screen.getByLabelText(/Reason/), 'Outside delivery area')
    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }))

    await vi.waitFor(() => {
      const reject = fetchMock.mock.calls.find(([url]) => url === '/api/admin/customers/c1/reject')
      expect(JSON.parse(String(reject?.[1]?.body))).toEqual({ note: 'Outside delivery area' })
    })
  })

  it('shows a temporary password with a WhatsApp link after a reset', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    mockApi({
      'GET /api/admin/customers?status=PENDING': () => json([pending]),
      'POST /api/admin/users/c1/reset-password': () =>
        json({ userId: 'c1', temporaryPassword: 'abcde-fghjk' }),
    })
    renderRoutes(routes, '/admin/customers')

    await userEvent.click(await screen.findByRole('button', { name: 'Reset password' }))

    expect(await screen.findByText(/abcde-fghjk/)).toBeInTheDocument()
    const whatsapp = screen.getByRole('link', { name: 'Send on WhatsApp' })
    expect(whatsapp.getAttribute('href')).toMatch(
      /^https:\/\/wa\.me\/919876543210\?text=.*abcde-fghjk/,
    )
  })

  it('finds customers by search and approves the selected ones together', async () => {
    const ravi = {
      ...pending,
      id: 'c2',
      customerCode: 'C0008',
      fullName: 'Ravi Shah',
      mobile: '+919812345678',
      defaultAddress: { ...pending.defaultAddress, pincodeServed: true },
    }
    const fetchMock = mockApi({
      'GET /api/admin/customers?status=PENDING': () => json([pending, ravi]),
      'POST /api/admin/customers/approve': () => json({ approved: 1 }),
    })
    renderRoutes(routes, '/admin/customers')

    expect(await screen.findByRole('button', { name: 'Approve all 2' })).toBeVisible()
    await userEvent.type(screen.getByLabelText('Search by name, code, mobile or pincode'), 'ravi')
    expect(screen.queryByRole('article', { name: 'Asha Patel' })).not.toBeInTheDocument()
    await userEvent.clear(screen.getByLabelText('Search by name, code, mobile or pincode'))

    expect(screen.queryByRole('checkbox', { name: 'Select all shown' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Asha Patel' }))
    expect(screen.getByRole('checkbox', { name: 'Select all shown' })).not.toBeChecked()
    await userEvent.click(screen.getByRole('button', { name: 'Approve selected (1)' }))
    const dialog = await screen.findByRole('dialog', { name: 'Approve 1 customer?' })
    expect(
      within(dialog).getByText('1 of them has a pincode you do not deliver to yet.'),
    ).toBeVisible()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Approve' }))

    expect(await screen.findByText('1 customer approved.')).toBeVisible()
    const call = fetchMock.mock.calls.find(([url]) => url === '/api/admin/customers/approve')
    expect(JSON.parse(String(call?.[1]?.body))).toEqual({ customerIds: ['c1'] })
  })

  it('blocks several approved customers with one note', async () => {
    const approved = { ...pending, approvalStatus: 'APPROVED' }
    const fetchMock = mockApi({
      'GET /api/admin/customers?status=PENDING': () => json([]),
      'GET /api/admin/customers?status=APPROVED': () => json([approved]),
      'POST /api/admin/customers/block': () => json({ blocked: 1 }),
    })
    renderRoutes(routes, '/admin/customers')

    await userEvent.click(await screen.findByRole('button', { name: 'Approved' }))
    expect(screen.queryByRole('button', { name: /Block selected/ })).not.toBeInTheDocument()
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Select Asha Patel' }))
    expect(screen.getByRole('checkbox', { name: 'Select all shown' })).toBeChecked()
    await userEvent.click(screen.getByRole('button', { name: 'Block selected (1)' }))
    const dialog = await screen.findByRole('dialog', { name: 'Block 1 customer?' })
    await userEvent.type(within(dialog).getByLabelText(/Reason/), 'Unpaid bills')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Block' }))

    await vi.waitFor(() => {
      const call = fetchMock.mock.calls.find(([url]) => url === '/api/admin/customers/block')
      expect(JSON.parse(String(call?.[1]?.body))).toEqual({
        customerIds: ['c1'],
        note: 'Unpaid bills',
      })
    })
  })
})
