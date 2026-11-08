<script setup lang="ts">
import Composer, { type ComposerScope } from "~/components/player/Composer.vue";
import NextBatchTray from "~/components/player/NextBatchTray.vue";
import PlayerScrubber from "~/components/player/PlayerScrubber.vue";
import PlayerStatus from "~/components/player/PlayerStatus.vue";
import PlayerVideo from "~/components/player/PlayerVideo.vue";
import ThreadList from "~/components/player/ThreadList.vue";
import {
  useCreateReviewNote,
  useDeleteReviewNote,
  useDisputeReviewReply,
  useSendReviewNotes,
  useSetNotePreferences,
} from "~/features/review/mutations";
import { agentChatUrl, buildPlayer, scrubberDots, type PlayerVersion } from "~/features/review/player";
import { relativeUpdated } from "~/features/review/projectPage";
import { useProjectReview } from "~/features/review/queries";
import { formatTimestamp } from "~/lib/mediaPreview";
import { isNotFoundError, toUserMessage } from "~/lib/toUserMessage";
import { workspaceHome, workspaceProject } from "#shared/workspacePaths";

const props = defineProps<{
  projectId: string;
  takeId: string;
  workspace: string;
}>();

const { data: review, error } = useProjectReview(() => props.projectId);
const { showSnackbar } = useSnackbar();
const createNote = useCreateReviewNote();
const deleteNote = useDeleteReviewNote();
const sendNotes = useSendReviewNotes();
const setPreferences = useSetNotePreferences();
const dispute = useDisputeReviewReply();

const model = computed(() => (review.value ? buildPlayer(review.value) : null));
const homeTo = computed(() => workspaceHome(props.workspace));
const projectTo = computed(() => workspaceProject(props.workspace, props.projectId));

// ---- Layout -------------------------------------------------------------------------------
const desktop = ref(true);
let media: MediaQueryList | null = null;
const syncDesktop = (): void => {
  desktop.value = media?.matches ?? true;
};

onMounted(() => {
  media = window.matchMedia("(min-width: 1024px)");
  syncDesktop();
  media.addEventListener("change", syncDesktop);
});
onBeforeUnmount(() => media?.removeEventListener("change", syncDesktop));

/** Phone: the thread sheet can drop to a one-line peek so the video gets the screen. */
const sheetDown = ref(false);

// ---- Which version is playing -------------------------------------------------------------
const playingId = ref<string | null>(props.takeId);
const playing = computed<PlayerVersion | null>(() => {
  const versions = model.value?.versions ?? [];

  return versions.find((version) => version.id === playingId.value) ?? versions.find((version) => version.isLatest) ?? null;
});

// A new version (complete_render_upload) switches the player to it.
watch(
  () => model.value?.latestId ?? null,
  (next, previous) => {
    if (next && previous && next !== previous) {
      playingId.value = next;
    }
  },
);

function play(takeId: string): void {
  playingId.value = takeId;
}

const latest = computed(() => model.value?.versions.find((version) => version.isLatest) ?? null);

function madeBy(version: PlayerVersion): string {
  if (version.isOriginal) {
    return "Uploaded";
  }

  return review.value?.rounds.find((round) => round.resultTakeId === version.id)?.agentName ?? "Uploaded";
}

const playingMeta = computed(() => {
  const version = playing.value;

  if (!version) {
    return "";
  }

  return [madeBy(version), relativeUpdated(version.createdAt), version.durationSeconds ? formatTimestamp(version.durationSeconds) : null]
    .filter(Boolean)
    .join(" · ");
});

// ---- Video --------------------------------------------------------------------------------
const video = ref<InstanceType<typeof PlayerVideo> | null>(null);
const currentTime = ref(0);
const mediaDuration = ref(0);
const isPlaying = ref(false);
const duration = computed(() => mediaDuration.value || playing.value?.durationSeconds || 0);
const dots = computed(() => (model.value && playing.value ? scrubberDots(model.value, playing.value.id) : []));

watch(
  () => playing.value?.id,
  () => {
    currentTime.value = 0;
    mediaDuration.value = 0;
  },
);

function seek(seconds: number): void {
  video.value?.seek(seconds);
  currentTime.value = seconds;
}

// ---- Status -------------------------------------------------------------------------------
const active = computed(() => model.value?.active ?? null);
const working = computed(() => active.value?.status.stage === "working");
const agentName = computed(() => model.value?.agent?.name ?? active.value?.agent.name ?? "your agent");

const versionLine = computed(() => {
  const version = playing.value;

  if (!version) {
    return "";
  }

  if (active.value && active.value.status.stage !== "failed") {
    return `${latest.value?.label ?? version.label} · ${active.value.targetLabel} on the way`;
  }

  return `${version.label} · ${relativeUpdated(version.createdAt)}`;
});

const peek = computed(() => {
  const round = active.value;

  if (round?.status.stage === "working") {
    return `Working on ${round.status.notesTotal} ${round.status.notesTotal === 1 ? "note" : "notes"} · ${round.status.stepsDone} of ${round.status.stepsTotal} done`;
  }

  if (round?.status.stage === "waiting") {
    return `Waiting for ${round.agent.name} to pick up`;
  }

  if (round?.status.stage === "failed") {
    return `Couldn't reach ${round.agent.name}`;
  }

  const reply = [...(model.value?.thread ?? [])].reverse().find((item) => item.kind === "reply");

  return reply?.kind === "reply" ? reply.text : "No notes yet";
});

// ---- Notes --------------------------------------------------------------------------------
const draft = ref("");
const composer = ref<InstanceType<typeof Composer> | null>(null);
const localMode = ref<"batch" | "immediate" | null>(null);
const sendMode = computed(() => localMode.value ?? model.value?.sendMode ?? "batch");
const queue = computed(() => model.value?.queue ?? []);
const sending = ref(false);
const posting = ref(false);
const removing = ref<string | null>(null);
const disputing = ref<string | null>(null);
const suggestions = ["Make a 30s cut", "Punchier hook", "Bigger captions throughout"];

function fail(caught: unknown, fallback: string): void {
  showSnackbar(toUserMessage(caught, fallback), "error");
}

function pauseForNote(): void {
  video.value?.pause();
}

async function sendTakes(takeIds: string[]): Promise<void> {
  for (const takeId of [...new Set(takeIds)]) {
    await sendNotes.mutateAsync({ takeId });
  }
}

async function submit(payload: { text: string; scope: ComposerScope; now: boolean }): Promise<void> {
  const takeId = playing.value?.id;

  if (!takeId || posting.value) {
    return;
  }

  posting.value = true;

  try {
    // Check has no "whole reel" scope, so a reel-wide note is pinned to 0:00.
    await createNote.mutateAsync({
      takeId,
      timeSeconds: payload.scope === "reel" ? 0 : Math.max(0, currentTime.value),
      text: payload.text,
    });
    draft.value = "";

    // Immediate mode already sent it on the server.
    if (payload.now && sendMode.value === "batch") {
      await sendTakes([takeId]);
    }
  } catch (caught) {
    fail(caught, "That note didn't save. Try again.");
  } finally {
    posting.value = false;
  }
}

async function sendBatch(): Promise<void> {
  if (sending.value || queue.value.length === 0) {
    return;
  }

  sending.value = true;

  try {
    await sendTakes(queue.value.map((note) => note.takeId));
    sheetDown.value = false;
  } catch (caught) {
    fail(caught, "The notes didn't send. Try again.");
  } finally {
    sending.value = false;
  }
}

async function removeNote(checkId: string): Promise<void> {
  removing.value = checkId;

  try {
    await deleteNote.mutateAsync({ checkId });
  } catch (caught) {
    fail(caught, "Couldn't remove that note.");
  } finally {
    removing.value = null;
  }
}

async function changeMode(mode: "batch" | "immediate"): Promise<void> {
  const previous = localMode.value;
  localMode.value = mode;

  try {
    await setPreferences.mutateAsync({ mode });
  } catch (caught) {
    localMode.value = previous;
    fail(caught, "Couldn't change how notes are sent.");
  }
}

watch(
  () => model.value?.sendMode,
  (mode) => {
    if (mode && mode === localMode.value) {
      localMode.value = null;
    }
  },
);

async function sendBack(checkId: string): Promise<void> {
  disputing.value = checkId;

  try {
    await dispute.mutateAsync({ checkId, targetTakeId: latest.value?.id });
  } catch (caught) {
    fail(caught, "Couldn't send that note back.");
  } finally {
    disputing.value = null;
  }
}

const retrying = ref(false);

async function retry(sourceTakeId: string): Promise<void> {
  retrying.value = true;

  try {
    await sendTakes([sourceTakeId]);
  } catch (caught) {
    fail(caught, "Still couldn't reach your agent.");
  } finally {
    retrying.value = false;
  }
}

async function copyHandoff(prompt: string, kind: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(prompt);
  } catch {
    showSnackbar("Couldn't copy. Try again.", "error");
    return;
  }

  const url = agentChatUrl(kind);

  if (url) {
    window.open(url, "_blank", "noopener");
  }

  showSnackbar(`Copied. Paste it in ${agentName.value}.`, "success");
}

function useSuggestion(label: string): void {
  draft.value = label;
  composer.value?.setScope("reel");
}

const missing = computed(() => isNotFoundError(error.value));
</script>

<template>
  <div class="flex h-svh flex-col bg-[#0a0a0a] text-[#fafafa]">
    <!-- Desktop bar (4a) -->
    <header class="hidden h-10 shrink-0 items-center gap-2 border-b border-[#1c1c1c] px-3.5 lg:flex">
      <NuxtLink :to="projectTo" aria-label="Back to project" class="flex size-7 items-center justify-center rounded-[7px] text-[#fafafa] no-underline hover:bg-[#1a1a1a]">
        <UIcon name="i-lucide-chevron-left" class="size-[18px]" />
      </NuxtLink>
      <nav class="flex min-w-0 items-center gap-2 text-[13px]">
        <NuxtLink :to="homeTo" class="text-[#a3a3a3] no-underline hover:text-[#fafafa]">Projects</NuxtLink>
        <span class="text-[#525252]">/</span>
        <NuxtLink :to="projectTo" class="truncate font-semibold text-[#fafafa] no-underline">{{ model?.name ?? "Project" }}</NuxtLink>
      </nav>
      <div class="flex-1" />
      <PlayerStatus :active="active" variant="inline" />
    </header>

    <!-- Phone bar (4b / 4c) -->
    <header class="flex h-10 shrink-0 items-center gap-1.5 px-3 lg:hidden">
      <NuxtLink :to="projectTo" aria-label="Back to project" class="flex size-11 items-center justify-center rounded-full text-[#fafafa] no-underline">
        <UIcon name="i-lucide-chevron-left" class="size-5" />
      </NuxtLink>
      <div class="flex min-w-0 flex-1 flex-col leading-[1.2]">
        <span class="truncate text-sm font-semibold">{{ model?.name ?? "Project" }}</span>
        <span class="truncate text-xs text-[#a3a3a3]">{{ versionLine }}</span>
      </div>
      <PlayerStatus :active="active" variant="chip" />
    </header>
    <div class="relative mx-4 h-0.5 shrink-0 rounded-[1px] lg:hidden" :class="working ? 'bg-[#1f1f1f]' : 'bg-transparent'">
      <span v-if="working" class="absolute inset-y-0 left-0 rounded-[1px] bg-[#facc15] transition-[width] duration-500" :style="{ width: `${(active?.status.progress ?? 0) * 100}%` }" />
    </div>

    <p v-if="missing" class="m-auto text-sm text-[#a3a3a3]">This project was not found.</p>
    <p v-else-if="error && !model" class="m-auto text-sm text-[#a3a3a3]">{{ toUserMessage(error, "Something went wrong loading this review.") }}</p>
    <p v-else-if="!model" class="m-auto text-sm text-[#737373]">Loading</p>

    <div v-else class="flex min-h-0 flex-1 flex-col lg:flex-row">
      <!-- Player -->
      <section
        class="flex min-h-0 flex-col items-center gap-2 px-4 pt-1 lg:w-[560px] lg:flex-none lg:items-stretch lg:gap-2.5 lg:bg-[#050505] lg:px-5 lg:pt-3 lg:pb-2.5"
        :class="sheetDown || desktop ? 'flex-1' : 'h-[min(380px,48svh)] flex-none'"
      >
        <div class="hidden items-center gap-2 lg:flex">
          <span class="flex h-[26px] items-center rounded-[7px] bg-[#fafafa] px-2.5 text-xs font-bold text-[#0a0a0a]">{{ playing?.label }}</span>
          <span class="truncate text-xs text-[#a3a3a3]">{{ playingMeta }}</span>
          <div class="flex-1" />
          <button
            v-if="latest && playing && !playing.isLatest"
            type="button"
            class="h-[26px] shrink-0 rounded-[7px] bg-[#1f1f1f] px-2.5 text-[11px] font-medium text-[#d4d4d4] hover:text-[#fafafa]"
            @click="play(latest.id)"
          >
            Back to latest
          </button>
        </div>
        <div class="flex min-h-0 w-full flex-1 justify-center">
          <PlayerVideo
            v-if="playing"
            ref="video"
            :src="playing.mediaUrl"
            :poster="playing.coverUrl"
            :label="playing.label"
            :empty-text="playing.failed ? 'This preview failed. The original is still safe.' : 'Preparing preview'"
            @timeupdate="currentTime = $event"
            @durationchange="mediaDuration = $event"
            @playing="isPlaying = $event"
          />
        </div>
        <!-- Desktop scrubber + controls -->
        <div class="hidden flex-col gap-2.5 lg:flex">
          <PlayerScrubber :current-time="currentTime" :duration="duration" :dots="dots" @seek="seek" />
          <div class="flex items-center gap-3.5 text-xs text-[#a3a3a3]">
            <button type="button" :aria-label="isPlaying ? 'Pause' : 'Play'" class="text-[#fafafa]" @click="video?.toggle()">
              <UIcon :name="isPlaying ? 'i-lucide-pause' : 'i-lucide-play'" class="size-[17px]" />
            </button>
            <span class="tabular-nums"><span class="text-[#fafafa]">{{ formatTimestamp(currentTime) }}</span> / {{ formatTimestamp(duration) }}</span>
            <div class="flex-1" />
            <button type="button" aria-label="Playback speed" class="tabular-nums hover:text-[#fafafa]" @click="video?.cycleRate()">{{ video?.rate ?? 1 }}×</button>
            <button type="button" :aria-label="video?.muted ? 'Unmute' : 'Mute'" class="hover:text-[#fafafa]" @click="video?.toggleMute()">
              <UIcon :name="video?.muted ? 'i-lucide-volume-x' : 'i-lucide-volume-2'" class="size-4" />
            </button>
            <button type="button" aria-label="Full screen" class="hover:text-[#fafafa]" @click="video?.fullscreen()">
              <UIcon name="i-lucide-maximize" class="size-[13px]" />
            </button>
          </div>
        </div>
        <!-- Phone: time + scrubber in one row -->
        <div class="flex w-full items-center gap-2.5 pb-1.5 lg:hidden">
          <span class="text-xs text-[#a3a3a3] tabular-nums"><span class="text-[#fafafa]">{{ formatTimestamp(currentTime) }}</span> / {{ formatTimestamp(duration) }}</span>
          <div class="flex-1">
            <PlayerScrubber compact :current-time="currentTime" :duration="duration" :dots="dots" @seek="seek" />
          </div>
        </div>
      </section>

      <!-- Thread: a column on desktop, a sheet on the phone -->
      <section
        class="flex min-h-0 flex-col rounded-t-[16px] bg-[#111111] shadow-[inset_0_1px_0_#262626] lg:flex-1 lg:rounded-none lg:border-l lg:border-[#1c1c1c] lg:bg-transparent lg:shadow-none"
        :class="sheetDown && !desktop ? 'flex-none' : 'flex-1'"
      >
        <button
          type="button"
          class="flex w-full justify-center pt-2 pb-1.5 lg:hidden"
          :aria-label="sheetDown ? 'Show the thread' : 'Hide the thread'"
          @click="sheetDown = !sheetDown"
        >
          <span class="h-1 w-9 rounded-[2px] bg-[#404040]" />
        </button>
        <button
          v-if="sheetDown && !desktop"
          type="button"
          class="mx-3 mb-2.5 flex min-h-11 items-center gap-2.5 text-left"
          @click="sheetDown = false"
        >
          <span class="min-w-0 flex-1 truncate text-[13px] text-[#d4d4d4]">{{ peek }}</span>
          <UIcon name="i-lucide-chevron-up" class="size-[15px] text-[#737373]" />
        </button>

        <ThreadList
          v-show="!sheetDown || desktop"
          :items="model.thread"
          :playing-id="playing?.id ?? null"
          :disputing="disputing"
          :retrying="retrying"
          @play="play"
          @seek="seek"
          @dispute="sendBack"
          @copy="copyHandoff"
          @retry="retry"
        />

        <div class="flex w-full flex-col lg:mx-auto lg:max-w-[760px] lg:gap-2.5 lg:px-7 lg:pb-3.5">
          <NextBatchTray
            v-if="queue.length > 0"
            :queue="queue"
            :agent-name="agentName"
            :sending="sending"
            :removing="removing"
            @send="sendBatch"
            @remove="removeNote"
            @seek="seek"
          />
          <div v-else class="hidden flex-wrap gap-1.5 lg:flex">
            <button
              v-for="label in suggestions"
              :key="label"
              type="button"
              class="h-[26px] rounded-full bg-[#141414] px-2.5 text-xs text-[#d4d4d4] shadow-[inset_0_0_0_1px_#262626] hover:text-[#fafafa]"
              @click="useSuggestion(label)"
            >
              {{ label }}
            </button>
          </div>
          <Composer
            ref="composer"
            v-model:draft="draft"
            :time="currentTime"
            :send-mode="sendMode"
            :busy="posting"
            :compact="!desktop"
            :agent-name="agentName"
            @update:send-mode="changeMode"
            @submit="submit"
            @focus="pauseForNote"
          />
        </div>
      </section>
    </div>
  </div>
</template>
