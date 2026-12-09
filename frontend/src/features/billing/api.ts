import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api-client'
import type { Contact } from '../orders/api'

export type BillStatus = 'OPEN' | 'FINALISED'
export type Settlement = 'UNPAID' | 'PARTIALLY_PAID' | 'PAID'
export type PaymentMethod = 'CASH' | 'UPI'

/** total = orders + adjustments; balance = total − paid, negative when the customer has credit. */
export type BillSummary = {
  id: string
  billNumber: string
  weekStart: string
  weekEnd: string
  status: BillStatus
  ordersTotal: number
  adjustmentsTotal: number
  total: number
  paid: number
  balance: number
  settlement: Settlement
  finalisedAt: string | null
}

export type BilledOrder = {
  orderId: string
  orderNumber: string
  menuDate: string
  status: 'DELIVERED' | 'CANCELLED'
  half: number
  full: number
  extras: number
  total: number
}

export type Adjustment = {
  id: string
  kind: 'ORDER_CANCELLED' | 'CARRIED_FORWARD' | 'MANUAL'
  amount: number
  reason: string
  createdAt: string
}

export type AppliedPayment = {
  paymentId: string
  paidOn: string
  method: PaymentMethod
  reference: string | null
  amount: number
  paymentAmount: number
}

export type BillDetail = {
  bill: BillSummary
  orders: BilledOrder[]
  adjustments: Adjustment[]
  payments: AppliedPayment[]
  customer: Contact | null
  waitingOrders: number
  finaliseBlock: string | null
}

export type CustomerBills = { owed: number; overdue: number; bills: BillSummary[] }

export type AdminBillRow = {
  bill: BillSummary
  customer: Contact
  waitingOrders: number
  finaliseBlock: string | null
}

export type WeekBills = {
  weekStart: string
  weekEnd: string
  total: number
  paid: number
  balance: number
  bills: AdminBillRow[]
}

export type Payment = {
  id: string
  customer: Contact
  amount: number
  method: PaymentMethod
  paidOn: string
  reference: string | null
  notes: string | null
  recordedAt: string
  allocations: { billId: string; billNumber: string; amount: number }[]
}

export type Debtor = {
  customer: Contact
  owed: number
  overdue: number
  oldestUnpaidWeek: string | null
  unpaidBills: number
}

export type CustomerAccount = {
  customer: Contact
  owed: number
  bills: BillSummary[]
  payments: Payment[]
}

export type PaymentInfo = {
  enabled: boolean
  displayName: string | null
  upiId: string | null
  hasQr: boolean
  qrVersion: string | null
  whatsappNumber: string | null
}

export type PaymentSettings = {
  upiId: string | null
  displayName: string | null
  enabled: boolean
  hasQr: boolean
  qrFilename: string | null
  qrVersion: string | null
}

// --- Customer ------------------------------------------------------------------------------------------------------

export function useMyBills(enabled = true) {
  return useQuery({
    queryKey: ['bills'],
    queryFn: () => apiFetch<CustomerBills>('/api/bills'),
    enabled,
  })
}

export function useMyBill(id: string) {
  return useQuery({
    queryKey: ['bills', id],
    queryFn: () => apiFetch<BillDetail>(`/api/bills/${id}`),
  })
}

export function usePaymentInfo() {
  return useQuery({
    queryKey: ['payment-info'],
    queryFn: () => apiFetch<PaymentInfo>('/api/payment-info'),
    staleTime: 5 * 60_000,
  })
}

/** The original QR image as uploaded; `qrVersion` busts the browser cache when the admin replaces it. */
export const qrImageUrl = (version: string | null, download = false) =>
  `/api/payment-info/qr?v=${version ?? ''}${download ? '&download=true' : ''}`

// --- Admin ---------------------------------------------------------------------------------------------------------

function invalidateBilling(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: ['admin', 'bills'] })
  void queryClient.invalidateQueries({ queryKey: ['admin', 'debtors'] })
  void queryClient.invalidateQueries({ queryKey: ['admin', 'payments'] })
  void queryClient.invalidateQueries({ queryKey: ['admin', 'account'] })
  void queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] })
}

export function useWeekBills(week: string) {
  return useQuery({
    queryKey: ['admin', 'bills', 'week', week],
    queryFn: () => apiFetch<WeekBills>(`/api/admin/bills?week=${week}`),
  })
}

export function useAdminBill(id: string) {
  return useQuery({
    queryKey: ['admin', 'bills', id],
    queryFn: () => apiFetch<BillDetail>(`/api/admin/bills/${id}`),
  })
}

export function useFinaliseBill() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<BillDetail>(`/api/admin/bills/${id}/finalise`, { method: 'POST' }),
    onSuccess: () => invalidateBilling(queryClient),
  })
}

export function useFinaliseWeek() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (weekStart: string) =>
      apiFetch<{
        finalised: number
        skipped: { billId: string; billNumber: string; customerName: string; reason: string }[]
      }>('/api/admin/bills/finalise-week', { method: 'POST', body: { weekStart } }),
    onSuccess: () => invalidateBilling(queryClient),
  })
}

export function useAddAdjustment(billId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { type: 'CREDIT' | 'CHARGE'; amount: number; reason: string }) =>
      apiFetch<BillDetail>(`/api/admin/bills/${billId}/adjustments`, {
        method: 'POST',
        body: input,
      }),
    onSuccess: () => invalidateBilling(queryClient),
  })
}

export function useDebtors() {
  return useQuery({
    queryKey: ['admin', 'debtors'],
    queryFn: () => apiFetch<Debtor[]>('/api/admin/debtors'),
  })
}

export function useRecentPayments() {
  return useQuery({
    queryKey: ['admin', 'payments'],
    queryFn: () => apiFetch<Payment[]>('/api/admin/payments'),
  })
}

export function useCustomerAccount(customerId: string | null) {
  return useQuery({
    queryKey: ['admin', 'account', customerId],
    queryFn: () => apiFetch<CustomerAccount>(`/api/admin/customers/${customerId}/account`),
    enabled: customerId !== null,
  })
}

export type PaymentInput = {
  customerId: string
  amount: number
  method: PaymentMethod
  paidOn: string
  reference: string | null
  notes: string | null
}

export function useRecordPayment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: PaymentInput) =>
      apiFetch<Payment>('/api/admin/payments', { method: 'POST', body: input }),
    onSuccess: () => invalidateBilling(queryClient),
  })
}

const paymentSettingsKey = ['admin', 'payment-settings'] as const

export function usePaymentSettings() {
  return useQuery({
    queryKey: paymentSettingsKey,
    queryFn: () => apiFetch<PaymentSettings>('/api/admin/payment-settings'),
  })
}

export function useSavePaymentSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { upiId: string; displayName: string; enabled: boolean }) =>
      apiFetch<PaymentSettings>('/api/admin/payment-settings', { method: 'PUT', body: input }),
    onSuccess: (data) => {
      queryClient.setQueryData(paymentSettingsKey, data)
      void queryClient.invalidateQueries({ queryKey: ['payment-info'] })
    },
  })
}

export function useUploadQr() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (file: File) => {
      const form = new FormData()
      form.append('file', file)
      return apiFetch<PaymentSettings>('/api/admin/payment-settings/qr', {
        method: 'POST',
        body: form,
      })
    },
    onSuccess: (data) => {
      queryClient.setQueryData(paymentSettingsKey, data)
      void queryClient.invalidateQueries({ queryKey: ['payment-info'] })
    },
  })
}
