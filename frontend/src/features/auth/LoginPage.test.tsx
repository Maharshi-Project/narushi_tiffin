import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearCookies, json, mockApi, noContent, problem } from '@/test/mock-api'
import { renderRoutes } from '@/test/render'
import { LoginPage } from './LoginPage'

const routes = [
  { path: '/login', element: <LoginPage /> },
  { path: '/', element: <p>home page</p> },
  { path: '/account', element: <p>account page</p> },
  { path: '/cart', element: <p>cart page</p> },
  { path: '/admin', element: <p>admin dashboard</p> },
]

describe('LoginPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    clearCookies()
  })

  it('validates the mobile number before calling the API', async () => {
    const fetchMock = mockApi({})
    renderRoutes(routes, '/login')

    await userEvent.type(screen.getByLabelText('Mobile number'), '12345')
    await userEvent.type(screen.getByLabelText('Password'), 'whatever')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByText('Enter a 10-digit Indian mobile number')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('shows a clear message for a wrong password', async () => {
    mockApi({ 'POST /api/auth/login': () => problem(401, 'INVALID_CREDENTIALS') })
    renderRoutes(routes, '/login')

    await userEvent.type(screen.getByLabelText('Mobile number'), '98765 43210')
    await userEvent.type(screen.getByLabelText('Password'), 'wrong-one')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Mobile number or password is wrong.',
    )
  })

  it('sends the normalised number and returns to the page the user came from', async () => {
    const fetchMock = mockApi({
      'POST /api/auth/login': () => noContent(),
      'GET /api/me': () => json({ id: 'u1', role: 'CUSTOMER' }),
    })
    const router = renderRoutes(routes, '/login?next=%2Faccount')

    await userEvent.type(screen.getByLabelText('Mobile number'), '098765 43210')
    await userEvent.type(screen.getByLabelText('Password'), 'tiffin-pass-1')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByText('account page')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/account')
    const login = fetchMock.mock.calls.find(([url]) => url === '/api/auth/login')!
    expect(JSON.parse(String(login[1]?.body))).toEqual({
      mobile: '+919876543210',
      password: 'tiffin-pass-1',
    })
  })

  it('never redirects off-site after login', async () => {
    mockApi({ 'POST /api/auth/login': () => noContent(), 'GET /api/me': () => json({ id: 'u1' }) })
    const router = renderRoutes(routes, '/login?next=%2F%2Fevil.example')

    await userEvent.type(screen.getByLabelText('Mobile number'), '9876543210')
    await userEvent.type(screen.getByLabelText('Password'), 'tiffin-pass-1')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByText('home page')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/')
  })

  it('always takes an admin to the dashboard, even from a customer page', async () => {
    mockApi({
      'POST /api/auth/login': () => noContent(),
      'GET /api/me': () => json({ id: 'a1', role: 'ADMIN', mustChangePassword: false }),
    })
    const router = renderRoutes(routes, '/login?next=%2Fcart')

    await userEvent.type(screen.getByLabelText('Mobile number'), '98765 43210')
    await userEvent.type(screen.getByLabelText('Password'), 'tiffin-pass-1')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByText('admin dashboard')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/admin')
  })
})
