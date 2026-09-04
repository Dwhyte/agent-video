import { isImageMedia } from './mediaKind'

export type ReelPosterPick =
  | { kind: 'image'; url: string }
  | { kind: 'video'; url: string }

const GRAB_TIMEOUT_MS = 8_000

export function posterSeekSeconds(duration: number): number {
  if (!Number.isFinite(duration) || duration <= 0) {
    return 1
  }

  const seek = Math.min(2, Math.max(0.5, duration * 0.02))

  return Math.min(seek, Math.max(0, duration - 0.05))
}

export function pickReelPosterSource(input: {
  pictureSrc?: string | null
  stillUrl?: string | null
  mediaUrl?: string | null
  mediaMimeType?: string | null
}): ReelPosterPick | null {
  if (input.pictureSrc) {
    return {
      kind: isImageMedia(null, input.pictureSrc) ? 'image' : 'video',
      url: input.pictureSrc,
    }
  }

  if (input.stillUrl) {
    return { kind: 'image', url: input.stillUrl }
  }

  if (input.mediaUrl) {
    return {
      kind: isImageMedia(input.mediaMimeType, input.mediaUrl)
        ? 'image'
        : 'video',
      url: input.mediaUrl,
    }
  }

  return null
}

export function grabVideoPosterFrame(src: string): Promise<string | null> {
  if (typeof document === 'undefined') {
    return Promise.resolve(null)
  }

  return new Promise((resolve) => {
    const video = document.createElement('video')
    let settled = false

    const finish = (url: string | null): void => {
      if (settled) {
        return
      }

      settled = true
      window.clearTimeout(timeout)
      video.removeAttribute('src')
      video.load()
      video.remove()
      resolve(url)
    }

    const timeout = window.setTimeout(() => {
      finish(null)
    }, GRAB_TIMEOUT_MS)

    const capture = (): void => {
      try {
        const width = video.videoWidth
        const height = video.videoHeight

        if (!width || !height) {
          finish(null)
          return
        }

        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const context = canvas.getContext('2d')

        if (!context) {
          finish(null)
          return
        }

        context.drawImage(video, 0, 0, width, height)
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              finish(null)
              return
            }

            finish(URL.createObjectURL(blob))
          },
          'image/jpeg',
          0.82,
        )
      } catch {
        finish(null)
      }
    }

    video.muted = true
    video.playsInline = true
    video.preload = 'auto'
    video.crossOrigin = 'anonymous'

    video.addEventListener('error', () => {
      finish(null)
    })

    video.addEventListener('loadedmetadata', () => {
      const seek = posterSeekSeconds(video.duration)

      const onSeeked = (): void => {
        video.removeEventListener('seeked', onSeeked)
        capture()
      }

      video.addEventListener('seeked', onSeeked)
      video.currentTime = seek
    })

    video.src = src
  })
}
