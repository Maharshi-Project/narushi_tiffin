import { useTranslation } from 'react-i18next'
import { formatMoney } from '@/lib/format'
import type { Order } from './api'

/** An order's tiffins and extras as placed (read-only), with the price charged for each. */
export function OrderLines({ order }: { order: Order }) {
  const { t } = useTranslation()
  return (
    <ul className="divide-border divide-y">
      {order.tiffins.map((tiffin) => (
        <li
          key={tiffin.id}
          className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2"
        >
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">
              {tiffin.size === 'HALF' ? t('cart.halfLine') : t('cart.fullLine')} × {tiffin.quantity}
            </span>
            <span className="block">
              {tiffin.pairs
                .map(
                  (p) =>
                    `${p.dishName} + ${p.baseName}${p.baseSetSize ? ` (${p.baseSetSize})` : ''}`,
                )
                .join(', ')}
            </span>
            {tiffin.priceNote && (
              <span className="text-muted block text-sm">
                {t('orders.priceChanged', { note: tiffin.priceNote })}
              </span>
            )}
          </span>
          <span className="text-right tabular-nums">
            <span className="block font-semibold">{formatMoney(tiffin.lineTotal)}</span>
            <span className="text-muted block text-sm">
              {t('orders.each', { price: formatMoney(tiffin.unitPrice) })}
            </span>
          </span>
        </li>
      ))}
      {order.extras.map((extra) => (
        <li
          key={extra.menuItemId}
          className="flex flex-wrap items-baseline justify-between gap-3 py-2"
        >
          <span className="font-semibold">
            {extra.name} × {extra.quantity}
          </span>
          <span className="font-semibold tabular-nums">{formatMoney(extra.lineTotal)}</span>
        </li>
      ))}
      <li className="flex items-baseline justify-between gap-3 py-2">
        <span className="font-semiwide text-lg font-bold">{t('orders.total')}</span>
        <span className="font-semiwide text-lg font-bold tabular-nums">
          {formatMoney(order.total)}
        </span>
      </li>
    </ul>
  )
}
