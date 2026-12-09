import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { TextField } from '@/components/ui/TextField'
import { apiErrorText } from '@/lib/api-error-text'
import { addDays, businessToday, formatMoney } from '@/lib/format'
import { useFinaliseWeek, useWeekBills } from './api'
import { BillStatusBadges } from './BillParts'
import { useWeekText } from './week-text'

function FinaliseWeek({ weekStart, ready }: { weekStart: string; ready: number }) {
  const { t } = useTranslation()
  const finalise = useFinaliseWeek()
  const [open, setOpen] = useState(false)
  return (
    <>
      {ready > 0 ? (
        <Button onClick={() => setOpen(true)}>{t('admin.billing.finaliseAll')}</Button>
      ) : (
        !finalise.data && <p className="text-muted">{t('admin.billing.noneReady')}</p>
      )}
      {open && (
        <Modal
          title={t('admin.billing.finaliseAllTitle')}
          onClose={() => setOpen(false)}
          actions={
            <>
              <Button variant="secondary" onClick={() => setOpen(false)}>
                {t('admin.orders.cancel')}
              </Button>
              <Button
                busy={finalise.isPending}
                onClick={() => finalise.mutate(weekStart, { onSettled: () => setOpen(false) })}
              >
                {t('admin.billing.finaliseAllDo')}
              </Button>
            </>
          }
        >
          <p>{t('admin.billing.finaliseAllBody')}</p>
        </Modal>
      )}
      {finalise.isError && (
        <Alert tone="error">{apiErrorText(finalise.error) ?? t('genericError')}</Alert>
      )}
      {finalise.data && (
        <Alert tone="success">
          <p>{t('admin.billing.finalisedCount', { count: finalise.data.finalised })}</p>
          {finalise.data.skipped.length > 0 && (
            <>
              <p className="font-semibold">{t('admin.billing.skipped')}</p>
              <ul className="list-disc pl-5">
                {finalise.data.skipped.map((s) => (
                  <li key={s.billId}>
                    {s.customerName}: {s.reason}
                  </li>
                ))}
              </ul>
            </>
          )}
        </Alert>
      )}
    </>
  )
}

/** One billing week: every customer's bill, finalise when ready (BUSINESS_RULES §10). */
export function AdminBillingPage() {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const week = params.get('week') ?? businessToday()
  const bills = useWeekBills(week)
  const weekText = useWeekText()
  const setWeek = (w: string) => setParams({ week: w }, { replace: true })
  const data = bills.data
  const ready = data?.bills.filter((r) => r.finaliseBlock === null).length ?? 0

  return (
    <section>
      <PageHeader
        title={t('admin.billing.title')}
        intro={t('admin.billing.intro')}
        action={data && <FinaliseWeek weekStart={data.weekStart} ready={ready} />}
      />
      <div className="mb-4 flex flex-wrap items-end gap-2">
        <Button
          variant="secondary"
          aria-label={t('admin.billing.previousWeek')}
          onClick={() => setWeek(addDays(data?.weekStart ?? week, -7))}
        >
          <ChevronLeft aria-hidden className="size-5" />
        </Button>
        <div className="min-w-48 flex-1">
          <TextField
            type="date"
            label={t('admin.billing.week')}
            value={data?.weekStart ?? week}
            onChange={(e) => e.target.value && setWeek(e.target.value)}
          />
        </div>
        <Button
          variant="secondary"
          aria-label={t('admin.billing.nextWeek')}
          onClick={() => setWeek(addDays(data?.weekStart ?? week, 7))}
        >
          <ChevronRight aria-hidden className="size-5" />
        </Button>
      </div>
      {bills.isPending && <p className="text-muted">{t('loading')}</p>}
      {bills.isError && <Alert tone="error">{t('genericError')}</Alert>}
      {data && (
        <>
          <h2 className="font-semiwide mb-1 text-xl font-bold">{weekText(data)}</h2>
          <p className="text-muted mb-4">
            {t('admin.billing.totals', {
              total: formatMoney(data.total),
              paid: formatMoney(data.paid),
              balance: formatMoney(data.balance),
            })}
          </p>
          {data.bills.length === 0 && <p className="text-muted">{t('admin.billing.empty')}</p>}
          <ul className="space-y-3">
            {data.bills.map((r) => (
              <li key={r.bill.id}>
                <Link to={`/admin/billing/${r.bill.id}`} className="block">
                  <Card className="hover:border-primary flex items-center gap-3">
                    <div className="flex-1 space-y-1">
                      <p className="font-semibold">
                        {r.customer.fullName}{' '}
                        <span className="text-muted font-normal">{r.customer.customerCode}</span>
                      </p>
                      <BillStatusBadges bill={r.bill} />
                      {r.waitingOrders > 0 && (
                        <p className="text-sm">
                          {t('admin.billing.waiting', { count: r.waitingOrders })}
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="font-semiwide text-lg font-bold tabular-nums">
                        {formatMoney(r.bill.total)}
                      </p>
                      {r.bill.balance > 0 && r.bill.balance !== r.bill.total && (
                        <p className="text-sm">
                          {t('bills.toPay', { amount: formatMoney(r.bill.balance) })}
                        </p>
                      )}
                    </div>
                    <ChevronRight aria-hidden className="text-muted size-5" />
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
