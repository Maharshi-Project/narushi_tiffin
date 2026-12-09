import { useQueries } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { buttonVariants } from '@/components/ui/button-variants'
import { Card } from '@/components/ui/Card'
import { Stepper } from '@/components/ui/Stepper'
import { ApiError } from '@/lib/api-client'
import { formatDayLong, formatMoney } from '@/lib/format'
import { useMe } from '../auth/api'
import { fetchPublicMenu, type PublicMenu, publicMenuKey } from '../menu/api'
import {
  type CartTiffin,
  clearMenu,
  estimateTotal,
  type MenuCart,
  setExtraQuantity,
  setTiffinQuantity,
  tiffinSize,
  updateCart,
  useCart,
} from './cart'

function tiffinLabel(tiffin: CartTiffin, menu: PublicMenu) {
  const dish = (id: string) => menu.dishes.find((d) => d.id === id)
  const base = (id: string) => menu.bases.find((b) => b.id === id)
  const pairs = tiffin.pairs.map((p) => ({ dish: dish(p.dishId), base: base(p.baseId) }))
  const available = pairs.every((p) => p.dish && p.base && !p.dish.soldOut && !p.base.soldOut)
  const text = pairs.map((p) => `${p.dish?.name ?? '?'} + ${p.base?.name ?? '?'}`).join(', ')
  return { text, available }
}

function CheckoutActions() {
  const { t } = useTranslation()
  const { data: me, isPending } = useMe()
  if (isPending) return null
  if (!me) {
    return (
      <div className="flex flex-col gap-2">
        <Link to="/login?next=%2Fcart" className={buttonVariants({ width: 'full' })}>
          {t('cart.loginToOrder')}
        </Link>
        <Link
          to="/signup?next=%2Fcart"
          className={buttonVariants({ variant: 'secondary', width: 'full' })}
        >
          {t('cart.signupToOrder')}
        </Link>
      </div>
    )
  }
  const status = me.customer?.approvalStatus
  if (status === 'PENDING') return <Alert>{t('cart.pendingApproval')}</Alert>
  if (status === 'REJECTED' || status === 'BLOCKED') return <Alert>{t('cart.notAllowed')}</Alert>
  // Milestone 3 adds checkout: address, server-side pricing and order placement.
  return <Alert>{t('cart.checkoutSoon')}</Alert>
}

function DayCart({ date, cart, menu }: { date: string; cart: MenuCart; menu: PublicMenu | null }) {
  const { t } = useTranslation()
  if (!menu) {
    return (
      <Card className="space-y-3">
        <h2 className="text-lg font-semibold">{formatDayLong(date)}</h2>
        <Alert tone="error">{t('cart.menuGone')}</Alert>
        <Button variant="secondary" onClick={() => updateCart((c) => clearMenu(c, date))}>
          {t('cart.clearDay')}
        </Button>
      </Card>
    )
  }
  const extraOf = (id: string) => menu.extras.find((e) => e.id === id)
  const total = estimateTotal(cart, menu.standardPrices, (id) => extraOf(id)?.price)

  return (
    <Card className="space-y-4">
      <h2 className="text-lg font-semibold">
        <Link
          to={`/menu/${date}`}
          className="inline-flex min-h-11 items-center underline-offset-4 hover:underline"
        >
          {formatDayLong(date)}
        </Link>
      </h2>
      <ul className="space-y-3">
        {cart.tiffins.map((tiffin) => {
          const { text, available } = tiffinLabel(tiffin, menu)
          const half = tiffinSize(tiffin.pairs) === 'HALF'
          const price = half ? menu.standardPrices.half : menu.standardPrices.full
          return (
            <li key={tiffin.key} className="border-border space-y-2 border-b pb-3 last:border-0">
              <p className="font-medium">
                {half ? t('cart.halfLine') : t('cart.fullLine')}
                <span className="text-muted text-sm font-normal">
                  {' '}
                  · {t('cart.each', { price: formatMoney(price) })}
                </span>
              </p>
              <p className="text-sm">{text}</p>
              {!available && <p className="text-danger text-sm">{t('cart.unavailable')}</p>}
              <div className="flex items-center justify-between gap-2">
                <Stepper
                  value={tiffin.quantity}
                  onChange={(q) => updateCart((c) => setTiffinQuantity(c, date, tiffin.key, q))}
                  label={text}
                  decreaseLabel={t('builder.decrease')}
                  increaseLabel={t('builder.increase')}
                />
                <Button
                  variant="ghost"
                  aria-label={`${t('cart.remove')}: ${text}`}
                  onClick={() => updateCart((c) => setTiffinQuantity(c, date, tiffin.key, 0))}
                >
                  <Trash2 aria-hidden className="size-4" />
                  {t('cart.remove')}
                </Button>
              </div>
            </li>
          )
        })}
        {cart.extras.map((line) => {
          const extra = extraOf(line.extraId)
          const name = extra?.name ?? '?'
          return (
            <li key={line.extraId} className="border-border space-y-2 border-b pb-3 last:border-0">
              <p className="font-medium">
                {name}
                {extra && (
                  <span className="text-muted text-sm font-normal">
                    {' '}
                    · {t('cart.each', { price: formatMoney(extra.price) })}
                  </span>
                )}
              </p>
              {(!extra || extra.soldOut) && (
                <p className="text-danger text-sm">{t('cart.unavailable')}</p>
              )}
              <div className="flex items-center justify-between gap-2">
                <Stepper
                  value={line.quantity}
                  onChange={(q) => updateCart((c) => setExtraQuantity(c, date, line.extraId, q))}
                  label={name}
                  decreaseLabel={t('builder.decrease')}
                  increaseLabel={t('builder.increase')}
                />
                <Button
                  variant="ghost"
                  aria-label={`${t('cart.remove')}: ${name}`}
                  onClick={() => updateCart((c) => setExtraQuantity(c, date, line.extraId, 0))}
                >
                  <Trash2 aria-hidden className="size-4" />
                  {t('cart.remove')}
                </Button>
              </div>
            </li>
          )
        })}
      </ul>
      <div>
        <p className="text-lg font-semibold">{t('cart.estimate', { total: formatMoney(total) })}</p>
        <p className="text-muted text-sm">{t('cart.estimateNote')}</p>
      </div>
    </Card>
  )
}

export function CartPage() {
  const { t } = useTranslation()
  const cart = useCart()
  const dates = Object.keys(cart.menus).sort()
  const menus = useQueries({
    queries: dates.map((date) => ({
      queryKey: publicMenuKey(date),
      queryFn: () => fetchPublicMenu(date),
      staleTime: 30_000,
      retry: false,
    })),
  })

  return (
    <section className="space-y-6">
      <h1 className="page-title">{t('cart.title')}</h1>
      {dates.length === 0 ? (
        <div className="space-y-3">
          <p className="text-muted">{t('cart.empty')}</p>
          <Link to="/" className={buttonVariants({ variant: 'secondary' })}>
            {t('cart.browse')}
          </Link>
        </div>
      ) : (
        <>
          {dates.map((date, i) => {
            const query = menus[i]!
            if (query.isError && !(query.error instanceof ApiError && query.error.status === 404)) {
              return (
                <Alert key={date} tone="error">
                  {t('genericError')}
                </Alert>
              )
            }
            if (query.isPending)
              return (
                <p key={date} className="text-muted">
                  {t('loading')}
                </p>
              )
            return (
              <DayCart key={date} date={date} cart={cart.menus[date]!} menu={query.data ?? null} />
            )
          })}
          <CheckoutActions />
        </>
      )}
    </section>
  )
}
