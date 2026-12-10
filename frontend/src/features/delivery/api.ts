import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api-client'

export type DeliveryArea = {
  id: string
  pincode: string
  name: string
  locationCharge: number
  active: boolean
}

export type DeliveryAreaInput = Omit<DeliveryArea, 'id'>

const areasKey = ['admin', 'delivery-areas'] as const

export function useDeliveryAreas() {
  return useQuery({
    queryKey: areasKey,
    queryFn: () => apiFetch<DeliveryArea[]>('/api/admin/delivery-areas'),
  })
}

function useAreaMutation<T>(fn: (input: T) => Promise<DeliveryArea>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: areasKey })
      // Pincode badges on the customer approval cards depend on these.
      void queryClient.invalidateQueries({ queryKey: ['admin', 'customers'] })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] })
    },
  })
}

export const useCreateDeliveryArea = () =>
  useAreaMutation((input: DeliveryAreaInput) =>
    apiFetch<DeliveryArea>('/api/admin/delivery-areas', { method: 'POST', body: input }),
  )

export const useUpdateDeliveryArea = () =>
  useAreaMutation(({ id, input }: { id: string; input: DeliveryAreaInput }) =>
    apiFetch<DeliveryArea>(`/api/admin/delivery-areas/${id}`, { method: 'PUT', body: input }),
  )
