export function useCreateSheet() {
  const uploadOpen = useState('create-upload-open', () => false)
  const pendingUploadFiles = useState<File[]>('create-pending-upload-files', () => [])

  function openUploadDialog(files?: File[] | FileList): void {
    if (files && files.length > 0) {
      pendingUploadFiles.value = Array.from(files)
    }

    uploadOpen.value = true
  }

  function closeUploadDialog(): void {
    uploadOpen.value = false
  }

  function consumePendingUploadFiles(): File[] {
    const files = pendingUploadFiles.value
    pendingUploadFiles.value = []

    return files
  }

  return {
    uploadOpen,
    pendingUploadFiles,
    openUploadDialog,
    closeUploadDialog,
    openCreateUpload: openUploadDialog,
    closeCreateUpload: closeUploadDialog,
    consumePendingUploadFiles,
  }
}
