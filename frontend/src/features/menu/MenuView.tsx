import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Stepper } from '@/components/ui/Stepper'
import { formatDayLong, formatDayShort, formatMoney, formatTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import { addTiffin, setExtraQuantity, updateCart, useCart } from '../cart/cart'
import { type PublicMenu, type PublicMenuSummary, usePublicMenu } from './api'
import { TiffinBuilder } from './TiffinBuilder'

const weekday = new Intl.DateTimeFormat('en-IN', { weekday: 'long', timeZone: 'UTC' })
const dayMonth = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
})
const asDate = (iso: string) => new Date(`${iso}T00:00:00Z`)

/** The day's name set wide, like the kitchen's board; the date and deadline underneath in plain text. */
function DayHeader({ menu }: { menu: PublicMenu }) {
  const { t } = useTranslation()
  const date = asDate(menu.date)
  return (
    <header className="space-y-2">
      <h1 className="text-primary" aria-label={formatDayLong(menu.date)}>
        <span className="font-wide block text-[clamp(2.25rem,12.5vw,3.75rem)] leading-none font-extrabold tracking-tight">
          {weekday.format(date)}
        </span>
        <span className="font-semiwide mt-1 block text-xl font-semibold">
          {dayMonth.format(date)}
        </span>
      </h1>
      {menu.orderingState === 'OPEN' && (
        <p className="text-lg font-medium">
          {t('menu.orderBy', { time: formatTime(menu.deadlineAt) })}
        </p>
      )}
    </header>
  )
}

function OrderingNotice({ menu }: { menu: PublicMenu }) {
  const { t } = useTranslation()
  if (menu.soldOut) return <Alert tone="error">{t('menu.soldOutAll')}</Alert>
  if (menu.orderingState === 'LATE') {
    return <Alert>{t('menu.late', { time: formatTime(menu.closingAt) })}</Alert>
  }
  if (menu.orderingState === 'CLOSED') return <Alert>{t('menu.closed')}</Alert>
  return null
}

/** Plain list of the day's food, shown when the builder is not (ordering closed or sold out). */
function DayList({ menu }: { menu: PublicMenu }) {
  const { t } = useTranslation()
  const rows = [
    ...menu.dishes.map((d) => ({
      id: d.id,
      name: d.name,
      note: d.description,
      soldOut: d.soldOut,
    })),
    ...menu.bases.map((b) => ({
      id: b.id,
      name: b.name,
      note: b.setSize ? t('menu.pieces', { count: b.setSize }) : b.description,
      soldOut: b.soldOut,
    })),
  ]
  return (
    <section aria-labelledby="day-list-heading" className="space-y-2">
      <h2 id="day-list-heading" className="font-semiwide text-2xl font-bold">
        {t('menu.onToday')}
      </h2>
      <ul className="divide-border divide-y">
        {rows.map((row) => (
          <li key={row.id} className="flex flex-wrap items-baseline gap-x-3 py-2">
            <span className={cn('font-semibold', row.soldOut && 'text-muted line-through')}>
              {row.name}
            </span>
            {row.note && <span className="text-muted text-sm">{row.note}</span>}
            {row.soldOut && <Badge tone="danger">{t('menu.soldOut')}</Badge>}
          </li>
        ))}
      </ul>
    </section>
  )
}

function Extras({ menu, canOrder }: { menu: PublicMenu; canOrder: boolean }) {
  const { t } = useTranslation()
  const cart = useCart().menus[menu.date]
  if (menu.extras.length === 0) return null
  return (
    <section aria-labelledby="extras-heading" className="space-y-2">
      <h2 id="extras-heading" className="font-semiwide text-2xl font-bold">
        {t('menu.extras')}
      </h2>
      <ul className="divide-border divide-y">
        {menu.extras.map((extra) => {
          const quantity = cart?.extras.find((e) => e.extraId === extra.id)?.quantity ?? 0
          return (
            <li key={extra.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="font-semibold">{extra.name}</p>
                <p className="text-muted text-sm">
                  {formatMoney(extra.price)}
                  {extra.description && <span>, {extra.description}</span>}
                </p>
              </div>
              {extra.soldOut ? (
                <Badge tone="danger">{t('menu.soldOut')}</Badge>
              ) : (
                canOrder && (
                  <Stepper
                    value={quantity}
                    onChange={(q) => updateCart((c) => setExtraQuantity(c, menu.date, extra.id, q))}
                    label={extra.name}
                    decreaseLabel={`${t('builder.decrease')}: ${extra.name}`}
                    increaseLabel={`${t('builder.increase')}: ${extra.name}`}
                  />
                )
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function DateTabs({ days, current }: { days: PublicMenuSummary[]; current: string }) {
  const { t } = useTranslation()
  if (days.length < 2) return null
  return (
    <nav aria-label={t('menu.otherDays')} className="flex flex-wrap gap-2">
      {days.map((day) => (
        <Link
          key={day.date}
          to={`/menu/${day.date}`}
          aria-current={day.date === current ? 'page' : undefined}
          className={cn(
            'inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold',
            day.date === current
              ? 'border-primary bg-primary text-surface'
              : 'border-border bg-surface hover:border-primary/50',
          )}
        >
          {formatDayShort(day.date)}
        </Link>
      ))}
    </nav>
  )
}

/** A published menu with the tiffin builder (BUSINESS_RULES §2: public, standard "from" prices, sold-out state). */
export function MenuView({ date, days = [] }: { date: string; days?: PublicMenuSummary[] }) {
  const { t } = useTranslation()
  const query = usePublicMenu(date)

  if (query.isPending) return <p className="text-muted">{t('loading')}</p>
  if (query.isError) return <Alert tone="error">{t('menu.notFound')}</Alert>
  const menu = query.data
  const canOrder = menu.orderingState !== 'CLOSED' && !menu.soldOut

  return (
    <div className="space-y-8">
      <div className="space-y-5">
        <DateTabs days={days} current={date} />
        <DayHeader menu={menu} />
        <OrderingNotice menu={menu} />
      </div>
      {canOrder ? (
        <TiffinBuilder
          key={menu.date}
          menu={menu}
          onAdd={(pairs, quantity) => updateCart((c) => addTiffin(c, menu.date, pairs, quantity))}
        />
      ) : (
        <DayList menu={menu} />
      )}
      <Extras menu={menu} canOrder={canOrder} />
    </div>
  )
}
