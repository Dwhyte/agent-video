import { defineQueryOptions, useQuery } from '@pinia/colada'
import { toValue, type MaybeRefOrGetter } from 'vue'
import type { inferRouterOutputs } from '@trpc/server'
import type { AppRouter } from 'agentvideo/trpc'

export type StudioReelsListData = inferRouterOutputs<AppRouter>['studio']['listReels']
export type StudioProjectsListData = inferRouterOutputs<AppRouter>['studio']['listProjects']
export type StudioProjectData = inferRouterOutputs<AppRouter>['studio']['getProject']

export const INBOX_PROJECT_SLUG = 'inbox'

export const STUDIO_KEYS = {
  root: ['studio'] as const,
  projects: () => [...STUDIO_KEYS.root, 'projects'] as const,
  project: (projectSlug: string) => [...STUDIO_KEYS.root, 'project', projectSlug] as const,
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

export const studioProjectsQuery = defineQueryOptions({
  key: STUDIO_KEYS.projects(),
  query: () => useNuxtApp().$trpc.studio.listProjects.query(),
})

export function useStudioProjects() {
  return useQuery(studioProjectsQuery)
}

export const studioProjectQuery = defineQueryOptions((projectSlug: string) => ({
  key: STUDIO_KEYS.project(projectSlug),
  query: () => useNuxtApp().$trpc.studio.getProject.query({ slug: projectSlug }),
  enabled: projectSlug !== '',
}))

export function useStudioProject(projectSlug: MaybeRefOrGetter<string>) {
  return useQuery(() => studioProjectQuery(toValue(projectSlug)))
}
