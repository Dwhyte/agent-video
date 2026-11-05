<script setup lang="ts">
import {
  MAX_UPLOAD_BYTES_MESSAGE,
  MAX_UPLOAD_FILES,
  isUploadSizeAllowed,
} from "#shared/uploadLimits";
import { workspaceConnections } from "#shared/workspacePaths";
import { useQueryCache } from "@pinia/colada";
import claudeLogo from "~/assets/images/agents/claude.svg?url";
import grokLogo from "~/assets/images/agents/grok.svg?url";
import codexLogo from "~/assets/images/agents/openai.svg?url";
import { useMe } from "~/features/auth/queries";
import { useConnections } from "~/features/connections/queries";
import { STUDIO_KEYS } from "~/features/studio/queries";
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
import { uploadStudioFiles } from "~/lib/studioRawUpload";
import { toUserMessage } from "~/lib/toUserMessage";

const folderLimitMessage = "You can add up to 1 folder per upload.";

const { newProjectOpen } = useAppChrome();
const { $trpc } = useNuxtApp();
const toast = useToast();
const queryCache = useQueryCache();
const connections = useConnections();
const me = useMe();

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
const submitting = ref(false);
const agentConnectionId = ref<string | null>(null);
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
    return "";
  }

  const bytes = files.value.reduce((total, file) => total + file.size, 0);

  return formatFileSize(bytes);
});

const singleFile = computed(
  () => !folder.value && !readingFolder.value && files.value.length === 1,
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
    return "32px";
  }

  if (pickedChips.value.length > 0) {
    return "72px";
  }

  return "44px";
});

const nextReady = computed(
  () =>
    hasFiles.value && projectName.value.trim() !== "" && !readingFolder.value,
);

const canSubmit = computed(() => nextReady.value && !submitting.value);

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
  submitting.value = false;
  agentConnectionId.value = null;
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

  if (!canUseDirectoryPicker()) {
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

function addFiles(incoming: File[]): void {
  folder.value = null;

  if (incoming.length === 0) {
    return;
  }

  fileError.value = null;

  const remaining = MAX_UPLOAD_FILES - files.value.length;

  if (remaining <= 0) {
    fileError.value = `You can add up to ${MAX_UPLOAD_FILES} files per upload.`;
    return;
  }

  const accepted: File[] = [];

  for (const file of incoming.slice(0, remaining)) {
    if (!isUploadSizeAllowed(file.size)) {
      fileError.value = MAX_UPLOAD_BYTES_MESSAGE;
      continue;
    }

    if (mediaKind(file) === null) {
      continue;
    }

    accepted.push(file);
  }

  if (incoming.length > remaining) {
    fileError.value = `Only ${remaining} more file(s) can be added (max ${MAX_UPLOAD_FILES}).`;
  }

  if (accepted.length === 0) {
    if (!fileError.value) {
      fileError.value = "That selection has no video, image, or audio.";
    }
    return;
  }

  files.value = [...files.value, ...accepted];

  if (projectName.value === "" && files.value.length === 1) {
    const name = files.value[0]?.name ?? "";
    const dot = name.lastIndexOf(".");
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

async function resolveSelectedFiles(): Promise<File[]> {
  if (
    folder.value &&
    folder.value.sources.length > 0 &&
    folder.value.files.length === 0
  ) {
    return Promise.all(folder.value.sources.map((source) => source.read()));
  }

  if (folder.value && folder.value.files.length > 0) {
    return folder.value.files;
  }

  return files.value;
}

async function goNext(): Promise<void> {
  if (!canSubmit.value) {
    return;
  }

  submitting.value = true;
  fileError.value = null;

  try {
    const selected = await resolveSelectedFiles();
    const oversized = selected.find((file) => !isUploadSizeAllowed(file.size));

    if (oversized) {
      fileError.value = MAX_UPLOAD_BYTES_MESSAGE;
      return;
    }

    const media = selected.filter((file) => mediaKind(file) !== null);

    if (media.length === 0) {
      fileError.value = "That folder has no video, image, or audio.";
      return;
    }

    const name = projectName.value.trim();
    const note = brief.value.trim();
    const connectionId = agentConnectionId.value;
    const created = await $trpc.studio.createLibraryReel.mutate({
      name,
      brief: note === "" ? null : note,
      filename: media[0]?.name ?? name,
      agentConnectionId: connectionId,
    });

    const uploadFiles = media.map((file) => ({
      id: crypto.randomUUID(),
      file,
    }));

    resetState();
    newProjectOpen.value = false;
    void queryCache.invalidateQueries({ key: STUDIO_KEYS.projects() });
    toast.add({
      title: `Uploading ${name}`,
      description:
        uploadFiles.length === 1 ? "1 file" : `${uploadFiles.length} files`,
    });

    void uploadStudioFiles({
      trpc: $trpc,
      target: {
        projectSlug: created.projectSlug,
        reelSlug: created.reelSlug,
      },
      files: uploadFiles,
    })
      .then(() => {
        void queryCache.invalidateQueries({ key: STUDIO_KEYS.projects() });
        toast.add({ title: `${name} is ready`, color: "success" });
      })
      .catch((error: unknown) => {
        toast.add({
          title: toUserMessage(error, "Upload failed."),
          color: "error",
        });
      });
  } catch (error) {
    fileError.value = toUserMessage(error, "Could not create the project.");
  } finally {
    submitting.value = false;
  }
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
    window.addEventListener("keydown", onWindowKeydown);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("drop", onDrop);
    return;
  }

  window.removeEventListener("keydown", onWindowKeydown);
  window.removeEventListener("dragover", onDragOver);
  window.removeEventListener("drop", onDrop);
  resetState();
});

onUnmounted(() => {
  window.removeEventListener("keydown", onWindowKeydown);
  window.removeEventListener("dragover", onDragOver);
  window.removeEventListener("drop", onDrop);
});

const modalUi = computed(() => ({
  overlay: "bg-black/55!",
  content:
    "w-[min(520px,calc(100vw-2rem))]! max-w-none! divide-y-0 gap-2.5 overflow-hidden rounded-[16px]! bg-[#141414]! p-3.5 shadow-[inset_0_0_0_1px_#2a2a2a,0_30px_80px_rgba(0,0,0,0.6)]! ring-0!",
  header: "min-h-0! gap-2! border-0! p-0! pl-0.5! sm:px-0!",
  wrapper: "flex min-w-0 flex-1 items-center gap-2",
  title:
    "flex min-w-0 flex-1 items-center gap-2 text-[15px]! font-semibold! text-[#fafafa]!",
  close: "static!",
  body: "flex flex-col gap-2.5 overflow-visible! p-0! sm:p-0!",
  footer: "justify-start! gap-2! border-0! p-0! pt-0.5! sm:px-0!",
}));
</script>

<template>
  <UModal v-model:open="newProjectOpen" :portal="false" :ui="modalUi">
    <template #title>
      <UIcon
        name="i-lucide-folder-plus"
        class="size-4 shrink-0 text-[#fafafa]"
      />
      New project
    </template>
    <template #close>
      <UButton
        type="button"
        icon="i-lucide-x"
        color="neutral"
        variant="ghost"
        class="np-close size-7 justify-center p-0"
        :ui="{ leadingIcon: 'size-[15px]' }"
        aria-label="Close"
        @click="newProjectOpen = false"
      />
    </template>

    <template #body>
      <input
        ref="fileInputRef"
        type="file"
        class="hidden"
        multiple
        accept="video/*,image/*,audio/*"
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
            label="Upload files"
            icon="i-lucide-file"
            color="neutral"
            variant="ghost"
            size="xs"
            class="np-upload h-8 px-2.5"
            :ui="{ leadingIcon: 'size-[13px]' }"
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
            :ui="{ leadingIcon: 'size-[13px]' }"
            @click="onUploadFolder"
          />
          <span class="pl-1 text-[12px] text-[#737373]">or drop anywhere</span>
        </div>

        <div
          class="project-picker-layer np-card absolute inset-x-0 top-0 flex flex-col gap-1.5 overflow-hidden"
          :class="
            showSelection ? 'opacity-100' : 'pointer-events-none opacity-0'
          "
          :inert="!showSelection"
        >
          <div class="flex items-center gap-2">
            <UIcon
              :name="selectionIcon"
              class="size-[15px] shrink-0 text-[#a3a3a3]"
            />
            <div
              class="min-w-0 flex-1 truncate text-[13px] leading-none text-[#fafafa]"
            >
              <template v-if="readingFolder">
                {{ readingLabel }}
              </template>
              <template v-else-if="folder">
                {{ folder.name }}<span class="text-[#737373]">/</span>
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
              class="shrink-0 text-[12px] text-[#737373]"
              >{{ sheetMeta }}</span
            >
            <UButton
              type="button"
              icon="i-lucide-x"
              color="neutral"
              variant="ghost"
              size="xs"
              class="np-remove size-[26px] justify-center p-0"
              :ui="{ leadingIcon: 'size-3.5' }"
              aria-label="Remove"
              @click="clearSelection"
            />
          </div>
          <div v-if="pickedChips.length > 0" class="flex flex-wrap gap-1.5">
            <span v-for="chip in pickedChips" :key="chip.label" class="np-chip">
              <UIcon :name="chip.icon" class="size-3" />
              {{ chip.label }}
            </span>
          </div>
        </div>
      </div>

      <p v-if="fileError" class="text-[12px] text-red-400">
        {{ fileError }}
      </p>

      <input
        v-model="projectName"
        type="text"
        class="np-field h-[38px] px-3"
        placeholder="Project name"
        aria-label="Project name"
      />
      <textarea
        v-model="brief"
        class="np-field h-24 resize-none px-3 py-2.5"
        placeholder="Brief for the agent (optional)"
        aria-label="Brief for the agent"
      />
    </template>

    <template #footer>
      <UDropdownMenu
        :items="agentItems"
        :content="{ align: 'start', side: 'top' }"
        :ui="{
          content:
            'dark z-[110] max-h-[40dvh] min-w-56 overflow-y-auto bg-[#141414]! text-[#fafafa]! ring-[#2e2e2e]!',
          item: 'text-[#fafafa]',
          itemLeadingIcon: 'text-[#a3a3a3]',
          itemLeadingAvatar: 'rounded-none! bg-transparent!',
          itemLabelExternalIcon: 'text-[#737373]',
        }"
      >
        <UButton
          type="button"
          color="neutral"
          variant="ghost"
          size="xs"
          class="np-agent h-9! gap-2 px-3!"
        >
          <img
            v-if="agentMark"
            :src="agentMark.src"
            alt=""
            class="size-4 shrink-0 object-contain"
            :class="agentMark.invert ? 'invert' : ''"
          />
          {{ agentLabel }}
          <UIcon name="i-lucide-chevron-down" class="size-3 text-[#737373]" />
        </UButton>
      </UDropdownMenu>

      <div class="flex-1" />

      <UButton
        type="button"
        color="neutral"
        variant="ghost"
        size="xs"
        class="np-cancel h-9! gap-2.5 ps-3.5! pe-2!"
        @click="newProjectOpen = false"
      >
        Cancel
        <span class="np-kbd">ESC</span>
      </UButton>
      <UButton
        type="button"
        color="neutral"
        variant="ghost"
        size="xs"
        class="np-next h-9! gap-2.5 ps-4! pe-2!"
        :class="nextReady ? 'np-next-on' : 'np-next-off'"
        :disabled="!canSubmit"
        :loading="submitting"
        @click="goNext"
      >
        Next
        <span class="flex items-center gap-1">
          <span class="np-kbd" :class="nextReady ? 'np-kbd-on' : ''">⌘</span>
          <span class="np-kbd" :class="nextReady ? 'np-kbd-on' : ''">↵</span>
        </span>
      </UButton>
    </template>
  </UModal>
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
  background: #1a1a1a;
  padding: 8px 6px 10px 12px;
}

.np-chip {
  display: flex;
  height: 22px;
  align-items: center;
  gap: 5px;
  border-radius: 6px;
  background: #262626;
  padding: 0 7px;
  font-size: 12px;
  color: #d4d4d4;
}

.np-field {
  width: 100%;
  border-radius: 10px;
  background: #1a1a1a;
  box-shadow: inset 0 0 0 1px #333333;
  font-size: 13px;
  color: #fafafa;
  outline: none;
}

.np-field:focus {
  box-shadow: inset 0 0 0 1px #0011ff;
}

.np-field::placeholder {
  color: #737373;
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
  box-shadow: inset 0 0 10rem rgba(238, 238, 238, 0.1) !important;
}

.np-close {
  border-radius: 8px !important;
  background: #1f1f1f !important;
  color: #d4d4d4 !important;
}

.np-close:hover {
  background: #1f1f1f !important;
}

.np-upload {
  border-radius: 8px !important;
  background: transparent !important;
  box-shadow: inset 0 0 0 1px #262626 !important;
  color: #d4d4d4 !important;
  font-size: 12px !important;
  font-weight: 500 !important;
  gap: 6px !important;
}

.np-upload:hover {
  background: transparent !important;
  color: #d4d4d4 !important;
  box-shadow:
    inset 0 0 0 1px #262626,
    inset 0 0 10rem rgba(238, 238, 238, 0.1) !important;
}

.np-remove {
  border-radius: 7px !important;
  background: transparent !important;
  color: #a3a3a3 !important;
}

.np-remove:hover {
  background: transparent !important;
}

.np-agent {
  border-radius: 8px !important;
  background: #1a1a1a !important;
  color: #d4d4d4 !important;
  font-size: 13px !important;
  font-weight: 500 !important;
}

.np-agent:hover {
  background: #1a1a1a !important;
}

.np-cancel {
  border-radius: 8px !important;
  background: #1f1f1f !important;
  color: #fafafa !important;
  font-size: 13px !important;
  font-weight: 500 !important;
}

.np-cancel:hover {
  background: #1f1f1f !important;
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
  background: #262626 !important;
  color: #737373 !important;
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
  background: #333333;
  padding: 0 5px;
  font-size: 12px;
  font-weight: 500;
  color: #a3a3a3;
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
  box-shadow: inset 0 0 0 1px #404040;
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
