import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/Badge'
import { formatDayShort, formatMoney } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { BillDetail, BillSummary } from './api'

export function BillStatusBadges({ bill }: { bill: BillSummary }) {
  const { t } = useTranslation()
  return (
    <span className="flex flex-wrap gap-2">
      <Badge tone={bill.status === 'OPEN' ? 'neutral' : 'warning'}>
        {t(`bills.status.${bill.status}`)}
      </Badge>
      <Badge
        tone={
          bill.settlement === 'PAID'
            ? 'success'
            : bill.settlement === 'PARTIALLY_PAID'
              ? 'warning'
              : 'danger'
        }
      >
        {t(`bills.settlement.${bill.settlement}`)}
      </Badge>
    </span>
  )
}

/** What the balance means for the customer: to pay, credit, or settled. */
export function BalanceLine({ bill, large }: { bill: BillSummary; large?: boolean }) {
  const { t } = useTranslation()
  const label =
    bill.balance > 0
      ? t('bills.balance')
      : bill.balance < 0
        ? t('bills.creditBalance')
        : t('bills.settled')
  return (
    <div className={cn('flex items-baseline justify-between gap-3', large && 'text-lg')}>
      <span className="font-semibold">{label}</span>
      <span className="font-semiwide text-2xl font-bold tabular-nums">
        {formatMoney(Math.abs(bill.balance))}
      </span>
    </div>
  )
}

function Row({ label, value, muted }: { label: string; value: number; muted?: boolean }) {
  return (
    <div className={cn('flex justify-between gap-3', muted && 'text-muted')}>
      <dt>{label}</dt>
      <dd className="tabular-nums">
        {value < 0 ? '−' : ''}
        {formatMoney(Math.abs(value))}
      </dd>
    </div>
  )
}

/** Orders, credits and charges, payments and the totals of one bill, read like a receipt. */
export function BillBody({ detail }: { detail: BillDetail }) {
  const { t } = useTranslation()
  const b = detail.bill
  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <h2 className="font-semiwide text-lg font-bold">{t('bills.orders')}</h2>
        <ul className="divide-border divide-y">
          {detail.orders.map((o) => {
            const parts = [
              o.half ? t('bills.half', { count: o.half }) : null,
              o.full ? t('bills.full', { count: o.full }) : null,
              o.extras ? t('bills.extras', { count: o.extras }) : null,
            ].filter(Boolean)
            return (
              <li key={o.orderId} className="flex items-start justify-between gap-3 py-2">
                <div>
                  <p className="font-medium">{formatDayShort(o.menuDate)}</p>
                  <p className="text-muted text-sm">
                    {o.orderNumber}: {parts.join(', ')}
                  </p>
                  {o.status === 'CANCELLED' && <Badge>{t('bills.cancelled')}</Badge>}
                </div>
                <span className="tabular-nums">{formatMoney(o.total)}</span>
              </li>
            )
          })}
        </ul>
      </section>

      {detail.adjustments.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semiwide text-lg font-bold">{t('bills.adjustments')}</h2>
          <ul className="divide-border divide-y">
            {detail.adjustments.map((a) => (
              <li key={a.id} className="flex items-start justify-between gap-3 py-2">
                <div>
                  <p className="font-medium">{t(`bills.adjustmentKind.${a.kind}`)}</p>
                  <p className="text-muted text-sm">{a.reason}</p>
                </div>
                <span className={cn('tabular-nums', a.amount < 0 && 'text-success')}>
                  {a.amount < 0 ? '−' : '+'}
                  {formatMoney(Math.abs(a.amount))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {detail.payments.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semiwide text-lg font-bold">{t('bills.payments')}</h2>
          <ul className="divide-border divide-y">
            {detail.payments.map((p) => (
              <li key={p.paymentId} className="flex items-start justify-between gap-3 py-2">
                <div>
                  <p className="font-medium">
                    {t('bills.paymentLine', {
                      method: t(`bills.method.${p.method}`),
                      date: formatDayShort(p.paidOn),
                    })}
                  </p>
                  {p.amount !== p.paymentAmount && (
                    <p className="text-muted text-sm">
                      {t('bills.ofPayment', { amount: formatMoney(p.paymentAmount) })}
                    </p>
                  )}
                </div>
                <span className="text-success tabular-nums">−{formatMoney(p.amount)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <dl className="border-border space-y-1 border-t pt-3">
        <Row label={t('bills.ordersTotal')} value={b.ordersTotal} muted />
        {b.adjustmentsTotal !== 0 && (
          <Row label={t('bills.adjustmentsTotal')} value={b.adjustmentsTotal} muted />
        )}
        <Row label={t('bills.total')} value={b.total} />
        <Row label={t('bills.paid')} value={b.paid} muted />
      </dl>
      <BalanceLine bill={b} large />
    </div>
  )
}
