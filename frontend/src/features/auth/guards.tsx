import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, useLocation } from 'react-router'
import { type Role, useMe } from './api'

function Loading() {
  const { t } = useTranslation()
  return (
    <p role="status" className="text-muted">
      {t('loading')}
    </p>
  )
}

/**
 * Requires a signed-in user (optionally with a role). Sends people who logged in with a temporary password to the
 * change-password page first. Route guards are UX only; the API enforces everything (ADR 0002).
 */
export function RequireAuth({ role, children }: { role?: Role; children: ReactNode }) {
  const { data: me, isPending } = useMe()
  const location = useLocation()

  if (isPending) return <Loading />
  if (!me) {
    const next = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/login?next=${next}`} replace />
  }
  if (me.mustChangePassword && location.pathname !== '/change-password') {
    return <Navigate to="/change-password" replace />
  }
  if (role && me.role !== role) return <Navigate to="/" replace />
  return children
}
