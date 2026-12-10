import i18n from '@/lib/i18n'

/**
 * Calls the Spring Boot API on the app's own origin under /api (ADR 0008). The backend is the only authority for
 * business data. Handles the CSRF header and silently renews the 15-minute access token once per 401.
 */

export type ProblemBody = {
  code?: string
  detail?: string
  fields?: Record<string, string>
}

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly fields: Record<string, string>

  constructor(status: number, body: ProblemBody | null, fallback: string) {
    super(body?.detail ?? fallback)
    this.name = 'ApiError'
    this.status = status
    this.code = body?.code ?? 'UNKNOWN'
    this.fields = body?.fields ?? {}
  }
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

function readCookie(name: string): string | null {
  const match = document.cookie.split('; ').find((c) => c.startsWith(`${name}=`))
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null
}

async function ensureCsrfToken(force = false): Promise<string | null> {
  if (force || !readCookie('XSRF-TOKEN')) {
    await fetch('/api/auth/csrf', { credentials: 'same-origin' })
  }
  return readCookie('XSRF-TOKEN')
}

let refreshing: Promise<boolean> | null = null

/** One shared refresh for all requests that hit an expired access token at the same time. */
function refreshSession(): Promise<boolean> {
  refreshing ??= (async () => {
    try {
      const token = await ensureCsrfToken()
      const response = await fetch('/api/auth/refresh', {
        method: 'POST',
        credentials: 'same-origin',
        headers: token ? { 'X-XSRF-TOKEN': token } : {},
      })
      return response.ok
    } finally {
      refreshing = null
    }
  })()
  return refreshing
}

async function parseProblem(response: Response): Promise<ProblemBody | null> {
  try {
    return (await response.json()) as ProblemBody
  } catch {
    return null
  }
}

type RequestOptions = {
  method?: string
  body?: unknown
}

/** No connection: the request was not sent (offline) or never reached the server. Nothing is retried later. */
export const OFFLINE = 'OFFLINE'

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method ?? 'GET'
  if (!SAFE_METHODS.has(method) && typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new ApiError(0, { code: OFFLINE, detail: i18n.t('offline.action') }, 'Offline')
  }
  const send = async (forceCsrf = false) => {
    const headers: Record<string, string> = { Accept: 'application/json' }
    const isForm = options.body instanceof FormData
    // A FormData body sets its own multipart Content-Type with the boundary.
    if (options.body !== undefined && !isForm) headers['Content-Type'] = 'application/json'
    if (!SAFE_METHODS.has(method)) {
      const token = await ensureCsrfToken(forceCsrf)
      if (token) headers['X-XSRF-TOKEN'] = token
    }
    return fetch(path, {
      method,
      credentials: 'same-origin',
      headers,
      body:
        options.body === undefined
          ? undefined
          : options.body instanceof FormData
            ? options.body
            : JSON.stringify(options.body),
    })
  }

  let response: Response
  try {
    response = await send()
  } catch {
    // fetch only rejects when the request could not be made at all (no network, server unreachable).
    throw new ApiError(0, { code: OFFLINE, detail: i18n.t('offline.network') }, 'Network error')
  }
  if (response.status === 403) {
    const problem = await parseProblem(response.clone())
    if (problem?.code === 'CSRF_INVALID') response = await send(true)
  }
  if (response.status === 401 && !path.startsWith('/api/auth/') && (await refreshSession())) {
    response = await send()
  }

  if (!response.ok) {
    throw new ApiError(response.status, await parseProblem(response), `${method} ${path} failed`)
  }
  if (response.status === 204 || response.headers.get('Content-Length') === '0') {
    return undefined as T
  }
  const text = await response.text()
  return (text ? JSON.parse(text) : undefined) as T
}
