import type { FieldError } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

/** Form errors are either i18n keys (client validation) or ready-made sentences from the API. */
export function useErrorText() {
  const { t, i18n } = useTranslation()
  return (error?: FieldError) => {
    const message = error?.message
    if (!message) return undefined
    return i18n.exists(message) ? (t as (key: string) => string)(message) : message
  }
}
