import { defineQueryOptions, useQuery } from '@pinia/colada'
import type { inferRouterOutputs } from '@trpc/server'
import type { AppRouter } from 'agentvideo/trpc'

export type StudioReelsListData = inferRouterOutputs<AppRouter>['studio']['listReels']

export const INBOX_PROJECT_SLUG = 'inbox'

export const STUDIO_KEYS = {
  root: ['studio'] as const,
  reels: (projectSlug: string) =>
    [...STUDIO_KEYS.root, 'reels', projectSlug] as const,
}

export const studioReelsQuery = (projectSlug: string) =>
  defineQueryOptions({
    key: STUDIO_KEYS.reels(projectSlug),
    query: () =>
      useNuxtApp().$trpc.studio.listReels.query({ projectSlug }),
  })

export function useStudioReels(projectSlug = INBOX_PROJECT_SLUG) {
  return useQuery(studioReelsQuery(projectSlug))
}
