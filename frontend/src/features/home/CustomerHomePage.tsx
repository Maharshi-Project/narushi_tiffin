import { ChevronRight, IndianRupee } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/Badge'
import { buttonVariants } from '@/components/ui/button-variants'
import { Card } from '@/components/ui/Card'
import { ApprovalStatusCard } from '@/features/account/ApprovalStatusCard'
import type { Me } from '@/features/auth/api'
import { useMyBills } from '@/features/billing/api'
import { OutstandingBanner } from '@/features/billing/OutstandingBanner'
import { type PublicMenu, usePublicMenu, useUpcomingMenus } from '@/features/menu/api'
import { useMyOrders } from '@/features/orders/api'
import { StatusBadge } from '@/features/orders/StatusBadge'
import {
  addDays,
  businessToday,
  formatDayLong,
  formatDayShort,
  formatMoney,
  formatTime,
} from '@/lib/format'
import { cn } from '@/lib/utils'

const WAITING_OR_CONFIRMED = new Set(['PLACED', 'LATE_PLACED', 'CONFIRMED'])

function mondayOf(isoDate: string) {
  const weekday = new Date(`${isoDate}T00:00:00Z`).getUTCDay()
  return addDays(isoDate, -((weekday + 6) % 7))
}

function OrderingLine({ menu }: { menu: PublicMenu }) {
  const { t } = useTranslation()
  if (menu.soldOut) return <p className="text-danger font-medium">{t('menu.soldOutAll')}</p>
  if (menu.orderingState === 'OPEN') {
    return <p className="font-medium">{t('menu.orderBy', { time: formatTime(menu.deadlineAt) })}</p>
  }
  if (menu.orderingState === 'LATE') {
    return <p>{t('menu.late', { time: formatTime(menu.closingAt) })}</p>
  }
  return <p className="text-muted">{t('menu.closed')}</p>
}

/** Today's menu (or the next one taking orders) with the way in to order it underneath. */
function MenuCard() {
  const { t } = useTranslation()
  const upcoming = useUpcomingMenus()
  const days = upcoming.data ?? []
  const featured = days.find((d) => d.orderingState !== 'CLOSED') ?? days[0]
  const menu = usePublicMenu(featured?.date).data
  const today = businessToday()

  if (upcoming.isPending) return <p className="text-muted">{t('loading')}</p>
  if (!featured) {
    return (
      <Card className="space-y-2">
        <h2 className="font-semiwide text-2xl font-bold">{t('home.todayMenu')}</h2>
        <p className="text-muted">{t('home.noMenu')}</p>
      </Card>
    )
  }
  const canOrder = featured.orderingState !== 'CLOSED' && !featured.soldOut
  const food = menu
    ? [
        ...menu.dishes.map((d) => ({ id: d.id, name: d.name, note: null, soldOut: d.soldOut })),
        ...menu.bases.map((b) => ({
          id: b.id,
          name: b.name,
          note: b.setSize ? t('menu.pieces', { count: b.setSize }) : null,
          soldOut: b.soldOut,
        })),
      ]
    : []

  return (
    <Card className="space-y-4">
      <div className="space-y-1">
        <h2 className="font-semiwide text-2xl font-bold">
          {featured.date === today
            ? t('home.todayMenu')
            : t('home.menuFor', { date: formatDayLong(featured.date) })}
        </h2>
        {menu && <OrderingLine menu={menu} />}
      </div>
      {food.length > 0 && (
        <ul className="divide-border divide-y">
          {food.map((row) => (
            <li key={row.id} className="flex flex-wrap items-baseline gap-x-3 py-2">
              <span className={cn('font-semibold', row.soldOut && 'text-muted line-through')}>
                {row.name}
              </span>
              {row.note && <span className="text-muted text-sm">{row.note}</span>}
              {row.soldOut && <Badge tone="danger">{t('menu.soldOut')}</Badge>}
            </li>
          ))}
        </ul>
      )}
      {menu && menu.extras.length > 0 && (
        <p className="text-muted">
          {t('home.extras', { names: menu.extras.map((e) => e.name).join(', ') })}
        </p>
      )}
      <Link
        to={`/menu/${featured.date}`}
        className={buttonVariants({ width: 'full', variant: canOrder ? 'primary' : 'secondary' })}
      >
        {canOrder ? t('home.order') : t('home.seeMenu')}
      </Link>
    </Card>
  )
}

/** Orders for today and later that are still waiting or confirmed. */
function UpcomingOrders() {
  const { t } = useTranslation()
  const orders = useMyOrders()
  const today = businessToday()
  if (!orders.data) return null
  const upcoming = orders.data
    .filter((o) => o.menuDate >= today && WAITING_OR_CONFIRMED.has(o.status))
    .sort((a, b) => a.menuDate.localeCompare(b.menuDate))
    .slice(0, 3)
  return (
    <Card className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <h2 className="font-semiwide text-lg font-bold">{t('home.yourOrders')}</h2>
        {orders.data.length > 0 && (
          <Link
            to="/orders"
            className="text-primary inline-flex min-h-11 items-center font-medium underline"
          >
            {t('home.allOrders')}
          </Link>
        )}
      </div>
      {upcoming.length === 0 ? (
        <p className="text-muted">{t('home.noUpcoming')}</p>
      ) : (
        <ul className="divide-border divide-y">
          {upcoming.map((order) => (
            <li key={order.id}>
              <Link to={`/orders/${order.id}`} className="flex min-h-11 items-center gap-3 py-2">
                <span className="min-w-0 flex-1 space-y-1">
                  <span className="block font-semibold">{formatDayShort(order.menuDate)}</span>
                  <StatusBadge status={order.status} />
                </span>
                <span className="font-semibold tabular-nums">{formatMoney(order.total)}</span>
                <ChevronRight aria-hidden className="text-muted size-5" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function Row({
  to,
  icon,
  label,
  value,
}: {
  to: string
  icon: ReactNode
  label: string
  value?: ReactNode
}) {
  return (
    <li>
      <Link to={to} className="flex min-h-14 items-center gap-3 px-4 py-2 [&>svg]:size-5">
        {icon}
        <span className="flex-1 font-medium">{label}</span>
        {value}
        <ChevronRight aria-hidden className="text-muted size-5" />
      </Link>
    </li>
  )
}

/** This week's running bill, one tap away. */
function Shortcuts() {
  const { t } = useTranslation()
  const bills = useMyBills()
  const thisWeek = bills.data?.bills.find((b) => b.weekStart === mondayOf(businessToday()))
  return (
    <ul className="divide-border border-border bg-surface divide-y overflow-hidden rounded-xl border">
      {thisWeek ? (
        <Row
          to={`/my-bills/${thisWeek.id}`}
          icon={<IndianRupee aria-hidden />}
          label={t('home.thisWeekBill')}
          value={<span className="font-semibold tabular-nums">{formatMoney(thisWeek.total)}</span>}
        />
      ) : (
        <Row to="/my-bills" icon={<IndianRupee aria-hidden />} label={t('nav.myBills')} />
      )}
    </ul>
  )
}

/** A customer's home: greeting, anything that needs them, today's menu, their orders and bill. */
export function CustomerHomePage({ me }: { me: Me }) {
  const { t } = useTranslation()
  const firstName = me.fullName.trim().split(/\s+/)[0] ?? me.fullName
  return (
    <section className="space-y-6">
      <header className="space-y-1">
        <h1 className="page-title">{t('home.hi', { name: firstName })}</h1>
        <p className="text-muted">{formatDayLong(businessToday())}</p>
      </header>
      {me.customer && me.customer.approvalStatus !== 'APPROVED' && (
        <ApprovalStatusCard customer={me.customer} />
      )}
      <OutstandingBanner />
      <MenuCard />
      <UpcomingOrders />
      <Shortcuts />
    </section>
  )
}
