import { useTranslation } from 'react-i18next'
import type { KitchenSummary } from '../orders/api'

/** Tiffins, pairs per dish and base, pieces for countable bases, extras (BUSINESS_RULES §9). */
export function KitchenCounts({ summary }: { summary: KitchenSummary }) {
  const { t } = useTranslation()
  const row = 'flex items-baseline justify-between gap-3 py-1.5'
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
        <p>
          <span className="font-semiwide text-4xl font-bold tabular-nums">{summary.tiffins}</span>{' '}
          <span className="text-muted">{t('admin.kitchen.tiffins')}</span>
        </p>
        <p className="tabular-nums">
          {t('admin.kitchen.half')} <strong>{summary.half}</strong>
        </p>
        <p className="tabular-nums">
          {t('admin.kitchen.full')} <strong>{summary.full}</strong>
        </p>
      </div>
      <section>
        <h3 className="font-semibold">{t('admin.kitchen.dishes')}</h3>
        <ul className="divide-border divide-y">
          {summary.dishes.map((d) => (
            <li key={d.menuItemId} className={row}>
              <span>{d.name}</span>
              <strong className="tabular-nums">{d.pairs}</strong>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h3 className="font-semibold">{t('admin.kitchen.bases')}</h3>
        <ul className="divide-border divide-y">
          {summary.bases.map((b) => (
            <li key={b.menuItemId} className={row}>
              <span>
                {b.name}
                {b.pieces != null && (
                  <span className="text-muted">
                    {' '}
                    = {t('admin.kitchen.pieces', { count: b.pieces })}
                  </span>
                )}
              </span>
              <strong className="tabular-nums">{b.pairs}</strong>
            </li>
          ))}
        </ul>
      </section>
      {summary.extras.length > 0 && (
        <section>
          <h3 className="font-semibold">{t('admin.kitchen.extras')}</h3>
          <ul className="divide-border divide-y">
            {summary.extras.map((e) => (
              <li key={e.menuItemId} className={row}>
                <span>{e.name}</span>
                <strong className="tabular-nums">{e.quantity}</strong>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
