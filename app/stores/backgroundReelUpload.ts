import { defineStore } from 'pinia'
import { useQueryCache } from '@pinia/colada'
import {
  cancelActiveDirectUpload,
  UploadCancelledError,
  uploadFilesDirect,
  type AllocatedUploadSlot,
} from '~/lib/directUpload'
import {
  markPendingReelFilesQueued,
  patchPendingReelFile,
  type PendingReelFile,
  type PendingReelFileStatus,
} from '~/lib/reelUpload'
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

export type FileTransferState = {
  status: PendingReelFileStatus
  progress: number
}

export const useBackgroundReelUploadStore = defineStore(
  'backgroundReelUpload',
  () => {
    const queryCache = useQueryCache()
    const jobs = ref<Record<string, BackgroundUploadJob>>({})
    const fileStates = ref<Record<string, FileTransferState>>({})
    const cancelFlags = new Map<string, boolean>()
    const pendingFileState = new Map<string, FileTransferState>()
    let progressFrame = 0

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

    function flushFileStates(
      files: PendingReelFile[],
      reelId: string | undefined,
    ): void {
      progressFrame = 0

      if (pendingFileState.size === 0) {
        return
      }

      const next = { ...fileStates.value }

      for (const [fileId, state] of pendingFileState) {
        next[fileId] = state
        patchPendingReelFile(files, fileId, state)
      }

      pendingFileState.clear()
      fileStates.value = next

      if (!reelId) {
        return
      }

      const overall = Math.round(
        files.reduce((sum, file) => sum + (next[file.id]?.progress ?? 0), 0) /
          Math.max(files.length, 1),
      )

      patch(reelId, { progress: overall })
    }

    function setFileState(
      files: PendingReelFile[],
      reelId: string | undefined,
      fileId: string,
      state: FileTransferState,
      immediate = false,
    ): void {
      pendingFileState.set(fileId, state)

      if (immediate) {
        if (progressFrame) {
          cancelAnimationFrame(progressFrame)
          progressFrame = 0
        }

        flushFileStates(files, reelId)
        return
      }

      if (progressFrame) {
        return
      }

      progressFrame = requestAnimationFrame(() => {
        flushFileStates(files, reelId)
      })
    }

    function clearFileStates(fileIds: string[]): void {
      if (progressFrame) {
        cancelAnimationFrame(progressFrame)
        progressFrame = 0
      }

      pendingFileState.clear()
      const next = { ...fileStates.value }

      for (const fileId of fileIds) {
        delete next[fileId]
      }

      fileStates.value = next
    }

    async function start(input: {
      reelId: string | Promise<string>
      files: PendingReelFile[]
      slots: AllocatedUploadSlot[]
      autoRun: boolean
    }): Promise<void> {
      const { $trpc } = useNuxtApp()
      const storageKeys = input.slots.map((slot) => slot.storageKey)
      const fileIds = input.files.map((file) => file.id)
      const sessionCancel = { current: false }
      let reelId: string | undefined

      markPendingReelFilesQueued(input.files)
      fileStates.value = {
        ...fileStates.value,
        ...Object.fromEntries(
          input.files.map((file) => [
            file.id,
            { status: 'queued' as const, progress: 0 },
          ]),
        ),
      }

      const transferPromise = uploadFilesDirect({
        trpc: $trpc,
        files: input.files.map((entry) => ({
          id: entry.id,
          file: entry.file,
        })),
        slots: input.slots,
        isCancelled: () =>
          sessionCancel.current ||
          (reelId ? cancelFlags.get(reelId) === true : false),
        onFileQueued: (fileId) => {
          setFileState(
            input.files,
            reelId,
            fileId,
            { status: 'queued', progress: 0 },
            true,
          )
        },
        onFileProgress: (fileId, value) => {
          setFileState(
            input.files,
            reelId,
            fileId,
            {
              status: value >= 100 ? 'done' : 'uploading',
              progress: value,
            },
            value === 0 || value >= 100,
          )
        },
        onFileUploaded: (fileId) => {
          setFileState(
            input.files,
            reelId,
            fileId,
            { status: 'done', progress: 100 },
            true,
          )
        },
      })

      let bytesOnR2 = false

      try {
        reelId = await Promise.resolve(input.reelId)
        cancelFlags.set(reelId, false)
        jobs.value = {
          ...jobs.value,
          [reelId]: {
            reelId,
            autoRun: input.autoRun,
            progress: 0,
            status: 'uploading',
            error: null,
            storageKeys,
          },
        }

        await transferPromise
        bytesOnR2 = true

        if (cancelFlags.get(reelId) === true || sessionCancel.current) {
          throw new UploadCancelledError()
        }

        patch(reelId, { status: 'finishing', progress: 100 })

        let finishError: unknown = null

        for (let attempt = 0; attempt < 3; attempt += 1) {
          try {
            await $trpc.reels.completeUpload.mutate({
              reelId,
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

        patch(reelId, { status: 'complete', progress: 100 })
        void queryCache.invalidateQueries({ key: REEL_KEYS.root })
      } catch (error) {
        sessionCancel.current = true
        cancelActiveDirectUpload()

        try {
          await transferPromise
        } catch {
          // Transfer may already have failed or been aborted.
        }

        const cancelled =
          error instanceof UploadCancelledError
          || (reelId != null && cancelFlags.get(reelId) === true)

        if (!bytesOnR2 || cancelled) {
          try {
            await $trpc.uploads.discard.mutate({ storageKeys })
          } catch {
            // Best-effort discard.
          }

          if (reelId) {
            try {
              await $trpc.reels.failUpload.mutate({ reelId })
            } catch {
              // Reel may already be gone or failed.
            }
          }
        }

        if (reelId) {
          patch(reelId, {
            status: 'failed',
            error: cancelled
              ? 'Upload cancelled.'
              : bytesOnR2
                ? toUserMessage(error, 'Footage landed, but the reel could not finish.')
                : toUserMessage(error, 'Upload failed. Try again.'),
          })
        }

        clearFileStates(fileIds)
        void queryCache.invalidateQueries({ key: REEL_KEYS.root })
      } finally {
        if (reelId) {
          cancelFlags.delete(reelId)
        }
      }
    }

    return {
      jobs,
      fileStates,
      jobFor,
      isActive,
      progressFor,
      start,
      cancel,
    }
  },
)
