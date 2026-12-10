import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import type { KitchenSummary } from '../orders/api'

type Row = { id: string; name: string; count: number; unit?: string }

/**
 * What the kitchen makes: tiffin tiles, then one plain table of every item to cook with its count, in the order
 * dishes, breads (in pieces), rice, extras (BUSINESS_RULES §9).
 */
export function KitchenCounts({ summary }: { summary: KitchenSummary }) {
  const { t } = useTranslation()
  const tiffinTile = 'rounded-xl p-3'
  const breads = summary.bases.filter((b) => b.kind !== 'RICE')
  const rice = summary.bases.filter((b) => b.kind === 'RICE')
  const rows: Row[] = [
    ...summary.dishes.map((d) => ({ id: d.menuItemId, name: d.name, count: d.pairs })),
    ...breads.map((b) => ({
      id: b.menuItemId,
      name: b.name,
      count: b.pieces ?? b.pairs,
      unit: b.pieces != null ? t('admin.kitchen.pieces') : undefined,
    })),
    ...rice.map((b) => ({ id: b.menuItemId, name: b.name, count: b.pairs })),
    ...summary.extras.map((e) => ({ id: e.menuItemId, name: e.name, count: e.quantity })),
  ]
  return (
    <div className="space-y-6">
      <ul aria-label={t('admin.kitchen.tiffins')} className="grid grid-cols-3 gap-2">
        <li className={cn(tiffinTile, 'bg-primary text-surface')}>
          <p className="font-semiwide text-4xl leading-none font-bold tabular-nums">
            {summary.tiffins}
          </p>
          <p className="mt-2 text-sm leading-tight font-semibold">
            {t('admin.kitchen.allTiffins')}
          </p>
        </li>
        <li className={cn(tiffinTile, 'border-border bg-surface border')}>
          <p className="font-semiwide text-4xl leading-none font-bold tabular-nums">
            {summary.half}
          </p>
          <p className="mt-2 text-sm leading-tight font-semibold">
            {t('admin.kitchen.halfTiffins')}
          </p>
        </li>
        <li className={cn(tiffinTile, 'border-border bg-surface border')}>
          <p className="font-semiwide text-4xl leading-none font-bold tabular-nums">
            {summary.full}
          </p>
          <p className="mt-2 text-sm leading-tight font-semibold">
            {t('admin.kitchen.fullTiffins')}
          </p>
        </li>
      </ul>
      {rows.length > 0 && (
        <table className="border-border bg-surface w-full overflow-hidden rounded-xl border text-left">
          <caption className="sr-only">{t('admin.kitchen.toCook')}</caption>
          <thead className="text-muted border-border border-b text-sm">
            <tr>
              <th scope="col" className="px-4 py-2 font-medium">
                {t('admin.kitchen.item')}
              </th>
              <th scope="col" className="px-4 py-2 text-right font-medium">
                {t('admin.kitchen.count')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-border divide-y">
            {rows.map((r) => (
              <tr key={r.id}>
                <th scope="row" className="px-4 py-3 text-lg font-semibold">
                  {r.name}
                </th>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <span className="font-semiwide text-2xl font-bold tabular-nums">{r.count}</span>
                  {r.unit && (
                    <>
                      {' '}
                      <span className="text-muted text-sm">{r.unit}</span>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
