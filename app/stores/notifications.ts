import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import { useBackgroundReelUploadStore } from '~/stores/backgroundReelUpload'
import { useWorkspaceRunsStore } from '~/stores/workspaceRuns'

export type NotificationFeedKind = 'upload' | 'processing' | 'ready' | 'failed'

export type NotificationFeedEntry = {
  id: string
  reelId: string
  kind: NotificationFeedKind
  title: string
  body: string
  progress: number | null
  updatedAt: number
  href: string
}

function reelHref(reelId: string): string {
  return `/reels/${reelId}`
}

export const useNotificationsStore = defineStore('notifications', () => {
  const isOpen = ref(false)
  const unreadIds = ref<Set<string>>(new Set())
  const dismissedFeedIds = ref<Set<string>>(new Set())
  const reelLabels = ref<Record<string, string>>({})
  const feed = ref<NotificationFeedEntry[]>([])

  const unreadCount = computed(() => unreadIds.value.size)

  function reelLabel(reelId: string): string {
    return reelLabels.value[reelId]?.trim() || 'Untitled reel'
  }

  function registerReel(reelId: string, label: string | null | undefined): void {
    const trimmed = label?.trim()

    reelLabels.value = {
      ...reelLabels.value,
      [reelId]: trimmed || 'Untitled reel',
    }
    unreadIds.value = new Set([...unreadIds.value, reelId])
  }

  function markRead(reelId: string): void {
    if (!unreadIds.value.has(reelId)) {
      return
    }

    const next = new Set(unreadIds.value)
    next.delete(reelId)
    unreadIds.value = next
  }

  function markAllRead(): void {
    unreadIds.value = new Set()
  }

  function open(): void {
    isOpen.value = true
    markAllRead()
  }

  function close(): void {
    isOpen.value = false
  }

  function toggle(): void {
    if (isOpen.value) {
      close()

      return
    }

    open()
  }

  function dismissFeedEntry(entryId: string): void {
    dismissedFeedIds.value = new Set([...dismissedFeedIds.value, entryId])
  }

  function pushFeed(
    entry: Omit<NotificationFeedEntry, 'id' | 'updatedAt' | 'href'> & {
      id?: string
    },
  ): void {
    const id = entry.id ?? `${entry.reelId}-${entry.kind}-${Date.now()}`
    const next: NotificationFeedEntry = {
      id,
      reelId: entry.reelId,
      kind: entry.kind,
      title: entry.title,
      body: entry.body,
      progress: entry.progress,
      updatedAt: Date.now(),
      href: reelHref(entry.reelId),
    }

    feed.value = [next, ...feed.value.filter((item) => item.id !== id)].slice(
      0,
      40,
    )
    unreadIds.value = new Set([...unreadIds.value, entry.reelId])
  }

  const liveItems = computed((): NotificationFeedEntry[] => {
    const backgroundUpload = useBackgroundReelUploadStore()
    const workspaceRuns = useWorkspaceRunsStore()
    const items: NotificationFeedEntry[] = []

    for (const job of Object.values(backgroundUpload.jobs)) {
      if (job.status === 'complete' || job.status === 'failed') {
        continue
      }

      const title = reelLabel(job.reelId)
      const body =
        job.status === 'finishing'
          ? 'Finishing upload'
          : job.error
            ? job.error
            : `Uploading ${job.progress}%`

      items.push({
        id: `live-upload-${job.reelId}`,
        reelId: job.reelId,
        kind: 'upload',
        title,
        body,
        progress:
          job.status === 'uploading'
            ? job.progress
            : job.status === 'finishing'
              ? 100
              : null,
        updatedAt: Date.now(),
        href: reelHref(job.reelId),
      })
    }

    for (const [reelId, overlay] of Object.entries(workspaceRuns.overlays)) {
      if (overlay.status !== 'processing') {
        continue
      }

      if (backgroundUpload.isActive(reelId)) {
        continue
      }

      items.push({
        id: `live-run-${reelId}`,
        reelId,
        kind: 'processing',
        title: reelLabel(reelId),
        body: overlay.agentHeadline?.trim() || 'Running signature',
        progress: null,
        updatedAt: Date.now(),
        href: reelHref(reelId),
      })
    }

    return items
  })

  const drawerItems = computed((): NotificationFeedEntry[] => {
    const merged = new Map<string, NotificationFeedEntry>()

    for (const entry of feed.value) {
      if (!dismissedFeedIds.value.has(entry.id)) {
        merged.set(entry.id, entry)
      }
    }

    for (const entry of liveItems.value) {
      merged.set(entry.id, entry)
    }

    return [...merged.values()].sort(
      (left, right) => right.updatedAt - left.updatedAt,
    )
  })

  return {
    isOpen,
    unreadCount,
    drawerItems,
    registerReel,
    markRead,
    markAllRead,
    open,
    close,
    toggle,
    dismissFeedEntry,
    pushFeed,
    reelLabel,
  }
})
