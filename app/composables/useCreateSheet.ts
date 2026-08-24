export const CREATE_SHEET_FADE_MS = 180

export function useCreateSheet() {
  const menuOpen = useState('create-menu-open', () => false)
  const uploadOpen = useState('create-upload-open', () => false)
  const projectOpen = useState('create-project-open', () => false)
  const destinationProjectId = useState<string | null>(
    'create-destination-project-id',
    () => null,
  )

  function openCreateSheet(): void {
    uploadOpen.value = false
    projectOpen.value = false
    menuOpen.value = true
  }

  function closeCreateSheet(): void {
    menuOpen.value = false
  }

  async function openUploadDialog(): Promise<void> {
    menuOpen.value = false
    await new Promise((resolve) => {
      setTimeout(resolve, CREATE_SHEET_FADE_MS)
    })
    uploadOpen.value = true
  }

  function closeUploadDialog(): void {
    uploadOpen.value = false
  }

  async function openProjectDialog(): Promise<void> {
    menuOpen.value = false
    await new Promise((resolve) => {
      setTimeout(resolve, CREATE_SHEET_FADE_MS)
    })
    projectOpen.value = true
  }

  function closeProjectDialog(): void {
    projectOpen.value = false
  }

  function setDestinationProjectId(projectId: string | null): void {
    destinationProjectId.value = projectId
  }

  return {
    menuOpen,
    uploadOpen,
    projectOpen,
    destinationProjectId,
    openCreateSheet,
    closeCreateSheet,
    openUploadDialog,
    closeUploadDialog,
    openCreateUpload: openUploadDialog,
    closeCreateUpload: closeUploadDialog,
    openProjectDialog,
    closeProjectDialog,
    setDestinationProjectId,
  }
}
