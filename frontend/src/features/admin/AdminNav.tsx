import { useTranslation } from 'react-i18next'
import { NavLink } from 'react-router'
import { cn } from '@/lib/utils'

const links = [
  { to: '/admin/customers', label: 'nav.customers' },
  { to: '/admin/team', label: 'nav.team' },
  { to: '/account', label: 'nav.myAccount' },
] as const

export function AdminNav() {
  const { t } = useTranslation()
  return (
    <nav
      aria-label={t('nav.admin')}
      className="bg-surface mb-6 grid grid-cols-3 gap-1 rounded-lg p-1"
    >
      {links.map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          className={({ isActive }) =>
            cn(
              'inline-flex min-h-11 items-center justify-center rounded-md px-2 text-center text-sm font-medium',
              isActive ? 'bg-primary text-surface' : 'text-text hover:bg-background',
            )
          }
        >
          {t(link.label)}
        </NavLink>
      ))}
    </nav>
  )
}
