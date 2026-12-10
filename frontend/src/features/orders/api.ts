import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api-client'

export type OrderStatus =
  'PLACED' | 'LATE_PLACED' | 'CONFIRMED' | 'DELIVERED' | 'REJECTED' | 'CANCELLED' | 'EXPIRED'

export type TiffinSize = 'HALF' | 'FULL'

export type OrderPair = {
  dishId: string
  baseId: string
  dishName: string
  baseName: string
  baseSetSize: number | null
}

export type OrderTiffin = {
  id: string
  size: TiffinSize
  quantity: number
  standardPrice: number
  unitPrice: number
  priceNote: string | null
  lineTotal: number
  pairs: OrderPair[]
}

export type OrderExtra = {
  menuItemId: string
  name: string
  unitPrice: number
  quantity: number
  lineTotal: number
}

export type AddressSnapshot = {
  id: string
  label: string | null
  houseNumber: string
  buildingOrSociety: string
  locality: string
  cityArea: string
  pincode: string
}

export type ChangeRequest = {
  id: string
  kind: 'EDIT' | 'CANCEL'
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'LAPSED'
  proposed: {
    addressId: string
    note: string | null
    tiffins: { size: TiffinSize; quantity: number; pairs: OrderPair[] }[]
    extras: { menuItemId: string; name: string; quantity: number }[]
  } | null
  requestedAt: string
  decidedAt: string | null
  note: string | null
}

export type Order = {
  id: string
  orderNumber: string
  menuDate: string
  status: OrderStatus
  placedAt: string
  confirmedAt: string | null
  deliveredAt: string | null
  billId: string | null
  deadlineAt: string
  closingAt: string
  addressId: string
  address: AddressSnapshot
  deliveryAreaName: string
  locationCharge: number
  total: number
  note: string | null
  tiffins: OrderTiffin[]
  extras: OrderExtra[]
  rejectionReason: string | null
  cancelReason: string | null
  canEdit: boolean
  canCancel: boolean
  canRequestChange: boolean
  changeRequest: ChangeRequest | null
}

/** What the customer sends: ids only; the server prices everything (BUSINESS_RULES §5). */
export type OrderDraft = {
  addressId: string
  note: string | null
  tiffins: { pairs: { dishId: string; baseId: string }[]; quantity: number }[]
  extras: { menuItemId: string; quantity: number }[]
}

const ordersKey = ['orders'] as const
export const orderKey = (id: string) => ['orders', id] as const

export function useMyOrders() {
  return useQuery({ queryKey: ordersKey, queryFn: () => apiFetch<Order[]>('/api/orders') })
}

export function useOrder(id: string) {
  return useQuery({ queryKey: orderKey(id), queryFn: () => apiFetch<Order>(`/api/orders/${id}`) })
}

function useOrderMutation<T>(fn: (input: T) => Promise<Order>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: (order) => {
      queryClient.setQueryData(orderKey(order.id), order)
      void queryClient.invalidateQueries({ queryKey: ordersKey, exact: true })
      void queryClient.invalidateQueries({ queryKey: ['public-menu', order.menuDate] })
    },
  })
}

export const usePlaceOrder = () =>
  useOrderMutation((input: { menuDate: string; idempotencyKey: string; order: OrderDraft }) =>
    apiFetch<Order>('/api/orders', { method: 'POST', body: input }),
  )

export const useEditOrder = (id: string) =>
  useOrderMutation((draft: OrderDraft) =>
    apiFetch<Order>(`/api/orders/${id}`, { method: 'PUT', body: draft }),
  )

export const useCancelOrder = (id: string) =>
  useOrderMutation(() => apiFetch<Order>(`/api/orders/${id}/cancel`, { method: 'POST' }))

export const useRequestChange = (id: string) =>
  useOrderMutation((input: { kind: 'EDIT' | 'CANCEL'; proposed?: OrderDraft }) =>
    apiFetch<Order>(`/api/orders/${id}/change-requests`, { method: 'POST', body: input }),
  )

// --- Admin ---------------------------------------------------------------------------------------------------------

export type Contact = { id: string; customerCode: string; fullName: string; mobile: string }

export type HistoryStep = {
  oldStatus: string | null
  newStatus: string
  note: string | null
  at: string
}

export type AdminOrder = { order: Order; customer: Contact; history: HistoryStep[] }

export type KitchenSummary = {
  orders: number
  tiffins: number
  half: number
  full: number
  value: number
  dishes: { menuItemId: string; name: string; pairs: number }[]
  bases: {
    menuItemId: string
    kind?: 'BREAD' | 'RICE'
    name: string
    pairs: number
    pieces: number | null
  }[]
  extras: { menuItemId: string; name: string; quantity: number }[]
}

export type AdminChangeRequest = { request: ChangeRequest; order: AdminOrder }

const adminOrdersKey = ['admin', 'orders'] as const

function invalidateAdmin(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: adminOrdersKey })
  void queryClient.invalidateQueries({ queryKey: ['admin', 'kitchen'] })
  void queryClient.invalidateQueries({ queryKey: ['admin', 'change-requests'] })
  void queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] })
  void queryClient.invalidateQueries({ queryKey: ['admin', 'menus'] })
  void queryClient.invalidateQueries({ queryKey: ['admin', 'bills'] })
  void queryClient.invalidateQueries({ queryKey: ['admin', 'debtors'] })
}

export function useAdminOrders(filters: {
  date: string
  statuses: OrderStatus[]
  menuItemId?: string | null
}) {
  const params = new URLSearchParams({ date: filters.date })
  if (filters.statuses.length) params.set('status', filters.statuses.join(','))
  if (filters.menuItemId) params.set('menuItemId', filters.menuItemId)
  return useQuery({
    queryKey: [...adminOrdersKey, params.toString()],
    queryFn: () => apiFetch<AdminOrder[]>(`/api/admin/orders?${params}`),
    refetchInterval: 60_000,
  })
}

export function useConfirmOrder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      prices,
    }: {
      id: string
      prices: { tiffinId: string; unitPrice: number; note: string | null }[]
    }) =>
      apiFetch<AdminOrder>(`/api/admin/orders/${id}/confirm`, { method: 'POST', body: { prices } }),
    onSuccess: () => invalidateAdmin(queryClient),
  })
}

export function useRejectOrder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiFetch<AdminOrder>(`/api/admin/orders/${id}/reject`, {
        method: 'POST',
        body: { reason: reason || null },
      }),
    onSuccess: () => invalidateAdmin(queryClient),
  })
}

export const fetchConfirmAllPreview = (date: string) =>
  apiFetch<{ orderIds: string[]; summary: KitchenSummary }>(`/api/admin/menus/${date}/confirm-all`)

export function useConfirmAll(date: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (orderIds: string[]) =>
      apiFetch<{ confirmed: number }>(`/api/admin/menus/${date}/confirm-all`, {
        method: 'POST',
        body: { orderIds },
      }),
    onSuccess: () => invalidateAdmin(queryClient),
  })
}

export function useKitchenSummary(date: string) {
  return useQuery({
    queryKey: ['admin', 'kitchen', date],
    queryFn: () => apiFetch<KitchenSummary>(`/api/admin/menus/${date}/kitchen-summary`),
    refetchInterval: 60_000,
  })
}

export function useChangeRequests() {
  return useQuery({
    queryKey: ['admin', 'change-requests'],
    queryFn: () => apiFetch<AdminChangeRequest[]>('/api/admin/change-requests'),
    refetchInterval: 60_000,
  })
}

export function useDecideChange() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, approve, reason }: { id: string; approve: boolean; reason: string }) =>
      apiFetch<AdminOrder>(`/api/admin/change-requests/${id}/${approve ? 'approve' : 'reject'}`, {
        method: 'POST',
        body: { reason: reason || null },
      }),
    onSuccess: () => invalidateAdmin(queryClient),
  })
}

export function useDeliverOrder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<AdminOrder>(`/api/admin/orders/${id}/deliver`, { method: 'POST' }),
    onSuccess: () => invalidateAdmin(queryClient),
  })
}

/** Marks the listed confirmed orders of one day delivered (the admin's current view, perhaps one pincode). */
export function useDeliverMany(date: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (orderIds: string[]) =>
      apiFetch<{ delivered: number }>(`/api/admin/menus/${date}/deliver`, {
        method: 'POST',
        body: { orderIds },
      }),
    onSuccess: () => invalidateAdmin(queryClient),
  })
}

/** Cancels the listed confirmed orders of one day with one reason for everyone. */
export function useCancelMany(date: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ orderIds, reason }: { orderIds: string[]; reason: string }) =>
      apiFetch<{ cancelled: number }>(`/api/admin/menus/${date}/cancel`, {
        method: 'POST',
        body: { orderIds, reason },
      }),
    onSuccess: () => invalidateAdmin(queryClient),
  })
}

export function useAdminCancelOrder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiFetch<AdminOrder>(`/api/admin/orders/${id}/cancel`, { method: 'POST', body: { reason } }),
    onSuccess: () => invalidateAdmin(queryClient),
  })
}
