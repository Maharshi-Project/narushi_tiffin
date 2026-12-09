import { ApiError } from './api-client'

/**
 * The most useful sentence from a failed API call: the first field message, else the server's explanation (business
 * rule failures such as "Ordering for this day has closed."), else null so callers can show a generic error.
 */
export function apiErrorText(error: unknown): string | null {
  if (!(error instanceof ApiError)) return null
  const field = Object.values(error.fields)[0]
  if (field) return field
  if (error.status >= 500 || error.code === 'UNKNOWN') return null
  return error.message
}
