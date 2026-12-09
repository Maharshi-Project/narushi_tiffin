import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

export function NotFoundPage() {
  const { t } = useTranslation()
  return (
    <section className="space-y-3">
      <h1 className="text-xl font-semibold">{t('notFound.title')}</h1>
      <Link to="/" className="text-primary inline-flex min-h-11 items-center underline">
        {t('notFound.backHome')}
      </Link>
    </section>
  )
}
