import { useQueries } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { buttonVariants } from '@/components/ui/button-variants'
import { Card } from '@/components/ui/Card'
import { ApiError } from '@/lib/api-client'
import { formatDayLong, formatMoney } from '@/lib/format'
import { useMe } from '../auth/api'
import { CartLines } from './CartLines'
import { fetchPublicMenu, type PublicMenu, publicMenuKey } from '../menu/api'
import {
  clearMenu,
  estimateTotal,
  type MenuCart,
  setExtraQuantity,
  setTiffinQuantity,
  updateCart,
  useCart,
} from './cart'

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
  return null
}

function DayCart({
  date,
  cart,
  menu,
  canCheckout,
}: {
  date: string
  cart: MenuCart
  menu: PublicMenu | null
  canCheckout: boolean
}) {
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
      <CartLines
        cart={cart}
        menu={menu}
        prices={menu.standardPrices}
        onTiffinQuantity={(key, q) => updateCart((c) => setTiffinQuantity(c, date, key, q))}
        onExtraQuantity={(id, q) => updateCart((c) => setExtraQuantity(c, date, id, q))}
      />
      {canCheckout && menu.orderingState !== 'CLOSED' && cart.tiffins.length > 0 && (
        <Link to={`/checkout/${date}`} className={buttonVariants({ width: 'full' })}>
          {t('cart.checkout')}
        </Link>
      )}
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
  const { data: me } = useMe()
  const canCheckout = me?.customer?.approvalStatus === 'APPROVED'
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
          <Link to="/menu" className={buttonVariants({ variant: 'secondary' })}>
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
              <DayCart
                key={date}
                date={date}
                cart={cart.menus[date]!}
                menu={query.data ?? null}
                canCheckout={canCheckout}
              />
            )
          })}
          <CheckoutActions />
        </>
      )}
    </section>
  )
}
