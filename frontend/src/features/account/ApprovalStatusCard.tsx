import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import type { Me } from '../auth/api'

const tone = {
  PENDING: 'warning',
  APPROVED: 'success',
  REJECTED: 'danger',
  BLOCKED: 'danger',
} as const
const body = {
  PENDING: 'approval.pendingBody',
  APPROVED: 'approval.approvedBody',
  REJECTED: 'approval.rejectedBody',
  BLOCKED: 'approval.blockedBody',
} as const

/** Tells a customer whether they can order yet, and why not (BUSINESS_RULES §2). */
export function ApprovalStatusCard({ customer }: { customer: NonNullable<Me['customer']> }) {
  const { t } = useTranslation()
  const status = customer.approvalStatus
  return (
    <Card className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={tone[status]}>{t(`approval.${status}`)}</Badge>
        <span className="text-muted text-sm">
          {t('approval.customerCode', { code: customer.customerCode })}
        </span>
      </div>
      <p>{t(body[status])}</p>
      {customer.approvalNote && (status === 'REJECTED' || status === 'BLOCKED') && (
        <p className="text-muted">{t('approval.reason', { note: customer.approvalNote })}</p>
      )}
    </Card>
  )
}
