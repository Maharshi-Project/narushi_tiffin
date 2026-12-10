import type { ReactNode } from 'react'
import { Link } from 'react-router'

/** A 44px icon link in the top bar with an optional count badge (the bell, the cart). */
export function TopBarIcon({
  to,
  label,
  count,
  icon,
}: {
  to: string
  label: string
  count: number
  icon: ReactNode
}) {
  return (
    <Link
      to={to}
      aria-label={`${label}${count ? ` (${count})` : ''}`}
      className="relative inline-flex size-11 items-center justify-center rounded-xl [&>svg]:size-6"
    >
      {icon}
      {count > 0 && (
        <span className="bg-accent text-text absolute top-0.5 right-0 min-w-5 rounded-full px-1 text-center text-xs font-semibold">
          {count}
        </span>
      )}
    </Link>
  )
}
