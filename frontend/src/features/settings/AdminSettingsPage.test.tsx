import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearCookies, json, mockApi } from '@/test/mock-api'
import { renderRoutes } from '@/test/render'
import { AdminSettingsPage } from './AdminSettingsPage'

const settings = {
  defaultDeadlineTime: '10:30',
  defaultClosingTime: '12:00',
  standardHalfPrice: 60,
  standardFullPrice: 80,
  confirmedByText: '11:00',
  whatsappNumber: '+919876543210',
}
const payment = {
  upiId: 'narushitiffin@okaxis',
  displayName: 'Narushi Tiffin Service',
  enabled: true,
  hasQr: true,
  qrFilename: 'upi-qr.png',
  qrVersion: 'abcd',
}

const routes = [
  {
    path: '/admin/settings',
    element: (
      <>
        <Link to="/admin">Dashboard</Link>
        <AdminSettingsPage />
      </>
    ),
  },
  { path: '/admin', element: <h1>Dashboard page</h1> },
]

function api() {
  return mockApi({
    'GET /api/admin/settings': () => json(settings),
    'GET /api/admin/payment-settings': () => json(payment),
    'PUT /api/admin/settings': () => json({ ...settings, standardHalfPrice: 65 }),
    'PUT /api/admin/payment-settings': () => json({ ...payment, upiId: 'narushi@okhdfc' }),
  })
}
const calls = (fetchMock: ReturnType<typeof api>, url: string) =>
  fetchMock.mock.calls.filter(([u, init]) => u === url && init?.method === 'PUT')

describe('AdminSettingsPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    clearCookies()
  })

  it('saves prices and UPI details with the one Save button, sending only what changed', async () => {
    const fetchMock = api()
    renderRoutes(routes, '/admin/settings')

    const upi = await screen.findByLabelText('UPI ID')
    expect(screen.getAllByRole('button', { name: /^Save/ })).toHaveLength(1)
    await userEvent.clear(upi)
    await userEvent.type(upi, 'narushi@okhdfc')
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByText('Changes saved.')).toBeVisible()
    expect(calls(fetchMock, '/api/admin/settings')).toHaveLength(0)
    const [[, init]] = calls(fetchMock, '/api/admin/payment-settings')
    expect(JSON.parse(String(init?.body))).toEqual({
      upiId: 'narushi@okhdfc',
      displayName: 'Narushi Tiffin Service',
      enabled: true,
    })
  })

  it('asks to save or discard when leaving with unsaved changes', async () => {
    const fetchMock = api()
    const router = renderRoutes(routes, '/admin/settings')

    const half = await screen.findByLabelText('Half tiffin (₹)')
    await userEvent.clear(half)
    await userEvent.type(half, '65')
    await userEvent.click(screen.getByRole('link', { name: 'Dashboard' }))

    let dialog = await screen.findByRole('dialog', { name: 'Save your changes?' })
    await userEvent.keyboard('{Escape}')
    expect(dialog).not.toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/admin/settings')
    expect(half).toHaveValue('65')

    await userEvent.click(screen.getByRole('link', { name: 'Dashboard' }))
    dialog = await screen.findByRole('dialog', { name: 'Save your changes?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('heading', { name: 'Dashboard page' })).toBeVisible()
    const [[, init]] = calls(fetchMock, '/api/admin/settings')
    expect(JSON.parse(String(init?.body))).toMatchObject({ standardHalfPrice: 65 })
  })

  it('leaves without saving after Discard changes', async () => {
    const fetchMock = api()
    renderRoutes(routes, '/admin/settings')

    await userEvent.type(await screen.findByLabelText('UPI ID'), 'x')
    await userEvent.click(screen.getByRole('link', { name: 'Dashboard' }))
    const dialog = await screen.findByRole('dialog', { name: 'Save your changes?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Discard changes' }))

    expect(await screen.findByRole('heading', { name: 'Dashboard page' })).toBeVisible()
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(false)
  })
})
