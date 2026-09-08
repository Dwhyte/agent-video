export function clipDisplayName(filename: string): string {
  const basename = filename.includes('/')
    ? filename.split('/').pop() ?? filename
    : filename
  const dot = basename.lastIndexOf('.')

  if (dot <= 0) {
    return basename
  }

  return basename.slice(0, dot)
}
