import {
  Bell,
  IndianRupee,
  LayoutDashboard,
  ReceiptText,
  ShoppingBag,
  UtensilsCrossed,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { buttonVariants } from '@/components/ui/button-variants'
import { AccountLink, type PanelLink, SidePanelLayout } from '@/components/layout/SidePanelLayout'
import { useMe } from '@/features/auth/api'
import { cartCount, useCart } from '@/features/cart/cart'
import { useInbox } from '@/features/notifications/api'

function CountBadge({ count }: { count: number }) {
  if (count === 0) return null
  return (
    <span className="bg-accent text-text min-w-6 rounded-full px-2 text-center text-sm font-semibold">
      {count}
    </span>
  )
}

function TopBarIcon({
  to,
  label,
  count,
  icon,
}: {
  to: string
  label: string
  count: number
  icon: React.ReactNode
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

/** Guests and customers: menu, cart, orders and notifications in the side panel, account (or log in) at the bottom. */
export function AppLayout() {
  const { t } = useTranslation()
  const { data: me, isPending } = useMe()
  const count = cartCount(useCart())
  const isCustomer = me?.role === 'CUSTOMER'
  const unread = useInbox(isCustomer).data?.unread ?? 0

  const links: PanelLink[] = [
    { to: '/', label: t('nav.menu'), icon: <UtensilsCrossed />, end: true },
    {
      to: '/cart',
      label: t('nav.cart'),
      icon: <ShoppingBag />,
      badge: <CountBadge count={count} />,
    },
  ]
  if (isCustomer) {
    links.push(
      { to: '/orders', label: t('nav.orders'), icon: <ReceiptText /> },
      { to: '/my-bills', label: t('nav.myBills'), icon: <IndianRupee /> },
      {
        to: '/notifications',
        label: t('nav.notifications'),
        icon: <Bell />,
        badge: <CountBadge count={unread} />,
      },
    )
  }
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
      shortTitle={t('appShortName')}
      homeTo="/"
      links={links}
      footer={footer}
      topBarExtra={
        <>
          {isCustomer && (
            <TopBarIcon
              to="/notifications"
              label={t('nav.notifications')}
              count={unread}
              icon={<Bell aria-hidden />}
            />
          )}
          <TopBarIcon
            to="/cart"
            label={t('nav.cart')}
            count={count}
            icon={<ShoppingBag aria-hidden />}
          />
        </>
      }
    />
  )
}
