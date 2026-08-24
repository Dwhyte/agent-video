export function useReelsRefresh() {
  const tick = useState('reels-refresh-tick', () => 0)

  function notifyReelsChanged(): void {
    tick.value += 1
  }

  return {
    tick: readonly(tick),
    notifyReelsChanged,
  }
}
