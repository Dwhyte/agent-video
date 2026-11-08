import { useMutation, useQueryCache } from '@pinia/colada'
import type { inferRouterInputs } from '@trpc/server'
import type { AppRouter } from 'agentvideo/trpc'
import { REVIEW_KEYS } from './queries'
import { STUDIO_KEYS } from '~/features/studio/queries'
type Inputs = inferRouterInputs<AppRouter>['review']

function reviewMutation<T>(mutation: (input: T) => Promise<unknown>) {
  const cache = useQueryCache()
  return useMutation({ mutation, onSettled: async () => {
    await Promise.all([cache.invalidateQueries({ key: REVIEW_KEYS.root }), cache.invalidateQueries({ key: STUDIO_KEYS.root })])
  } })
}
export function useCreateReviewProject() {
  const { $trpc } = useNuxtApp()
  return reviewMutation((input: Inputs['createProject']) => $trpc.review.createProject.mutate(input))
}
export function useCreateReviewNote() {
  const { $trpc } = useNuxtApp()
  return reviewMutation((input: Inputs['createNote']) => $trpc.review.createNote.mutate(input))
}
export function useEditReviewNote() {
  const { $trpc } = useNuxtApp()
  return reviewMutation((input: Inputs['editNote']) => $trpc.review.editNote.mutate(input))
}
export function useDeleteReviewNote() {
  const { $trpc } = useNuxtApp()
  return reviewMutation((input: Inputs['deleteNote']) => $trpc.review.deleteNote.mutate(input))
}
export function useSendReviewNotes() {
  const { $trpc } = useNuxtApp()
  return reviewMutation((input: Inputs['sendNotes']) => $trpc.review.sendNotes.mutate(input))
}
export function useDisputeReviewReply() {
  const { $trpc } = useNuxtApp()
  return reviewMutation((input: Inputs['dispute']) => $trpc.review.dispute.mutate(input))
}
export function useSetProjectAgent() {
  const { $trpc } = useNuxtApp()
  return reviewMutation((input: Inputs['setAgent']) => $trpc.review.setAgent.mutate(input))
}
export function useRenameProject() {
  const { $trpc } = useNuxtApp()
  return reviewMutation((input: Inputs['renameProject']) => $trpc.review.renameProject.mutate(input))
}
export function useDeleteProject() {
  const { $trpc } = useNuxtApp()
  const cache = useQueryCache()
  return useMutation({
    mutation: (input: Inputs['deleteProject']) => $trpc.review.deleteProject.mutate(input),
    onSuccess: async (_result, input) => {
      for (const key of [REVIEW_KEYS.project(input.projectId), STUDIO_KEYS.project(input.projectId)]) {
        cache.cancelQueries({ key, exact: true })
        for (const entry of cache.getEntries({ key, exact: true })) {
          cache.remove(entry)
        }
      }

      await Promise.all([
        cache.invalidateQueries({ key: STUDIO_KEYS.root }),
        cache.invalidateQueries({
          key: REVIEW_KEYS.root,
          predicate: (entry) => entry.key[1] !== 'project' || entry.key[2] !== input.projectId,
        }),
      ]).catch(() => undefined)
    },
  })
}
export function useSetNotePreferences() {
  const { $trpc } = useNuxtApp()
  return reviewMutation((input: Inputs['setPreferences']) => $trpc.review.setPreferences.mutate(input))
}
export function useSetProjectOriginal() {
  const { $trpc } = useNuxtApp()
  return reviewMutation((input: Inputs['setOriginal']) => $trpc.review.setOriginal.mutate(input))
}
export function useSetProjectCover() {
  const { $trpc } = useNuxtApp()
  return reviewMutation((input: Inputs['setCover']) => $trpc.review.setCover.mutate(input))
}
export function useDeleteProjectTakes() {
  const { $trpc } = useNuxtApp()
  return reviewMutation((input: Inputs['deleteTakes']) => $trpc.review.deleteTakes.mutate(input))
}
export function useMoveProjectTakes() {
  const { $trpc } = useNuxtApp()
  return reviewMutation((input: Inputs['moveTakes']) => $trpc.review.moveTakes.mutate(input))
}
