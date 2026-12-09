import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api-client'
import type { AddressFields } from '../auth/api'

export type Address = AddressFields & {
  label: string | null
  /** The area's charge per tiffin, or null when the pincode is not served. */
  locationCharge: number | null
  id: string
  isDefault: boolean
  pincodeServed: boolean
}

const addressesKey = ['addresses'] as const

export function useAddresses() {
  return useQuery({
    queryKey: addressesKey,
    queryFn: () => apiFetch<Address[]>('/api/me/addresses'),
  })
}

function useAddressMutation<T>(fn: (input: T) => Promise<unknown>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: addressesKey }),
  })
}

export const useAddAddress = () =>
  useAddressMutation((fields: AddressFields) =>
    apiFetch<Address>('/api/me/addresses', { method: 'POST', body: fields }),
  )

export const useUpdateAddress = () =>
  useAddressMutation(({ id, fields }: { id: string; fields: AddressFields }) =>
    apiFetch<Address>(`/api/me/addresses/${id}`, { method: 'PUT', body: fields }),
  )

export const useMakeDefaultAddress = () =>
  useAddressMutation((id: string) =>
    apiFetch(`/api/me/addresses/${id}/default`, { method: 'POST' }),
  )

export const useRemoveAddress = () =>
  useAddressMutation((id: string) => apiFetch(`/api/me/addresses/${id}`, { method: 'DELETE' }))
