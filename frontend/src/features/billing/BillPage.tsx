import { ArrowLeft } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Card } from '@/components/ui/Card'
import { useMyBill } from './api'
import { BillBody, BillStatusBadges } from './BillParts'
import { useWeekText } from './week-text'
import { PayPanel } from './PayPanel'

/** One weekly bill: what was delivered, credits, payments, balance, and how to pay. */
export function BillPage() {
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const query = useMyBill(id!)
  const weekText = useWeekText()

  if (query.isPending) return <p className="text-muted">{t('loading')}</p>
  if (query.isError) return <Alert tone="error">{t('genericError')}</Alert>
  const detail = query.data
  const b = detail.bill

  return (
    <section className="space-y-6">
      <Link
        to="/my-bills"
        className="text-primary inline-flex min-h-11 items-center gap-1 font-medium"
      >
        <ArrowLeft aria-hidden className="size-4" />
        {t('bills.back')}
      </Link>
      <header className="space-y-2">
        <h1 className="page-title">{weekText(b)}</h1>
        <p className="text-muted">{t('bills.number', { number: b.billNumber })}</p>
        <BillStatusBadges bill={b} />
        {b.status === 'OPEN' && <p>{t('bills.runningNote')}</p>}
      </header>
      <Card>
        <BillBody detail={detail} />
      </Card>
      {b.balance > 0 && <PayPanel amount={b.balance} billNumber={b.billNumber} />}
    </section>
  )
}
