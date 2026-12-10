import {
  Bell,
  House,
  IndianRupee,
  LayoutDashboard,
  ReceiptText,
  ShoppingBag,
  UtensilsCrossed,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { buttonVariants } from '@/components/ui/button-variants'
import { GuestLayout } from '@/components/layout/GuestLayout'
import { AccountLink, type PanelLink, SidePanelLayout } from '@/components/layout/SidePanelLayout'
import { useMe } from '@/features/auth/api'
import { cartCount, useCart } from '@/features/cart/cart'
import { useInbox } from '@/features/notifications/api'
import { TopBarIcon } from '@/components/layout/TopBarIcon'

function CountBadge({ count }: { count: number }) {
  if (count === 0) return null
  return (
    <span className="bg-accent text-text min-w-6 rounded-full px-2 text-center text-sm font-semibold">
      {count}
    </span>
  )
}

/** Guests and customers: menu, cart, orders and bills in the side panel (notifications are the bell), account at the bottom. */
export function AppLayout() {
  const { t } = useTranslation()
  const { data: me, isPending } = useMe()
  const count = cartCount(useCart())
  const isCustomer = me?.role === 'CUSTOMER'
  const unread = useInbox(isCustomer).data?.unread ?? 0
  const location = useLocation()

  const cartIcon = (
    <TopBarIcon to="/cart" label={t('nav.cart')} count={count} icon={<ShoppingBag aria-hidden />} />
  )

  if (!me) {
    const next = encodeURIComponent(location.pathname + location.search)
    return (
      <GuestLayout
        title={t('appName')}
        shortTitle={t('appShortName')}
        homeTo="/menu"
        actions={
          <>
            {cartIcon}
            {!isPending && (
              <Link to={`/login?next=${next}`} className={buttonVariants({ variant: 'secondary' })}>
                {t('nav.login')}
              </Link>
            )}
          </>
        }
      />
    )
  }

  const links: PanelLink[] = []
  if (isCustomer) links.push({ to: '/', label: t('nav.home'), icon: <House />, end: true })
  links.push(
    { to: '/menu', label: t('nav.menu'), icon: <UtensilsCrossed /> },
    {
      to: '/cart',
      label: t('nav.cart'),
      icon: <ShoppingBag />,
      badge: <CountBadge count={count} />,
    },
  )
  if (isCustomer) {
    links.push(
      { to: '/orders', label: t('nav.orders'), icon: <ReceiptText /> },
      { to: '/my-bills', label: t('nav.myBills'), icon: <IndianRupee /> },
    )
  }
  if (me?.role === 'ADMIN') {
    links.push({ to: '/admin', label: t('nav.admin'), icon: <LayoutDashboard /> })
  }

  const footer = (
    <AccountLink
      to={me.role === 'ADMIN' ? '/admin/account' : '/account'}
      name={me.fullName}
      detail={t('nav.myAccount')}
    />
  )

  const bell = isCustomer && (
    <TopBarIcon
      to="/notifications"
      label={t('nav.notifications')}
      count={unread}
      icon={<Bell aria-hidden />}
    />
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
          {bell}
          {cartIcon}
        </>
      }
      desktopExtra={bell}
    />
  )
}
