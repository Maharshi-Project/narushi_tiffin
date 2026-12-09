import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api-client'

export type ItemKind = 'SABJI' | 'DAL' | 'BASE' | 'EXTRA'
export const itemKinds: ItemKind[] = ['SABJI', 'DAL', 'BASE', 'EXTRA']

export type CatalogueItem = {
  id: string
  kind: ItemKind
  name: string
  description: string | null
  setSize: number | null
  price: number | null
  active: boolean
}

export type CatalogueInput = {
  kind: ItemKind
  name: string
  description: string | null
  setSize: number | null
  price: number | null
  active: boolean
}

const catalogueKey = ['admin', 'catalogue'] as const

/** The whole catalogue, including switched-off items; pages filter and search it locally. */
export function useCatalogue() {
  return useQuery({
    queryKey: catalogueKey,
    queryFn: () => apiFetch<CatalogueItem[]>('/api/admin/catalogue'),
  })
}

function useCatalogueMutation<T>(fn: (input: T) => Promise<CatalogueItem>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: catalogueKey })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] })
    },
  })
}

export const useCreateCatalogueItem = () =>
  useCatalogueMutation((input: CatalogueInput) =>
    apiFetch<CatalogueItem>('/api/admin/catalogue', { method: 'POST', body: input }),
  )

export const useUpdateCatalogueItem = () =>
  useCatalogueMutation(({ id, input }: { id: string; input: CatalogueInput }) =>
    apiFetch<CatalogueItem>(`/api/admin/catalogue/${id}`, { method: 'PUT', body: input }),
  )
