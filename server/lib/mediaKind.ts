export type SourceClipMedia = {
  storageKey: string
  mimeType: string
}

export function isImageMimeType(mimeType: string | null | undefined): boolean {
  return Boolean(mimeType?.toLowerCase().startsWith('image/'))
}

export function mimeTypeFromStorageKey(storageKey: string): string {
  const path = storageKey.split('?')[0] ?? storageKey
  const extension = path.split('.').pop()?.toLowerCase() ?? ''

  switch (extension) {
    case 'png':
      return 'image/png'
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg'
    case 'webp':
      return 'image/webp'
    case 'gif':
      return 'image/gif'
    case 'mov':
      return 'video/quicktime'
    case 'mp4':
      return 'video/mp4'
    case 'webm':
      return 'video/webm'
    default:
      return 'application/octet-stream'
  }
}

export function resolveMediaMimeType(
  mediaKey: string | null | undefined,
  sourceClips: SourceClipMedia[] = [],
): string | null {
  if (mediaKey) {
    const match = sourceClips.find((clip) => clip.storageKey === mediaKey)

    if (match?.mimeType) {
      return match.mimeType
    }

    const inferred = mimeTypeFromStorageKey(mediaKey)

    if (inferred !== 'application/octet-stream') {
      return inferred
    }
  }

  const first = sourceClips[0]

  if (first?.mimeType) {
    return first.mimeType
  }

  return mediaKey ? 'video/mp4' : null
}
