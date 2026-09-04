import {
  grabVideoPosterFrame,
  type ReelPosterPick,
} from '~/lib/reelPlayerPoster'

export function useReelPlayerPoster(
  source: MaybeRefOrGetter<ReelPosterPick | null>,
) {
  const posterUrl = ref<string | null>(null)
  const posterVideoUrl = ref<string | null>(null)
  const ownedUrls = new Set<string>()

  function revokeOwned(): void {
    for (const url of ownedUrls) {
      URL.revokeObjectURL(url)
    }

    ownedUrls.clear()
  }

  watch(
    () => toValue(source),
    async (pick, _previous, onCleanup) => {
      let cancelled = false

      onCleanup(() => {
        cancelled = true
      })

      if (!pick) {
        revokeOwned()
        posterUrl.value = null
        posterVideoUrl.value = null
        return
      }

      if (pick.kind === 'image') {
        revokeOwned()
        posterUrl.value = pick.url
        posterVideoUrl.value = null
        return
      }

      posterVideoUrl.value = pick.url
      posterUrl.value = null

      const grabbed = await grabVideoPosterFrame(pick.url)

      if (cancelled) {
        if (grabbed) {
          URL.revokeObjectURL(grabbed)
        }

        return
      }

      if (!grabbed) {
        return
      }

      revokeOwned()
      ownedUrls.add(grabbed)
      posterUrl.value = grabbed
      posterVideoUrl.value = null
    },
    { immediate: true },
  )

  onBeforeUnmount(() => {
    revokeOwned()
  })

  return {
    posterUrl,
    posterVideoUrl,
  }
}
