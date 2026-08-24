import type { PendingReelFile } from '~/lib/reelUpload'
import { cancelActiveUpload, uploadFileWithProgress } from '~/lib/uploadWithProgress'

export type UploadReelOptions = {
  name?: string
  prompt?: string
  autoRun?: boolean
  onFileProgress?: (fileId: string, percent: number) => void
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

    cancelActiveUpload()
    isUploadingAsset.value = false
    isSubmitting.value = false
    progress.value = 0
  }

  async function uploadSelectedFiles(
    files: PendingReelFile[],
    projectId: string,
    options?: UploadReelOptions,
  ): Promise<void> {
    if (files.length === 0) {
      return
    }

    assetError.value = null
    finalizeError.value = null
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
        const entry = files[index]!
        const slot = slots[index]!

        options?.onFileProgress?.(entry.id, 0)

        await uploadFileWithProgress(slot, entry.file, (value) => {
          options?.onFileProgress?.(entry.id, value)
          progress.value = Math.round(
            ((index + value / 100) / files.length) * 100,
          )
        })

        options?.onFileProgress?.(entry.id, 100)

        uploadedSources.push({
          storageKey: slot.storageKey,
          originalFilename: entry.file.name,
          mimeType: entry.file.type || guessContentType(entry.file.name),
          sizeBytes: entry.file.size,
          durationSeconds: entry.durationSeconds,
        })
      }

      isUploadingAsset.value = false
      isFinalizing.value = true

      const trimmedPrompt = options?.prompt?.trim()
      const trimmedName = options?.name?.trim()

      await $trpc.reels.createFromUpload.mutate({
        sources: uploadedSources,
        projectId,
        name: trimmedName || null,
        prompt: trimmedPrompt || null,
        autoRun: options?.autoRun === false ? false : true,
      })
    } catch (error) {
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
