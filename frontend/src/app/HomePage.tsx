import { useTranslation } from 'react-i18next'
import { ApiStatus } from '@/features/system/ApiStatus'

export function HomePage() {
  const { t } = useTranslation()
  return (
    <section className="border-border bg-surface space-y-4 rounded-lg border p-6">
      <h1 className="text-primary text-2xl font-semibold">{t('appName')}</h1>
      <p>{t('tagline')}</p>
      <ApiStatus />
    </section>
  )
}
