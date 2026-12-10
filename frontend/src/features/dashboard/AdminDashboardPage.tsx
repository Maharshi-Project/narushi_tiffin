import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { buttonVariants } from '@/components/ui/button-variants'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { formatDayLong, formatDayShort, formatMoney } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { MenuDay } from './api'
import { useDashboard } from './api'

function Stat({ label, value, to }: { label: string; value: ReactNode; to: string }) {
  return (
    <li>
      <Link to={to} className="hover:bg-background flex min-h-11 items-center gap-3 px-4 py-2">
        <span className="flex-1">{label}</span>
        <span className="font-semiwide text-xl font-bold tabular-nums">{value}</span>
        <ChevronRight aria-hidden className="text-muted size-4" />
      </Link>
    </li>
  )
}

function MenuDayStatus({ day }: { day: MenuDay }) {
  const { t } = useTranslation()
  if (!day.status) return <Badge tone="warning">{t('admin.dashboard.missing')}</Badge>
  if (day.status === 'DRAFT') return <Badge>{t('admin.menus.status.DRAFT')}</Badge>
  return <Badge tone="success">{t('admin.menus.status.PUBLISHED')}</Badge>
}

export function AdminDashboardPage() {
  const { t } = useTranslation()
  const dashboard = useDashboard()

  if (dashboard.isPending) return <p className="text-muted">{t('loading')}</p>
  if (dashboard.isError) return <Alert tone="error">{t('genericError')}</Alert>
  const d = dashboard.data
  const today = d.menuDays.find((day) => day.date === d.today)
  const undelivered = d.undelivered.reduce((sum, u) => sum + u.orders, 0)

  return (
    <section className="space-y-6">
      <PageHeader title={t('admin.dashboard.title')} />

      {d.orders.pastDeadline && d.orders.unconfirmed > 0 && (
        <Alert tone="error">
          <p className="font-semibold">
            {t('admin.dashboard.unconfirmed', { count: d.orders.unconfirmed })}
          </p>
          <Link
            to="/admin/orders"
            className="text-primary inline-flex min-h-11 items-center font-medium underline"
          >
            {t('admin.dashboard.reviewOrders')}
          </Link>
        </Alert>
      )}
      {undelivered > 0 && (
        <Alert tone="error">
          <p className="font-semibold">
            {t('admin.dashboard.undelivered', { count: undelivered })}
          </p>
          <p>{t('admin.dashboard.undeliveredHint')}</p>
          <ul className="flex flex-wrap gap-x-4">
            {d.undelivered.map((u) => (
              <li key={u.date}>
                <Link
                  to={`/admin/orders?date=${u.date}&show=CONFIRMED`}
                  className="text-primary inline-flex min-h-11 items-center font-medium underline"
                >
                  {t('admin.dashboard.undeliveredDay', {
                    date: formatDayShort(u.date),
                    count: u.orders,
                  })}
                </Link>
              </li>
            ))}
          </ul>
        </Alert>
      )}
      {d.billing.lastWeekOpenBills > 0 && (
        <Alert>
          <p className="font-semibold">
            {t('admin.dashboard.lastWeekOpen', { count: d.billing.lastWeekOpenBills })}
          </p>
          <Link
            to={`/admin/billing?week=${d.billing.lastWeekStart}`}
            className="text-primary inline-flex min-h-11 items-center font-medium underline"
          >
            {t('admin.dashboard.openBills')}
          </Link>
        </Alert>
      )}
      {d.orders.pendingChanges > 0 && (
        <Alert>
          <p className="font-semibold">
            {t('admin.dashboard.pendingChanges', { count: d.orders.pendingChanges })}
          </p>
          <Link
            to="/admin/change-requests"
            className="text-primary inline-flex min-h-11 items-center font-medium underline"
          >
            {t('nav.changeRequests')}
          </Link>
        </Alert>
      )}

      {today?.status && (
        <Card className="space-y-3">
          <h2 className="text-lg font-semibold">{t('admin.dashboard.ordersToday')}</h2>
          <div className="flex flex-wrap gap-x-8 gap-y-2">
            <p>
              <span className="font-semiwide block text-3xl font-bold tabular-nums">
                {d.orders.tiffins}
              </span>
              <span className="text-muted">{t('admin.dashboard.tiffinsToday')}</span>
            </p>
            <p>
              <span className="font-semiwide block text-3xl font-bold tabular-nums">
                {d.orders.confirmed}
              </span>
              <span className="text-muted">{t('admin.dashboard.confirmed')}</span>
            </p>
            <p>
              <span className="font-semiwide block text-3xl font-bold tabular-nums">
                {formatMoney(d.orders.value)}
              </span>
              <span className="text-muted">{t('admin.dashboard.value')}</span>
            </p>
          </div>
          {d.orders.unconfirmed > 0 && !d.orders.pastDeadline && (
            <p>{t('admin.dashboard.unconfirmed', { count: d.orders.unconfirmed })}</p>
          )}
          <div className="flex flex-wrap gap-2">
            <Link to="/admin/orders" className={buttonVariants({ variant: 'secondary' })}>
              {t('admin.dashboard.reviewOrders')}
            </Link>
            <Link to="/admin/kitchen" className={buttonVariants({ variant: 'secondary' })}>
              {t('admin.dashboard.kitchen')}
            </Link>
          </div>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-3">
          <h2 className="text-lg font-semibold">
            {t('admin.dashboard.today', { date: formatDayLong(d.today) })}
          </h2>
          {today?.status ? (
            <div className="flex flex-wrap items-center gap-2">
              <MenuDayStatus day={today} />
              {today.orderingState && (
                <Badge tone={today.orderingState === 'CLOSED' ? 'neutral' : 'success'}>
                  {t(`admin.menus.state.${today.orderingState}`)}
                </Badge>
              )}
              <span className="text-muted text-sm">
                {t('admin.menus.items', { count: today.itemCount })}
              </span>
            </div>
          ) : (
            <p className="text-muted">{t('admin.dashboard.noMenuToday')}</p>
          )}
          <Link
            to={`/admin/menus/${d.today}`}
            className={buttonVariants({ variant: today?.status ? 'secondary' : 'primary' })}
          >
            {today?.status ? t('admin.dashboard.openMenu') : t('admin.dashboard.planMenu')}
          </Link>
        </Card>

        <Card className="space-y-3">
          <h2 className="text-lg font-semibold">{t('admin.dashboard.money')}</h2>
          <div className="flex flex-wrap gap-x-8 gap-y-2">
            <p>
              <span className="font-semiwide block text-3xl font-bold tabular-nums">
                {formatMoney(d.billing.owed)}
              </span>
              <span className="text-muted">{t('admin.dashboard.owed')}</span>
            </p>
            {d.billing.overdue > 0 && (
              <p>
                <span className="font-semiwide text-danger block text-3xl font-bold tabular-nums">
                  {formatMoney(d.billing.overdue)}
                </span>
                <span className="text-muted">{t('admin.dashboard.overdue')}</span>
              </p>
            )}
          </div>
          {d.billing.customersOwing > 0 && (
            <p>{t('admin.dashboard.customersOwing', { count: d.billing.customersOwing })}</p>
          )}
          <div className="flex flex-wrap gap-2">
            <Link to="/admin/payments" className={buttonVariants({ variant: 'secondary' })}>
              {t('admin.dashboard.recordPayments')}
            </Link>
            <Link to="/admin/billing" className={buttonVariants({ variant: 'secondary' })}>
              {t('admin.dashboard.openBills')}
            </Link>
          </div>
        </Card>

        <Card className="space-y-3">
          <h2 className="text-lg font-semibold">{t('admin.dashboard.waiting')}</h2>
          <p className="font-semiwide text-4xl font-bold">{d.customers.pending}</p>
          {d.customers.pendingNewPincode > 0 && (
            <Badge tone="warning">
              {t('admin.dashboard.newPincode', { count: d.customers.pendingNewPincode })}
            </Badge>
          )}
          <div>
            <Link to="/admin/customers" className={buttonVariants({ variant: 'secondary' })}>
              {t('admin.dashboard.review')}
            </Link>
          </div>
        </Card>
      </div>

      <Card className="space-y-3">
        <h2 className="text-lg font-semibold">{t('admin.dashboard.week')}</h2>
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {d.menuDays.map((day) => (
            <li key={day.date}>
              <Link
                to={`/admin/menus/${day.date}`}
                className={cn(
                  'border-border hover:bg-background flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 py-2',
                  day.date === d.today && 'border-primary',
                )}
              >
                <span className="font-medium">{formatDayShort(day.date)}</span>
                <span className="flex items-center gap-1">
                  <MenuDayStatus day={day} />
                  <ChevronRight aria-hidden className="text-muted size-4" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="overflow-hidden p-0">
        <ul className="divide-border divide-y">
          <Stat
            label={t('admin.dashboard.approved')}
            value={d.customers.approved}
            to="/admin/customers"
          />
          <Stat
            label={t('admin.dashboard.blocked')}
            value={d.customers.blocked}
            to="/admin/customers"
          />
          <Stat
            label={t('admin.dashboard.areas')}
            value={d.activeDeliveryAreas}
            to="/admin/delivery-areas"
          />
          <Stat
            label={t('admin.dashboard.dishes')}
            value={d.catalogue.dishes}
            to="/admin/catalogue"
          />
          <Stat
            label={t('admin.dashboard.bases')}
            value={d.catalogue.bases}
            to="/admin/catalogue"
          />
          <Stat
            label={t('admin.dashboard.extras')}
            value={d.catalogue.extras}
            to="/admin/catalogue"
          />
        </ul>
      </Card>
    </section>
  )
}
