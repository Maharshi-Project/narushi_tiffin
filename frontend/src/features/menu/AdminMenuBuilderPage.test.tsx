import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearCookies, json, mockApi, problem } from '@/test/mock-api'
import { renderRoutes } from '@/test/render'
import type { AdminMenu } from './api'
import { AdminMenuBuilderPage } from './AdminMenuBuilderPage'

const catalogue = [
  {
    id: 'c-sev',
    kind: 'SABJI',
    name: 'Sev Tomato',
    description: null,
    setSize: null,
    price: null,
    active: true,
  },
  {
    id: 'c-roti',
    kind: 'BREAD',
    name: 'Roti',
    description: null,
    setSize: 4,
    price: null,
    active: true,
  },
  {
    id: 'c-old',
    kind: 'DAL',
    name: 'Old Dal',
    description: null,
    setSize: null,
    price: null,
    active: false,
  },
]
const settings = {
  defaultDeadlineTime: '10:30',
  defaultClosingTime: '12:00',
  standardHalfPrice: 60,
  standardFullPrice: 80,
  confirmedByText: '11:00',
  whatsappNumber: null,
}
const date = '2099-12-10'

function savedMenu(
  body: { items: { catalogueItemId: string; itemLimit: number | null; available: boolean }[] },
  status: AdminMenu['status'] = 'DRAFT',
): AdminMenu {
  return {
    date,
    status,
    deadlineTime: '10:30',
    closingTime: '12:00',
    deadlineAt: `${date}T05:00:00Z`,
    closingAt: `${date}T06:30:00Z`,
    lateOrdersEnabled: true,
    tiffinLimit: null,
    heldTiffins: 0,
    publishedAt: status === 'PUBLISHED' ? '2099-12-09T10:00:00Z' : null,
    orderingState: 'OPEN',
    editable: true,
    items: body.items.map((i, n) => {
      const c = catalogue.find((x) => x.id === i.catalogueItemId)!
      return {
        id: `m${n}`,
        catalogueItemId: c.id,
        kind: c.kind as AdminMenu['items'][number]['kind'],
        name: c.name,
        description: null,
        setSize: c.setSize,
        price: null,
        catalogueActive: true,
        itemLimit: i.itemLimit,
        available: i.available,
        inUse: false,
        held: 0,
      }
    }),
  }
}

describe('AdminMenuBuilderPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    clearCookies()
  })

  it('builds a new menu from switched-on catalogue items, saves and publishes it', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    let saved: AdminMenu | null = null
    const fetchMock = mockApi({
      [`GET /api/admin/menus/${date}`]: () => (saved ? json(saved) : problem(404, 'NOT_FOUND')),
      'GET /api/admin/settings': () => json(settings),
      'GET /api/admin/catalogue': () => json(catalogue),
      [`PUT /api/admin/menus/${date}`]: (init) => {
        saved = savedMenu(JSON.parse(String(init?.body)))
        return json(saved)
      },
      [`POST /api/admin/menus/${date}/publish`]: () => {
        saved = { ...saved!, status: 'PUBLISHED', publishedAt: '2099-12-09T10:00:00Z' }
        return json(saved)
      },
    })
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL, init?: RequestInit) =>
        String(input).startsWith('/api/admin/menus?')
          ? Promise.resolve(json([]))
          : fetchMock(input, init),
      ),
    )
    renderRoutes(
      [{ path: '/admin/menus/:date', element: <AdminMenuBuilderPage /> }],
      `/admin/menus/${date}`,
    )

    expect(await screen.findByText('New menu. Nothing is saved yet.')).toBeInTheDocument()
    expect(screen.getByLabelText('Deadline')).toHaveValue('10:30')
    expect(screen.queryByRole('button', { name: 'Old Dal' })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Sev Tomato' }))
    await userEvent.click(screen.getByRole('button', { name: 'Roti' }))
    await userEvent.type(screen.getByLabelText('Max pairs (optional)'), '40')
    await userEvent.click(screen.getByRole('button', { name: 'Publish' }))

    expect(
      await screen.findByText('Published. Share the menu link with your customers.'),
    ).toBeInTheDocument()
    const put = fetchMock.mock.calls.find(
      ([url, init]) => url === `/api/admin/menus/${date}` && init?.method === 'PUT',
    )
    expect(JSON.parse(String(put?.[1]?.body))).toEqual({
      deadlineTime: '10:30',
      closingTime: '12:00',
      lateOrdersEnabled: true,
      tiffinLimit: null,
      items: [
        { catalogueItemId: 'c-sev', itemLimit: 40, available: true },
        { catalogueItemId: 'c-roti', itemLimit: null, available: true },
      ],
    })
  })

  it('stops a deadline after the closing time before calling the API', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input)
        if (url.startsWith('/api/admin/menus?')) return json([])
        if (url === `/api/admin/menus/${date}`) return problem(404, 'NOT_FOUND')
        if (url === '/api/admin/settings') return json(settings)
        if (url === '/api/admin/catalogue') return json(catalogue)
        throw new Error(`Unexpected request: ${url}`)
      }),
    )
    renderRoutes(
      [{ path: '/admin/menus/:date', element: <AdminMenuBuilderPage /> }],
      `/admin/menus/${date}`,
    )

    const deadline = await screen.findByLabelText('Deadline')
    await userEvent.clear(deadline)
    await userEvent.type(deadline, '12:30')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(
      await screen.findByText('The deadline must not be after the closing time'),
    ).toBeInTheDocument()
  })
})
