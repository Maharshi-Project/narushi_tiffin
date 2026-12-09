import type { ReactNode } from 'react'

export function PageHeader({
  title,
  intro,
  action,
}: {
  title: string
  intro?: string
  action?: ReactNode
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div className="space-y-1">
        <h1 className="page-title">{title}</h1>
        {intro && <p className="text-muted">{intro}</p>}
      </div>
      {action}
    </div>
  )
}
