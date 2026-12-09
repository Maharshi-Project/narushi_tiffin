import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderWithQuery } from '@/test/render'
import { ApiStatus } from './ApiStatus'

function mockFetchJson(body: unknown, status = 200) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status })))
}

describe('ApiStatus', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('shows connected when the API and database are up', async () => {
    mockFetchJson({ status: 'UP', database: 'UP', businessTime: '2026-12-10T10:00:00+05:30' })

    renderWithQuery(<ApiStatus />)

    expect(await screen.findByText('Connected to server')).toBeInTheDocument()
    expect(fetch).toHaveBeenCalledWith(
      'http://localhost:8080/api/health',
      expect.objectContaining({ credentials: 'include' }),
    )
  })

  it('warns when the database is down', async () => {
    mockFetchJson({
      status: 'DEGRADED',
      database: 'DOWN',
      businessTime: '2026-12-10T10:00:00+05:30',
    })

    renderWithQuery(<ApiStatus />)

    expect(
      await screen.findByText('Server is up, but the database is unavailable'),
    ).toBeInTheDocument()
  })

  it('reports when the server cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    renderWithQuery(<ApiStatus />)

    expect(await screen.findByText('Cannot reach the server')).toBeInTheDocument()
  })
})
