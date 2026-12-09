import { useTranslation } from 'react-i18next'
import { Link, Navigate } from 'react-router'
import { buttonVariants } from '@/components/ui/button-variants'
import { Card } from '@/components/ui/Card'
import { ApprovalStatusCard } from '@/features/account/ApprovalStatusCard'
import { useMe } from '@/features/auth/api'
import { OutstandingBanner } from '@/features/billing/OutstandingBanner'
import { useUpcomingMenus } from '@/features/menu/api'
import { CartBar } from '@/features/menu/CartBar'
import { MenuView } from '@/features/menu/MenuView'
import { ApiStatus } from '@/features/system/ApiStatus'

/** The menu is the primary screen: today's, or the next one still taking orders (UI_UX_AND_BRANDING §5). */
export function HomePage() {
  const { t } = useTranslation()
  const { data: me, isPending } = useMe()
  const upcoming = useUpcomingMenus()

  if (me?.role === 'ADMIN') return <Navigate to="/admin" replace />

  const days = upcoming.data ?? []
  const featured = days.find((d) => d.orderingState !== 'CLOSED') ?? days[0]

  return (
    <section className="space-y-6">
      {me?.customer && me.customer.approvalStatus !== 'APPROVED' && (
        <ApprovalStatusCard customer={me.customer} />
      )}
      {me?.role === 'CUSTOMER' && <OutstandingBanner />}
      {featured ? (
        <MenuView date={featured.date} days={days} />
      ) : (
        <Card className="space-y-3">
          <h1 className="page-title">{t('appName')}</h1>
          <p>{t('home.welcome')}</p>
          {!upcoming.isPending && <p className="text-muted">{t('home.noMenu')}</p>}
        </Card>
      )}
      {!isPending && !me && !featured && (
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
      <CartBar />
    </section>
  )
}
