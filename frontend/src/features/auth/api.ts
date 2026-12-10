import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, apiFetch } from '@/lib/api-client'
import { resetCart } from '../cart/cart'

export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'BLOCKED'
export type Role = 'CUSTOMER' | 'ADMIN'

export type Me = {
  id: string
  mobile: string
  fullName: string
  role: Role
  mustChangePassword: boolean
  customer: {
    customerCode: string
    approvalStatus: ApprovalStatus
    approvalNote: string | null
  } | null
}

export type AddressFields = {
  label?: string | null
  houseNumber: string
  buildingOrSociety: string
  locality: string
  cityArea: string
  pincode: string
}

export type SignupInput = {
  fullName: string
  mobile: string
  password: string
  address: AddressFields
}

export const meQueryKey = ['me'] as const

async function fetchMe(): Promise<Me | null> {
  try {
    return await apiFetch<Me>('/api/me')
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  }
}

/** The signed-in person, or null when logged out. */
export function useMe() {
  return useQuery({ queryKey: meQueryKey, queryFn: fetchMe, staleTime: 60_000 })
}

/** Runs a login/signup/password call, then reloads who is signed in and returns them (to decide where to go). */
function useSessionMutation<T>(fn: (input: T) => Promise<unknown>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: T) => {
      await fn(input)
      return queryClient.fetchQuery({ queryKey: meQueryKey, queryFn: fetchMe, staleTime: 0 })
    },
  })
}

export function useLogin() {
  return useSessionMutation((input: { mobile: string; password: string }) =>
    apiFetch('/api/auth/login', { method: 'POST', body: input }),
  )
}

export function useSignup() {
  return useSessionMutation((input: SignupInput) =>
    apiFetch('/api/auth/signup', { method: 'POST', body: input }),
  )
}

export function useChangePassword() {
  return useSessionMutation((input: { currentPassword: string; newPassword: string }) =>
    apiFetch('/api/me/password', { method: 'POST', body: input }),
  )
}

export function useLogout() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => apiFetch('/api/auth/logout', { method: 'POST' }),
    // A fresh page load on the login screen drops every cached query at once. Clearing the cache in place let the
    // page guard of the current screen redirect first, leaving "?next=/account" for the next login.
    onSettled: () => {
      resetCart()
      queryClient.clear()
      window.location.replace('/login')
    },
  })
}
