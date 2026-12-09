import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api-client'
import type { Address } from '../account/api'
import type { ApprovalStatus } from '../auth/api'

export type AdminCustomer = {
  id: string
  customerCode: string
  fullName: string
  mobile: string
  approvalStatus: ApprovalStatus
  approvalNote: string | null
  signedUpAt: string
  decidedAt: string | null
  defaultAddress: Address | null
}

export type TemporaryPassword = { userId: string; temporaryPassword: string }

const customersKey = (status: ApprovalStatus) => ['admin', 'customers', status] as const

export function useAdminCustomers(status: ApprovalStatus) {
  return useQuery({
    queryKey: customersKey(status),
    queryFn: () => apiFetch<AdminCustomer[]>(`/api/admin/customers?status=${status}`),
  })
}

export type Decision = 'approve' | 'reject' | 'block'

export function useDecideCustomer() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, decision, note }: { id: string; decision: Decision; note?: string }) =>
      apiFetch(`/api/admin/customers/${id}/${decision}`, {
        method: 'POST',
        body: decision === 'approve' ? undefined : { note: note || null },
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'customers'] }),
  })
}

export function useResetPassword() {
  return useMutation({
    mutationFn: (userId: string) =>
      apiFetch<TemporaryPassword>(`/api/admin/users/${userId}/reset-password`, { method: 'POST' }),
  })
}

export function useCreateAdmin() {
  return useMutation({
    mutationFn: (input: { fullName: string; mobile: string }) =>
      apiFetch<TemporaryPassword>('/api/admin/admins', { method: 'POST', body: input }),
  })
}
