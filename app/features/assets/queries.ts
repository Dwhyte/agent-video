import { defineQueryOptions, useQuery } from '@pinia/colada'

export const ASSET_KEYS = {
  root: ['assets'] as const,
  list: () => [...ASSET_KEYS.root, 'list'] as const,
}

export const assetsListQuery = defineQueryOptions({
  key: ASSET_KEYS.list(),
  query: () => useNuxtApp().$trpc.assets.list.query(),
})

export function useAssetsList() {
  return useQuery(assetsListQuery)
}
