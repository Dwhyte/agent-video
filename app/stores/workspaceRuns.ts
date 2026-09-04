import { defineStore } from 'pinia'

import type { ReelRunBroadcastPayload, ReelRunOverlay, ReelSummary } from '~/types/reel'

export const useWorkspaceRunsStore = defineStore('workspaceRuns', () => {
  const overlays = ref<Record<string, ReelRunOverlay>>({})

  function applyBroadcast(payload: ReelRunBroadcastPayload): void {
    overlays.value[payload.reelId] = {
      status: payload.reelStatus,
      agentHeadline: payload.headline,
      signatureLabel: payload.signatureLabel,
      latestVersionNumber: payload.versionNumber ?? undefined,
      mediaUrl: payload.mediaUrl ?? undefined,
      mediaMimeType: payload.mediaMimeType ?? undefined,
      posterUrl: payload.posterUrl ?? undefined,
      updatedAt: payload.updatedAt,
      runPhase: payload.phase,
    }
  }

  function mergeReel(reel: ReelSummary): ReelSummary {
    const overlay = overlays.value[reel.id]

    if (!overlay) {
      return reel
    }

    return {
      ...reel,
      status: overlay.status ?? reel.status,
      agentHeadline: overlay.agentHeadline ?? reel.agentHeadline,
      signatureLabel: overlay.signatureLabel ?? reel.signatureLabel,
      latestVersionNumber: overlay.latestVersionNumber ?? reel.latestVersionNumber,
      mediaUrl: overlay.mediaUrl ?? reel.mediaUrl,
      mediaMimeType: overlay.mediaMimeType ?? reel.mediaMimeType,
      posterUrl: overlay.posterUrl ?? reel.posterUrl,
      updatedAt: overlay.updatedAt ?? reel.updatedAt,
      runPhase: overlay.runPhase ?? reel.runPhase,
    }
  }

  function mergeReels(reels: ReelSummary[]): ReelSummary[] {
    return reels.map((reel) => mergeReel(reel))
  }

  function reset(): void {
    overlays.value = {}
  }

  return {
    overlays,
    applyBroadcast,
    mergeReel,
    mergeReels,
    reset,
  }
})
