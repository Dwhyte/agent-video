export type StudioUploadContext = {
  openPicker: () => void
  isUploading: Ref<boolean>
}

export const studioUploadInjectionKey: InjectionKey<StudioUploadContext> =
  Symbol('studioUpload')

export function useStudioUpload(): StudioUploadContext {
  const context = inject(studioUploadInjectionKey)

  if (!context) {
    throw new Error(
      'useStudioUpload requires StudioUploadProvider in the app layout',
    )
  }

  return context
}
