import {
  CookingPot,
  LayoutDashboard,
  MapPin,
  NotebookText,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { AccountLink, type PanelLink, SidePanelLayout } from '@/components/layout/SidePanelLayout'
import { formatMobile } from '@/lib/mobile'
import { useMe } from '../auth/api'

/** The admin area: sections in the side panel, the admin's own account pinned at the bottom. */
export function AdminLayout() {
  const { t } = useTranslation()
  const { data: me } = useMe()

  const links: PanelLink[] = [
    { to: '/admin', label: t('nav.dashboard'), icon: <LayoutDashboard />, end: true },
    { to: '/admin/menus', label: t('nav.menus'), icon: <NotebookText /> },
    { to: '/admin/catalogue', label: t('nav.catalogue'), icon: <CookingPot /> },
    { to: '/admin/customers', label: t('nav.customers'), icon: <Users /> },
    { to: '/admin/delivery-areas', label: t('nav.deliveryAreas'), icon: <MapPin /> },
    { to: '/admin/settings', label: t('nav.settings'), icon: <Settings /> },
    { to: '/admin/team', label: t('nav.team'), icon: <ShieldCheck /> },
  ]

  return (
    <SidePanelLayout
      title={t('appName')}
      homeTo="/admin"
      links={links}
      wide
      footer={
        me && (
          <AccountLink to="/admin/account" name={me.fullName} detail={formatMobile(me.mobile)} />
        )
      }
    />
  )
}
