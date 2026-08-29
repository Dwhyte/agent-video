import type { PendingReelFile } from '~/lib/reelUpload'
import {
  cancelActiveDirectUpload,
  UploadCancelledError,
  uploadFilesDirect,
} from '~/lib/directUpload'
import { toUserMessage } from '~/lib/toUserMessage'

export type UploadReelResult = {
  id: string
  status: string
}

export type UploadReelOptions = {
  name?: string
  prompt?: string
  autoRun?: boolean
  onFileProgress?: (fileId: string, percent: number) => void
  onFileUploaded?: (fileId: string, storageKey: string) => void
  onFileQueued?: (fileId: string) => void
}

export function useReelUpload() {
  const { $trpc } = useNuxtApp()

  const isUploadingAsset = ref(false)
  const isFinalizing = ref(false)
  const isSubmitting = ref(false)
  const progress = ref(0)
  const assetError = ref<string | null>(null)
  const finalizeError = ref<string | null>(null)
  const fileInput = ref<HTMLInputElement | null>(null)
  const cancelRequested = ref(false)

  const isBusy = computed(() => isSubmitting.value)
  const canCancelUpload = computed(() => isUploadingAsset.value && !isFinalizing.value)
  const displayProgress = computed(() => (isFinalizing.value ? 100 : progress.value))
  const uploadError = computed(() => finalizeError.value ?? assetError.value)

  function openUploadPicker(): void {
    fileInput.value?.click()
  }

  function cancelUpload(): void {
    if (!canCancelUpload.value) {
      return
    }

    cancelRequested.value = true
    cancelActiveDirectUpload()
    isUploadingAsset.value = false
    isSubmitting.value = false
    progress.value = 0
  }

  function resetCancelState(): void {
    cancelRequested.value = false
  }

  async function uploadSelectedFiles(
    files: PendingReelFile[],
    options?: UploadReelOptions,
  ): Promise<UploadReelResult> {
    if (files.length === 0) {
      throw new Error('No files selected.')
    }

    assetError.value = null
    finalizeError.value = null
    cancelRequested.value = false
    isSubmitting.value = true
    progress.value = 0

    try {
      isUploadingAsset.value = true

      const uploadedSources = await uploadFilesDirect({
        trpc: $trpc,
        files: files.map((entry) => ({ id: entry.id, file: entry.file })),
        isCancelled: () => cancelRequested.value,
        onFileQueued: options?.onFileQueued,
        onFileUploaded: options?.onFileUploaded,
        onFileProgress: (fileId, value) => {
          options?.onFileProgress?.(fileId, value)

          const fileIndex = files.findIndex((entry) => entry.id === fileId)

          if (fileIndex >= 0) {
            progress.value = Math.round(
              ((fileIndex + value / 100) / files.length) * 100,
            )
          }
        },
      })

      if (cancelRequested.value) {
        throw new UploadCancelledError()
      }

      isUploadingAsset.value = false
      isFinalizing.value = true

      const trimmedPrompt = options?.prompt?.trim()
      const trimmedName = options?.name?.trim()

      const reel = await $trpc.reels.createFromUpload.mutate({
        sources: uploadedSources.map((source, index) => ({
          ...source,
          durationSeconds: files[index]?.durationSeconds ?? null,
        })),
        name: trimmedName || null,
        prompt: trimmedPrompt || null,
        autoRun: options?.autoRun === false ? false : true,
      })

      return reel
    } catch (error) {
      if (error instanceof UploadCancelledError || cancelRequested.value) {
        throw new UploadCancelledError()
      }

      if (!finalizeError.value) {
        assetError.value = toUserMessage(error, 'Upload failed. Try again.')
      }

      throw error
    } finally {
      isFinalizing.value = false
      isSubmitting.value = false
      isUploadingAsset.value = false
    }
  }

  return {
    isBusy,
    isFinalizing,
    canCancelUpload,
    displayProgress,
    uploadError,
    fileInput,
    openUploadPicker,
    uploadSelectedFiles,
    cancelUpload,
    resetCancelState,
  }
}

export { UploadCancelledError }
