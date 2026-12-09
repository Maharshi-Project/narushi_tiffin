import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

const tones = {
  neutral: 'border-border text-muted',
  success: 'border-success text-success',
  warning: 'border-accent-warm text-text',
  danger: 'border-danger text-danger',
}

/** Status label: always text plus colour, never colour alone. */
export function Badge({
  tone = 'neutral',
  children,
}: {
  tone?: keyof typeof tones
  children: ReactNode
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-sm font-medium',
        tones[tone],
      )}
    >
      {children}
    </span>
  )
}
