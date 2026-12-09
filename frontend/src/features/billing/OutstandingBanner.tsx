import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { formatMoney } from '@/lib/format'
import { useMyBills } from './api'

/** "Outstanding from last week" for customers with money due on finalised bills (BUSINESS_RULES §10). */
export function OutstandingBanner({ enabled = true }: { enabled?: boolean }) {
  const { t } = useTranslation()
  const bills = useMyBills(enabled)
  const overdue = bills.data?.overdue ?? 0
  if (overdue <= 0) return null
  const oldest = [...(bills.data?.bills ?? [])]
    .reverse()
    .find((b) => b.status === 'FINALISED' && b.balance > 0)
  return (
    <Alert tone="error">
      <p className="font-semibold">{t('bills.outstandingTitle')}</p>
      <p>{t('bills.outstandingBody', { amount: formatMoney(overdue) })}</p>
      <Link
        to={oldest ? `/my-bills/${oldest.id}` : '/my-bills'}
        className="text-primary inline-flex min-h-11 items-center font-medium underline"
      >
        {t('bills.payNow')}
      </Link>
    </Alert>
  )
}
