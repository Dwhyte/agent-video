<script setup lang="ts">
import { useDisplay } from "vuetify";

import IconifyIcon from "~/components/IconifyIcon.vue";
import ReelEditorRail from "~/components/reels/editor/ReelEditorRail.vue";
import ReelTimeline from "~/components/reels/editor/ReelTimeline.vue";
import type { HudPin } from "~/components/reels/ReelPlayerHud.vue";
import ReelPlayerStage from "~/components/reels/ReelPlayerStage.vue";
import { useAppHeaderContext } from "~/composables/useAppHeaderContext";
import { useReelChannel } from "~/composables/useReelChannel";
import { useReelTimeline } from "~/composables/useReelTimeline";
import { buildAskSeedFromReel, useReelAskStore } from "~/stores/reelAsk";

definePageMeta({
  layout: "app",
  middleware: ["auth"],
  hideBottomNav: true,
  appHeaderMode: "stack",
  appHeaderBackTo: "/reels",
  appHeaderLayout: "breadcrumbs",
  appHeaderHideDefaults: true,
  appHeaderBottomBorder: true,
});

const route = useRoute();
const display = useDisplay();
const { $trpc } = useNuxtApp();
const { setAppHeader, resetAppHeader } = useAppHeaderContext();
const askStore = useReelAskStore();

const reelId = computed(() => route.params.reelId as string);

const reel = ref<Awaited<ReturnType<typeof $trpc.reels.get.query>> | null>(
  null,
);
const isLoading = ref(true);
const loadError = ref<string | null>(null);

const selectedVersionId = ref<string | null>(null);
const isPublishing = ref(false);

const isDesktop = computed(() => display.mdAndUp.value);

const reelStatus = computed(() => reel.value?.status);
const sourceClips = computed(() => reel.value?.sourceClips ?? []);
const composition = computed(
  () =>
    (reel.value?.currentVersion?.composition as
      | Record<string, unknown>
      | null
      | undefined) ?? null,
);

const playerCurrentTime = ref(0);
const playerIsPlaying = ref(false);
const playerIsMuted = ref(false);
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
    if (playing && !playerIsPlaying.value) {
      playerStageRef.value?.togglePlay();
    } else if (!playing) {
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

const latestVersionNumber = computed(() => {
  if (!reel.value || reel.value.versions.length === 0) {
    return 0;
  }

  return Math.max(
    ...reel.value.versions.map((version) => version.versionNumber),
  );
});

const statusLabel = computed((): string => {
  if (!reel.value) {
    return "";
  }

  if (reel.value.status === "processing" || timeline.isRunning.value) {
    return "Running signature";
  }

  if (reel.value.status === "failed") {
    return "Run failed";
  }

  if (reel.value.status === "approved") {
    return "Published";
  }

  return `Last run · v${latestVersionNumber.value}`;
});

const reelTitle = computed(() => `Reel ${reelId.value.slice(0, 8)}`);

const canPublish = computed(
  () => reel.value?.status === "ready" && !isPublishing.value,
);
const canInteract = computed(
  () =>
    reel.value?.status === "ready" &&
    !isPublishing.value &&
    !timeline.isRunning.value,
);

const hudPins = computed((): HudPin[] => {
  const pending: HudPin[] = askStore.pendingPins.map((pin) => ({
    id: pin.id,
    timestampStart: pin.timestampStart,
    actionTag: pin.actionTag,
    kind: "pending" as const,
  }));

  const open =
    selectedVersion.value?.pins
      .filter((pin) => pin.status === "open")
      .map((pin) => ({
        id: pin.id,
        timestampStart: pin.timestampStart,
        actionTag: pin.actionTag,
        kind: "open" as const,
      })) ?? [];

  return [...pending, ...open];
});

watch(
  [reelTitle, statusLabel],
  () => {
    setAppHeader({
      breadcrumbs: [{ label: reelTitle.value, to: "/reels" }],
      title: reelTitle.value,
      subtitle: statusLabel.value,
      backDisabled: false,
      hasPageActions: true,
    });
  },
  { immediate: true },
);

async function loadReel(): Promise<void> {
  isLoading.value = true;
  loadError.value = null;

  try {
    const loaded = await $trpc.reels.get.query({ reelId: reelId.value });
    const priorStatus = reel.value?.status ?? null;

    reel.value = loaded;
    selectedVersionId.value = loaded.currentVersion?.id ?? null;

    if (loaded.currentVersion?.versionNumber) {
      timeline.state.version = loaded.currentVersion.versionNumber;
    }

    timeline.syncFromReelStatus(loaded.status);

    const openPins =
      loaded.currentVersion?.pins.filter((pin) => pin.status === "open") ?? [];
    askStore.bindReel(
      reelId.value,
      buildAskSeedFromReel({
        reelId: reelId.value,
        versionNumber: loaded.currentVersion?.versionNumber ?? null,
        versionCreatedAt: loaded.currentVersion?.createdAt ?? null,
        openPins,
      }),
    );

    if (priorStatus === "processing" && loaded.status === "ready") {
      askStore.resolvePendingAgent(
        `Done · v${loaded.currentVersion?.versionNumber ?? latestVersionNumber.value}`,
        loaded.currentVersion?.versionNumber ?? null,
      );
    }
  } catch (error) {
    loadError.value =
      error instanceof Error ? error.message : "Could not load reel.";
  } finally {
    isLoading.value = false;
  }
}

onMounted(() => {
  void loadReel();
});

onBeforeRouteLeave(() => {
  playerStageRef.value?.pause();
});

useReelChannel(reelId, (event) => {
  if (event.payload.reelId !== reelId.value) {
    return;
  }

  void loadReel();
});

onBeforeUnmount(() => {
  resetAppHeader();
});

watch(
  () => route.params.reelId,
  () => {
    void loadReel();
  },
);

function handlePinSelect(payload: {
  actionTag: import("@prisma/client").PinActionTag;
  timestampStart: number;
}): void {
  askStore.attachPin(payload);
}

async function publishReel(): Promise<void> {
  if (!reel.value || !canPublish.value) {
    return;
  }

  isPublishing.value = true;

  try {
    await $trpc.reels.approve.mutate({ reelId: reel.value.id });
    await loadReel();
  } finally {
    isPublishing.value = false;
  }
}
</script>

<template>
  <div class="flex h-full min-h-0 flex-col overflow-hidden">
    <div v-if="isLoading" class="flex flex-1 items-center justify-center">
      <v-progress-circular indeterminate color="primary" />
    </div>

    <v-alert
      v-else-if="loadError"
      type="error"
      variant="tonal"
      rounded="lg"
      class="m-4"
    >
      {{ loadError }}
    </v-alert>

    <template v-else-if="reel">
      <ReelEditorRail :timeline="timeline" />

      <div
        v-if="!isDesktop"
        class="border-border flex shrink-0 items-center justify-between gap-3 border-b px-4 py-3"
      >
        <div class="min-w-0">
          <h1 class="text-foreground truncate text-base font-semibold">
            {{ reelTitle }}
          </h1>
          <p class="text-muted-foreground text-xs">
            {{ statusLabel }}
          </p>
        </div>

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
      </div>

      <Teleport defer to="#app-header-actions" :disabled="!isDesktop">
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
      </Teleport>

      <div class="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div
          class="flex min-h-0 flex-1 items-center justify-center px-6 py-4 md:px-10 md:py-5"
        >
          <ReelPlayerStage
            ref="playerStageRef"
            class="h-full min-h-0 w-auto shrink-0"
            :media-url="selectedVersion?.mediaUrl ?? null"
            :media-mime-type="selectedVersion?.mediaMimeType ?? null"
            :remotion-input-props="selectedVersion?.remotionInputProps ?? null"
            :duration-seconds="playerDuration"
            :status="reel.status"
            :disabled="!canInteract"
            :pins="hudPins"
            @time-update="playerCurrentTime = $event"
            @playing-change="playerIsPlaying = $event"
            @muted-change="playerIsMuted = $event"
            @duration-change="playerDuration = $event"
            @pin-select="handlePinSelect"
          />
        </div>

        <ReelTimeline
          :timeline="timeline"
          :current-time="playerCurrentTime"
          :is-playing="playerIsPlaying"
          @seek="playerStageRef?.seekTo($event)"
          @toggle-play="playerStageRef?.togglePlay()"
        />
      </div>
    </template>
  </div>
</template>
