import { toast } from 'vue-sonner'
import { watch } from 'vue'

import { useBackgroundReelUploadStore } from '~/stores/backgroundReelUpload'
import { useNotificationsStore } from '~/stores/notifications'
import { useWorkspaceRunsStore } from '~/stores/workspaceRuns'

function uploadToastId(reelId: string): string {
  return `reel-upload-${reelId}`
}

function openReel(reelId: string): void {
  void navigateTo(`/reels/${reelId}`)
}

function openAction(reelId: string): { label: string; onClick: () => void } {
  return {
    label: 'Open',
    onClick: () => openReel(reelId),
  }
}

export function useUploadActivitySync(): void {
  const backgroundUpload = useBackgroundReelUploadStore()
  const notifications = useNotificationsStore()
  const workspaceRuns = useWorkspaceRunsStore()

  const trackedJobs = new Map<string, string>()
  const readyToasted = new Set<string>()

  watch(
    () => backgroundUpload.jobs,
    (jobs) => {
      const seen = new Set<string>()

      for (const [reelId, job] of Object.entries(jobs)) {
        seen.add(reelId)
        const title = notifications.reelLabel(reelId)
        const toastId = uploadToastId(reelId)
        const previousStatus = trackedJobs.get(reelId)

        if (job.status === 'uploading') {
          const message =
            job.progress > 0
              ? `Uploading ${title} · ${job.progress}%`
              : `Uploading ${title}`

          toast.loading(message, {
            id: toastId,
            action: openAction(reelId),
          })
        } else if (job.status === 'finishing') {
          toast.loading(`Finishing upload · ${title}`, {
            id: toastId,
            action: openAction(reelId),
          })
        } else if (job.status === 'complete' && previousStatus !== 'complete') {
          toast.success(`Footage uploaded · ${title}`, {
            id: toastId,
            action: openAction(reelId),
          })

          notifications.pushFeed({
            id: `feed-upload-complete-${reelId}`,
            reelId,
            kind: 'upload',
            title,
            body: 'Footage uploaded',
            progress: null,
          })
        } else if (job.status === 'failed' && previousStatus !== 'failed') {
          toast.error(job.error ?? `Upload failed · ${title}`, {
            id: toastId,
            action: openAction(reelId),
          })

          notifications.pushFeed({
            id: `feed-upload-failed-${reelId}`,
            reelId,
            kind: 'failed',
            title,
            body: job.error ?? 'Upload failed',
            progress: null,
          })
        }

        trackedJobs.set(reelId, job.status)
      }

      for (const reelId of [...trackedJobs.keys()]) {
        if (!seen.has(reelId)) {
          trackedJobs.delete(reelId)
        }
      }
    },
    { deep: true },
  )

  watch(
    () => workspaceRuns.overlays,
    (overlays) => {
      for (const [reelId, overlay] of Object.entries(overlays)) {
        if (overlay.status !== 'ready' || readyToasted.has(reelId)) {
          continue
        }

        readyToasted.add(reelId)

        const title = notifications.reelLabel(reelId)
        const headline = overlay.agentHeadline?.trim() || 'First pass ready'

        toast.success(`${headline} · ${title}`, {
          id: `reel-ready-${reelId}`,
          action: openAction(reelId),
        })

        notifications.pushFeed({
          id: `feed-ready-${reelId}`,
          reelId,
          kind: 'ready',
          title,
          body: headline,
          progress: null,
        })
      }
    },
    { deep: true },
  )
}
