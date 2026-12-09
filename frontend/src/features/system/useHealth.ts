import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api-client'

export type HealthResponse = {
  status: 'UP' | 'DEGRADED'
  database: 'UP' | 'DOWN'
  businessTime: string
}

export function useHealth() {
  return useQuery({
    queryKey: ['health'],
    queryFn: () => apiFetch<HealthResponse>('/api/health'),
  })
}
