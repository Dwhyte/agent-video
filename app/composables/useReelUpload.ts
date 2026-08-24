import { cancelActiveUpload, uploadFileWithProgress } from '~/lib/uploadWithProgress'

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

  async function uploadSelectedFile(
    file: File,
    projectId: string,
    options?: { name?: string; prompt?: string; autoRun?: boolean },
  ): Promise<void> {
    assetError.value = null
    finalizeError.value = null
    isSubmitting.value = true
    progress.value = 0

    try {
      const slots = await $trpc.uploads.createPresignedUrls.mutate({
        files: [
          {
            filename: file.name,
            contentType: file.type || 'video/mp4',
            size: file.size,
          },
        ],
      })
      const slot = slots[0]

      if (!slot) {
        throw new Error('Upload slot was not returned.')
      }

      isUploadingAsset.value = true

      await uploadFileWithProgress(slot, file, (value) => {
        progress.value = value
      })

      isUploadingAsset.value = false
      isFinalizing.value = true

      const trimmedPrompt = options?.prompt?.trim()
      const trimmedName = options?.name?.trim()

      await $trpc.reels.createFromUpload.mutate({
        storageKey: slot.storageKey,
        originalFilename: file.name,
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
    uploadSelectedFile,
    cancelUpload,
  }
}
