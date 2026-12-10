import { QueryClient } from '@tanstack/react-query'
import { ApiError } from './api-client'

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // A 4xx answer (not found, forbidden…) will not change on retry.
        retry: (failures, error) =>
          !(error instanceof ApiError && error.status < 500) && failures < 1,
        refetchOnWindowFocus: true,
      },
      mutations: {
        // Offline, a change fails at once with a clear message. The default ('online') would pause it and send it
        // later, which is the background replay AGENTS.md rule 18 forbids for orders and other changes.
        networkMode: 'always',
        retry: false,
      },
    },
  })
}
