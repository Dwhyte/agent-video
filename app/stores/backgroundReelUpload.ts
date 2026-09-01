import { defineStore } from 'pinia'
import { useQueryCache } from '@pinia/colada'
import {
  cancelActiveDirectUpload,
  UploadCancelledError,
  uploadFilesDirect,
  type AllocatedUploadSlot,
} from '~/lib/directUpload'
import type { PendingReelFile } from '~/lib/reelUpload'
import { toUserMessage } from '~/lib/toUserMessage'
import { REEL_KEYS } from '~/features/reels/queries'

export type BackgroundUploadStatus =
  | 'uploading'
  | 'finishing'
  | 'complete'
  | 'failed'

export type BackgroundUploadJob = {
  reelId: string
  autoRun: boolean
  progress: number
  status: BackgroundUploadStatus
  error: string | null
  storageKeys: string[]
}

export const useBackgroundReelUploadStore = defineStore(
  'backgroundReelUpload',
  () => {
    const queryCache = useQueryCache()
    const jobs = ref<Record<string, BackgroundUploadJob>>({})
    const cancelFlags = new Map<string, boolean>()

    function jobFor(reelId: string): BackgroundUploadJob | null {
      return jobs.value[reelId] ?? null
    }

    function isActive(reelId: string): boolean {
      const status = jobs.value[reelId]?.status
      return status === 'uploading' || status === 'finishing'
    }

    function progressFor(reelId: string): number | null {
      if (!isActive(reelId)) {
        return null
      }

      return jobs.value[reelId]?.progress ?? 0
    }

    function patch(reelId: string, partial: Partial<BackgroundUploadJob>): void {
      const current = jobs.value[reelId]

      if (!current) {
        return
      }

      jobs.value = {
        ...jobs.value,
        [reelId]: { ...current, ...partial },
      }
    }

    function cancel(reelId: string): void {
      if (!isActive(reelId)) {
        return
      }

      cancelFlags.set(reelId, true)
      cancelActiveDirectUpload()
    }

    async function start(input: {
      reelId: string
      files: PendingReelFile[]
      slots: AllocatedUploadSlot[]
      autoRun: boolean
    }): Promise<void> {
      const { $trpc } = useNuxtApp()
      const storageKeys = input.slots.map((slot) => slot.storageKey)

      cancelFlags.set(input.reelId, false)
      jobs.value = {
        ...jobs.value,
        [input.reelId]: {
          reelId: input.reelId,
          autoRun: input.autoRun,
          progress: 0,
          status: 'uploading',
          error: null,
          storageKeys,
        },
      }

      let bytesOnR2 = false

      try {
        await uploadFilesDirect({
          trpc: $trpc,
          files: input.files.map((entry) => ({
            id: entry.id,
            file: entry.file,
          })),
          slots: input.slots,
          isCancelled: () => cancelFlags.get(input.reelId) === true,
          onFileProgress: (fileId, value) => {
            const fileIndex = input.files.findIndex((entry) => entry.id === fileId)

            if (fileIndex < 0) {
              return
            }

            patch(input.reelId, {
              progress: Math.round(
                ((fileIndex + value / 100) / input.files.length) * 100,
              ),
            })
          },
        })

        bytesOnR2 = true

        if (cancelFlags.get(input.reelId)) {
          throw new UploadCancelledError()
        }

        patch(input.reelId, { status: 'finishing', progress: 100 })

        let finishError: unknown = null

        for (let attempt = 0; attempt < 3; attempt += 1) {
          try {
            await $trpc.reels.completeUpload.mutate({
              reelId: input.reelId,
              startRun: input.autoRun,
            })
            finishError = null
            break
          } catch (error) {
            finishError = error
          }
        }

        if (finishError) {
          throw finishError
        }

        patch(input.reelId, { status: 'complete', progress: 100 })
        void queryCache.invalidateQueries({ key: REEL_KEYS.root })
      } catch (error) {
        const cancelled =
          error instanceof UploadCancelledError
          || cancelFlags.get(input.reelId) === true

        if (!bytesOnR2 || cancelled) {
          try {
            await $trpc.uploads.discard.mutate({ storageKeys })
          } catch {
            // Best-effort discard.
          }

          try {
            await $trpc.reels.failUpload.mutate({ reelId: input.reelId })
          } catch {
            // Reel may already be gone or failed.
          }
        }

        patch(input.reelId, {
          status: 'failed',
          error: cancelled
            ? 'Upload cancelled.'
            : bytesOnR2
              ? toUserMessage(error, 'Footage landed, but the reel could not finish.')
              : toUserMessage(error, 'Upload failed. Try again.'),
        })
        void queryCache.invalidateQueries({ key: REEL_KEYS.root })
      } finally {
        cancelFlags.delete(input.reelId)
      }
    }

    return {
      jobs,
      jobFor,
      isActive,
      progressFor,
      start,
      cancel,
    }
  },
)
