import { ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { buttonVariants } from '@/components/ui/button-variants'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { formatMoney } from '@/lib/format'
import { useMyBills } from './api'
import { BillStatusBadges } from './BillParts'
import { useWeekText } from './week-text'
import { OutstandingBanner } from './OutstandingBanner'

/** The customer's weekly bills, newest first (BUSINESS_RULES §10). */
export function MyBillsPage() {
  const { t } = useTranslation()
  const bills = useMyBills()
  const weekText = useWeekText()

  return (
    <section className="space-y-6">
      <PageHeader title={t('bills.title')} intro={t('bills.intro')} />
      <OutstandingBanner />
      {bills.isPending && <p className="text-muted">{t('loading')}</p>}
      {bills.isError && <Alert tone="error">{t('genericError')}</Alert>}
      {bills.data?.bills.length === 0 && (
        <div className="space-y-3">
          <p className="text-muted">{t('bills.empty')}</p>
          <Link to="/menu" className={buttonVariants({ variant: 'secondary' })}>
            {t('bills.browse')}
          </Link>
        </div>
      )}
      <ul className="space-y-3">
        {bills.data?.bills.map((b) => (
          <li key={b.id}>
            <Link to={`/my-bills/${b.id}`} className="block">
              <Card className="hover:border-primary flex items-center gap-3">
                <div className="flex-1 space-y-2">
                  <p className="font-semiwide text-lg font-bold">{weekText(b)}</p>
                  <p className="text-muted text-sm">
                    {t('bills.number', { number: b.billNumber })}
                  </p>
                  <BillStatusBadges bill={b} />
                </div>
                <div className="text-right">
                  <p className="font-semiwide text-xl font-bold tabular-nums">
                    {formatMoney(b.total)}
                  </p>
                  {b.balance > 0 && b.balance !== b.total && (
                    <p className="text-sm">
                      {t('bills.toPay', { amount: formatMoney(b.balance) })}
                    </p>
                  )}
                  {b.balance < 0 && (
                    <p className="text-success text-sm">
                      {t('bills.credit', { amount: formatMoney(-b.balance) })}
                    </p>
                  )}
                </div>
                <ChevronRight aria-hidden className="text-muted size-5" />
              </Card>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
