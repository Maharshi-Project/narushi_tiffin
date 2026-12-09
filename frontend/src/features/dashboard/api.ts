import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api-client'
import type { MenuStatus, OrderingState } from '../menu/api'

export type MenuDay = {
  date: string
  status: MenuStatus | null
  orderingState: OrderingState | null
  itemCount: number
}

export type OrdersToday = {
  unconfirmed: number
  confirmed: number
  tiffins: number
  value: number
  pastDeadline: boolean
  pendingChanges: number
}

export type BillingSnapshot = {
  customersOwing: number
  owed: number
  overdue: number
  lastWeekStart: string
  lastWeekOpenBills: number
}

export type Dashboard = {
  today: string
  orders: OrdersToday
  undelivered: { date: string; orders: number }[]
  billing: BillingSnapshot
  customers: { pending: number; pendingNewPincode: number; approved: number; blocked: number }
  menuDays: MenuDay[]
  catalogue: { dishes: number; bases: number; extras: number }
  activeDeliveryAreas: number
}

export function useDashboard() {
  return useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: () => apiFetch<Dashboard>('/api/admin/dashboard'),
  })
}
