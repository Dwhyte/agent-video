import { useMutation, useQueryCache } from '@pinia/colada'

import { INBOX_PROJECT_SLUG, STUDIO_KEYS } from '~/features/studio/queries'

export function useCreateStudioProject() {
  const { $trpc } = useNuxtApp()
  const queryCache = useQueryCache()

  return useMutation({
    mutation: (name: string) => $trpc.studio.createProject.mutate({ name }),
    onSettled: () => {
      void queryCache.invalidateQueries({
        key: STUDIO_KEYS.projects(),
      })
    },
  })
}

export function useRetryShadow(projectSlug = INBOX_PROJECT_SLUG) {
  const { $trpc } = useNuxtApp()
  const queryCache = useQueryCache()

  return useMutation({
    mutation: (takeId: string) => $trpc.studio.retryShadow.mutate({ takeId }),
    onSettled: () => {
      void queryCache.invalidateQueries({
        key: STUDIO_KEYS.reels(projectSlug),
      })
    },
  })
}

export async function invalidateStudioReels(
  queryCache: ReturnType<typeof useQueryCache>,
  projectSlug = INBOX_PROJECT_SLUG,
) {
  await queryCache.invalidateQueries({
    key: STUDIO_KEYS.reels(projectSlug),
  })
}

export function useCopyMediaUrl() {
  const { $trpc } = useNuxtApp()

  return async (takeId: string) => {
    const result = await $trpc.studio.getMediaUrl.query({ takeId })
    await navigator.clipboard.writeText(result.url)
    return result
  }
}
