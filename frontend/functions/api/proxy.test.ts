// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { proxy } from './[[path]]'

const env = { API_ORIGIN: 'https://api.example.test', PROXY_SHARED_SECRET: 's3cret' }

function upstream(response: Response) {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(response)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('/api proxy (Cloudflare Pages Function)', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('passes the request to the API unchanged, with the shared secret', async () => {
    const fetchMock = upstream(new Response('{}', { status: 201 }))
    const request = new Request('https://narushi.pages.dev/api/orders?x=1', {
      method: 'POST',
      headers: {
        Cookie: 'nt_access=a; XSRF-TOKEN=t',
        'X-XSRF-TOKEN': 't',
        'Content-Type': 'application/json',
      },
      body: '{"a":1}',
    })

    const response = await proxy(request, env)

    expect(response.status).toBe(201)
    const [url, init] = fetchMock.mock.calls[0]!
    expect(String(url)).toBe('https://api.example.test/api/orders?x=1')
    expect(init?.method).toBe('POST')
    expect(init?.redirect).toBe('manual')
    const headers = new Headers(init?.headers)
    expect(headers.get('cookie')).toBe('nt_access=a; XSRF-TOKEN=t')
    expect(headers.get('x-xsrf-token')).toBe('t')
    expect(headers.get('x-proxy-secret')).toBe('s3cret')
    expect(headers.has('host')).toBe(false)
    expect(new TextDecoder().decode(init?.body as ArrayBuffer)).toBe('{"a":1}')
  })

  it('keeps every Set-Cookie header separate, so login stores all its cookies', async () => {
    const answer = new Response(null, { status: 204 })
    answer.headers.append('Set-Cookie', 'nt_access=a; Path=/; HttpOnly; Secure; SameSite=Lax')
    answer.headers.append(
      'Set-Cookie',
      'nt_refresh=r; Path=/api/auth; HttpOnly; Secure; SameSite=Lax',
    )
    answer.headers.append('Set-Cookie', 'XSRF-TOKEN=t; Path=/; Secure; SameSite=Lax')
    upstream(answer)

    const response = await proxy(
      new Request('https://narushi.pages.dev/api/auth/login', { method: 'POST', body: '{}' }),
      env,
    )

    expect(response.status).toBe(204)
    expect(response.headers.getSetCookie()).toHaveLength(3)
  })

  it('passes a 3 MB QR upload through byte for byte', async () => {
    const fetchMock = upstream(new Response(null, { status: 200 }))
    const bytes = new Uint8Array(3 * 1024 * 1024).map((_, i) => i % 251)
    const form = new FormData()
    form.append('file', new Blob([bytes], { type: 'image/png' }), 'qr.png')
    const request = new Request('https://narushi.pages.dev/api/admin/payment-settings/qr', {
      method: 'POST',
      body: form,
    })
    const sent = await request.clone().arrayBuffer()

    await proxy(request, env)

    const [, init] = fetchMock.mock.calls[0]!
    expect(new Uint8Array(init?.body as ArrayBuffer)).toEqual(new Uint8Array(sent))
    expect(new Headers(init?.headers).get('content-type')).toMatch(
      /^multipart\/form-data; boundary=/,
    )
  })

  it('sends no body for GET and no secret when none is set', async () => {
    const fetchMock = upstream(new Response('[]'))
    await proxy(new Request('https://narushi.pages.dev/api/public/menus'), {
      API_ORIGIN: env.API_ORIGIN,
    })
    const [, init] = fetchMock.mock.calls[0]!
    expect(init?.body).toBeUndefined()
    expect(new Headers(init?.headers).has('x-proxy-secret')).toBe(false)
  })

  it('fails clearly when the API address is not configured', async () => {
    const response = await proxy(new Request('https://narushi.pages.dev/api/health'), {})
    expect(response.status).toBe(500)
  })
})
