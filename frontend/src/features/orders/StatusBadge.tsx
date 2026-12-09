import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/Badge'
import type { OrderStatus } from './api'

const tones = {
  PLACED: 'warning',
  LATE_PLACED: 'warning',
  CONFIRMED: 'success',
  DELIVERED: 'success',
  REJECTED: 'danger',
  CANCELLED: 'neutral',
  EXPIRED: 'neutral',
} as const

/** Order status in words (customer wording, or the admin's shorter labels). */
export function StatusBadge({ status, admin = false }: { status: OrderStatus; admin?: boolean }) {
  const { t } = useTranslation()
  return (
    <Badge tone={tones[status]}>
      {admin ? t(`adminStatus.${status}`) : t(`orderStatus.${status}`)}
    </Badge>
  )
}
