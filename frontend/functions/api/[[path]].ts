/**
 * Same-origin /api in production (ADR 0008, ADR 0009). Cloudflare Pages runs this only for /api/* (public/_routes.json)
 * and passes the request unchanged to the Spring Boot API on the Oracle VM: method, path, query, body, Cookie and
 * X-XSRF-TOKEN. The answer comes back as it is, so every Set-Cookie header stays separate and the browser keeps
 * first-party cookies on the app's own address.
 *
 * Pages settings (encrypted variables): API_ORIGIN, e.g. https://api.203-0-113-7.sslip.io, and optionally
 * PROXY_SHARED_SECRET, which Caddy on the VM checks so the API only answers traffic that came through here.
 */
export type ProxyEnv = { API_ORIGIN?: string; PROXY_SHARED_SECRET?: string }

const NO_BODY = new Set(['GET', 'HEAD'])

export async function proxy(request: Request, env: ProxyEnv): Promise<Response> {
  if (!env.API_ORIGIN) {
    return new Response('API_ORIGIN is not set', { status: 500 })
  }
  const incoming = new URL(request.url)
  const target = new URL(incoming.pathname + incoming.search, env.API_ORIGIN)

  const headers = new Headers(request.headers)
  headers.delete('host')
  if (env.PROXY_SHARED_SECRET) headers.set('X-Proxy-Secret', env.PROXY_SHARED_SECRET)

  const upstream = await fetch(target, {
    method: request.method,
    headers,
    // Buffered: request bodies here are small (the largest is a 3 MB QR image) and this works on every runtime.
    body: NO_BODY.has(request.method) ? undefined : await request.arrayBuffer(),
    redirect: 'manual',
  })
  return new Response(upstream.body, upstream)
}

export const onRequest = (context: { request: Request; env: ProxyEnv }) =>
  proxy(context.request, context.env)
