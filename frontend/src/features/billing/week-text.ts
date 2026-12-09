import { useTranslation } from 'react-i18next'
import { formatDayShort } from '@/lib/format'
import type { BillSummary } from './api'

/** "Mon, 8 Dec to Sat, 13 Dec" */
export function useWeekText() {
  const { t } = useTranslation()
  return (bill: Pick<BillSummary, 'weekStart' | 'weekEnd'>) =>
    t('bills.week', { from: formatDayShort(bill.weekStart), to: formatDayShort(bill.weekEnd) })
}
