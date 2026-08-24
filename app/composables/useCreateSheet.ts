export function useCreateSheet() {
  const uploadOpen = useState('create-upload-open', () => false)
  const projectOpen = useState('create-project-open', () => false)
  const destinationProjectId = useState<string | null>(
    'create-destination-project-id',
    () => null,
  )

  function openUploadDialog(): void {
    projectOpen.value = false
    uploadOpen.value = true
  }

  function closeUploadDialog(): void {
    uploadOpen.value = false
  }

  function openProjectDialog(): void {
    uploadOpen.value = false
    projectOpen.value = true
  }

  function closeProjectDialog(): void {
    projectOpen.value = false
  }

  function setDestinationProjectId(projectId: string | null): void {
    destinationProjectId.value = projectId
  }

  return {
    uploadOpen,
    projectOpen,
    destinationProjectId,
    openUploadDialog,
    closeUploadDialog,
    openCreateUpload: openUploadDialog,
    closeCreateUpload: closeUploadDialog,
    openProjectDialog,
    closeProjectDialog,
    setDestinationProjectId,
  }
}
