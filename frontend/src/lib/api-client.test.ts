import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearCookies, json, mockApi, noContent, problem } from '@/test/mock-api'
import { ApiError, apiFetch } from './api-client'

describe('apiFetch', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    clearCookies()
  })

  it('fetches the CSRF token once and sends it on state-changing requests', async () => {
    const fetchMock = mockApi({ 'POST /api/things': () => noContent() })

    await apiFetch('/api/things', { method: 'POST', body: { a: 1 } })
    await apiFetch('/api/things', { method: 'POST', body: { a: 2 } })

    const csrfCalls = fetchMock.mock.calls.filter(([url]) => url === '/api/auth/csrf')
    expect(csrfCalls).toHaveLength(1)
    const [, init] = fetchMock.mock.calls.at(-1)!
    expect(init?.headers).toMatchObject({
      'X-XSRF-TOKEN': 'test-csrf-token',
      'Content-Type': 'application/json',
    })
    expect(init?.credentials).toBe('same-origin')
  })

  it('silently renews an expired session and retries the request', async () => {
    let calls = 0
    const fetchMock = mockApi({
      'GET /api/me': () => (++calls === 1 ? problem(401, 'UNAUTHENTICATED') : json({ id: 'u1' })),
      'POST /api/auth/refresh': () => noContent(),
    })

    await expect(apiFetch('/api/me')).resolves.toEqual({ id: 'u1' })
    expect(fetchMock.mock.calls.map(([url]) => url)).toContain('/api/auth/refresh')
  })

  it('shares one refresh between requests that expire together', async () => {
    let refreshed = false
    const fetchMock = mockApi({
      'GET /api/a': () => (refreshed ? json('a') : problem(401, 'UNAUTHENTICATED')),
      'GET /api/b': () => (refreshed ? json('b') : problem(401, 'UNAUTHENTICATED')),
      'POST /api/auth/refresh': async () => {
        refreshed = true
        return noContent()
      },
    })

    await Promise.all([apiFetch('/api/a'), apiFetch('/api/b')])

    expect(fetchMock.mock.calls.filter(([url]) => url === '/api/auth/refresh')).toHaveLength(1)
  })

  it('reports the problem code and field messages when the session cannot be renewed', async () => {
    mockApi({
      'GET /api/me': () => problem(401, 'UNAUTHENTICATED'),
      'POST /api/auth/refresh': () => problem(401, 'SESSION_EXPIRED'),
    })
    await expect(apiFetch('/api/me')).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHENTICATED',
    })

    mockApi({
      'POST /api/x': () =>
        problem(400, 'VALIDATION_FAILED', { pincode: 'Enter a 6-digit pincode' }),
    })
    const error = await apiFetch('/api/x', { method: 'POST', body: {} }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).fields).toEqual({ pincode: 'Enter a 6-digit pincode' })
  })

  it('does not send a change while offline and says nothing was sent', async () => {
    const fetchMock = mockApi({ 'POST /api/orders': () => noContent() })
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    try {
      const error = await apiFetch('/api/orders', { method: 'POST', body: {} }).catch((e) => e)
      expect(error).toBeInstanceOf(ApiError)
      expect((error as ApiError).code).toBe('OFFLINE')
      expect((error as ApiError).message).toMatch(/Nothing was sent/)
      expect(fetchMock).not.toHaveBeenCalled()
    } finally {
      vi.restoreAllMocks()
    }
  })

  it('turns a failed connection into a clear offline error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    const error = await apiFetch('/api/me').catch((e) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).code).toBe('OFFLINE')
    expect((error as ApiError).message).toBe(
      'Could not reach the server. Check your connection and try again.',
    )
  })
})
