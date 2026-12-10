import { createBrowserRouter } from 'react-router'
import { AccountPage } from '@/features/account/AccountPage'
import { AdminLayout } from '@/features/admin/AdminLayout'
import { BillPage } from '@/features/billing/BillPage'
import { MyBillsPage } from '@/features/billing/MyBillsPage'
import { ChangePasswordPage } from '@/features/auth/ChangePasswordPage'
import { AuthLayout } from '@/features/auth/AuthLayout'
import { RequireAuth } from '@/features/auth/guards'
import { LoginPage } from '@/features/auth/LoginPage'
import { SignupPage } from '@/features/auth/SignupPage'
import { CartPage } from '@/features/cart/CartPage'
import { NotificationsPage } from '@/features/notifications/NotificationsPage'
import { CheckoutPage } from '@/features/orders/CheckoutPage'
import { MyOrdersPage } from '@/features/orders/MyOrdersPage'
import { OrderEditPage } from '@/features/orders/OrderEditPage'
import { OrderPage } from '@/features/orders/OrderPage'
import { HomePage } from '@/features/home/HomePage'
import { MenuHomePage } from '@/features/home/MenuHomePage'
import { MenuPage } from '@/features/menu/MenuPage'
import { AppLayout } from './AppLayout'
import { NotFoundPage } from './NotFoundPage'

// Route map: docs/ARCHITECTURE.md §4. Feature routes are added with their milestones.
export const router = createBrowserRouter([
  {
    element: <AuthLayout />,
    children: [
      { path: 'login', element: <LoginPage /> },
      { path: 'signup', element: <SignupPage /> },
    ],
  },
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'menu', element: <MenuHomePage /> },
      { path: 'menu/:date', element: <MenuPage /> },
      { path: 'cart', element: <CartPage /> },
      {
        path: 'checkout/:date',
        element: (
          <RequireAuth role="CUSTOMER">
            <CheckoutPage />
          </RequireAuth>
        ),
      },
      {
        path: 'orders',
        element: (
          <RequireAuth role="CUSTOMER">
            <MyOrdersPage />
          </RequireAuth>
        ),
      },
      {
        path: 'orders/:id',
        element: (
          <RequireAuth role="CUSTOMER">
            <OrderPage />
          </RequireAuth>
        ),
      },
      {
        path: 'orders/:id/edit',
        element: (
          <RequireAuth role="CUSTOMER">
            <OrderEditPage mode="edit" />
          </RequireAuth>
        ),
      },
      {
        path: 'orders/:id/change',
        element: (
          <RequireAuth role="CUSTOMER">
            <OrderEditPage mode="change" />
          </RequireAuth>
        ),
      },
      {
        path: 'my-bills',
        element: (
          <RequireAuth role="CUSTOMER">
            <MyBillsPage />
          </RequireAuth>
        ),
      },
      {
        path: 'my-bills/:id',
        element: (
          <RequireAuth role="CUSTOMER">
            <BillPage />
          </RequireAuth>
        ),
      },
      {
        path: 'notifications',
        element: (
          <RequireAuth role="CUSTOMER">
            <NotificationsPage />
          </RequireAuth>
        ),
      },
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
        path: 'orders',
        lazy: () =>
          import('@/features/orders/AdminOrdersPage').then((m) => ({
            Component: m.AdminOrdersPage,
          })),
      },
      {
        path: 'kitchen',
        lazy: () =>
          import('@/features/kitchen/AdminKitchenPage').then((m) => ({
            Component: m.AdminKitchenPage,
          })),
      },
      {
        path: 'change-requests',
        lazy: () =>
          import('@/features/orders/AdminChangeRequestsPage').then((m) => ({
            Component: m.AdminChangeRequestsPage,
          })),
      },
      {
        path: 'billing',
        lazy: () =>
          import('@/features/billing/AdminBillingPage').then((m) => ({
            Component: m.AdminBillingPage,
          })),
      },
      {
        path: 'billing/:id',
        lazy: () =>
          import('@/features/billing/AdminBillPage').then((m) => ({
            Component: m.AdminBillPage,
          })),
      },
      {
        path: 'payments',
        lazy: () =>
          import('@/features/billing/AdminPaymentsPage').then((m) => ({
            Component: m.AdminPaymentsPage,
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
      { path: 'notifications', element: <NotificationsPage /> },
      { path: 'account', element: <AccountPage /> },
    ],
  },
])
