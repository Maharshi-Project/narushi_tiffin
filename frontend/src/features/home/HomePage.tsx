import { useTranslation } from 'react-i18next'
import { Navigate } from 'react-router'
import { useMe } from '@/features/auth/api'
import { CustomerHomePage } from './CustomerHomePage'

/** "/": the signed-in person's dashboard. Guests go to log in; shared menu links (/menu/…) stay public. */
export function HomePage() {
  const { t } = useTranslation()
  const { data: me, isPending } = useMe()
  if (isPending) {
    return (
      <p role="status" className="text-muted">
        {t('loading')}
      </p>
    )
  }
  if (!me) return <Navigate to="/login" replace />
  if (me.mustChangePassword) return <Navigate to="/change-password" replace />
  if (me.role === 'ADMIN') return <Navigate to="/admin" replace />
  return <CustomerHomePage me={me} />
}
