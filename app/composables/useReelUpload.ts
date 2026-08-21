import { uploadFile } from '~/lib/mediaUpload'

export function useReelUpload() {
  const { $trpc } = useNuxtApp()

  const isUploading = ref(false)
  const uploadError = ref<string | null>(null)
  const fileInput = ref<HTMLInputElement | null>(null)

  function openUploadPicker(): void {
    fileInput.value?.click()
  }

  async function uploadSelectedFile(
    file: File,
    projectId: string,
  ): Promise<string> {
    uploadError.value = null
    isUploading.value = true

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

      await uploadFile(slot, file)

      const created = await $trpc.reels.createFromUpload.mutate({
        storageKey: slot.storageKey,
        originalFilename: file.name,
        projectId,
      })

      return created.id
    } catch (error) {
      uploadError.value =
        error instanceof Error ? error.message : 'Upload failed.'
      throw error
    } finally {
      isUploading.value = false
    }
  }

  return {
    isUploading,
    uploadError,
    fileInput,
    openUploadPicker,
    uploadSelectedFile,
  }
}
