import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearCookies, json, mockApi, problem } from '@/test/mock-api'
import { renderRoutes } from '@/test/render'
import { SignupPage } from './SignupPage'

const routes = [
  { path: '/signup', element: <SignupPage /> },
  { path: '/', element: <p>home page</p> },
]

async function fillForm(overrides: Partial<Record<string, string>> = {}) {
  const values: Record<string, string> = {
    'Full name': 'Asha Patel',
    'Mobile number': '98765 43210',
    Password: 'tiffin-pass-1',
    'House / flat number': 'B-402',
    'Building, society or company': 'Shivalik Heights',
    Locality: 'Satellite',
    'City area': 'West Ahmedabad',
    Pincode: '380015',
    ...overrides,
  }
  for (const [label, value] of Object.entries(values)) {
    if (value) await userEvent.type(screen.getByLabelText(label), value)
  }
}

describe('SignupPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    clearCookies()
  })

  it('creates the account with the address and goes home to show the approval status', async () => {
    const fetchMock = mockApi({
      'POST /api/auth/signup': () => new Response(null, { status: 201 }),
      'GET /api/me': () => json({ id: 'u1', role: 'CUSTOMER' }),
    })
    renderRoutes(routes, '/signup')

    await fillForm()
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByText('home page')).toBeInTheDocument()
    const signup = fetchMock.mock.calls.find(([url]) => url === '/api/auth/signup')!
    expect(JSON.parse(String(signup[1]?.body))).toMatchObject({
      fullName: 'Asha Patel',
      mobile: '+919876543210',
      address: { pincode: '380015', locality: 'Satellite' },
    })
  })

  it('checks the pincode and password length on the phone', async () => {
    const fetchMock = mockApi({})
    renderRoutes(routes, '/signup')

    await fillForm({ Password: 'short', Pincode: '38001' })
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByText('Enter a 6-digit pincode')).toBeInTheDocument()
    expect(screen.getByText('Use 8 to 72 characters')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('offers to log in when the mobile number already has an account', async () => {
    mockApi({ 'POST /api/auth/signup': () => problem(409, 'MOBILE_TAKEN') })
    renderRoutes(routes, '/signup')

    await fillForm()
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))

    expect(
      await screen.findByText('This mobile number already has an account.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Log in instead' })).toHaveAttribute('href', '/login')
  })

  it('shows the server’s message on the field it is about', async () => {
    mockApi({
      'POST /api/auth/signup': () =>
        problem(400, 'VALIDATION_FAILED', { 'address.locality': 'Locality is too long' }),
    })
    renderRoutes(routes, '/signup')

    await fillForm()
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByText('Locality is too long')).toBeInTheDocument()
  })
})
