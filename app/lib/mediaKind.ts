export function isImageMimeType(mimeType: string | null | undefined): boolean {
  return Boolean(mimeType?.toLowerCase().startsWith('image/'))
}

export function isImageMedia(
  mimeType: string | null | undefined,
  mediaUrl?: string | null,
): boolean {
  if (mimeType) {
    return isImageMimeType(mimeType)
  }

  if (!mediaUrl) {
    return false
  }

  const path = mediaUrl.split('?')[0] ?? mediaUrl

  return /\.(png|jpe?g|webp|gif)$/i.test(path)
}
