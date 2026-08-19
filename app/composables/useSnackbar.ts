type SnackbarColor = 'success' | 'error' | 'info' | 'warning'

export function useSnackbar() {
  const message = useState<string>('snackbar-message', () => '')
  const color = useState<SnackbarColor>('snackbar-color', () => 'info')
  const visible = useState<boolean>('snackbar-visible', () => false)

  function showSnackbar(text: string, snackColor: SnackbarColor = 'info'): void {
    message.value = text
    color.value = snackColor
    visible.value = true
  }

  function hideSnackbar(): void {
    visible.value = false
  }

  return {
    message,
    color,
    visible,
    showSnackbar,
    hideSnackbar,
  }
}
