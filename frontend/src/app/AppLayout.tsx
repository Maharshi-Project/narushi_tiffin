import { LayoutDashboard, ShoppingBag, UtensilsCrossed } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { buttonVariants } from '@/components/ui/button-variants'
import { AccountLink, type PanelLink, SidePanelLayout } from '@/components/layout/SidePanelLayout'
import { useMe } from '@/features/auth/api'
import { cartCount, useCart } from '@/features/cart/cart'

function CountBadge({ count }: { count: number }) {
  if (count === 0) return null
  return (
    <span className="bg-accent text-text min-w-6 rounded-full px-2 text-center text-sm font-semibold">
      {count}
    </span>
  )
}

/** Guests and customers: menu and cart in the side panel, account (or log in) at the bottom. */
export function AppLayout() {
  const { t } = useTranslation()
  const { data: me, isPending } = useMe()
  const count = cartCount(useCart())

  const links: PanelLink[] = [
    { to: '/', label: t('nav.menu'), icon: <UtensilsCrossed />, end: true },
    {
      to: '/cart',
      label: t('nav.cart'),
      icon: <ShoppingBag />,
      badge: <CountBadge count={count} />,
    },
  ]
  if (me?.role === 'ADMIN') {
    links.push({ to: '/admin', label: t('nav.admin'), icon: <LayoutDashboard /> })
  }

  const footer = isPending ? null : me ? (
    <AccountLink
      to={me.role === 'ADMIN' ? '/admin/account' : '/account'}
      name={me.fullName}
      detail={t('nav.myAccount')}
    />
  ) : (
    <div className="flex flex-col gap-2">
      <Link to="/login" className={buttonVariants({ width: 'full' })}>
        {t('nav.login')}
      </Link>
      <Link to="/signup" className={buttonVariants({ variant: 'secondary', width: 'full' })}>
        {t('nav.signup')}
      </Link>
    </div>
  )

  return (
    <SidePanelLayout
      title={t('appName')}
      homeTo="/"
      links={links}
      footer={footer}
      topBarExtra={
        <Link
          to="/cart"
          aria-label={`${t('nav.cart')}${count ? ` (${count})` : ''}`}
          className="relative inline-flex size-11 items-center justify-center rounded-xl"
        >
          <ShoppingBag aria-hidden className="size-6" />
          {count > 0 && (
            <span className="bg-accent text-text absolute top-0.5 right-0 min-w-5 rounded-full px-1 text-center text-xs font-semibold">
              {count}
            </span>
          )}
        </Link>
      }
    />
  )
}
