import { createBrowserRouter } from 'react-router'
import { AccountPage } from '@/features/account/AccountPage'
import { AdminCustomersPage } from '@/features/admin/AdminCustomersPage'
import { AdminTeamPage } from '@/features/admin/AdminTeamPage'
import { ChangePasswordPage } from '@/features/auth/ChangePasswordPage'
import { RequireAuth } from '@/features/auth/guards'
import { LoginPage } from '@/features/auth/LoginPage'
import { SignupPage } from '@/features/auth/SignupPage'
import { AppLayout } from './AppLayout'
import { HomePage } from './HomePage'
import { NotFoundPage } from './NotFoundPage'

// Route map: docs/ARCHITECTURE.md §4. Feature routes are added with their milestones.
export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <HomePage /> },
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
      {
        path: 'admin/customers',
        element: (
          <RequireAuth role="ADMIN">
            <AdminCustomersPage />
          </RequireAuth>
        ),
      },
      {
        path: 'admin/team',
        element: (
          <RequireAuth role="ADMIN">
            <AdminTeamPage />
          </RequireAuth>
        ),
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
