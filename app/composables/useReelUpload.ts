import {
  allocateDirectUploadSlots,
  guessContentType,
  UploadCancelledError,
  type AllocatedUploadSlot,
} from '~/lib/directUpload'
import {
  markPendingReelFilesQueued,
  type PendingReelFile,
} from '~/lib/reelUpload'
import { toUserMessage } from '~/lib/toUserMessage'
import { useBackgroundReelUploadStore } from '~/stores/backgroundReelUpload'
import { useLocalSourcePreviewStore } from '~/stores/localSourcePreview'

export type UploadReelResult = {
  id: string
  status: string
}

export type UploadReelOptions = {
  name?: string
  prompt?: string
  autoRun?: boolean
}

export function useReelUpload() {
  const { $trpc } = useNuxtApp()
  const backgroundUpload = useBackgroundReelUploadStore()
  const localSourcePreview = useLocalSourcePreviewStore()

  const isSubmitting = ref(false)
  const assetError = ref<string | null>(null)
  const fileInput = ref<HTMLInputElement | null>(null)

  const isBusy = computed(() => isSubmitting.value)
  const uploadError = computed(() => assetError.value)

  function openUploadPicker(): void {
    fileInput.value?.click()
  }

  async function startBackgroundReel(
    files: PendingReelFile[],
    options?: UploadReelOptions,
  ): Promise<UploadReelResult> {
    if (files.length === 0) {
      throw new Error('No files selected.')
    }

    assetError.value = null
    isSubmitting.value = true
    markPendingReelFilesQueued(files)

    let slots: AllocatedUploadSlot[] | null = null

    try {
      const uploadFiles = files.map((entry) => ({
        id: entry.id,
        file: entry.file,
      }))
      slots = await allocateDirectUploadSlots($trpc, uploadFiles)

      const trimmedPrompt = options?.prompt?.trim()
      const trimmedName = options?.name?.trim()
      const autoRun = options?.autoRun !== false

      const reelPromise = $trpc.reels.createFromUpload.mutate({
        sources: slots.map((slot, index) => ({
          storageKey: slot.storageKey,
          originalFilename: slot.originalFilename,
          mimeType: slot.mimeType || guessContentType(files[index]!.file.name),
          sizeBytes: slot.sizeBytes,
          durationSeconds: files[index]?.durationSeconds ?? null,
        })),
        name: trimmedName || null,
        prompt: trimmedPrompt || null,
        autoRun,
        holdForUpload: true,
      })

      const uploadPromise = backgroundUpload.start({
        reelId: reelPromise.then((created) => created.id),
        files,
        slots,
        autoRun,
      })

      const reel = await reelPromise

      localSourcePreview.remember(
        reel.id,
        files.map((entry) => entry.previewUrl),
      )

      await uploadPromise

      const job = backgroundUpload.jobFor(reel.id)

      if (job?.status === 'failed') {
        slots = null
        throw new Error(job.error ?? 'Upload failed. Try again.')
      }

      return reel
    } catch (error) {
      if (slots) {
        try {
          await $trpc.uploads.discard.mutate({
            storageKeys: slots.map((slot) => slot.storageKey),
          })
        } catch {
          // Best-effort discard of unused keys.
        }
      }

      assetError.value = toUserMessage(error, 'Could not start the reel.')
      throw error
    } finally {
      isSubmitting.value = false
    }
  }

  return {
    isBusy,
    uploadError,
    fileInput,
    openUploadPicker,
    startBackgroundReel,
  }
}

export { UploadCancelledError }
