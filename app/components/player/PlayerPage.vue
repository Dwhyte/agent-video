<script setup lang="ts">
import PlayerTrashDialog from "~/components/player/PlayerTrashDialog.vue";
import Composer, { type ComposerScope } from "~/components/player/Composer.vue";
import NextBatchTray from "~/components/player/NextBatchTray.vue";
import PlayerAgentPanel from "~/components/player/PlayerAgentPanel.vue";
import PlayerAssetsPanel, { type PlayerAsset } from "~/components/player/PlayerAssetsPanel.vue";
import PlayerHeader from "~/components/player/PlayerHeader.vue";
import PlayerInfoPanel from "~/components/player/PlayerInfoPanel.vue";
import PlayerPanelTabs, { type PlayerPanelTab } from "~/components/player/PlayerPanelTabs.vue";
import PlayerVersionsPanel from "~/components/player/PlayerVersionsPanel.vue";
import PlayerPhoneHeader from "~/components/player/PlayerPhoneHeader.vue";
import PlayerPhoneShell, { type PhoneSnap } from "~/components/player/PlayerPhoneShell.vue";
import PlayerThreadSheet from "~/components/player/PlayerThreadSheet.vue";
import PlayerUploadStage from "~/components/player/PlayerUploadStage.vue";
import PlayerVideo from "~/components/player/PlayerVideo.vue";
import PlayerNotesGuide from "~/components/player/PlayerNotesGuide.vue";
import PlayerReelPicker, { type ReelChoice } from "~/components/player/PlayerReelPicker.vue";
import ThreadList from "~/components/player/ThreadList.vue";
import {
  useCreateReviewNote,
  useDeleteProject,
  useDeleteProjectTakes,
  useDeleteReviewNote,
  useDisputeReviewReply,
  useRenameProject,
  useSendReviewNotes,
  useSetNotePreferences,
  useSetProjectAgent,
  useSetProjectCover,
  useSetProjectOriginal,
} from "~/features/review/mutations";
import type { EvieLocalUpload } from "~/features/review/evie";
import {
  agentChatUrl,
  buildPlayer,
  needsReelPick,
  versionHandoff,
  type PlayerVersion,
  type QueuedNote,
  type ThreadItem,
} from "~/features/review/player";
import { useProjectReview } from "~/features/review/queries";
import { useProjectDraftStore } from "~/stores/projectDraft";
import { looksLikeStyleRef, pickReel } from "~/lib/pickReel";
import { useSeenResults } from "~/features/studio/homeStatus";
import { downloadFile } from "~/lib/downloadFile";
import { isNotFoundError, toUserMessage } from "~/lib/toUserMessage";
import { workspaceConnections, workspaceHome, workspaceTake } from "#shared/workspacePaths";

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
const setOriginal = useSetProjectOriginal();
const setCover = useSetProjectCover();
const renameReel = useRenameProject();
const deleteReel = useDeleteProject();
const { markSeen } = useSeenResults();

// ---- Upload from this tab ----------------------------------------------------------------
const upload = useProjectDraftStore();
/** This reel is uploading from this tab right now. */
const uploadingHere = computed(() => upload.uploadingProjectId === props.projectId && upload.visible && upload.phase === "upload");
const uploadAsset = computed(() => (upload.uploadingProjectId === props.projectId ? upload.reelAsset : null));
const currentUploadMessage = computed(() => {
  const asset = uploadAsset.value;
  if (!asset) return null;
  if (upload.isAssetCancelled(asset.id)) return "Original upload canceled.";
  if (asset.revealed) return null;
  return asset.failed ? "Your video didn't finish uploading." : "Uploading original…";
});

/** The only video left can't be skipped: there'd be no reel. */
const lockedUploads = computed(() => {
  const videos = upload.uploadQueue.filter((asset) => asset.kind === "video");
  return videos.length === 1 ? [videos[0]!.id] : [];
});

/** Your reel's own file didn't go up: nothing to leave notes on until it does. */
const reelUploadStuck = computed(() => Boolean(uploadingHere.value && uploadAsset.value?.failed && lockedUploads.value.includes(uploadAsset.value.id)));

function retryUpload(assetId: string | null): void {
  void (assetId ? upload.retryAsset(assetId) : upload.retryFailed());
}

/**
 * A folder (or a lone image) shows the upload strip where the video goes until every file lands.
 * A single video plays straight from the local file instead.
 */
const showStage = computed(
  () => uploadingHere.value && !(upload.uploadQueue.length === 1 && upload.reelAsset?.kind === "video"),
);

function draftMediaType(asset: { name: string; kind: string }): string {
  if (asset.kind === "image") {
    return asset.name.toLowerCase().endsWith(".gif") ? "image/gif" : "image/*";
  }

  return asset.kind === "file" ? "application/octet-stream" : `${asset.kind}/*`;
}

/**
 * Evie's view of this tab's upload: names, kinds and sizes only. Progress events change every
 * file's percent several times a second; returning the previous object when nothing Evie shows has
 * changed keeps those from rebuilding the whole player model and thread on every tick.
 */
const evieLocal = computed<EvieLocalUpload | null>((previous) => {
  if (!uploadingHere.value) {
    return null;
  }

  const next: EvieLocalUpload = {
    files: upload.uploadQueue.map((asset) => ({ name: asset.name, mediaType: draftMediaType(asset), sizeBytes: asset.sizeBytes })),
    // Several videos: the user picks once they land, so nothing is the reel yet.
    reelName: upload.reelAsset?.kind === "video" && upload.counts.videos === 1 ? upload.reelAsset.name : null,
    done: false,
  };
  const same =
    previous &&
    previous.reelName === next.reelName &&
    previous.files.length === next.files.length &&
    previous.files.every((file, index) => {
      const other = next.files[index]!;
      return file.name === other.name && file.sizeBytes === other.sizeBytes && file.mediaType === other.mediaType;
    });

  return same ? previous : next;
});

const model = computed(() => (review.value ? buildPlayer(review.value, evieLocal.value) : null));
const homeTo = computed(() => workspaceHome(props.workspace));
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

/** Phone: the sheet under the video. 0 collapsed, 1 open, 2 full. */
const phoneSnap = ref<PhoneSnap>(0);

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

/** Phone: picking a version (Versions tab, a reply's version, a change) closes the sheet to watch it. */
function watchOnPhone(takeId: string, seconds?: number): void {
  if (seconds === undefined) {
    play(takeId);
  } else {
    playAt(takeId, seconds);
  }

  phoneSnap.value = 0;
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

// ---- Local preview: the reel's own file, until the server's preview plays ----------------
const localPreview = computed(() => (upload.reelPreview?.projectId === props.projectId ? upload.reelPreview.url : null));
const usesLocal = computed(
  () => Boolean(localPreview.value) && (!playing.value || (playing.value.isOriginal && !playing.value.mediaUrl)),
);
const videoSrc = computed(() => (usesLocal.value ? localPreview.value : (playing.value?.mediaUrl ?? null)));
const videoTags = computed(() => {
  if (!usesLocal.value) {
    return undefined;
  }

  const asset = uploadAsset.value;
  const end = asset && !asset.revealed && !asset.failed ? `Preview · uploading ${asset.percent}%` : "Preview · processing";

  return { start: playing.value?.label ?? "Original", end };
});

// The server's copy is ready (or we left): let the local file go.
watch(
  () => model.value?.versions.find((version) => version.isOriginal)?.mediaUrl ?? null,
  (url) => {
    if (url) {
      upload.releaseReelPreview(props.projectId);
    }
  },
  { immediate: true },
);
onBeforeUnmount(() => {
  upload.releaseReelPreview(props.projectId);
  upload.releaseLocalVideos(props.projectId);
});

// ---- Video --------------------------------------------------------------------------------
const video = ref<InstanceType<typeof PlayerVideo> | null>(null);
const currentTime = ref(0);
const mediaDuration = ref(0);
// Notes need a saved version and a loaded picture (the local preview counts). The first send
// needs an agent, so until one is picked Evie's question above is the next step.
const mediaReady = computed(() => Boolean(playing.value) && Boolean(videoSrc.value) && mediaDuration.value > 0);
const composerDisabled = computed(() => !mediaReady.value || needsAgent.value || reelPickerOpen.value || reelUploadStuck.value);
const composerHint = computed(() => {
  if (reelUploadStuck.value) return "Your video didn't finish. Retry it to keep going";
  if (reelPickerOpen.value) return "Pick your reel to keep going";
  if (needsAgent.value) return model.value?.connections.length ? "Pick an option above to keep going" : "Connect an agent to keep going";
  if (!usesLocal.value && playing.value?.preparing) return "Notes open when your reel is ready";
  return undefined;
});

// ---- Which video is the reel (a folder with several) --------------------------------------
/** Evie's Change: open the picker again over a reel already chosen. */
const changingReel = ref(false);
const pickingReel = ref<string | null>(null);
const reelPickerOpen = computed(
  () => Boolean(review.value) && !uploadingHere.value && (changingReel.value || needsReelPick(review.value!)),
);

const reelChoices = computed<ReelChoice[]>(() => {
  const local = upload.localVideos?.projectId === props.projectId ? upload.localVideos.videos : [];
  const currentId = review.value?.project.reelTakeId ?? null;
  const rows = (review.value?.assets ?? [])
    .filter((asset) => asset.mediaType.startsWith("video/"))
    .map((asset) => {
      const mine = local.find((video) => video.name === asset.filename);
      const width = asset.width ?? mine?.width ?? null;
      const height = asset.height ?? mine?.height ?? null;

      return {
        id: asset.id,
        name: asset.filename,
        posterUrl: asset.coverUrl ?? mine?.posterUrl ?? null,
        durationSeconds: asset.durationSeconds ?? mine?.durationSeconds ?? null,
        probe: { duration: asset.durationSeconds ?? mine?.durationSeconds ?? null, width, height },
        vertical: width && height ? height > width : null,
      };
    });
  const guess = pickReel(rows)?.id ?? null;

  return rows
    .map((row) => {
      const current = changingReel.value && row.id === currentId;
      const note = current
        ? "Current reel"
        : row.id === guess
          ? "Best guess"
          : looksLikeStyleRef(row.name)
            ? "Looks like a style ref"
            : row.vertical === false
              ? "Landscape"
              : row.vertical
                ? "Vertical"
                : "";

      return { id: row.id, name: row.name, posterUrl: row.posterUrl, durationSeconds: row.durationSeconds, vertical: row.vertical, guess: row.id === guess, current, note };
    })
    .sort((left, right) => Number(right.guess) - Number(left.guess));
});

async function chooseReel(takeId: string): Promise<void> {
  pickingReel.value = takeId;

  try {
    await setOriginal.mutateAsync({ projectId: props.projectId, takeId });
    await setCover.mutateAsync({ projectId: props.projectId, takeId });
    changingReel.value = false;
    playingId.value = takeId;
  } catch (caught) {
    fail(caught, "Couldn't set the reel. Try again.");
  } finally {
    pickingReel.value = null;
  }
}

function onEvieAction(id: string): void {
  if (id === "change-reel") {
    changingReel.value = true;
  }
}
const isPlaying = ref(false);
const duration = computed(() => mediaDuration.value || playing.value?.durationSeconds || 0);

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

  if (!desktop.value && phoneSnap.value === 0) {
    phoneSnap.value = 1;
  }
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
    await navigateTo(homeTo.value, { replace: true });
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

  // Inside the Video.js player its own Space shortcut already toggles playback.
  if (target?.closest("input, textarea, select, button, a, video-player, [contenteditable=''], [contenteditable='true'], [role='slider'], [role='menu'], [role='dialog']")) {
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

// ---- Agent pick (notes never need one; sending does) ---------------------------------------
const needsAgent = computed(() => Boolean(model.value && !model.value.agent));
const thread = ref<InstanceType<typeof ThreadList> | null>(null);
const picking = ref<string | null>(null);
const firstRound = computed(() => (model.value?.rounds.length ?? 0) === 0);
/** What to do next, under Evie: reel and agent set, nothing written or sent yet. */
const showGuide = computed(
  () => firstRound.value && !needsAgent.value && !reelPickerOpen.value && !uploadingHere.value && queue.value.length === 0 && Boolean(model.value?.versions.length),
);
const nextLabel = computed(() => `V${(model.value?.versions.filter((version) => !version.isOriginal).length ?? 0) + 1}`);

function showPicker(): void {
  openPanel("agent");
}

/** Sets the project's agent. With sendWaiting, notes already waiting go out with it. */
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
  } catch (caught) {
    fail(caught, `${name} is set, but the notes didn't send. Try again.`);
  } finally {
    picking.value = null;
  }
}

// ---- Notes --------------------------------------------------------------------------------
const draft = ref("");
const noteScope = ref<ComposerScope>("moment");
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

  if (!take || composerDisabled.value) {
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

    if (!desktop.value) {
      panelTab.value = "notes";
      phoneSnap.value = Math.max(phoneSnap.value, 1) as PhoneSnap;
    }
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

/** Phone bar: the last non-empty batch, so the row can slide shut showing its notes, not blank. */
const barQueue = ref<QueuedNote[]>([]);
watch(
  queue,
  (notes) => {
    if (notes.length > 0) {
      barQueue.value = notes;
    }
  },
  { immediate: true },
);

/** Phone batch row ×: drop every note still waiting to go out (after its "Clear all" confirm). */
const clearing = ref(false);

async function clearQueue(): Promise<void> {
  const saved = queue.value.filter((note) => !note.id.startsWith("pending-"));

  if (clearing.value || saved.length === 0) {
    return;
  }

  clearing.value = true;
  let cleared = 0;

  try {
    for (const note of saved) {
      await deleteNote.mutateAsync({ checkId: note.id });
      cleared += 1;
    }

    showSnackbar(cleared === 1 ? "Removed 1 note." : `Removed ${cleared} notes.`, "success");
  } catch (caught) {
    fail(caught, cleared ? `Removed ${cleared}, but the rest didn't go. Try again.` : "Couldn't remove those notes.");
  } finally {
    clearing.value = false;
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
  noteScope.value = "reel";
}

// ---- Assets tab -----------------------------------------------------------------------------
const assetRows = computed<PlayerAsset[]>(() => {
  const reelId = model.value?.versions.find((version) => version.isOriginal)?.id ?? null;

  return (review.value?.assets ?? []).map((asset) => ({
    id: asset.id,
    filename: asset.filename,
    mediaType: asset.mediaType,
    coverUrl: asset.coverUrl,
    durationSeconds: asset.durationSeconds,
    isReel: asset.id === reelId,
  }));
});
const pendingUploads = computed(() => (uploadingHere.value ? upload.uploadQueue.filter((asset) => !asset.revealed) : []));
const assetBusy = ref<string | null>(null);

async function makeReel(takeId: string): Promise<void> {
  assetBusy.value = takeId;

  try {
    await setOriginal.mutateAsync({ projectId: props.projectId, takeId });
    await setCover.mutateAsync({ projectId: props.projectId, takeId });
    playingId.value = takeId;
    showSnackbar("That's the reel now.", "success");
  } catch (caught) {
    fail(caught, "Couldn't change the reel.");
  } finally {
    assetBusy.value = null;
  }
}

async function removeAsset(takeId: string): Promise<void> {
  assetBusy.value = takeId;

  try {
    await deleteTakes.mutateAsync({ projectId: props.projectId, takeIds: [takeId] });
  } catch (caught) {
    fail(caught, "Couldn't remove that file.");
  } finally {
    assetBusy.value = null;
  }
}

// ---- Rename and delete the reel -------------------------------------------------------------
const renameOpen = ref(false);
const renameValue = ref("");

function startRename(): void {
  renameValue.value = model.value?.name ?? "";
  renameOpen.value = true;
}

async function saveRename(): Promise<void> {
  const name = renameValue.value.trim();

  if (!name || renameReel.isLoading.value) {
    return;
  }

  try {
    await renameReel.mutateAsync({ projectId: props.projectId, name });
    renameOpen.value = false;
  } catch (caught) {
    fail(caught, "Couldn't rename the reel.");
  }
}

const deleteReelOpen = ref(false);

async function confirmDeleteReel(): Promise<void> {
  try {
    await deleteReel.mutateAsync({ projectId: props.projectId });
  } catch (caught) {
    fail(caught, "Couldn't delete the reel.");
    return;
  }

  deleteReelOpen.value = false;
  showSnackbar(`${model.value?.name ?? "Reel"} moved to trash.`, "success");
  await navigateTo(homeTo.value, { replace: true });
}

const missing = computed(() => isNotFoundError(error.value));
</script>

<template>
  <div class="flex h-svh flex-col bg-page text-fg">
    <header v-if="!model" class="flex h-14 shrink-0 items-center px-2 lg:hidden">
      <NuxtLink :to="homeTo" aria-label="Back to reels" class="flex size-11 items-center justify-center rounded-full text-fg no-underline">
        <UIcon name="i-lucide-chevron-left" class="size-5" />
      </NuxtLink>
    </header>

    <p v-if="missing" class="m-auto text-sm text-fg-3">This reel was not found.</p>
    <p v-else-if="error && !model" class="m-auto text-sm text-fg-3">{{ toUserMessage(error, "Something went wrong loading this review.") }}</p>
    <p v-else-if="!model" class="m-auto text-sm text-fg-4">Loading</p>

    <!-- Desktop: player on the left, resizable thread column on the right -->
    <div v-else-if="desktop" class="flex min-h-0 flex-1 flex-row">
      <section class="flex min-h-0 min-w-0 flex-1 flex-col bg-page">
        <PlayerHeader
          :project-name="model.name"
          :home-to="homeTo"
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
          @rename="startRename"
          @remove-reel="deleteReelOpen = true"
        />
        <div class="video-stage relative flex min-h-0 w-full flex-1 justify-center px-10 pt-2 pb-10">
          <!-- One video uploading: it plays in the middle, its upload card sits in the left gutter. -->
          <div v-if="uploadingHere && !showStage" class="side-stage pointer-events-none absolute inset-y-0 left-0 flex items-center justify-center">
            <PlayerUploadStage
              class="pointer-events-auto"
              :assets="upload.uploadQueue"
              :current="upload.currentAsset"
              :done="upload.doneCount"
              :total="upload.uploadTotal"
              :bytes="upload.bytes"
              :retry-ready="upload.retryReady"
              :retrying="upload.retryingAssetId"
              :locked="lockedUploads"
              :preparing="upload.preparing"
              @retry="retryUpload"
              @skip="upload.skipAsset($event)"
              @files="openPanel('assets')"
            />
          </div>
          <PlayerUploadStage
            v-if="showStage"
            :assets="upload.uploadQueue"
            :current="upload.currentAsset"
            :done="upload.doneCount"
            :total="upload.uploadTotal"
            :bytes="upload.bytes"
            :retry-ready="upload.retryReady"
            :retrying="upload.retryingAssetId"
            :locked="lockedUploads"
            :preparing="upload.preparing"
            @retry="retryUpload"
            @skip="upload.skipAsset($event)"
            @files="openPanel('assets')"
          />
          <PlayerReelPicker
            v-else-if="reelPickerOpen"
            :choices="reelChoices"
            :picking="pickingReel"
            :changing="changingReel"
            @pick="chooseReel"
            @cancel="changingReel = false"
          />
          <PlayerVideo
            v-else-if="playing || uploadAsset || localPreview"
            ref="video"
            :src="videoSrc"
            :tags="videoTags"
            :poster="playing?.coverUrl ?? uploadAsset?.pickerUrl"
            :label="playing?.label ?? 'Original'"
            :preparing="!usesLocal && (playing?.preparing || Boolean(uploadAsset && !uploadAsset.failed && !upload.isAssetCancelled(uploadAsset.id)))"
            :empty-text="currentUploadMessage ?? (playing?.failed ? 'This preview failed. The original is still safe.' : 'Preparing your reel for review…')"
            @timeupdate="currentTime = $event"
            @durationchange="onDuration"
            @playing="isPlaying = $event"
          >
          </PlayerVideo>
          <p v-else class="m-auto text-sm text-fg-4">No video in this reel.</p>
        </div>
      </section>

      <PlayerThreadSheet :hidden="panelHidden" :show-bottom="panelTab === 'notes'">
        <template #head>
          <PlayerPanelTabs
            v-model:tab="panelTab"
            :note-count="queue.length"
            :agent="model.agent"
            @hide="panelHidden = true"
          />
        </template>

        <template #thread>
          <PlayerVersionsPanel
            v-if="panelTab === 'versions'"
            :versions="model.versions"
            :playing-id="playing?.id ?? null"
            @play="play"
            @download="download"
            @share="shareLink"
            @remove="trashTarget = $event"
          />
          <PlayerAgentPanel
            v-else-if="panelTab === 'agent'"
            :connections="model.connections"
            :selected-id="review?.project.agentConnectionId ?? null"
            :send-mode="sendMode"
            :picking="picking"
            :connections-to="connectionsTo"
            @choose="chooseAgent($event)"
            @mode="changeMode"
          />
          <PlayerAssetsPanel
            v-else-if="panelTab === 'assets'"
            :assets="assetRows"
            :uploading="pendingUploads"
            :retry-ready="upload.retryReady"
            :retrying="upload.retryingAssetId"
            :locked="lockedUploads"
            :busy="assetBusy"
            @retry-upload="retryUpload"
            @skip-upload="upload.skipAsset($event)"
            @make-reel="makeReel"
            @remove="removeAsset"
          />
          <PlayerInfoPanel
            v-else-if="panelTab === 'info' && playing"
            :version="playing"
            :project-name="model.name"
            @copy="copyForAgent"
          />
          <ThreadList
            v-show="panelTab === 'notes'"
            ref="thread"
            :items="threadItems"
            :playing-id="playing?.id ?? null"
            :disputing="disputing"
            :retrying="retrying"
            :connections-to="connectionsTo"
            :picking="picking"
            @play="play"
            @play-at="playAt"
            @seek="seek"
            @dispute="sendBack"
            @copy="copyHandoff"
            @retry="retry"
            @choose="chooseAgent($event, true)"
            @evie-action="onEvieAction"
          >
            <template #after>
              <PlayerNotesGuide v-if="showGuide" on-label="the original" :next-label="nextLabel" />
            </template>
          </ThreadList>
        </template>

        <template #bottom>
          <div
            v-if="!needsAgent && mediaReady"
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
              :disabled="composerDisabled"
              @click="useSuggestion(label)"
            >
              {{ label }}
            </button>
          </div>
          <NextBatchTray
            v-if="queue.length > 0"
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
            v-model:draft="draft"
            :time="currentTime"
            :send-mode="sendMode"
            v-model:scope="noteScope"
            :busy="false"
            :disabled="composerDisabled"
            :disabled-text="composerHint"
            :agent-name="agentName"
            :can-send="!needsAgent"
            @update:send-mode="changeMode"
            @submit="submit"
            @focus="pauseForNote"
          />
        </template>
      </PlayerThreadSheet>
    </div>

    <!-- Phone: card (header + video) over a draggable sheet -->
    <PlayerPhoneShell
      v-else
      v-model:tab="panelTab"
      v-model:snap="phoneSnap"
      :queue-count="queue.length"
      :agent="model.agent"
      :sending="sending"
      :needs-agent="needsAgent"
      @send="sendBatch"
    >
      <template #header>
        <div class="relative">
          <PlayerPhoneHeader
            :project-name="model.name"
            :project-to="homeTo"
            :playing="playing"
            :downloading="downloading"
            @versions="openPanel('versions')"
            @download="download()"
            @info="openPanel('info')"
          />
          <span v-if="working" class="absolute inset-x-4 bottom-0 h-0.5 overflow-hidden rounded-[1px] bg-hairline">
            <span class="absolute inset-y-0 left-0 rounded-[1px] bg-warn-fill transition-[width] duration-500" :style="{ width: `${(active?.status.progress ?? 0) * 100}%` }" />
          </span>
        </div>
      </template>

      <template #video>
        <div v-if="showStage" class="flex size-full items-center justify-center bg-black">
          <PlayerUploadStage
            compact
            :assets="upload.uploadQueue"
            :current="upload.currentAsset"
            :done="upload.doneCount"
            :total="upload.uploadTotal"
            :bytes="upload.bytes"
            :retry-ready="upload.retryReady"
            :retrying="upload.retryingAssetId"
            :locked="lockedUploads"
            :preparing="upload.preparing"
            @retry="retryUpload"
            @skip="upload.skipAsset($event)"
            @files="openPanel('assets')"
          />
        </div>
        <div v-else-if="reelPickerOpen" class="flex size-full items-center bg-black">
          <PlayerReelPicker
            compact
            :choices="reelChoices"
            :picking="pickingReel"
            :changing="changingReel"
            @pick="chooseReel"
            @cancel="changingReel = false"
          />
        </div>
        <PlayerVideo
          v-else-if="playing || uploadAsset || localPreview"
          ref="video"
          fill
          :src="videoSrc"
          :tags="videoTags"
          :poster="playing?.coverUrl ?? uploadAsset?.pickerUrl"
          :label="playing?.label ?? 'Original'"
          :preparing="!usesLocal && (playing?.preparing || Boolean(uploadAsset && !uploadAsset.failed && !upload.isAssetCancelled(uploadAsset.id)))"
          :empty-text="currentUploadMessage ?? (playing?.failed ? 'This preview failed. The original is still safe.' : 'Preparing your reel for review…')"
          @timeupdate="currentTime = $event"
          @durationchange="onDuration"
          @playing="isPlaying = $event"
        >
        </PlayerVideo>
        <p v-else class="flex size-full items-center justify-center bg-black text-sm text-white/60">No video in this reel.</p>
      </template>

      <template #bar>
        <Composer
          v-model:draft="draft"
          v-model:scope="noteScope"
          variant="bar"
          :time="currentTime"
          :send-mode="sendMode"
          :busy="false"
          :disabled="composerDisabled"
          :disabled-text="composerHint"
          :agent-name="agentName"
          :can-send="!needsAgent"
          @update:send-mode="changeMode"
          @submit="submit"
          @focus="pauseForNote"
        />
      </template>

      <template #panel>
        <PlayerVersionsPanel
          v-if="panelTab === 'versions'"
          phone
          :versions="model.versions"
          :playing-id="playing?.id ?? null"
          @play="watchOnPhone"
          @download="download"
          @share="shareLink"
          @remove="trashTarget = $event"
        />
        <PlayerAgentPanel
          v-else-if="panelTab === 'agent'"
          phone
          :connections="model.connections"
          :selected-id="review?.project.agentConnectionId ?? null"
          :send-mode="sendMode"
          :picking="picking"
          :connections-to="connectionsTo"
          @choose="chooseAgent($event)"
          @mode="changeMode"
        />
        <PlayerAssetsPanel
          v-else-if="panelTab === 'assets'"
          phone
          :assets="assetRows"
          :uploading="pendingUploads"
          :retry-ready="upload.retryReady"
          :retrying="upload.retryingAssetId"
          :locked="lockedUploads"
          :busy="assetBusy"
          @retry-upload="retryUpload"
          @skip-upload="upload.skipAsset($event)"
          @make-reel="makeReel"
          @remove="removeAsset"
        />
        <PlayerInfoPanel
          v-else-if="panelTab === 'info' && playing"
          phone
          :version="playing"
          :project-name="model.name"
          @copy="copyForAgent"
          @download="download()"
        />
        <ThreadList
          v-show="panelTab === 'notes'"
          ref="thread"
          :items="threadItems"
          :playing-id="playing?.id ?? null"
          :disputing="disputing"
          :retrying="retrying"
          :connections-to="connectionsTo"
          :picking="picking"
          @play="watchOnPhone"
          @play-at="watchOnPhone"
          @seek="seek"
          @dispute="sendBack"
          @copy="copyHandoff"
          @retry="retry"
          @choose="chooseAgent($event, true)"
          @evie-action="onEvieAction"
        >
          <template #after>
            <PlayerNotesGuide v-if="showGuide" on-label="the original" :next-label="nextLabel" />
          </template>
        </ThreadList>
      </template>

      <template #barTray>
        <NextBatchTray
          v-if="barQueue.length > 0"
          phone
          tone="bar"
          :clearing="clearing"
          :queue="queue.length ? queue : barQueue"
          :agent-name="agentName"
          :sending="sending"
          :removing="removing"
          :first="firstRound"
          :needs-agent="needsAgent"
          @send="sendBatch"
          @pick="showPicker"
          @remove="removeNote"
          @seek="seek"
          @clear="clearQueue"
        />
      </template>

      <template #notes>
        <NextBatchTray
          v-if="queue.length > 0"
          phone
          tone="sheet"
          :clearing="clearing"
          @clear="clearQueue"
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
          v-model:draft="draft"
          v-model:scope="noteScope"
          variant="sheet"
          :time="currentTime"
          :send-mode="sendMode"
          :busy="false"
          :disabled="composerDisabled"
          :disabled-text="composerHint"
          :agent-name="agentName"
          :can-send="!needsAgent"
          @update:send-mode="changeMode"
          @submit="submit"
          @focus="pauseForNote"
        />
      </template>
    </PlayerPhoneShell>

    <PlayerTrashDialog
      v-if="model"
      v-model:open="deleteReelOpen"
      :title="`Delete ${model.name}?`"
      description="The reel, its versions, files and notes move to trash."
      :desktop="desktop"
      :pending="deleteReel.isLoading.value"
      @confirm="confirmDeleteReel"
    />

    <UModal
      v-if="model"
      v-model:open="renameOpen"
      title="Rename reel"
      :ui="{
        content: 'w-[min(420px,calc(100vw-2rem))] rounded-[16px] bg-menu p-3.5 shadow-[inset_0_0_0_1px_var(--av-menu-ring)] ring-0 divide-y-0',
        header: 'min-h-0 border-0 p-0 pb-2.5',
        title: 'text-[15px] font-semibold text-fg',
        body: 'p-0 sm:p-0',
        footer: 'justify-end gap-2 border-0 p-0 pt-3',
      }"
    >
      <template #body>
        <form @submit.prevent="saveRename">
          <input
            v-model="renameValue"
            type="text"
            maxlength="255"
            aria-label="Reel name"
            class="h-[38px] w-full rounded-cover bg-subtle px-3 text-sm text-fg outline-none focus:shadow-[inset_0_0_0_1px_var(--av-link)]"
            autofocus
          />
        </form>
      </template>
      <template #footer>
        <UButton color="neutral" variant="ghost" class="h-9 rounded-chrome px-3.5 text-[13px]" @click="renameOpen = false">Cancel</UButton>
        <UButton color="primary" class="h-9 rounded-chrome px-4 text-[13px] font-semibold" :loading="renameReel.isLoading.value" :disabled="!renameValue.trim()" @click="saveRename">Save</UButton>
      </template>
    </UModal>

    <PlayerTrashDialog
      v-if="model"
      v-model:open="trashOpen"
      :title="`Move ${trashTarget?.label ?? 'this version'} to trash?`"
      description="It leaves this project. Notes on other versions stay."
      :desktop="desktop"
      :pending="deleteTakes.isLoading.value"
      @confirm="confirmTrash"
    />
  </div>
</template>

<style>
/*
 * The video is 9:16 at the stage's height less its 48px of vertical padding, centred. The side
 * card fills the gutter to its left; when that gutter gets too narrow it hides and the
 * "Preview · uploading" tag on the video carries the progress alone.
 */
.video-stage {
  container: stage / size;
}

.side-stage {
  width: calc(50cqw - (100cqh - 48px) * 9 / 32);
}

@container stage (max-width: 860px) {
  .side-stage {
    display: none;
  }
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
</style>
