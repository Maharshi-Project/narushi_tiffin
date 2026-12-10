import { useTranslation } from 'react-i18next'
import { Navigate, Outlet, useSearchParams } from 'react-router'
import { useMe } from './api'
import { landingPath } from './next'

/**
 * Log in and sign up: no side panel, one centred column with the brand on top, like most phone apps. Someone who is
 * already signed in goes straight to where they were heading.
 */
export function AuthLayout() {
  const { t } = useTranslation()
  const { data: me } = useMe()
  const [params] = useSearchParams()
  if (me) return <Navigate to={landingPath(me.role, params.get('next'))} replace />

  return (
    <div className="bg-background flex min-h-dvh flex-col px-4 pt-[max(2.5rem,env(safe-area-inset-top))] pb-[max(2.5rem,env(safe-area-inset-bottom))]">
      <main className="m-auto w-full max-w-md space-y-6">
        <div className="flex flex-col items-center gap-3">
          <img src="/logo.svg" alt="" className="size-14 rounded-2xl shadow-sm" />
          <p className="text-primary font-semiwide text-lg font-bold">{t('appName')}</p>
        </div>
        <Outlet />
      </main>
    </div>
  )
}
