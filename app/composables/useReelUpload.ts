import { uploadFile } from '~/lib/mediaUpload'

export function useReelUpload() {
  const { $trpc } = useNuxtApp()
  const router = useRouter()

  const isUploading = ref(false)
  const uploadError = ref<string | null>(null)
  const fileInput = ref<HTMLInputElement | null>(null)

  function openUploadPicker(): void {
    fileInput.value?.click()
  }

  async function onFileSelected(
    event: Event,
    options?: { reelPath?: (reelId: string) => string },
  ): Promise<void> {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]

    if (!file) {
      return
    }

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
      })

      const path = options?.reelPath?.(created.id) ?? `/reels/${created.id}`
      await router.push(path)
    } catch (error) {
      uploadError.value =
        error instanceof Error ? error.message : 'Upload failed.'
    } finally {
      isUploading.value = false
      input.value = ''
    }
  }

  return {
    isUploading,
    uploadError,
    fileInput,
    openUploadPicker,
    onFileSelected,
  }
}
