import { CircleUserRound } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, Outlet } from 'react-router'
import { useMe } from '@/features/auth/api'

function HeaderAction() {
  const { t } = useTranslation()
  const { data: me, isPending } = useMe()
  if (isPending) return null
  const linkClass = 'text-primary inline-flex min-h-11 items-center gap-1 font-medium'
  if (!me) {
    return (
      <Link to="/login" className={linkClass}>
        {t('nav.login')}
      </Link>
    )
  }
  return (
    <Link to={me.role === 'ADMIN' ? '/admin/customers' : '/account'} className={linkClass}>
      <CircleUserRound aria-hidden className="size-5" />
      {me.role === 'ADMIN' ? t('nav.admin') : t('nav.account')}
    </Link>
  )
}

export function AppLayout() {
  const { t } = useTranslation()
  return (
    <div className="mx-auto flex min-h-dvh max-w-screen-sm flex-col px-4">
      <header className="border-border flex items-center justify-between gap-2 border-b py-2">
        <Link
          to="/"
          className="text-primary inline-flex min-h-11 items-center text-lg font-semibold"
        >
          {t('appName')}
        </Link>
        <HeaderAction />
      </header>
      <main className="flex-1 py-6">
        <Outlet />
      </main>
    </div>
  )
}
