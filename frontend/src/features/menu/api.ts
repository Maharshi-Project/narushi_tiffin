import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api-client'
import type { ItemKind } from '../catalogue/api'

export type OrderingState = 'OPEN' | 'LATE' | 'CLOSED'
export type MenuStatus = 'DRAFT' | 'PUBLISHED'

// --- Public (anyone) -----------------------------------------------------------------------------------------------

export type PublicMenuSummary = { date: string; orderingState: OrderingState; soldOut: boolean }

export type PublicDish = {
  id: string
  kind: 'SABJI' | 'DAL'
  name: string
  description: string | null
  soldOut: boolean
}
export type PublicBase = {
  id: string
  kind: 'BREAD' | 'RICE'
  name: string
  description: string | null
  setSize: number | null
  soldOut: boolean
}
export type PublicExtra = {
  id: string
  name: string
  description: string | null
  price: number
  soldOut: boolean
}

export type PublicMenu = {
  date: string
  deadlineAt: string
  closingAt: string
  lateOrdersEnabled: boolean
  orderingState: OrderingState
  standardPrices: { half: number; full: number }
  /** e.g. "11:00": shown after checkout as "Orders are confirmed by 11:00". */
  confirmedByText: string | null
  soldOut: boolean
  dishes: PublicDish[]
  bases: PublicBase[]
  extras: PublicExtra[]
}

export const publicMenuKey = (date: string) => ['public-menu', date] as const

export function useUpcomingMenus() {
  return useQuery({
    queryKey: ['public-menus'],
    queryFn: () => apiFetch<PublicMenuSummary[]>('/api/public/menus'),
    staleTime: 60_000,
  })
}

export const fetchPublicMenu = (date: string) => apiFetch<PublicMenu>(`/api/public/menus/${date}`)

export function usePublicMenu(date: string | undefined) {
  return useQuery({
    queryKey: publicMenuKey(date ?? ''),
    queryFn: () => fetchPublicMenu(date!),
    enabled: !!date,
    staleTime: 30_000,
  })
}

// --- Admin ---------------------------------------------------------------------------------------------------------

export type MenuSummary = {
  date: string
  status: MenuStatus
  itemCount: number
  deadlineTime: string
  closingTime: string
  orderingState: OrderingState
}

export type AdminMenuItem = {
  id: string
  catalogueItemId: string
  kind: ItemKind
  name: string
  description: string | null
  setSize: number | null
  price: number | null
  catalogueActive: boolean
  itemLimit: number | null
  available: boolean
  /** Used by at least one order: can be switched off but not removed. */
  inUse: boolean
  /** Pairs (dishes) or quantity (extras) held by placed, confirmed and delivered orders. */
  held: number
}

export type AdminMenu = {
  date: string
  status: MenuStatus
  deadlineTime: string
  closingTime: string
  deadlineAt: string
  closingAt: string
  lateOrdersEnabled: boolean
  tiffinLimit: number | null
  heldTiffins: number
  publishedAt: string | null
  orderingState: OrderingState
  editable: boolean
  items: AdminMenuItem[]
}

export type MenuInput = {
  deadlineTime?: string
  closingTime?: string
  lateOrdersEnabled: boolean
  tiffinLimit: number | null
  items: { catalogueItemId: string; itemLimit: number | null; available: boolean }[]
}

const adminMenusKey = ['admin', 'menus'] as const
export const adminMenuKey = (date: string) => ['admin', 'menus', date] as const

export function useAdminMenus(from: string, days: number) {
  return useQuery({
    queryKey: [...adminMenusKey, 'list', from, days],
    queryFn: () => apiFetch<MenuSummary[]>(`/api/admin/menus?from=${from}&days=${days}`),
  })
}

export const fetchAdminMenu = (date: string) => apiFetch<AdminMenu>(`/api/admin/menus/${date}`)

export function useAdminMenu(date: string) {
  return useQuery({ queryKey: adminMenuKey(date), queryFn: () => fetchAdminMenu(date) })
}

function useMenuMutation<T>(fn: (input: T) => Promise<AdminMenu>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: (menu) => {
      queryClient.setQueryData(adminMenuKey(menu.date), menu)
      void queryClient.invalidateQueries({ queryKey: [...adminMenusKey, 'list'] })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] })
      void queryClient.invalidateQueries({ queryKey: ['public-menus'] })
      void queryClient.invalidateQueries({ queryKey: publicMenuKey(menu.date) })
    },
  })
}

export const useSaveMenu = (date: string) =>
  useMenuMutation((input: MenuInput) =>
    apiFetch<AdminMenu>(`/api/admin/menus/${date}`, { method: 'PUT', body: input }),
  )

export const usePublishMenu = (date: string) =>
  useMenuMutation(() => apiFetch<AdminMenu>(`/api/admin/menus/${date}/publish`, { method: 'POST' }))

export const useCloseOrdering = (date: string) =>
  useMenuMutation(() =>
    apiFetch<AdminMenu>(`/api/admin/menus/${date}/close-ordering`, { method: 'POST' }),
  )
