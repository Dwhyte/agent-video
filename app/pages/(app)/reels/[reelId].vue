<script setup lang="ts">
import IconifyIcon from "~/components/IconifyIcon.vue";
import ReelLoadingMediaDialog from "~/components/reels/ReelLoadingMediaDialog.vue";
import ReelPlayerStage from "~/components/reels/ReelPlayerStage.vue";
import AppChatDrawer from "~/components/shell/AppChatDrawer.vue";
import AppHeaderActions from "~/components/shell/AppHeaderActions.vue";
import NotificationsBell from "~/components/shell/NotificationsBell.vue";
import { useAppHeaderContext } from "~/composables/useAppHeaderContext";
import { useReelChannel } from "~/composables/useReelChannel";
import { useReelPlayerPoster } from "~/composables/useReelPlayerPoster";
import { useReelsRefresh } from "~/composables/useReelsRefresh";
import { useReelTimeline } from "~/composables/useReelTimeline";
import { appLibraryLabel } from "~/constants/appNav";
import { APP_CHAT_DRAWER_WIDTH } from "~/constants/appShell";
import { useChatHistory } from "~/features/chat/queries";
import { useReel } from "~/features/reels/queries";
import { isImageMedia } from "~/lib/mediaKind";
import { pickReelPosterSource } from "~/lib/reelPlayerPoster";
import type { RemotionInputProps } from "~/remotion/types";
import { useAgentStageStore } from "~/stores/agentStage";
import { useBackgroundReelUploadStore } from "~/stores/backgroundReelUpload";
import { useLocalSourcePreviewStore } from "~/stores/localSourcePreview";
import { useReelAskStore } from "~/stores/reelAsk";

definePageMeta({
  layout: "app",
  middleware: ["auth"],
  hideAppHeader: false,
  hideBottomNav: true,
  appSidebarRail: true,
  appSidebarOverlay: false,
  appPanelEnd: "assistant",
  appHeaderMode: "stack",
  appHeaderBackTo: "/",
  appHeaderBackButton: true,
  appHeaderLayout: "breadcrumbs",
  appHeaderHideDefaults: true,
  appHeaderFlush: true,
});

const route = useRoute();
const { $trpc } = useNuxtApp();
const { setAppHeader, resetAppHeader } = useAppHeaderContext();
const askStore = useReelAskStore();
const agentStage = useAgentStageStore();
const { captionDraft, pendingVersionId, turnRevision } =
  storeToRefs(agentStage);
const localSourcePreview = useLocalSourcePreviewStore();
const backgroundUpload = useBackgroundReelUploadStore();
const { notifyReelsChanged } = useReelsRefresh();

const reelId = computed(() => route.params.reelId as string);

const {
  data: reel,
  error: reelError,
  isPending,
  refetch: refetchReel,
} = useReel(reelId);
useChatHistory(reelId);

watch(
  reelId,
  (id) => {
    askStore.prepareReel(id);
  },
  { immediate: true },
);

const selectedVersionId = ref<string | null>(null);
const isPublishing = ref(false);
const isStartingTranscribe = ref(false);

const isTranscribing = computed(() => {
  const status = reel.value?.latestRun?.status;

  return (
    isStartingTranscribe.value || status === "queued" || status === "running"
  );
});

const reelStatus = computed(() => reel.value?.status);
const sourceClips = computed(() => {
  const clips = reel.value?.sourceClips ?? [];

  return clips.map((clip) => ({
    ...clip,
    previewUrl:
      localSourcePreview.urlFor(reelId.value, clip.sort) ?? clip.previewUrl,
  }));
});

const composition = computed(
  () =>
    (reel.value?.currentVersion?.composition as
      | Record<string, unknown>
      | null
      | undefined) ?? null,
);

const playerCurrentTime = ref(0);
const playerStageRef = ref<InstanceType<typeof ReelPlayerStage> | null>(null);
const playerDuration = ref(0);

const timeline = useReelTimeline({
  reelStatus,
  sourceClips,
  composition,
  currentTime: playerCurrentTime,
  onSeek: (seconds) => {
    playerStageRef.value?.seekTo(seconds);
  },
  onTogglePlay: () => {
    playerStageRef.value?.togglePlay();
  },
  onRunPlayingChange: (playing) => {
    if (playing) {
      playerStageRef.value?.togglePlay();
    } else {
      playerStageRef.value?.pause();
    }
  },
});

const selectedVersion = computed(() => {
  if (!reel.value) {
    return null;
  }

  return (
    reel.value.versions.find(
      (version) => version.id === selectedVersionId.value,
    ) ?? reel.value.currentVersion
  );
});

const playerMediaUrl = computed(
  () =>
    localSourcePreview.urlFor(reelId.value, 0) ??
    selectedVersion.value?.mediaUrl ??
    null,
);

const playerRemotionProps = computed((): RemotionInputProps | null => {
  const props = selectedVersion.value?.remotionInputProps ?? null;

  if (!props || !reel.value || reel.value.status === "uploading") {
    return null;
  }

  const hydrated = localSourcePreview.applyToRemotion(
    reelId.value,
    reel.value.sourceClips,
    props,
  );

  const draft = captionDraft.value;

  if (!draft || draft.committed) {
    return {
      ...hydrated,
      tracks: {
        ...hydrated.tracks,
        speech: hydrated.tracks.speech ?? [],
      },
    };
  }

  const captions = [...hydrated.tracks.caption];
  const existingIndex = captions.findIndex((item) => item.id === draft.id);
  const nextCaption = {
    id: draft.id,
    start: draft.start,
    duration: draft.duration,
    text: draft.text,
    x: draft.x,
    y: draft.y,
    fontSize: draft.fontSize,
  };

  if (existingIndex === -1) {
    captions.push(nextCaption);
  } else {
    captions[existingIndex] = nextCaption;
  }

  return {
    ...hydrated,
    tracks: {
      ...hydrated.tracks,
      caption: captions,
      speech: hydrated.tracks.speech ?? [],
    },
  };
});

const playerPosterSource = computed(() =>
  pickReelPosterSource({
    pictureSrc:
      playerRemotionProps.value?.tracks.picture.find((item) => item.src)?.src ??
      null,
    stillUrl:
      sourceClips.value.find((clip) =>
        isImageMedia(clip.mimeType, clip.previewUrl),
      )?.previewUrl ?? null,
    mediaUrl: playerMediaUrl.value,
    mediaMimeType: selectedVersion.value?.mediaMimeType ?? null,
  }),
);

const { posterUrl: playerPosterUrl, posterVideoUrl: playerPosterVideoUrl } =
  useReelPlayerPoster(playerPosterSource);

const latestVersionNumber = computed(() => {
  if (!reel.value || reel.value.versions.length === 0) {
    return 0;
  }

  return Math.max(
    ...reel.value.versions.map((version) => version.versionNumber),
  );
});

const uploadJob = computed(() => backgroundUpload.jobFor(reelId.value));

const isUploadingSources = computed(
  () =>
    uploadJob.value?.status === "uploading" ||
    uploadJob.value?.status === "finishing",
);

const uploadInterrupted = computed(
  () =>
    reel.value?.status === "uploading" &&
    !uploadJob.value &&
    !localSourcePreview.urlFor(reelId.value, 0),
);

const statusLabel = computed((): string => {
  if (!reel.value) {
    return "";
  }

  if (uploadJob.value?.status === "finishing") {
    return "Finishing upload";
  }

  if (isUploadingSources.value) {
    return `Uploading ${uploadJob.value?.progress ?? 0}%`;
  }

  if (uploadInterrupted.value) {
    return "Upload interrupted";
  }

  if (reel.value.status === "uploading") {
    return "Uploading";
  }

  if (reel.value.status === "processing" || timeline.isRunning.value) {
    return "Running signature";
  }

  if (reel.value.status === "failed") {
    return uploadJob.value?.error ?? "Run failed";
  }

  if (reel.value.status === "approved") {
    return "Published";
  }

  if (reel.value.status === "uploaded") {
    return "Ready to run";
  }

  return `Last run · v${latestVersionNumber.value}`;
});

const reelTitle = computed(() => `Reel ${reelId.value.slice(0, 8)}`);

const canPublish = computed(
  () => reel.value?.status === "ready" && !isPublishing.value,
);
const canInteract = computed(
  () =>
    (reel.value?.status === "ready" || reel.value?.status === "uploaded") &&
    !isPublishing.value &&
    !timeline.isRunning.value,
);

const canPreviewLocal = computed(() =>
  Boolean(localSourcePreview.urlFor(reelId.value, 0)),
);

watch(
  () => captionDraft.value?.start,
  (start) => {
    if (start == null) {
      return;
    }

    playerStageRef.value?.seekTo(start);
  },
);

async function showLatestCaptionOnStage(
  versionId?: string | null,
): Promise<void> {
  await refetchReel();

  const latest = reel.value?.versions.reduce((current, version) => {
    if (!current || version.versionNumber > current.versionNumber) {
      return version;
    }

    return current;
  }, reel.value.versions[0] ?? null);

  selectedVersionId.value = versionId ?? latest?.id ?? selectedVersionId.value;

  await nextTick();

  const captionStart =
    captionDraft.value?.start ??
    latest?.remotionInputProps?.tracks.caption.at(-1)?.start ??
    null;

  if (captionStart != null) {
    playerStageRef.value?.seekTo(captionStart);
  }

  if (captionDraft.value && !captionDraft.value.committed) {
    agentStage.commitCaptionDraft(versionId ?? latest?.id);
  }
}

watch(pendingVersionId, async (versionId) => {
  if (!versionId) {
    return;
  }

  await showLatestCaptionOnStage(versionId);
  agentStage.setPendingVersionId(null);
});

watch(turnRevision, async (revision, previous) => {
  if (!revision || revision === previous) {
    return;
  }

  await showLatestCaptionOnStage(pendingVersionId.value);
});

watch(
  () =>
    selectedVersion.value?.remotionInputProps?.tracks.caption.at(-1) ?? null,
  (caption, previous) => {
    if (!caption || caption.id === previous?.id) {
      return;
    }

    playerStageRef.value?.seekTo(caption.start);
  },
);

watch(
  selectedVersionId,
  (nextId) => {
    askStore.setVersionId(nextId);
  },
  { immediate: true },
);

watch(playerCurrentTime, (seconds) => {
  askStore.setPlayheadSeconds(seconds);
});

watch(
  [reelTitle, statusLabel],
  () => {
    setAppHeader({
      breadcrumbs: [
        { label: appLibraryLabel, to: "/" },
        { label: reelTitle.value },
      ],
      title: reelTitle.value,
      subtitle: statusLabel.value,
      backDisabled: false,
      hasPageActions: true,
    });
  },
  { immediate: true },
);

watch(
  reel,
  (loaded) => {
    if (!loaded) {
      return;
    }

    const latest = loaded.versions.reduce((current, version) => {
      if (!current || version.versionNumber > current.versionNumber) {
        return version;
      }

      return current;
    }, loaded.currentVersion);

    const selected = loaded.versions.find(
      (version) => version.id === selectedVersionId.value,
    );

    if (!selected) {
      selectedVersionId.value = latest?.id ?? loaded.currentVersion?.id ?? null;
    } else if (latest && latest.versionNumber > selected.versionNumber) {
      selectedVersionId.value = latest.id;
    }

    if (latest?.versionNumber) {
      timeline.state.version = latest.versionNumber;
    }

    timeline.syncFromReelStatus(loaded.status);
  },
  { immediate: true },
);

onBeforeRouteLeave(() => {
  playerStageRef.value?.pause();
});

useReelChannel(reelId, (event) => {
  if (event.payload.reelId !== reelId.value) {
    return;
  }

  if (event.type === "ReelVersionUpdated") {
    selectedVersionId.value = event.payload.versionId;
  }

  void refetchReel();
});

onBeforeUnmount(() => {
  if (!backgroundUpload.isActive(reelId.value)) {
    localSourcePreview.forget(reelId.value);
  }

  resetAppHeader();
});

watch(
  () => uploadJob.value?.status,
  (status, previous) => {
    if (status === previous || (status !== "complete" && status !== "failed")) {
      return;
    }

    notifyReelsChanged();
  },
);

watch(
  () => route.params.reelId,
  (nextId, previousId) => {
    if (
      typeof previousId === "string" &&
      previousId !== nextId &&
      !backgroundUpload.isActive(previousId)
    ) {
      localSourcePreview.forget(previousId);
    }
  },
);

async function cancelBackgroundUpload(): Promise<void> {
  backgroundUpload.cancel(reelId.value);
  await navigateTo("/");
}

async function publishReel(): Promise<void> {
  if (!reel.value || !canPublish.value) {
    return;
  }

  isPublishing.value = true;

  try {
    await $trpc.reels.approve.mutate({ reelId: reel.value.id });
    notifyReelsChanged();
  } finally {
    isPublishing.value = false;
  }
}

async function transcribeReel(): Promise<void> {
  if (!reel.value || isUploadingSources.value || isTranscribing.value) {
    return;
  }

  isStartingTranscribe.value = true;

  try {
    await $trpc.reels.startTranscribe.mutate({ reelId: reel.value.id });
    await refetchReel();
  } finally {
    isStartingTranscribe.value = false;
  }
}

async function onCaptionDragEnd(payload: {
  id: string;
  x: number;
  y: number;
  versionId?: string;
}): Promise<void> {
  if (!reel.value) {
    return;
  }

  try {
    const result = await $trpc.reels.updateCaptionPosition.mutate({
      reelId: reel.value.id,
      captionId: payload.id,
      x: payload.x,
      y: payload.y,
      versionId: payload.versionId,
    });

    if (result.ok) {
      selectedVersionId.value = result.versionId;
      agentStage.setPendingVersionId(result.versionId);
    }
  } catch {
    // Keep the on-canvas preview even if persistence fails.
  }
}

function onTimelineSeek(seconds: number): void {
  playerStageRef.value?.seekTo(seconds);
}
</script>

<template>
  <div class="flex h-full min-h-0 flex-col overflow-hidden">
    <ReelLoadingMediaDialog
      :model-value="isUploadingSources"
      :progress="uploadJob?.progress ?? 0"
      :finishing="uploadJob?.status === 'finishing'"
      @cancel="cancelBackgroundUpload"
    />

    <AppHeaderActions v-if="!reelError">
      <NotificationsBell />
      <v-btn
        variant="tonal"
        rounded="lg"
        density="comfortable"
        class="bg-muted/40 shrink-0"
        aria-label="Transcribe"
        :disabled="isUploadingSources || isTranscribing"
        :loading="isTranscribing"
        @click="transcribeReel"
      >
        <template #prepend>
          <IconifyIcon name="lucide:audio-lines" class="size-[18px]" />
        </template>
        Transcribe
      </v-btn>
      <v-btn
        variant="tonal"
        rounded="lg"
        density="comfortable"
        class="bg-muted/40 shrink-0"
        aria-label="Publish"
        color="primary"
        :disabled="!canPublish"
        :loading="isPublishing"
        @click="publishReel"
      >
        <template #prepend>
          <IconifyIcon name="lucide:badge-check" class="size-[18px]" />
        </template>
        Publish
      </v-btn>
    </AppHeaderActions>

    <div v-if="isPending" class="flex flex-1 items-center justify-center">
      <v-progress-circular indeterminate color="primary" />
    </div>

    <v-alert
      v-else-if="reelError"
      type="error"
      variant="tonal"
      rounded="lg"
      class="m-4"
    >
      {{ reelError.message }}
    </v-alert>

    <template v-else-if="reel">
      <div
        class="grid h-full min-h-0 flex-1 grid-cols-1 overflow-hidden md:grid-cols-[minmax(0,1fr)_var(--app-chat-width)]"
        :style="{ '--app-chat-width': `${APP_CHAT_DRAWER_WIDTH}px` }"
      >
        <div class="flex h-full min-h-0 flex-col overflow-hidden">
          <v-alert
            v-if="uploadInterrupted"
            type="warning"
            variant="tonal"
            rounded="lg"
            class="mx-4 mt-3 md:mx-6"
          >
            Upload was interrupted. Refresh lost the original files — start a
            new reel.
          </v-alert>

          <v-alert
            v-else-if="uploadJob?.status === 'failed'"
            type="error"
            variant="tonal"
            rounded="lg"
            class="mx-4 mt-3 md:mx-6"
          >
            {{ uploadJob.error ?? "Upload failed. Try again." }}
          </v-alert>

          <div
            class="reel-editor-board surface-dot-grid flex min-h-0 flex-1 items-center justify-center px-6 py-4 md:px-10 md:py-5"
          >
            <ReelPlayerStage
              ref="playerStageRef"
              class="h-full min-h-0 w-auto shrink-0"
              :media-url="playerMediaUrl"
              :poster-url="playerPosterUrl"
              :poster-video-url="playerPosterVideoUrl"
              :media-mime-type="selectedVersion?.mediaMimeType ?? null"
              :remotion-input-props="playerRemotionProps"
              :duration-seconds="playerDuration"
              :status="reel.status"
              :disabled="!canInteract && !canPreviewLocal"
              :caption-drag-enabled="canInteract"
              @time-update="playerCurrentTime = $event"
              @duration-change="playerDuration = $event"
              @caption-drag-end="onCaptionDragEnd"
            />
          </div>
        </div>

        <div class="hidden h-full min-h-0 md:flex md:flex-col">
          <AppChatDrawer class="h-full min-h-0" />
        </div>
      </div>
    </template>
  </div>
</template>
