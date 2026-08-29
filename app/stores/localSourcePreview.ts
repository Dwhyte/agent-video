import { defineStore } from 'pinia'
import type { RemotionInputProps } from '~/remotion/types'

export const useLocalSourcePreviewStore = defineStore('localSourcePreview', () => {
  const urlsByReelId = ref<Record<string, string[]>>({})

  function remember(reelId: string, blobUrls: string[]): void {
    forget(reelId)
    urlsByReelId.value[reelId] = blobUrls
  }

  function urlFor(reelId: string, sort: number): string | null {
    return urlsByReelId.value[reelId]?.[sort] ?? null
  }

  function applyToRemotion(
    reelId: string,
    clips: Array<{ id: string; sort: number }>,
    props: RemotionInputProps,
  ): RemotionInputProps {
    const blobByClipId = new Map<string, string>()

    for (const clip of clips) {
      const blobUrl = urlFor(reelId, clip.sort)

      if (blobUrl) {
        blobByClipId.set(clip.id, blobUrl)
      }
    }

    if (blobByClipId.size === 0) {
      return props
    }

    const firstBlob = urlFor(reelId, 0)

    return {
      ...props,
      fallbackSrc: firstBlob ?? props.fallbackSrc,
      tracks: {
        ...props.tracks,
        picture: props.tracks.picture.map((item) => ({
          ...item,
          src: blobByClipId.get(item.sourceClipId) ?? item.src,
        })),
      },
    }
  }

  function forget(reelId: string): void {
    const urls = urlsByReelId.value[reelId]

    if (!urls) {
      return
    }

    for (const url of urls) {
      URL.revokeObjectURL(url)
    }

    const next = { ...urlsByReelId.value }
    delete next[reelId]
    urlsByReelId.value = next
  }

  return {
    remember,
    urlFor,
    applyToRemotion,
    forget,
  }
})
