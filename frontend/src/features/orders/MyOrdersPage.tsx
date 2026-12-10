import { ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { buttonVariants } from '@/components/ui/button-variants'
import { formatDayLong, formatMoney } from '@/lib/format'
import { useMyOrders } from './api'
import { StatusBadge } from './StatusBadge'

export function MyOrdersPage() {
  const { t } = useTranslation()
  const orders = useMyOrders()
  return (
    <section className="space-y-6">
      <h1 className="page-title">{t('orders.title')}</h1>
      {orders.isPending && <p className="text-muted">{t('loading')}</p>}
      {orders.isError && <Alert tone="error">{t('genericError')}</Alert>}
      {orders.data?.length === 0 && (
        <div className="space-y-3">
          <p className="text-muted">{t('orders.empty')}</p>
          <Link to="/menu" className={buttonVariants({ variant: 'secondary' })}>
            {t('orders.browse')}
          </Link>
        </div>
      )}
      <ul className="divide-border border-border bg-surface divide-y overflow-hidden rounded-xl border">
        {orders.data?.map((order) => (
          <li key={order.id}>
            <Link
              to={`/orders/${order.id}`}
              className="hover:bg-background flex min-h-11 items-center gap-3 p-4"
            >
              <span className="min-w-0 flex-1 space-y-1">
                <span className="block font-semibold">{formatDayLong(order.menuDate)}</span>
                <span className="text-muted block text-sm">
                  {t('orders.number', { number: order.orderNumber })}
                </span>
                <StatusBadge status={order.status} />
              </span>
              <span className="font-semibold tabular-nums">{formatMoney(order.total)}</span>
              <ChevronRight aria-hidden className="text-muted size-5" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
