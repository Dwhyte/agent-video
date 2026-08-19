export function useSignatureBook() {
  const open = useState('signature-book-open', () => false)

  function openBook(): void {
    open.value = true
  }

  function closeBook(): void {
    open.value = false
  }

  return {
    open,
    openBook,
    closeBook,
  }
}
