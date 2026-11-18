<script setup lang="ts">
import ProjectTrashDialog from "~/components/project/ProjectTrashDialog.vue";
import Composer, { type ComposerScope } from "~/components/player/Composer.vue";
import NextBatchTray from "~/components/player/NextBatchTray.vue";
import PlayerAgentPanel from "~/components/player/PlayerAgentPanel.vue";
import PlayerAgentPicker from "~/components/player/PlayerAgentPicker.vue";
import PlayerHeader from "~/components/player/PlayerHeader.vue";
import PlayerInfoPanel from "~/components/player/PlayerInfoPanel.vue";
import PlayerPanelTabs, { type PlayerPanelTab } from "~/components/player/PlayerPanelTabs.vue";
import PlayerVersionsPanel from "~/components/player/PlayerVersionsPanel.vue";
import PlayerVideoControls from "~/components/player/PlayerVideoControls.vue";
import PlayerSetup from "~/components/player/PlayerSetup.vue";
import PlayerThreadSheet from "~/components/player/PlayerThreadSheet.vue";
import PlayerScrubber from "~/components/player/PlayerScrubber.vue";
import PlayerStatus from "~/components/player/PlayerStatus.vue";
import PlayerVideo from "~/components/player/PlayerVideo.vue";
import ThreadList from "~/components/player/ThreadList.vue";
import {
  useCreateReviewNote,
  useDeleteProjectTakes,
  useDeleteReviewNote,
  useDisputeReviewReply,
  useSendReviewNotes,
  useSetNotePreferences,
  useSetProjectAgent,
} from "~/features/review/mutations";
import {
  agentChatUrl,
  buildPlayer,
  scrubberDots,
  versionHandoff,
  type PlayerVersion,
  type QueuedNote,
  type ThreadItem,
} from "~/features/review/player";
import { relativeUpdated } from "~/features/review/projectPage";
import { useProjectReview } from "~/features/review/queries";
import { useSeenResults } from "~/features/studio/homeStatus";
import { downloadFile } from "~/lib/downloadFile";
import { formatTimestamp } from "~/lib/mediaPreview";
import { isNotFoundError, toUserMessage } from "~/lib/toUserMessage";
import { workspaceConnections, workspaceHome, workspaceProject, workspaceTake } from "#shared/workspacePaths";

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
const setAgent = useSetProjectAgent();
const deleteTakes = useDeleteProjectTakes();
const { markSeen } = useSeenResults();

const model = computed(() => (review.value ? buildPlayer(review.value) : null));
const homeTo = computed(() => workspaceHome(props.workspace));
const projectTo = computed(() => workspaceProject(props.workspace, props.projectId));
const connectionsTo = computed(() => workspaceConnections(props.workspace));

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

/** Phone: the thread sheet (a Nuxt UI Drawer) can drop to a one-line peek so the video gets the screen. */
const sheetDown = ref(false);
const sheetHeight = ref(0);
const viewportHeight = ref(844);
const PHONE_BAR_PX = 42;
const syncViewport = (): void => {
  viewportHeight.value = window.innerHeight;
};

onMounted(() => {
  syncViewport();
  window.addEventListener("resize", syncViewport);
});
onBeforeUnmount(() => window.removeEventListener("resize", syncViewport));

/** With the sheet up, the player keeps 380px (or about half a short screen). */
const sheetUpHeight = computed(() => viewportHeight.value - PHONE_BAR_PX - Math.min(380, viewportHeight.value * 0.48));
const phonePlayerHeight = computed(() => Math.max(160, viewportHeight.value - PHONE_BAR_PX - sheetHeight.value));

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

// A change row: open that version at the moment the change landed, then play.
// When the take switches, wait for its metadata before seeking.
let pendingSeek: number | null = null;

function playAt(takeId: string, seconds: number): void {
  if (playing.value?.id === takeId && mediaDuration.value > 0) {
    seek(seconds);
    void video.value?.play();
    return;
  }

  pendingSeek = seconds;
  playingId.value = takeId;
}

function onDuration(value: number): void {
  mediaDuration.value = value;

  if (value > 0 && pendingSeek !== null) {
    const target = Math.min(pendingSeek, value);
    pendingSeek = null;
    seek(target);
    void video.value?.play();
  }
}

const latest = computed(() => model.value?.versions.find((version) => version.isLatest) ?? null);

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

// ---- Desktop panel ------------------------------------------------------------------------
const PANEL_KEY = "evie.player.panelHidden";
const panelTab = ref<PlayerPanelTab>("notes");
const panelHidden = ref(false);

onMounted(() => {
  try {
    panelHidden.value = window.localStorage.getItem(PANEL_KEY) === "1";
  } catch {
    // Storage blocked: the panel starts open.
  }
});

watch(panelHidden, (hidden) => {
  try {
    window.localStorage.setItem(PANEL_KEY, hidden ? "1" : "0");
  } catch {
    // Not critical.
  }
});

function openPanel(tab: PlayerPanelTab): void {
  panelTab.value = tab;
  panelHidden.value = false;
}

// Opening the newest version clears its "ready" status on Home.
watch(
  () => playing.value,
  (version) => {
    if (version?.isLatest && !version.isOriginal) {
      markSeen(props.projectId, version.id);
    }
  },
  { immediate: true },
);

// ---- Version actions (header, ⋮ menu, Versions tab) ----------------------------------------
const markers = ref(true);
const downloading = ref(false);

async function download(version: PlayerVersion | null = playing.value): Promise<void> {
  if (!version || downloading.value) {
    return;
  }

  downloading.value = true;

  try {
    const result = await useNuxtApp().$trpc.studio.getDownloadUrl.query({
      takeId: version.id,
      name: `${model.value?.name ?? "Video"} ${version.label}`,
    });

    downloadFile(result.url, result.filename);
  } catch (caught) {
    fail(caught, "Couldn't download that version.");
  } finally {
    downloading.value = false;
  }
}

async function copyText(text: string, done: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    showSnackbar(done, "success");
  } catch {
    showSnackbar("Couldn't copy. Try again.", "error");
  }
}

function shareLink(version: PlayerVersion | null = playing.value): void {
  if (version) {
    void copyText(new URL(workspaceTake(props.workspace, version.id), window.location.origin).toString(), "Link copied.");
  }
}

function copyForAgent(): void {
  const version = playing.value;

  if (version && review.value) {
    void copyText(versionHandoff({ projectName: review.value.project.name, version, reel: review.value.reel }), "Copied. Paste it in your agent.");
  }
}

const trashTarget = ref<PlayerVersion | null>(null);
const trashOpen = computed({
  get: () => trashTarget.value !== null,
  set: (open: boolean) => {
    if (!open) {
      trashTarget.value = null;
    }
  },
});

async function confirmTrash(): Promise<void> {
  const version = trashTarget.value;

  if (!version) {
    return;
  }

  try {
    await deleteTakes.mutateAsync({ projectId: props.projectId, takeIds: [version.id] });
  } catch (caught) {
    fail(caught, "Couldn't move that to trash.");
    return;
  }

  trashTarget.value = null;
  showSnackbar(`${version.label} moved to trash.`, "success");

  const next = model.value?.versions.find((item) => item.id !== version.id);

  if (!next) {
    await navigateTo(projectTo.value, { replace: true });
  } else if (playing.value?.id === version.id) {
    playingId.value = next.id;
  }
}

// Space plays and pauses, except while typing or on a focused control.
function onKeydown(event: KeyboardEvent): void {
  if (event.code !== "Space" || event.repeat || event.metaKey || event.ctrlKey || event.altKey) {
    return;
  }

  const target = event.target as HTMLElement | null;

  if (target?.closest("input, textarea, select, button, a, [contenteditable=''], [contenteditable='true'], [role='slider'], [role='menu'], [role='dialog']")) {
    return;
  }

  event.preventDefault();
  video.value?.toggle();
}

onMounted(() => window.addEventListener("keydown", onKeydown));
onBeforeUnmount(() => window.removeEventListener("keydown", onKeydown));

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

const peek = computed<{ icon: string; title: string; sub: string; pick: boolean }>(() => {
  const round = active.value;
  const waiting = queue.value.length;

  if (needsAgent.value) {
    if (waiting) {
      return { icon: "i-lucide-message-square-plus", title: `${waiting === 1 ? "1 note" : `${waiting} notes`} waiting`, sub: "Pick who edits them.", pick: true };
    }

    // Notes have gone out before, but the project's agent was removed since.
    return firstRound.value
      ? { icon: "i-lucide-message-square-plus", title: "No notes yet", sub: "Add notes now, pick who edits after.", pick: true }
      : { icon: "i-lucide-user-round", title: "No agent connected", sub: "Pick one to keep sending notes.", pick: true };
  }

  if (round?.status.stage === "working") {
    return { icon: "", title: `Working on ${round.status.notesTotal} ${round.status.notesTotal === 1 ? "note" : "notes"} · ${round.status.stepsDone} of ${round.status.stepsTotal} done`, sub: "", pick: false };
  }

  if (round?.status.stage === "waiting") {
    return { icon: "", title: `Waiting for ${round.agent.name} to pick up`, sub: "", pick: false };
  }

  if (round?.status.stage === "failed") {
    return { icon: "", title: `Couldn't reach ${round.agent.name}`, sub: "", pick: false };
  }

  const reply = [...(model.value?.thread ?? [])].reverse().find((item) => item.kind === "reply");

  if (reply?.kind === "reply") {
    return { icon: "", title: reply.text, sub: "", pick: false };
  }

  return waiting
    ? { icon: "i-lucide-message-square-plus", title: `${waiting === 1 ? "1 note" : `${waiting} notes`} in the first batch`, sub: "Send them when you're ready.", pick: false }
    : { icon: "i-lucide-message-square-plus", title: "No notes yet", sub: `Add notes, then send them to ${agentName.value}.`, pick: false };
});

// ---- Agent pick (notes never need one; sending does) ---------------------------------------
const needsAgent = computed(() => Boolean(model.value && !model.value.agent));
const thread = ref<InstanceType<typeof ThreadList> | null>(null);
const picking = ref<string | null>(null);
const firstRound = computed(() => (model.value?.rounds.length ?? 0) === 0);
// The first-visit explainer and picker: only before any notes have been sent.
const showSetup = computed(() => firstRound.value && (needsAgent.value || queue.value.length === 0));
const onLabel = computed(() => (playing.value?.isOriginal ? "the original" : (playing.value?.label ?? "this version")));
const nextLabel = computed(() => `V${(model.value?.versions.filter((version) => !version.isOriginal).length ?? 0) + 1}`);

const pickerOpen = ref(false);

function showPicker(): void {
  if (desktop.value) {
    openPanel("agent");
    return;
  }

  pickerOpen.value = true;
}

/**
 * Sets the project's agent. From the Pick agent drawer, notes already waiting go out with it,
 * since that drawer says "Send N notes to…".
 */
async function chooseAgent(connectionId: string, sendWaiting = false): Promise<void> {
  picking.value = connectionId;
  const waiting = queue.value.map((note) => note.takeId);
  const name = model.value?.connections.find((item) => item.id === connectionId)?.name ?? "Your agent";

  try {
    await setAgent.mutateAsync({ projectId: props.projectId, connectionId });
  } catch (caught) {
    picking.value = null;
    fail(caught, "Couldn't pick that agent. Try again.");
    return;
  }

  try {
    if (sendWaiting && waiting.length > 0) {
      await sendTakes(waiting);
      showSnackbar(`Sent to ${name}.`, "success");
    } else {
      showSnackbar(waiting.length ? `${name} gets your notes. Send them when you're ready.` : `${name} gets your notes.`, "success");
    }

    pickerOpen.value = false;
  } catch (caught) {
    pickerOpen.value = false;
    fail(caught, `${name} is set, but the notes didn't send. Try again.`);
  } finally {
    picking.value = null;
  }
}

// ---- Notes --------------------------------------------------------------------------------
const draft = ref("");
const composer = ref<InstanceType<typeof Composer> | null>(null);
const localMode = ref<"batch" | "immediate" | null>(null);
const sendMode = computed(() => localMode.value ?? model.value?.sendMode ?? "batch");
const sending = ref(false);

/**
 * Notes shown the moment they're submitted, before the server has them. Each one is dropped
 * once the refreshed review contains its saved check, or when the save fails.
 */
type PendingNote = QueuedNote & { savedId: string | null; sent: boolean };
const pendingNotes = ref<PendingNote[]>([]);
let pendingSeq = 0;
// Saves run one at a time so a quick second note can't race the first into a separate batch.
let saveChain: Promise<void> = Promise.resolve();

const queue = computed<QueuedNote[]>(() => {
  const saved = model.value?.queue ?? [];
  const known = new Set(saved.map((note) => note.id));
  const waiting = pendingNotes.value.filter((note) => !note.sent && !(note.savedId && known.has(note.savedId)));

  return [...saved, ...waiting].sort((left, right) => left.timeSeconds - right.timeSeconds);
});

const threadItems = computed<ThreadItem[]>(() => {
  const items = model.value?.thread ?? [];
  const shown = new Set(items.flatMap((item) => (item.kind === "notes" ? item.notes.map((note) => note.id) : [])));
  const outgoing = pendingNotes.value.filter((note) => note.sent && !(note.savedId && shown.has(note.savedId)));

  // Until the server answers, the agent's spot shows a thinking line instead of nothing.
  const waiting = outgoing.length > 0 || sending.value;
  const thinking: ThreadItem[] = waiting
    ? [{ kind: "thinking", id: "thinking", label: `Sending to ${model.value?.agent?.name ?? "your agent"}…` }]
    : [];

  return [
    ...items,
    ...outgoing.map((note) => ({
      kind: "notes" as const,
      id: note.id,
      label: `1 note on ${note.versionLabel} · sending`,
      notes: [{ id: note.id, timeSeconds: note.timeSeconds, text: note.text }],
    })),
    ...thinking,
  ];
});

// Once the server copy is on screen, the stand-in goes.
watch(model, (value) => {
  if (!value || pendingNotes.value.length === 0) {
    return;
  }

  const ids = new Set([
    ...value.queue.map((note) => note.id),
    ...value.thread.flatMap((item) => (item.kind === "notes" ? item.notes.map((note) => note.id) : [])),
  ]);
  pendingNotes.value = pendingNotes.value.filter((note) => !(note.savedId && ids.has(note.savedId)));
});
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

function submit(payload: { text: string; scope: ComposerScope; now: boolean }): void {
  const take = playing.value;

  if (!take) {
    return;
  }

  // Check has no "whole reel" scope, so a reel-wide note is pinned to 0:00.
  const timeSeconds = payload.scope === "reel" ? 0 : Math.max(0, currentTime.value);
  const sendNow = !needsAgent.value && (sendMode.value === "immediate" || payload.now);
  const sendHere = payload.now && sendMode.value === "batch" && !needsAgent.value;
  const pending: PendingNote = {
    id: `pending-${++pendingSeq}`,
    takeId: take.id,
    versionLabel: take.label,
    timeSeconds,
    text: payload.text,
    savedId: null,
    sent: sendNow,
  };

  pendingNotes.value = [...pendingNotes.value, pending];
  draft.value = "";

  saveChain = saveChain.then(async () => {
    try {
      const note = await createNote.mutateAsync({ takeId: take.id, timeSeconds, text: payload.text });
      const saved = pendingNotes.value.find((item) => item.id === pending.id);

      if (saved) {
        saved.savedId = note.id;
      }

      // Immediate mode already sent it on the server.
      if (sendHere) {
        await sendTakes([take.id]);
      }
    } catch (caught) {
      pendingNotes.value = pendingNotes.value.filter((item) => item.id !== pending.id);

      if (!draft.value) {
        draft.value = payload.text;
      }

      fail(caught, "That note didn't save. Try again.");
    }
  });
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
  // Still saving: there's nothing on the server to remove yet.
  if (checkId.startsWith("pending-")) {
    return;
  }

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

// Suggestions stay on one line and scroll sideways; the edge fades where more chips hide.
const chips = ref<HTMLElement | null>(null);
const chipFade = reactive({ start: false, end: false });

function syncChipFade(): void {
  const el = chips.value;

  if (!el) {
    return;
  }

  chipFade.start = el.scrollLeft > 2;
  chipFade.end = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
}

let chipObserver: ResizeObserver | null = null;
watch(chips, (el) => {
  chipObserver?.disconnect();

  if (el) {
    chipObserver = new ResizeObserver(syncChipFade);
    chipObserver.observe(el);
    syncChipFade();
  }
});
onBeforeUnmount(() => chipObserver?.disconnect());

function useSuggestion(label: string): void {
  draft.value = label;
  composer.value?.setScope("reel");
}

const missing = computed(() => isNotFoundError(error.value));
</script>

<template>
  <div class="flex h-svh flex-col bg-page text-fg">
    <!-- Phone bar (4b / 4c) -->
    <header class="flex h-10 shrink-0 items-center gap-1.5 px-3 lg:hidden">
      <NuxtLink :to="projectTo" aria-label="Back to project" class="flex size-11 items-center justify-center rounded-full text-fg no-underline">
        <UIcon name="i-lucide-chevron-left" class="size-5" />
      </NuxtLink>
      <div class="flex min-w-0 flex-1 flex-col leading-[1.2]">
        <span class="truncate text-sm font-semibold">{{ model?.name ?? "Project" }}</span>
        <span class="truncate text-xs text-fg-3">{{ versionLine }}</span>
      </div>
      <PlayerStatus :active="active" variant="chip" :no-agent="needsAgent" @pick="showPicker" />
    </header>
    <div class="relative mx-4 h-0.5 shrink-0 rounded-[1px] lg:hidden" :class="working ? 'bg-hairline' : 'bg-transparent'">
      <span v-if="working" class="absolute inset-y-0 left-0 rounded-[1px] bg-warn-fill transition-[width] duration-500" :style="{ width: `${(active?.status.progress ?? 0) * 100}%` }" />
    </div>

    <p v-if="missing" class="m-auto text-sm text-fg-3">This project was not found.</p>
    <p v-else-if="error && !model" class="m-auto text-sm text-fg-3">{{ toUserMessage(error, "Something went wrong loading this review.") }}</p>
    <p v-else-if="!model" class="m-auto text-sm text-fg-4">Loading</p>

    <div v-else class="flex min-h-0 flex-1 flex-col lg:flex-row">
      <!-- Player -->
      <section
        class="player-pane flex min-h-0 flex-none flex-col items-center gap-2 px-4 pt-1 lg:min-w-0 lg:flex-1 lg:items-stretch lg:gap-0 lg:bg-page lg:p-0"
        :style="desktop ? undefined : { height: `${phonePlayerHeight}px` }"
      >
        <PlayerHeader
          v-if="desktop"
          :project-name="model.name"
          :home-to="homeTo"
          :project-to="projectTo"
          :versions="model.versions"
          :playing="playing"
          :panel-hidden="panelHidden"
          :note-count="queue.length"
          :downloading="downloading"
          @play="play"
          @all-versions="openPanel('versions')"
          @show-notes="openPanel('notes')"
          @download="download()"
          @share="shareLink()"
          @copy="copyForAgent"
          @info="openPanel('info')"
          @remove="trashTarget = playing"
        />
        <div class="flex min-h-0 w-full flex-1 justify-center lg:px-10 lg:pt-2 lg:pb-10">
          <PlayerVideo
            v-if="playing"
            ref="video"
            :src="playing.mediaUrl"
            :poster="playing.coverUrl"
            :label="playing.label"
            :empty-text="playing.failed ? 'This preview failed. The original is still safe.' : 'Preparing preview'"
            @timeupdate="currentTime = $event"
            @durationchange="onDuration"
            @playing="isPlaying = $event"
          >
            <template #overlay>
              <PlayerVideoControls
                :current-time="currentTime"
                :duration="duration"
                :dots="dots"
                :rate="video?.rate ?? 1"
                :muted="video?.muted ?? false"
                :markers="markers"
                :playing="isPlaying"
                @seek="seek"
                @rate="video?.cycleRate()"
                @mute="video?.toggleMute()"
                @markers="markers = !markers"
                @fullscreen="video?.fullscreen()"
              />
            </template>
          </PlayerVideo>
        </div>
        <!-- Phone: time + scrubber in one row -->
        <div class="flex w-full items-center gap-2.5 pb-1.5 lg:hidden">
          <span class="text-xs text-fg-3 tabular-nums"><span class="text-fg">{{ formatTimestamp(currentTime) }}</span> / {{ formatTimestamp(duration) }}</span>
          <div class="flex-1">
            <PlayerScrubber compact :current-time="currentTime" :duration="duration" :dots="dots" @seek="seek" />
          </div>
        </div>
      </section>

      <!-- Thread: a column on desktop, a Nuxt UI Drawer on the phone -->
      <PlayerThreadSheet
        v-if="!(desktop && panelHidden)"
        v-model:down="sheetDown"
        :desktop="desktop"
        :up-height="sheetUpHeight"
        :show-bottom="!desktop || panelTab === 'notes'"
        @height="sheetHeight = $event"
      >
        <template #head>
          <PlayerPanelTabs
            v-model:tab="panelTab"
            :note-count="queue.length"
            :agent="model.agent"
            @hide="panelHidden = true"
          />
        </template>

        <template #peek>
          <div class="mx-3 flex h-full items-center gap-2.5">
            <button type="button" class="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 text-left" @click="sheetDown = false">
              <UIcon v-if="peek.icon" :name="peek.icon" class="size-4 shrink-0 text-fg-3" />
              <span class="flex min-w-0 flex-1 flex-col leading-[1.35]">
                <span class="truncate text-[13px]" :class="peek.sub ? 'font-medium text-fg' : 'text-fg-2'">{{ peek.title }}</span>
                <span v-if="peek.sub" class="truncate text-xs text-fg-4">{{ peek.sub }}</span>
              </span>
              <UIcon v-if="!peek.pick" name="i-lucide-chevron-up" class="size-[15px] text-fg-4" />
            </button>
            <button
              v-if="peek.pick"
              type="button"
              class="flex h-9 shrink-0 items-center rounded-full bg-line px-3 text-xs font-semibold text-fg hover:bg-line-strong"
              @click="showPicker"
            >
              Pick agent
            </button>
          </div>
        </template>

        <template #thread>
          <PlayerVersionsPanel
            v-if="desktop && panelTab === 'versions'"
            :versions="model.versions"
            :playing-id="playing?.id ?? null"
            @play="play"
            @download="download"
            @share="shareLink"
            @remove="trashTarget = $event"
          />
          <PlayerAgentPanel
            v-else-if="desktop && panelTab === 'agent'"
            :connections="model.connections"
            :selected-id="review?.project.agentConnectionId ?? null"
            :send-mode="sendMode"
            :picking="picking"
            :connections-to="connectionsTo"
            @choose="chooseAgent($event)"
            @mode="changeMode"
          />
          <PlayerInfoPanel
            v-else-if="desktop && panelTab === 'info' && playing"
            :version="playing"
            :project-name="model.name"
            @copy="copyForAgent"
          />
          <ThreadList
            v-show="!desktop || panelTab === 'notes'"
            ref="thread"
            :items="threadItems"
            :playing-id="playing?.id ?? null"
            :disputing="disputing"
            :retrying="retrying"
            @play="play"
            @play-at="playAt"
            @seek="seek"
            @dispute="sendBack"
            @copy="copyHandoff"
            @retry="retry"
          >
            <PlayerSetup
              v-if="showSetup"
              :needs-agent="needsAgent"
              :connections="model.connections"
              :connections-to="connectionsTo"
              :on-label="onLabel"
              :next-label="nextLabel"
              :queue="queue"
              :picking="picking"
              :removing="removing"
              @pick="chooseAgent"
              @remove="removeNote"
              @seek="seek"
            />
          </ThreadList>
        </template>

        <template #bottom>
          <div
            v-if="!showSetup && desktop"
            ref="chips"
            class="chip-row -mx-1 flex gap-1.5 overflow-x-auto px-1"
            :class="{ 'chip-fade-end': chipFade.end, 'chip-fade-start': chipFade.start }"
            @scroll.passive="syncChipFade"
          >
            <button
              v-for="label in suggestions"
              :key="label"
              type="button"
              class="h-[30px] shrink-0 rounded-chrome bg-subtle px-2.5 text-[13px] whitespace-nowrap text-fg-2 transition-colors hover:bg-line hover:text-fg"
              @click="useSuggestion(label)"
            >
              {{ label }}
            </button>
          </div>
          <!-- Sheet down with no agent: the peek already says "N notes waiting · Pick agent". -->
          <NextBatchTray
            v-if="queue.length > 0 && !(needsAgent && sheetDown && !desktop)"
            :queue="queue"
            :agent-name="agentName"
            :sending="sending"
            :removing="removing"
            :first="firstRound"
            :needs-agent="needsAgent"
            @send="sendBatch"
            @pick="showPicker"
            @remove="removeNote"
            @seek="seek"
          />
          <Composer
            ref="composer"
            v-model:draft="draft"
            :time="currentTime"
            :send-mode="sendMode"
            :busy="false"
            :compact="!desktop"
            :agent-name="agentName"
            :can-send="!needsAgent"
            @update:send-mode="changeMode"
            @submit="submit"
            @focus="pauseForNote"
          />
        </template>
      </PlayerThreadSheet>

      <PlayerAgentPicker
        v-if="!desktop"
        v-model:open="pickerOpen"
        :desktop="desktop"
        :connections="model.connections"
        :connections-to="connectionsTo"
        :count="queue.length"
        :picking="picking"
        @choose="chooseAgent($event, true)"
      />
      <ProjectTrashDialog
        v-model:open="trashOpen"
        :title="`Move ${trashTarget?.label ?? 'this version'} to trash?`"
        description="It leaves this project. Notes on other versions stay."
        :desktop="desktop"
        :pending="deleteTakes.isLoading.value"
        @confirm="confirmTrash"
      />
    </div>
  </div>
</template>

<style>
/* Follow the drawer: Vaul animates snaps with this curve over 0.5s. */
.player-pane {
  transition: height 0.5s cubic-bezier(0.32, 0.72, 0, 1);
}

.chip-row {
  scrollbar-width: none;
  --fade-start: 0px;
  --fade-end: 0px;
  mask-image: linear-gradient(to right, transparent, #000 var(--fade-start), #000 calc(100% - var(--fade-end)), transparent);
}

.chip-row::-webkit-scrollbar {
  display: none;
}

.chip-row.chip-fade-start {
  --fade-start: 28px;
}

.chip-row.chip-fade-end {
  --fade-end: 40px;
}

@media (min-width: 1024px) {
  .player-pane {
    transition: none;
  }
}
</style>
