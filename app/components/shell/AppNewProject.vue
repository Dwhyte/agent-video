<script setup lang="ts">
import { UDrawer, UModal } from "#components";
import { menuUi } from "~/lib/menuUi";
import {
  MAX_UPLOAD_BYTES_MESSAGE,
  MAX_UPLOAD_FILES,
  isUploadSizeAllowed,
} from "#shared/uploadLimits";
import { workspaceConnections } from "#shared/workspacePaths";
import claudeLogo from "~/assets/images/agents/claude.svg?url";
import grokLogo from "~/assets/images/agents/grok.svg?url";
import codexLogo from "~/assets/images/agents/openai.svg?url";
import { useMe } from "~/features/auth/queries";
import { useConnections } from "~/features/connections/queries";
import {
  canUseDirectoryPicker,
  chooseDirectory,
  dataTransferDirectoryCount,
  folderFromDataTransfer,
  folderNameFromFiles,
  formatFileSize,
  listMediaSources,
  mediaKind,
  summarizeFolder,
  summaryFromSources,
  type FolderMediaSummary,
} from "~/lib/folderMedia";
import { formatTimestamp, probeVideo } from "~/lib/mediaPreview";
import { useProjectDraftStore } from "~/stores/projectDraft";

const folderLimitMessage = "You can add up to 1 folder per upload.";
// Every reel is a video. Upload file takes one; a folder (or several dropped files) needs one in it.
const noVideoMessage = "That folder has no video. Add one so it can be the reel.";
const notVideoMessage = "Pick a video file. Add images and sound with Upload folder.";

const { newProjectOpen, takePendingPick } = useAppChrome();
const draft = useProjectDraftStore();
const connections = useConnections();
const me = useMe();

/**
 * Phones (07 · 07b) get the same form as a bottom sheet: Nuxt UI's Drawer, which drags down to
 * close, with bigger fields and an Upload button. Desktop keeps the centred modal.
 */
const phone = ref(false);
let phoneQuery: MediaQueryList | null = null;

function syncPhone(): void {
  phone.value = phoneQuery?.matches ?? false;
}

onMounted(() => {
  phoneQuery = window.matchMedia("(max-width: 767px)");
  syncPhone();
  phoneQuery.addEventListener("change", syncPhone);
});

onBeforeUnmount(() => phoneQuery?.removeEventListener("change", syncPhone));

const fileInputRef = ref<HTMLInputElement | null>(null);
const folderInputRef = ref<HTMLInputElement | null>(null);
const projectName = ref("");
const brief = ref("");
const files = ref<File[]>([]);
const folder = ref<FolderMediaSummary | null>(null);
const fileError = ref<string | null>(null);
const dragging = ref(false);
const readingFolder = ref(false);
const listedCount = ref(0);
const agentConnectionId = ref<string | null>(null);
const keepingDraft = ref(false);
const folderRequest = ref(0);

const connectionList = computed(() => connections.data.value ?? []);

const selectedAgent = computed(
  () =>
    connectionList.value.find(
      (connection) => connection.id === agentConnectionId.value,
    ) ?? null,
);

const agentLabel = computed(() => selectedAgent.value?.name ?? "Choose agent");

const agentMark = computed(() => {
  const kind = selectedAgent.value?.kind;

  if (kind === "claude") {
    return { src: claudeLogo, invert: false };
  }

  if (kind === "grok" || kind === "grok_bot") {
    return { src: grokLogo, invert: true };
  }

  if (kind === "chatgpt" || kind === "codex") {
    return { src: codexLogo, invert: true };
  }

  return null;
});

function agentKindLabel(kind: string): string {
  if (kind === "chatgpt" || kind === "codex") {
    return "Codex";
  }

  if (kind === "grok_bot") {
    return "Grok Bot";
  }

  if (kind === "claude") {
    return "Claude";
  }

  if (kind === "grok") {
    return "Grok";
  }

  return kind;
}

function agentAvatar(kind: string) {
  const mark =
    kind === "claude"
      ? { src: claudeLogo, invert: false, alt: "Claude" }
      : kind === "grok" || kind === "grok_bot"
        ? { src: grokLogo, invert: true, alt: "Grok" }
        : kind === "chatgpt" || kind === "codex"
          ? { src: codexLogo, invert: true, alt: "Codex" }
          : null;

  if (!mark) {
    return undefined;
  }

  return {
    src: mark.src,
    alt: mark.alt,
    class: "rounded-none bg-transparent",
    ui: {
      image: mark.invert ? "rounded-none dark:invert" : "rounded-none",
    },
  };
}

const agentItems = computed(() => {
  const slug = me.data.value?.workspaceSlug;
  const rows = connectionList.value.map((connection) => ({
    label: `${connection.name} · ${agentKindLabel(connection.kind)}`,
    avatar: agentAvatar(connection.kind),
    type: "checkbox" as const,
    checked: connection.id === agentConnectionId.value,
    onSelect: (event: Event) => {
      event.preventDefault();
      agentConnectionId.value = connection.id;
    },
  }));

  return [
    ...(rows.length > 0 ? [rows] : []),
    [
      {
        label: "Add connection",
        icon: "i-lucide-plus",
        to: slug ? workspaceConnections(slug) : undefined,
        target: "_blank",
        rel: "noopener noreferrer",
      },
    ],
  ];
});

const hasFiles = computed(
  () =>
    files.value.length > 0 ||
    (folder.value !== null &&
      (folder.value.files.length > 0 || folder.value.sources.length > 0)),
);

const showSelection = computed(() => readingFolder.value || hasFiles.value);

const pickedCount = computed(() => {
  if (folder.value) {
    return folder.value.files.length > 0
      ? folder.value.files.length
      : folder.value.sources.length;
  }

  return files.value.length;
});

const sheetMeta = computed(() => {
  if (readingFolder.value || pickedCount.value === 0) {
    return "";
  }

  if (folder.value) {
    const countText =
      pickedCount.value === 1 ? "1 file" : `${pickedCount.value} files`;

    if (folder.value.bytes > 0) {
      return `${countText} · ${formatFileSize(folder.value.bytes)}`;
    }

    return countText;
  }

  if (files.value.length === 1) {
    const size = formatFileSize(files.value[0]!.size);
    return singleDuration.value ? `${formatTimestamp(singleDuration.value)} · ${size}` : size;
  }

  const bytes = files.value.reduce((total, file) => total + file.size, 0);

  return formatFileSize(bytes);
});

const singleFile = computed(
  () => !folder.value && !readingFolder.value && files.value.length === 1,
);

// One video picked: its length shows next to the size (0:42 · 184 MB).
const singleDuration = ref<number | null>(null);

watch(
  () => (singleFile.value ? files.value[0] : null),
  async (file) => {
    singleDuration.value = null;

    if (!file || mediaKind(file) !== "video") {
      return;
    }

    const { duration } = await probeVideo(file, 4000);

    if (files.value[0] === file) {
      singleDuration.value = duration;
    }
  },
);

const selectionIcon = computed(() => {
  if (folder.value) {
    return "i-lucide-folder";
  }

  const kind = singleFile.value ? mediaKind(files.value[0]!) : null;

  if (kind === "video") {
    return "i-lucide-film";
  }

  if (kind === "image") {
    return "i-lucide-image";
  }

  if (kind === "audio") {
    return "i-lucide-audio-lines";
  }

  return "i-lucide-file";
});

const pickedChips = computed(() => {
  if (readingFolder.value || singleFile.value) {
    return [];
  }

  const summary =
    folder.value ??
    (files.value.length > 0 ? summarizeFolder("", files.value) : null);

  if (!summary) {
    return [];
  }

  return [
    {
      icon: "i-lucide-film",
      count: summary.videos,
      singular: "video",
      plural: "videos",
    },
    {
      icon: "i-lucide-image",
      count: summary.images,
      singular: "image",
      plural: "images",
    },
    {
      icon: "i-lucide-audio-lines",
      count: summary.audio,
      singular: "audio",
      plural: "audio",
    },
  ]
    .filter((chip) => chip.count > 0)
    .map((chip) => ({
      icon: chip.icon,
      label: `${chip.count} ${chip.count === 1 ? chip.singular : chip.plural}`,
    }));
});

const readingLabel = computed(() =>
  listedCount.value > 0
    ? `Reading ${listedCount.value} files…`
    : "Reading folder…",
);

const pickerHeight = computed(() => {
  if (!showSelection.value) {
    return phone.value ? "44px" : "32px";
  }

  if (pickedChips.value.length > 0) {
    return phone.value ? "86px" : "72px";
  }

  return phone.value ? "48px" : "44px";
});

const nextReady = computed(() => hasFiles.value && !readingFolder.value);

const canSubmit = computed(() => nextReady.value);

function resetState(): void {
  folderRequest.value += 1;
  projectName.value = "";
  brief.value = "";
  files.value = [];
  folder.value = null;
  fileError.value = null;
  dragging.value = false;
  readingFolder.value = false;
  listedCount.value = 0;
  agentConnectionId.value = null;
}

function restoreDraft(): void {
  projectName.value = draft.name;
  brief.value = draft.brief;
  agentConnectionId.value = draft.agentConnectionId;
  folder.value = draft.folder;
  files.value = draft.folder?.sources.length ? [] : [...draft.files];
  fileError.value = null;
  dragging.value = false;
  readingFolder.value = false;
  listedCount.value = 0;
}

function acceptFolder(summary: FolderMediaSummary): void {
  readingFolder.value = false;
  listedCount.value = 0;

  if (folder.value) {
    fileError.value = folderLimitMessage;
    return;
  }

  fileError.value = null;

  if (summary.files.length === 0 && summary.sources.length === 0) {
    files.value = [];
    folder.value = null;
    fileError.value = "That folder has no video, image, or audio.";
    return;
  }

  if (summary.videos === 0) {
    files.value = [];
    folder.value = null;
    fileError.value = noVideoMessage;
    return;
  }

  files.value = summary.files;
  folder.value = summary;

  if (projectName.value === "") {
    projectName.value = summary.name;
  }

  if (summary.sources.length > 0 && summary.bytes === 0) {
    void hydrateFolderSize(summary);
  }
}

async function hydrateFolderSize(summary: FolderMediaSummary): Promise<void> {
  try {
    const read = await Promise.all(
      summary.sources.map((source) => source.read()),
    );

    if (folder.value !== summary) {
      return;
    }

    const bytes = read.reduce((total, file) => total + file.size, 0);
    folder.value = { ...summary, files: read, bytes };
    files.value = read;
  } catch {
    if (folder.value === summary) {
      fileError.value = "Could not read that folder.";
    }
  }
}

async function onUploadFolder(): Promise<void> {
  if (folder.value) {
    fileError.value = folderLimitMessage;
    return;
  }

  if (phone.value || !canUseDirectoryPicker()) {
    fileError.value = null;
    folderInputRef.value?.click();
    return;
  }

  const request = folderRequest.value + 1;
  folderRequest.value = request;
  fileError.value = null;

  try {
    const directory = await chooseDirectory();

    if (request !== folderRequest.value) {
      return;
    }

    listedCount.value = 0;
    const showTimer = window.setTimeout(() => {
      if (request === folderRequest.value) {
        readingFolder.value = true;
      }
    }, 200);

    try {
      const listed = await listMediaSources(directory, {
        limit: MAX_UPLOAD_FILES,
        isCancelled: () => request !== folderRequest.value,
        onCount: (count) => {
          if (request === folderRequest.value) {
            listedCount.value = count;
          }
        },
      });

      if (request !== folderRequest.value) {
        return;
      }

      if (listed.sources.length === 0) {
        readingFolder.value = false;
        fileError.value = "That folder has no video, image, or audio.";
        return;
      }

      acceptFolder(summaryFromSources(directory.name, listed.sources));

      if (listed.truncated) {
        fileError.value = `Only the first ${MAX_UPLOAD_FILES} files were added.`;
      }
    } finally {
      window.clearTimeout(showTimer);
    }
  } catch (error) {
    if (request !== folderRequest.value) {
      return;
    }

    readingFolder.value = false;

    if (error instanceof DOMException && error.name === "AbortError") {
      return;
    }

    fileError.value = "Could not read that folder.";
  }
}

/**
 * Upload file: one video, which replaces any earlier pick. Several files at once (a drop, or an
 * iOS folder pick that arrives as plain files) are treated like a folder: any media, one video at least.
 */
function addFiles(incoming: File[]): void {
  folder.value = null;

  if (incoming.length === 0) {
    return;
  }

  fileError.value = null;

  if (incoming.length > MAX_UPLOAD_FILES) {
    fileError.value = `You can add up to ${MAX_UPLOAD_FILES} files per upload.`;
    return;
  }

  const media = incoming.filter((file) => mediaKind(file) !== null);
  const accepted = media.filter((file) => isUploadSizeAllowed(file.size));

  if (accepted.length < media.length) {
    fileError.value = MAX_UPLOAD_BYTES_MESSAGE;
  }

  if (!accepted.some((file) => mediaKind(file) === "video")) {
    files.value = [];
    fileError.value = fileError.value ?? (incoming.length === 1 ? notVideoMessage : noVideoMessage);
    return;
  }

  if (accepted.length > 1) {
    const loose = !accepted.some((file) => file.webkitRelativePath.includes("/"));
    const video = accepted.find((file) => mediaKind(file) === "video")?.name ?? "";

    // Dropped loose files: name the reel after its video, not "Folder".
    if (loose && projectName.value === "" && video) {
      const dot = video.lastIndexOf(".");
      projectName.value = dot > 0 ? video.slice(0, dot) : video;
    }

    acceptFolder(summarizeFolder(loose && video ? projectName.value : folderNameFromFiles(accepted), accepted));
    return;
  }

  files.value = accepted;
  const name = accepted[0]?.name ?? "";
  const dot = name.lastIndexOf(".");

  if (projectName.value === "") {
    projectName.value = dot > 0 ? name.slice(0, dot) : name;
  }
}

function onFilesSelected(event: Event): void {
  const input = event.target as HTMLInputElement;
  addFiles(Array.from(input.files ?? []));
  input.value = "";
}

function onFolderInputChange(event: Event): void {
  const input = event.target as HTMLInputElement;
  const incoming = Array.from(input.files ?? []);
  input.value = "";

  if (incoming.length === 0) {
    return;
  }

  if (!incoming.some((file) => file.webkitRelativePath.includes("/"))) {
    addFiles(incoming);
    return;
  }

  acceptFolder(summarizeFolder(folderNameFromFiles(incoming), incoming));
}

function clearSelection(): void {
  folderRequest.value += 1;
  files.value = [];
  folder.value = null;
  fileError.value = null;
  readingFolder.value = false;
  listedCount.value = 0;
}

function onDragOver(event: DragEvent): void {
  if (!newProjectOpen.value) {
    return;
  }

  event.preventDefault();
  dragging.value = true;
}

async function onDrop(event: DragEvent): Promise<void> {
  if (!newProjectOpen.value) {
    return;
  }

  event.preventDefault();
  dragging.value = false;

  const transfer = event.dataTransfer;

  if (!transfer) {
    return;
  }

  const directoryCount = dataTransferDirectoryCount(transfer);

  if (directoryCount > 1 || (directoryCount === 1 && folder.value)) {
    readingFolder.value = false;
    fileError.value = folderLimitMessage;
    return;
  }

  const summary = await folderFromDataTransfer(transfer);

  if (summary) {
    acceptFolder(summary);
    return;
  }

  addFiles(Array.from(transfer.files));
}

function selectionLabel(selected: File[]): string {
  if (selected.length === 1) {
    return selected[0]?.name ?? "1 file";
  }

  return `${selected.length} files`;
}

function cancelNewProject(): void {
  keepingDraft.value = false;

  if (draft.visible && !draft.uploadStarted && draft.uploadError === null) {
    draft.clear();
  }

  newProjectOpen.value = false;
}

function goNext(): void {
  if (!canSubmit.value) {
    return;
  }

  keepingDraft.value = true;
  draft.present({
    name: projectName.value,
    brief: brief.value,
    agentConnectionId: agentConnectionId.value,
    files: files.value,
    sources: files.value.length > 0 ? [] : (folder.value?.sources ?? []),
    folder: folder.value,
  });
  newProjectOpen.value = false;
}

function onWindowKeydown(event: KeyboardEvent): void {
  if (!newProjectOpen.value) {
    return;
  }

  if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
    event.preventDefault();
    void goNext();
  }
}

watch(newProjectOpen, (open) => {
  if (open) {
    keepingDraft.value = false;

    if (draft.visible) {
      restoreDraft();
    } else {
      resetState();
    }

    // Picked from the phone's create overlay before the sheet opened.
    const pick = takePendingPick();

    if (pick?.kind === "folder" && pick.files.length > 0) {
      acceptFolder(summarizeFolder(folderNameFromFiles(pick.files), pick.files));
    } else if (pick) {
      addFiles(pick.files);
    }

    window.addEventListener("keydown", onWindowKeydown);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("drop", onDrop);
    return;
  }

  window.removeEventListener("keydown", onWindowKeydown);
  window.removeEventListener("dragover", onDragOver);
  window.removeEventListener("drop", onDrop);

  if (keepingDraft.value) {
    keepingDraft.value = false;
    return;
  }

  if (draft.visible && !draft.uploadStarted && draft.uploadError === null) {
    draft.clear();
  }

  if (!draft.visible) {
    resetState();
  }
});

watch(
  () => draft.resumeModal,
  (shouldResume) => {
    if (!shouldResume) {
      return;
    }

    newProjectOpen.value = true;
    draft.consumeResume();
  },
);

onUnmounted(() => {
  window.removeEventListener("keydown", onWindowKeydown);
  window.removeEventListener("dragover", onDragOver);
  window.removeEventListener("drop", onDrop);
});

const drawerUi = {
  overlay: "z-[90] bg-black/60",
  content:
    "z-[100] max-h-[94dvh] rounded-t-[24px]! bg-well! ring-0! shadow-[0_-1px_0_var(--av-line)]!",
  handle: "mt-2! h-[5px]! w-9! bg-fg-6!",
  container: "gap-2.5 overflow-y-auto px-4 pt-2 pb-[max(16px,env(safe-area-inset-bottom))]",
  header: "min-h-0! gap-2! p-0! pt-0.5 pb-1!",
  wrapper: "flex min-w-0 flex-1 items-center gap-2",
  title: "flex min-w-0 flex-1 items-center gap-2 text-[17px]! font-semibold! text-fg!",
  actions: "gap-0!",
  body: "flex flex-col gap-2.5 overflow-visible! p-0!",
  footer: "mt-0! flex-col! items-stretch gap-2 p-0! pt-1!",
};

const shell = computed(() =>
  phone.value
    ? { is: UDrawer, props: { ui: drawerUi, handle: true } }
    : { is: UModal, props: { portal: false, ui: modalUi.value, content: { onFocusOutside: (event: Event) => event.preventDefault() } } },
);

const modalUi = computed(() => ({
  overlay: "z-[90] bg-black/55!",
  content:
    "z-[100] w-[min(520px,calc(100vw-2rem))]! max-w-none! divide-y-0 gap-2.5 overflow-hidden rounded-[16px]! bg-menu! p-3.5 shadow-[inset_0_0_0_1px_var(--av-menu-ring)]! ring-0!",
  header: "min-h-0! gap-2! border-0! p-0! pl-0.5! sm:px-0!",
  wrapper: "flex min-w-0 flex-1 items-center gap-2",
  title:
    "flex min-w-0 flex-1 items-center gap-2 text-[15px]! font-semibold! text-fg!",
  close: "static!",
  body: "flex flex-col gap-2.5 overflow-visible! p-0! sm:p-0!",
  footer: "justify-start! gap-2! border-0! p-0! pt-0.5! sm:px-0!",
}));
</script>

<template>
  <component :is="shell.is" v-model:open="newProjectOpen" v-bind="shell.props">
    <template #title>
      <UIcon
        name="i-lucide-folder-plus"
        class="shrink-0 text-fg"
        :class="phone ? 'size-[18px]' : 'size-4'"
      />
      New reel
    </template>
    <template #close>
      <UButton
        type="button"
        icon="i-lucide-x"
        color="neutral"
        variant="ghost"
        class="np-close size-7 justify-center p-0"
        :class="{ 'np-lg': phone }"
        :ui="{ leadingIcon: 'size-[15px]' }"
        aria-label="Close"
        @click="cancelNewProject"
      />
    </template>

    <template #body>
      <input
        ref="fileInputRef"
        type="file"
        class="hidden"
        accept="video/*"
        @change="onFilesSelected"
      />
      <input
        ref="folderInputRef"
        type="file"
        class="hidden"
        multiple
        webkitdirectory
        @change="onFolderInputChange"
      />

      <div
        class="project-picker relative"
        :class="dragging ? 'np-dragging' : ''"
        :style="{ height: pickerHeight }"
      >
        <div
          class="project-picker-layer absolute inset-x-0 top-0 flex items-center gap-1.5"
          :class="
            showSelection ? 'pointer-events-none opacity-0' : 'opacity-100'
          "
          :inert="showSelection"
        >
          <UButton
            type="button"
            label="Upload file"
            icon="i-lucide-file"
            color="neutral"
            variant="ghost"
            size="xs"
            class="np-upload h-8 px-2.5"
            :class="{ 'np-lg': phone }"
            :ui="{ leadingIcon: phone ? 'size-4' : 'size-[13px]' }"
            @click="fileInputRef?.click()"
          />
          <UButton
            type="button"
            label="Upload folder"
            icon="i-lucide-folder"
            color="neutral"
            variant="ghost"
            size="xs"
            class="np-upload h-8 px-2.5"
            :class="{ 'np-lg': phone }"
            :ui="{ leadingIcon: phone ? 'size-4' : 'size-[13px]' }"
            @click="onUploadFolder"
          />
          <span v-if="!phone" class="pl-1 text-[12px] text-fg-4">or drop anywhere</span>
        </div>

        <div
          class="project-picker-layer np-card absolute inset-x-0 top-0 flex flex-col gap-1.5 overflow-hidden"
          :class="[
            showSelection ? 'opacity-100' : 'pointer-events-none opacity-0',
            phone ? (pickedChips.length > 0 ? 'np-lg np-lg-chips' : 'np-lg') : '',
          ]"
          :inert="!showSelection"
        >
          <div class="flex items-center" :class="phone ? 'h-10 gap-2.5' : 'gap-2'">
            <UIcon
              :name="selectionIcon"
              class="shrink-0 text-fg-3"
              :class="phone ? 'size-[17px]' : 'size-[15px]'"
            />
            <div
              class="min-w-0 flex-1 truncate leading-none text-fg"
              :class="phone ? 'text-[15px]' : 'text-[13px]'"
            >
              <template v-if="readingFolder">
                {{ readingLabel }}
              </template>
              <template v-else-if="folder">
                {{ folder.name }}<span class="text-fg-4">/</span>
              </template>
              <template v-else-if="files.length === 1">
                {{ files[0]?.name }}
              </template>
              <template v-else>
                {{ selectionLabel(files) }}
              </template>
            </div>
            <span
              v-if="sheetMeta"
              class="shrink-0 text-[12px] text-fg-4"
              >{{ sheetMeta }}</span
            >
            <UButton
              type="button"
              icon="i-lucide-x"
              color="neutral"
              variant="ghost"
              size="xs"
              class="np-remove justify-center p-0"
              :class="phone ? 'size-10' : 'size-[26px]'"
              :ui="{ leadingIcon: phone ? 'size-4' : 'size-3.5' }"
              aria-label="Remove"
              @click="clearSelection"
            />
          </div>
          <div v-if="pickedChips.length > 0" class="flex flex-wrap gap-1.5">
            <span v-for="chip in pickedChips" :key="chip.label" class="np-chip" :class="{ 'np-lg': phone }">
              <UIcon :name="chip.icon" :class="phone ? 'size-[13px] text-fg-3' : 'size-3'" />
              {{ chip.label }}
            </span>
          </div>
        </div>
      </div>

      <p v-if="fileError || draft.uploadError" class="text-[12px] text-red-400">
        {{ fileError || draft.uploadError }}
      </p>

      <input
        v-model="projectName"
        type="text"
        class="np-field px-3"
        :class="phone ? 'np-lg h-12' : 'h-[38px]'"
        placeholder="Reel name"
        aria-label="Reel name"
      />
      <textarea
        v-model="brief"
        class="np-field resize-none px-3"
        :class="phone ? 'np-lg h-[110px] py-3' : 'h-24 py-2.5'"
        placeholder="Brief for the agent (optional)"
        aria-label="Brief for the agent"
      />
    </template>

    <template #footer>
      <div class="flex w-full items-center gap-2" :class="phone ? 'flex-col items-stretch' : ''">
        <UDropdownMenu
          :items="agentItems"
          :content="{ align: 'start', side: 'top' }"
          :ui="{
            ...menuUi,
            content: `${menuUi.content} z-[110] max-h-[40dvh] min-w-56 overflow-y-auto`,
            itemLeadingAvatar: 'rounded-none! bg-transparent!',
            itemLabelExternalIcon: 'text-fg-4',
          }"
        >
          <UButton
            type="button"
            color="neutral"
            variant="ghost"
            size="xs"
            class="np-agent"
            :class="phone ? 'np-lg h-12! w-full justify-start gap-2.5 px-3.5!' : 'h-9! gap-2 px-3!'"
          >
            <img
              v-if="agentMark"
              :src="agentMark.src"
              alt=""
              class="size-4 shrink-0 object-contain"
              :class="agentMark.invert ? 'dark:invert' : ''"
            />
            <UIcon v-else-if="phone" name="i-lucide-bot" class="size-4 shrink-0 text-fg-4" />
            <span :class="phone ? 'flex-1 text-start' : ''">{{ agentLabel }}</span>
            <UIcon name="i-lucide-chevron-down" class="size-3 text-fg-4" :class="phone ? 'size-4' : ''" />
          </UButton>
        </UDropdownMenu>

        <div v-if="!phone" class="flex-1" />

        <div class="flex items-center gap-2">
          <UButton
            type="button"
            color="neutral"
            variant="ghost"
            size="xs"
            class="np-cancel"
            :class="phone ? 'np-lg h-12! justify-center px-5!' : 'h-9! gap-2.5 ps-3.5! pe-2!'"
            @click="cancelNewProject"
          >
            Cancel
            <span v-if="!phone" class="np-kbd">ESC</span>
          </UButton>
          <UButton
            type="button"
            color="neutral"
            variant="ghost"
            size="xs"
            class="np-next"
            :class="[nextReady ? 'np-next-on' : 'np-next-off', phone ? 'np-lg h-12! flex-1 justify-center gap-2 px-[18px]!' : 'h-9! gap-2.5 ps-4! pe-2!']"
            :disabled="!canSubmit"
            @click="goNext"
          >
            <UIcon v-if="phone" name="i-lucide-arrow-up" class="size-4" />
            Upload
            <span v-if="!phone" class="flex items-center gap-1">
              <span class="np-kbd" :class="nextReady ? 'np-kbd-on' : ''">⌘</span>
              <span class="np-kbd" :class="nextReady ? 'np-kbd-on' : ''">↵</span>
            </span>
          </UButton>
        </div>
      </div>
    </template>
  </component>
</template>

<style scoped>
.project-picker {
  transition: height 480ms cubic-bezier(0.22, 1, 0.36, 1);
}

.project-picker-layer {
  transition: opacity 420ms cubic-bezier(0.22, 1, 0.36, 1);
}

.np-card {
  border-radius: 10px;
  background: var(--av-subtle);
  padding: 8px 6px 10px 12px;
}

.np-chip {
  display: flex;
  height: 22px;
  align-items: center;
  gap: 5px;
  border-radius: 6px;
  background: var(--av-line);
  padding: 0 7px;
  font-size: 12px;
  color: var(--av-fg-2);
}

.np-field {
  width: 100%;
  border-radius: 10px;
  background: var(--av-subtle);
  box-shadow: inset 0 0 0 1px transparent;
  font-size: 14px;
  color: var(--av-fg);
  outline: none;
}

.np-field:focus {
  box-shadow: inset 0 0 0 1px #0011ff;
}

.np-field::placeholder {
  color: var(--av-fg-4);
}

.np-close,
.np-upload,
.np-remove,
.np-agent,
.np-cancel,
.np-next {
  transition:
    background-color 180ms cubic-bezier(0.22, 1, 0.36, 1),
    color 180ms cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 180ms cubic-bezier(0.22, 1, 0.36, 1);
}

.np-close:hover,
.np-remove:hover,
.np-agent:hover,
.np-cancel:hover,
.np-next:hover:not(:disabled) {
  box-shadow: inset 0 0 10rem color-mix(in srgb, var(--av-fg) 6%, transparent) !important;
}

.np-close {
  border-radius: 8px !important;
  background: var(--av-raised) !important;
  color: var(--av-fg-2) !important;
}

.np-close:hover {
  background: var(--av-subtle) !important;
}

.np-upload {
  border-radius: 8px !important;
  background: transparent !important;
  box-shadow: inset 0 0 0 1px var(--av-line) !important;
  color: var(--av-fg-2) !important;
  font-size: 12px !important;
  font-weight: 500 !important;
  gap: 6px !important;
}

.np-upload:hover {
  background: transparent !important;
  color: var(--av-fg-2) !important;
  box-shadow:
    inset 0 0 0 1px var(--av-line),
    inset 0 0 10rem color-mix(in srgb, var(--av-fg) 6%, transparent) !important;
}

.np-remove {
  border-radius: 7px !important;
  background: transparent !important;
  color: var(--av-fg-3) !important;
}

.np-remove:hover {
  background: transparent !important;
}

.np-agent {
  border-radius: 8px !important;
  background: var(--av-subtle) !important;
  color: var(--av-fg-2) !important;
  font-size: 13px !important;
  font-weight: 500 !important;
}

.np-agent:hover {
  background: var(--av-subtle) !important;
}

.np-cancel {
  border-radius: 8px !important;
  background: var(--av-subtle) !important;
  color: var(--av-fg) !important;
  font-size: 13px !important;
  font-weight: 500 !important;
}

.np-cancel:hover {
  background: var(--av-hairline) !important;
}

.np-next {
  border-radius: 8px !important;
  font-size: 13px !important;
  font-weight: 600 !important;
  opacity: 1 !important;
}

.np-next-off,
.np-next-off:hover,
.np-next-off:disabled {
  background: var(--av-subtle) !important;
  color: var(--av-fg-4) !important;
  opacity: 1 !important;
}

.np-next-on,
.np-next-on:hover,
.np-next-on:disabled {
  background: #0011ff !important;
  color: #ffffff !important;
  opacity: 1 !important;
}

.np-kbd {
  display: flex;
  min-width: 22px;
  height: 22px;
  align-items: center;
  justify-content: center;
  border-radius: 5px;
  background: color-mix(in srgb, var(--av-fg) 8%, transparent);
  padding: 0 5px;
  font-size: 12px;
  font-weight: 500;
  color: var(--av-fg-3);
  transition:
    background-color 420ms cubic-bezier(0.22, 1, 0.36, 1),
    color 420ms cubic-bezier(0.22, 1, 0.36, 1);
}

.np-kbd-on {
  background: rgba(255, 255, 255, 0.18);
  color: #ffffff;
}

.np-dragging {
  border-radius: 10px;
  box-shadow: inset 0 0 0 1px var(--av-fg-6);
}

/* Phone sheet (07 · 07b): 44–48px controls, 16px text so iOS doesn't zoom into the fields. */
.np-lg.np-field {
  font-size: 16px;
  line-height: 1.4;
}

.np-lg.np-card {
  padding: 4px 4px 4px 12px;
}

.np-lg.np-card.np-lg-chips {
  padding-bottom: 10px;
}

.np-lg.np-chip {
  height: 26px;
  padding: 0 8px;
  font-weight: 500;
}

.np-close.np-lg {
  width: 36px !important;
  height: 36px !important;
  background: transparent !important;
}

.np-upload.np-lg {
  height: 44px !important;
  padding: 0 14px !important;
  border-radius: 10px !important;
  box-shadow: inset 0 0 0 1px var(--av-line-2) !important;
  color: var(--av-fg) !important;
  font-size: 14px !important;
  gap: 8px !important;
}

.np-agent.np-lg,
.np-cancel.np-lg,
.np-next.np-lg {
  border-radius: 10px !important;
  font-size: 14px !important;
}

@media (prefers-reduced-motion: reduce) {
  .project-picker,
  .project-picker-layer,
  .np-close,
  .np-upload,
  .np-remove,
  .np-agent,
  .np-cancel,
  .np-next,
  .np-kbd {
    transition: none;
  }
}
</style>
