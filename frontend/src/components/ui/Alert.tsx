import { CircleAlert, CircleCheck, Info } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

const styles = {
  info: { box: 'border-border bg-surface', icon: Info, iconClass: 'text-muted' },
  success: { box: 'border-success bg-surface', icon: CircleCheck, iconClass: 'text-success' },
  error: { box: 'border-danger bg-surface', icon: CircleAlert, iconClass: 'text-danger' },
}

export function Alert({
  tone = 'info',
  children,
}: {
  tone?: keyof typeof styles
  children: ReactNode
}) {
  const { box, icon: Icon, iconClass } = styles[tone]
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn('flex gap-3 rounded-lg border p-3', box)}
    >
      <Icon aria-hidden className={cn('mt-0.5 size-5 shrink-0', iconClass)} />
      <div className="space-y-1">{children}</div>
    </div>
  )
}
