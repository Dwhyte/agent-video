const menuOpen = ref(false)

export function useCreateSheet() {
  function openCreateSheet(): void {
    menuOpen.value = true
  }

  function closeCreateSheet(): void {
    menuOpen.value = false
  }

  return {
    menuOpen,
    openCreateSheet,
    closeCreateSheet,
  }
}
