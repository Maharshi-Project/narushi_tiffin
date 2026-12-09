import { useTranslation } from 'react-i18next'
import { Link, Navigate } from 'react-router'
import { buttonVariants } from '@/components/ui/button-variants'
import { Card } from '@/components/ui/Card'
import { ApprovalStatusCard } from '@/features/account/ApprovalStatusCard'
import { useMe } from '@/features/auth/api'
import { ApiStatus } from '@/features/system/ApiStatus'

export function HomePage() {
  const { t } = useTranslation()
  const { data: me, isPending } = useMe()

  if (me?.role === 'ADMIN') return <Navigate to="/admin/customers" replace />

  return (
    <section className="space-y-6">
      <Card className="space-y-3">
        <h1 className="text-primary text-2xl font-semibold">{t('appName')}</h1>
        <p>{t('home.welcome')}</p>
        <p className="text-muted">{t('home.menuSoon')}</p>
      </Card>
      {me?.customer && <ApprovalStatusCard customer={me.customer} />}
      {!isPending && !me && (
        <div className="flex flex-col gap-2">
          <Link to="/signup" className={buttonVariants({ width: 'full' })}>
            {t('home.getStarted')}
          </Link>
          <Link to="/login" className={buttonVariants({ variant: 'secondary', width: 'full' })}>
            {t('home.haveAccount')}
          </Link>
        </div>
      )}
      <ApiStatus />
    </section>
  )
}
