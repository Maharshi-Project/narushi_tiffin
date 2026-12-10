import {
  Bell,
  ChefHat,
  ClipboardList,
  HandCoins,
  IndianRupee,
  CookingPot,
  MessageSquareDiff,
  LayoutDashboard,
  MapPin,
  NotebookText,
  Settings,
  Users,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { AccountLink, type PanelLink, SidePanelLayout } from '@/components/layout/SidePanelLayout'
import { TopBarIcon } from '@/components/layout/TopBarIcon'
import { formatMobile } from '@/lib/mobile'
import { useMe } from '../auth/api'
import { useInbox } from '../notifications/api'
import { useChangeRequests } from '../orders/api'

/** The admin area: sections in the side panel, the admin's own account pinned at the bottom. */
export function AdminLayout() {
  const { t } = useTranslation()
  const { data: me } = useMe()
  const pending = useChangeRequests().data?.length ?? 0
  const unread = useInbox(true).data?.unread ?? 0

  const links: PanelLink[] = [
    { to: '/admin', label: t('nav.dashboard'), icon: <LayoutDashboard />, end: true },
    { to: '/admin/orders', label: t('nav.adminOrders'), icon: <ClipboardList /> },
    { to: '/admin/kitchen', label: t('nav.kitchen'), icon: <ChefHat /> },
    {
      to: '/admin/change-requests',
      label: t('nav.changeRequests'),
      icon: <MessageSquareDiff />,
      badge: pending > 0 && (
        <span className="bg-accent text-text min-w-6 rounded-full px-2 text-center text-sm font-semibold">
          {pending}
        </span>
      ),
    },
    { to: '/admin/billing', label: t('nav.billing'), icon: <IndianRupee /> },
    { to: '/admin/payments', label: t('nav.payments'), icon: <HandCoins /> },
    { to: '/admin/menus', label: t('nav.menus'), icon: <NotebookText /> },
    { to: '/admin/catalogue', label: t('nav.catalogue'), icon: <CookingPot /> },
    { to: '/admin/customers', label: t('nav.customers'), icon: <Users /> },
    { to: '/admin/delivery-areas', label: t('nav.deliveryAreas'), icon: <MapPin /> },
    { to: '/admin/settings', label: t('nav.settings'), icon: <Settings /> },
  ]

  return (
    <SidePanelLayout
      title={t('appName')}
      shortTitle={t('appShortName')}
      homeTo="/admin"
      links={links}
      wide
      topBarExtra={
        <TopBarIcon
          to="/admin/notifications"
          label={t('nav.notifications')}
          count={unread}
          icon={<Bell aria-hidden />}
        />
      }
      footer={
        me && (
          <AccountLink to="/admin/account" name={me.fullName} detail={formatMobile(me.mobile)} />
        )
      }
    />
  )
}
