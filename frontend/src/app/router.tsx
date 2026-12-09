import { createBrowserRouter } from 'react-router'
import { AccountPage } from '@/features/account/AccountPage'
import { AdminLayout } from '@/features/admin/AdminLayout'
import { ChangePasswordPage } from '@/features/auth/ChangePasswordPage'
import { RequireAuth } from '@/features/auth/guards'
import { LoginPage } from '@/features/auth/LoginPage'
import { SignupPage } from '@/features/auth/SignupPage'
import { CartPage } from '@/features/cart/CartPage'
import { MenuPage } from '@/features/menu/MenuPage'
import { AppLayout } from './AppLayout'
import { HomePage } from './HomePage'
import { NotFoundPage } from './NotFoundPage'

// Route map: docs/ARCHITECTURE.md §4. Feature routes are added with their milestones.
export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'menu/:date', element: <MenuPage /> },
      { path: 'cart', element: <CartPage /> },
      { path: 'login', element: <LoginPage /> },
      { path: 'signup', element: <SignupPage /> },
      {
        path: 'change-password',
        element: (
          <RequireAuth>
            <ChangePasswordPage />
          </RequireAuth>
        ),
      },
      {
        path: 'account',
        element: (
          <RequireAuth>
            <AccountPage />
          </RequireAuth>
        ),
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    path: 'admin',
    element: (
      <RequireAuth role="ADMIN">
        <AdminLayout />
      </RequireAuth>
    ),
    // Admin screens load as a separate chunk so customers' phones never download them.
    children: [
      {
        index: true,
        lazy: () =>
          import('@/features/dashboard/AdminDashboardPage').then((m) => ({
            Component: m.AdminDashboardPage,
          })),
      },
      {
        path: 'menus',
        lazy: () =>
          import('@/features/menu/AdminMenusPage').then((m) => ({ Component: m.AdminMenusPage })),
      },
      {
        path: 'menus/:date',
        lazy: () =>
          import('@/features/menu/AdminMenuBuilderPage').then((m) => ({
            Component: m.AdminMenuBuilderPage,
          })),
      },
      {
        path: 'catalogue',
        lazy: () =>
          import('@/features/catalogue/AdminCataloguePage').then((m) => ({
            Component: m.AdminCataloguePage,
          })),
      },
      {
        path: 'customers',
        lazy: () =>
          import('@/features/admin/AdminCustomersPage').then((m) => ({
            Component: m.AdminCustomersPage,
          })),
      },
      {
        path: 'delivery-areas',
        lazy: () =>
          import('@/features/delivery/AdminDeliveryAreasPage').then((m) => ({
            Component: m.AdminDeliveryAreasPage,
          })),
      },
      {
        path: 'settings',
        lazy: () =>
          import('@/features/settings/AdminSettingsPage').then((m) => ({
            Component: m.AdminSettingsPage,
          })),
      },
      {
        path: 'team',
        lazy: () =>
          import('@/features/admin/AdminTeamPage').then((m) => ({ Component: m.AdminTeamPage })),
      },
      { path: 'account', element: <AccountPage /> },
    ],
  },
])
