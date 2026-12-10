import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api-client'

export type BusinessSettings = {
  defaultDeadlineTime: string
  defaultClosingTime: string
  standardHalfPrice: number
  standardFullPrice: number
  confirmedByText: string
  whatsappNumber: string | null
}

const settingsKey = ['admin', 'settings'] as const

export function useSettings() {
  return useQuery({
    queryKey: settingsKey,
    queryFn: () => apiFetch<BusinessSettings>('/api/admin/settings'),
  })
}

export function useSaveSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: BusinessSettings) =>
      apiFetch<BusinessSettings>('/api/admin/settings', { method: 'PUT', body: input }),
    onSuccess: (saved) => {
      queryClient.setQueryData(settingsKey, saved)
      void queryClient.invalidateQueries({ queryKey: ['public-menu'] })
    },
  })
}
