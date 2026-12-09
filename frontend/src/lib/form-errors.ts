import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { ApiError } from './api-client'

/**
 * Shows the API's per-field validation messages on the matching form fields. Returns true when the error was a field
 * error, so callers can fall back to a general message otherwise.
 */
export function applyServerFieldErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
): boolean {
  if (!(error instanceof ApiError) || Object.keys(error.fields).length === 0) return false
  for (const [field, message] of Object.entries(error.fields)) {
    setError(field as Path<T>, { type: 'server', message })
  }
  return true
}
