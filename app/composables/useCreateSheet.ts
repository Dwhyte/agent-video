export function useCreateSheet() {
  const uploadOpen = useState('create-upload-open', () => false)
  const projectOpen = useState('create-project-open', () => false)
  const destinationProjectId = useState<string | null>(
    'create-destination-project-id',
    () => null,
  )
  const pendingUploadFiles = useState<File[]>('create-pending-upload-files', () => [])
  const projectDialogStayOnReels = useState(
    'create-project-stay-on-reels',
    () => false,
  )
  const lastCreatedProjectId = useState<string | null>(
    'create-last-created-project-id',
    () => null,
  )

  function openUploadDialog(files?: File[] | FileList): void {
    projectOpen.value = false

    if (files && files.length > 0) {
      pendingUploadFiles.value = Array.from(files)
    }

    uploadOpen.value = true
  }

  function closeUploadDialog(): void {
    uploadOpen.value = false
  }

  function openProjectDialog(options?: { stayOnReels?: boolean }): void {
    uploadOpen.value = false
    projectDialogStayOnReels.value = options?.stayOnReels === true
    projectOpen.value = true
  }

  function closeProjectDialog(): void {
    projectOpen.value = false
    projectDialogStayOnReels.value = false
  }

  function setDestinationProjectId(projectId: string | null): void {
    destinationProjectId.value = projectId
  }

  function consumePendingUploadFiles(): File[] {
    const files = pendingUploadFiles.value
    pendingUploadFiles.value = []

    return files
  }

  function notifyProjectCreated(projectId: string): void {
    lastCreatedProjectId.value = projectId
  }

  function consumeLastCreatedProjectId(): string | null {
    const id = lastCreatedProjectId.value
    lastCreatedProjectId.value = null

    return id
  }

  return {
    uploadOpen,
    projectOpen,
    destinationProjectId,
    pendingUploadFiles,
    projectDialogStayOnReels,
    lastCreatedProjectId,
    openUploadDialog,
    closeUploadDialog,
    openCreateUpload: openUploadDialog,
    closeCreateUpload: closeUploadDialog,
    openProjectDialog,
    closeProjectDialog,
    setDestinationProjectId,
    consumePendingUploadFiles,
    notifyProjectCreated,
    consumeLastCreatedProjectId,
  }
}
