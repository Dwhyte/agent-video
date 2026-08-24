import type { PendingReelFile } from '~/lib/reelUpload'
import {
  cancelActiveUpload,
  UploadCancelledError,
  uploadFileWithProgress,
} from '~/lib/uploadWithProgress'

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
    cancelActiveUpload()
    isUploadingAsset.value = false
    isSubmitting.value = false
    progress.value = 0
  }

  function resetCancelState(): void {
    cancelRequested.value = false
  }

  async function uploadSelectedFiles(
    files: PendingReelFile[],
    projectId: string,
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
      const slots = await $trpc.uploads.createPresignedUrls.mutate({
        files: files.map((entry) => ({
          filename: entry.file.name,
          contentType: entry.file.type || guessContentType(entry.file.name),
          size: entry.file.size,
        })),
      })

      if (slots.length !== files.length) {
        throw new Error('Upload slots did not match selected files.')
      }

      isUploadingAsset.value = true

      const uploadedSources: Array<{
        storageKey: string
        originalFilename: string
        mimeType: string
        sizeBytes: number
        durationSeconds: number | null
      }> = []

      for (let index = 0; index < files.length; index += 1) {
        if (cancelRequested.value) {
          throw new UploadCancelledError()
        }

        const entry = files[index]!
        const slot = slots[index]!

        options?.onFileQueued?.(entry.id)
        options?.onFileProgress?.(entry.id, 0)

        try {
          await uploadFileWithProgress(slot, entry.file, (value) => {
            options?.onFileProgress?.(entry.id, value)
            progress.value = Math.round(
              ((index + value / 100) / files.length) * 100,
            )
          })
        } catch (error) {
          if (error instanceof UploadCancelledError || cancelRequested.value) {
            throw new UploadCancelledError()
          }

          throw error
        }

        options?.onFileProgress?.(entry.id, 100)
        options?.onFileUploaded?.(entry.id, slot.storageKey)

        uploadedSources.push({
          storageKey: slot.storageKey,
          originalFilename: entry.file.name,
          mimeType: entry.file.type || guessContentType(entry.file.name),
          sizeBytes: entry.file.size,
          durationSeconds: entry.durationSeconds,
        })
      }

      if (cancelRequested.value) {
        throw new UploadCancelledError()
      }

      isUploadingAsset.value = false
      isFinalizing.value = true

      const trimmedPrompt = options?.prompt?.trim()
      const trimmedName = options?.name?.trim()

      const reel = await $trpc.reels.createFromUpload.mutate({
        sources: uploadedSources,
        projectId,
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
        assetError.value =
          error instanceof Error ? error.message : 'Upload failed.'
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

function guessContentType(filename: string): string {
  const extension = filename.split('.').pop()?.toLowerCase() ?? ''

  switch (extension) {
    case 'mov':
      return 'video/quicktime'
    case 'mp4':
      return 'video/mp4'
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg'
    case 'png':
      return 'image/png'
    default:
      return 'application/octet-stream'
  }
}

export { UploadCancelledError }
