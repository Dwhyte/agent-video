import { defineQueryOptions, useQuery } from '@pinia/colada'
import { toValue, type MaybeRefOrGetter } from 'vue'
import type { inferRouterOutputs } from '@trpc/server'
import type { AppRouter } from 'agentvideo/trpc'

export type ProjectReview = inferRouterOutputs<AppRouter>['review']['project']
export const REVIEW_KEYS = {
  root: ['review'] as const,
  project: (projectId: string) => ['review', 'project', projectId] as const,
}
export const projectReviewQuery = defineQueryOptions((projectId: string) => ({
  key: REVIEW_KEYS.project(projectId),
  query: () => useNuxtApp().$trpc.review.project.query({ projectId }),
  enabled: Boolean(projectId),
}))
export function useProjectReview(projectId: MaybeRefOrGetter<string>, enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery(() => {
    const id = toValue(projectId)

    return {
      ...projectReviewQuery(id),
      enabled: Boolean(id) && toValue(enabled),
    }
  })
}
