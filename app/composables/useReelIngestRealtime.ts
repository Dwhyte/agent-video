import { storeToRefs } from 'pinia'
import { onBeforeUnmount, watch } from 'vue'

import { useReelChannel } from '~/composables/useReelChannel'
import { useReelIngestStore } from '~/stores/reelIngest'

const POLL_INTERVAL_MS = 3000

export function useReelIngestRealtime(
  reelId: MaybeRefOrGetter<string>,
  refetchReel: () => Promise<unknown>,
): void {
  const ingest = useReelIngestStore()
  const { stage } = storeToRefs(ingest)

  let pollTimer: ReturnType<typeof setInterval> | null = null
  let reelReloadQueued = false

  const { isSubscribed } = useReelChannel(reelId, (event) => {
    const id = toValue(reelId)

    if (event.payload.reelId !== id) {
      return
    }

    if (event.type === 'SourceClipUpdated') {
      ingest.applyClip(event.payload)
      return
    }

    if (event.type === 'RunEventRecorded') {
      ingest.applyEvent(event.payload)

      if (event.payload.kind === 'version_cut') {
        void reloadReel()
      }

      return
    }

    if (event.type === 'ReelRunUpdated') {
      ingest.applyRun(event.payload)

      if (
        event.payload.status === 'succeeded'
        || event.payload.status === 'failed'
      ) {
        void reloadReel()
      }
    }
  })

  async function reloadReel(): Promise<void> {
    if (reelReloadQueued) {
      return
    }

    reelReloadQueued = true

    try {
      await refetchReel()
    } finally {
      reelReloadQueued = false
    }
  }

  function stopPolling(): void {
    if (pollTimer === null) {
      return
    }

    clearInterval(pollTimer)
    pollTimer = null
  }

  function startPolling(): void {
    if (pollTimer !== null) {
      return
    }

    pollTimer = setInterval(() => {
      if (stage.value === 'idle' || isSubscribed.value) {
        stopPolling()
        return
      }

      void refetchReel()
    }, POLL_INTERVAL_MS)
  }

  watch(
    isSubscribed,
    (subscribed) => {
      if (subscribed) {
        stopPolling()
        return
      }

      if (stage.value !== 'idle') {
        startPolling()
      }
    },
    { immediate: true },
  )

  watch(
    stage,
    (nextStage) => {
      if (nextStage === 'idle') {
        stopPolling()
        return
      }

      if (!isSubscribed.value) {
        startPolling()
      }
    },
    { immediate: true },
  )

  onBeforeUnmount(() => {
    stopPolling()
  })
}
