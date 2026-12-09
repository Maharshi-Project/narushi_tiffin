import { useTranslation } from 'react-i18next'
import { Link, Outlet } from 'react-router'

export function AppLayout() {
  const { t } = useTranslation()
  return (
    <div className="mx-auto flex min-h-dvh max-w-screen-sm flex-col px-4">
      <header className="border-border border-b py-4">
        <Link
          to="/"
          className="text-primary inline-flex min-h-11 items-center text-lg font-semibold"
        >
          {t('appName')}
        </Link>
      </header>
      <main className="flex-1 py-6">
        <Outlet />
      </main>
    </div>
  )
}
