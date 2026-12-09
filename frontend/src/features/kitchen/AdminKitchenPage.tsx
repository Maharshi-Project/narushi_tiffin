import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { TextField } from '@/components/ui/TextField'
import { ApiError } from '@/lib/api-client'
import { businessToday, formatMoney } from '@/lib/format'
import { useKitchenSummary } from '../orders/api'
import { KitchenCounts } from './KitchenCounts'

/** What to cook for a day, from confirmed and delivered orders. */
export function AdminKitchenPage() {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const date = params.get('date') ?? businessToday()
  const summary = useKitchenSummary(date)
  const noMenu = summary.error instanceof ApiError && summary.error.status === 404

  return (
    <section>
      <PageHeader title={t('admin.kitchen.title')} intro={t('admin.kitchen.intro')} />
      <div className="mb-6 max-w-60">
        <TextField
          type="date"
          label={t('admin.orders.date')}
          value={date}
          onChange={(e) => e.target.value && setParams({ date: e.target.value })}
        />
      </div>
      {summary.isPending && <p className="text-muted">{t('loading')}</p>}
      {noMenu && <p className="text-muted">{t('admin.orders.noMenu')}</p>}
      {summary.isError && !noMenu && <Alert tone="error">{t('genericError')}</Alert>}
      {summary.data &&
        (summary.data.orders === 0 ? (
          <p className="text-muted">{t('admin.kitchen.empty')}</p>
        ) : (
          <Card className="space-y-4">
            <KitchenCounts summary={summary.data} />
            <p className="text-muted">
              {t('admin.kitchen.value')}: <strong>{formatMoney(summary.data.value)}</strong>
            </p>
          </Card>
        ))}
    </section>
  )
}
