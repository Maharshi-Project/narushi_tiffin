import { CircleAlert, CircleCheck, LoaderCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useHealth } from './useHealth'

/** Shows whether the PWA can reach the Spring Boot API (Milestone 0 exit check). */
export function ApiStatus() {
  const { t } = useTranslation()
  const health = useHealth()

  if (health.isPending) {
    return (
      <p role="status" className="text-muted flex items-center gap-2">
        <LoaderCircle aria-hidden className="size-4 animate-spin" />
        {t('apiStatus.checking')}
      </p>
    )
  }

  if (health.isError) {
    return (
      <p role="status" className="text-danger flex items-center gap-2">
        <CircleAlert aria-hidden className="size-4" />
        {t('apiStatus.down')}
      </p>
    )
  }

  const up = health.data.status === 'UP'
  return (
    <p role="status" className={`flex items-center gap-2 ${up ? 'text-success' : 'text-danger'}`}>
      {up ? (
        <CircleCheck aria-hidden className="size-4" />
      ) : (
        <CircleAlert aria-hidden className="size-4" />
      )}
      {up ? t('apiStatus.up') : t('apiStatus.degraded')}
    </p>
  )
}
