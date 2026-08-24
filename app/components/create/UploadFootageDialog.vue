<script setup lang="ts">
import AppPaperDialog from "~/components/adaptive/AppPaperDialog.vue";
import { useCreateSheet } from "~/composables/useCreateSheet";
import { useReelsRefresh } from "~/composables/useReelsRefresh";
import { useReelUpload } from "~/composables/useReelUpload";
import { NEW_PROJECT_OPTION_VALUE } from "~/constants/projects";
import {
  createPendingReelFile,
  formatSourceMeta,
  isAllowedReelSource,
  MAX_REEL_SOURCES,
  type PendingReelFile,
  REEL_UPLOAD_ACCEPT,
  revokePendingReelFiles,
  summarizePendingFiles,
} from "~/lib/reelUpload";

type ProjectOption = {
  id: string;
  name: string;
  isSystem: boolean;
};

const ADD_VIDEO_SUBTITLE =
  "Many files in, one reel out. Pick every take you might use — unused ones stay in the bin.";

const { $trpc } = useNuxtApp();
const router = useRouter();
const {
  uploadOpen,
  closeCreateUpload,
  destinationProjectId,
  setDestinationProjectId,
} = useCreateSheet();
const { notifyReelsChanged } = useReelsRefresh();
const {
  isBusy,
  isFinalizing,
  canCancelUpload,
  displayProgress,
  uploadError,
  fileInput,
  openUploadPicker,
  uploadSelectedFiles,
  cancelUpload,
} = useReelUpload();

const projects = ref<ProjectOption[]>([]);
const isLoadingProjects = ref(false);
const selectedProjectId = ref<string | null>(null);
const pickerMode = ref<"existing" | "new">("existing");
const inlineProjectName = ref("");
const inlineProjectError = ref<string | null>(null);
const prompt = ref("");
const reelName = ref("");
const runSignatureNow = ref(true);
const pendingFiles = ref<PendingReelFile[]>([]);
const fileLimitError = ref<string | null>(null);
const isDragOver = ref(false);

const projectSelectItems = computed(() => {
  const items = projects.value.map((project) => ({
    title: project.name,
    value: project.id,
  }));

  items.push({
    title: "New project…",
    value: NEW_PROJECT_OPTION_VALUE,
  });

  return items;
});

const selectedProjectValue = computed(() =>
  pickerMode.value === "new"
    ? NEW_PROJECT_OPTION_VALUE
    : selectedProjectId.value,
);

const isApplePlatform = computed(
  () =>
    typeof navigator !== "undefined" &&
    /Mac|iPhone|iPad|iPod/i.test(navigator.platform),
);

const submitShortcutLabel = computed(() =>
  isApplePlatform.value ? "⌘↵" : "Ctrl↵",
);

const hasPendingFiles = computed(() => pendingFiles.value.length > 0);

const uploadButtonLabel = computed(() =>
  runSignatureNow.value ? "Upload and run" : "Upload",
);

const canUpload = computed(
  () =>
    pendingFiles.value.length > 0 &&
    !isBusy.value &&
    (pickerMode.value === "existing"
      ? selectedProjectId.value !== null
      : inlineProjectName.value.trim() !== ""),
);

watch(uploadOpen, (open) => {
  if (open) {
    void loadProjects();
    resetDialogState();
    window.addEventListener("keydown", handleWindowKeydown);
    return;
  }

  window.removeEventListener("keydown", handleWindowKeydown);
  revokePendingReelFiles(pendingFiles.value);
  pendingFiles.value = [];
});

onUnmounted(() => {
  window.removeEventListener("keydown", handleWindowKeydown);
  revokePendingReelFiles(pendingFiles.value);
});

function resetDialogState(): void {
  revokePendingReelFiles(pendingFiles.value);
  pendingFiles.value = [];
  pickerMode.value = "existing";
  inlineProjectName.value = "";
  inlineProjectError.value = null;
  fileLimitError.value = null;
  prompt.value = "";
  reelName.value = "";
  runSignatureNow.value = true;
  isDragOver.value = false;
}

function handleWindowKeydown(event: KeyboardEvent): void {
  if (!uploadOpen.value || isBusy.value) {
    return;
  }

  if (!(event.metaKey || event.ctrlKey) || event.key !== "Enter") {
    return;
  }

  event.preventDefault();
  void handleUpload();
}

function handleProjectPick(value: string | null): void {
  if (value === NEW_PROJECT_OPTION_VALUE) {
    pickerMode.value = "new";
    selectedProjectId.value = null;
    return;
  }

  pickerMode.value = "existing";
  selectedProjectId.value = value;
  inlineProjectName.value = "";
  inlineProjectError.value = null;

  if (value) {
    setDestinationProjectId(value);
  }
}

async function loadProjects(): Promise<void> {
  isLoadingProjects.value = true;

  try {
    projects.value = await $trpc.projects.list.query();

    const preferred =
      destinationProjectId.value ??
      projects.value.find((project) => project.isSystem)?.id ??
      projects.value[0]?.id ??
      null;

    selectedProjectId.value = preferred;
  } finally {
    isLoadingProjects.value = false;
  }
}

async function resolveProjectId(): Promise<string> {
  if (pickerMode.value === "new") {
    const created = await $trpc.projects.create.mutate({
      name: inlineProjectName.value.trim(),
    });
    projects.value = [
      created,
      ...projects.value.filter((p) => p.id !== created.id),
    ];
    selectedProjectId.value = created.id;
    pickerMode.value = "existing";
    setDestinationProjectId(created.id);
    inlineProjectName.value = "";
    return created.id;
  }

  if (!selectedProjectId.value) {
    throw new Error("Choose a project.");
  }

  return selectedProjectId.value;
}

function handleChooseFile(): void {
  openUploadPicker();
}

async function addFilesFromList(
  fileList: FileList | File[] | null,
): Promise<void> {
  if (!fileList || fileList.length === 0) {
    return;
  }

  fileLimitError.value = null;
  inlineProjectError.value = null;

  const incoming = Array.from(fileList).filter(isAllowedReelSource);
  const rejectedCount = Array.from(fileList).length - incoming.length;

  if (incoming.length === 0) {
    fileLimitError.value = "Use MOV, MP4, JPG, or PNG files.";
    return;
  }

  const remaining = MAX_REEL_SOURCES - pendingFiles.value.length;

  if (remaining <= 0) {
    fileLimitError.value = `You can add up to ${MAX_REEL_SOURCES} files per reel.`;
    return;
  }

  const accepted = incoming.slice(0, remaining);
  const overflow = incoming.length - accepted.length;

  const created = await Promise.all(
    accepted.map((file) => createPendingReelFile(file)),
  );
  pendingFiles.value = [...pendingFiles.value, ...created];

  if (overflow > 0) {
    fileLimitError.value = `Only ${MAX_REEL_SOURCES} files fit in one reel. Extra files were skipped.`;
  } else if (rejectedCount > 0) {
    fileLimitError.value =
      "Some files were skipped. Use MOV, MP4, JPG, or PNG.";
  }
}

async function handleFileInput(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  await addFilesFromList(input.files);
  input.value = "";
}

function handleRemoveFile(fileId: string): void {
  const entry = pendingFiles.value.find((file) => file.id === fileId);

  if (entry) {
    URL.revokeObjectURL(entry.previewUrl);
  }

  pendingFiles.value = pendingFiles.value.filter((file) => file.id !== fileId);
}

function handleDragOver(event: DragEvent): void {
  event.preventDefault();
  isDragOver.value = true;
}

function handleDragLeave(event: DragEvent): void {
  event.preventDefault();
  isDragOver.value = false;
}

async function handleDrop(event: DragEvent): Promise<void> {
  event.preventDefault();
  isDragOver.value = false;
  await addFilesFromList(event.dataTransfer?.files ?? null);
}

function handleCancel(): void {
  if (canCancelUpload.value) {
    cancelUpload();
    pendingFiles.value = pendingFiles.value.map((file) => ({
      ...file,
      status: "ready",
      progress: 0,
    }));
    return;
  }

  if (!isBusy.value) {
    closeCreateUpload();
  }
}

function updateFileProgress(fileId: string, percent: number): void {
  pendingFiles.value = pendingFiles.value.map((file) => {
    if (file.id !== fileId) {
      return file;
    }

    return {
      ...file,
      status: percent >= 100 ? "done" : "uploading",
      progress: percent,
    };
  });
}

async function handleUpload(): Promise<void> {
  if (!canUpload.value) {
    return;
  }

  inlineProjectError.value = null;
  fileLimitError.value = null;

  pendingFiles.value = pendingFiles.value.map((file) => ({
    ...file,
    status: "uploading",
    progress: 0,
  }));

  try {
    const projectId = await resolveProjectId();
    await uploadSelectedFiles(pendingFiles.value, projectId, {
      name: reelName.value,
      prompt: prompt.value,
      autoRun: runSignatureNow.value,
      onFileProgress: updateFileProgress,
    });
    closeCreateUpload();
    notifyReelsChanged();
    await router.push("/queue");
  } catch (error) {
    pendingFiles.value = pendingFiles.value.map((file) => ({
      ...file,
      status: "ready",
      progress: 0,
    }));
    inlineProjectError.value =
      error instanceof Error ? error.message : "Upload failed.";
  }
}

function fileStatusLabel(file: PendingReelFile): string {
  if (file.status === "uploading") {
    return `Uploading ${file.progress}%`;
  }

  if (file.status === "done") {
    return "Done";
  }

  return "Ready";
}
</script>

<template>
  <AppPaperDialog
    v-model="uploadOpen"
    title="Add Video"
    :subtitle="ADD_VIDEO_SUBTITLE"
    :max-width="650"
  >
    <div class="flex flex-col gap-4">
      <div
        v-if="!hasPendingFiles"
        class="border-border flex flex-col items-center gap-3 rounded-2xl border border-dashed px-6 py-10 text-center transition-colors"
        :class="isDragOver ? 'border-primary bg-primary/5' : 'bg-muted/30'"
        @dragover="handleDragOver"
        @dragleave="handleDragLeave"
        @drop="handleDrop"
      >
        <v-icon icon="system-uicons:upload" size="28" class="text-primary" />
        <div class="space-y-1">
          <p class="text-base font-semibold text-[#111111]">
            Drop your clips and stills
          </p>
          <p class="text-muted-foreground text-body-sm leading-snug">
            Take after take, screen recordings, photos — everything <br />for
            one reel goes in together.
          </p>
        </div>
        <v-btn
          variant="flat"
          color="primary"
          rounded="lg"
          :disabled="isBusy"
          @click="handleChooseFile"
        >
          Choose files
        </v-btn>
        <p class="text-muted-foreground text-xs">
          MOV, MP4, JPG, PNG · up to {{ MAX_REEL_SOURCES }} per reel
        </p>
      </div>

      <template v-else>
        <div class="flex items-center justify-between gap-3">
          <p class="text-body-sm font-medium text-[#111111]">
            {{ summarizePendingFiles(pendingFiles) }}
          </p>
          <v-btn
            variant="outlined"
            rounded="lg"
            size="small"
            :disabled="isBusy || pendingFiles.length >= MAX_REEL_SOURCES"
            @click="handleChooseFile"
          >
            Add more
          </v-btn>
        </div>

        <div
          class="border-border divide-border max-h-56 divide-y overflow-y-auto rounded-2xl border"
        >
          <div
            v-for="file in pendingFiles"
            :key="file.id"
            class="flex items-center gap-3 px-3 py-2.5"
          >
            <div class="bg-muted h-10 w-10 shrink-0 overflow-hidden rounded-lg">
              <img
                v-if="file.file.type.startsWith('image/')"
                :src="file.previewUrl"
                :alt="file.file.name"
                class="h-full w-full object-cover"
              />
              <video
                v-else
                :src="file.previewUrl"
                class="h-full w-full object-cover"
                muted
                playsinline
                preload="metadata"
              />
            </div>
            <div class="min-w-0 flex-1">
              <p class="truncate text-body-sm font-medium text-[#111111]">
                {{ file.file.name }}
              </p>
              <p class="text-muted-foreground text-xs">
                {{ formatSourceMeta(file) }}
              </p>
            </div>
            <p class="text-muted-foreground shrink-0 text-xs">
              {{ fileStatusLabel(file) }}
            </p>
            <v-btn
              icon
              variant="text"
              density="comfortable"
              rounded="lg"
              :disabled="isBusy"
              aria-label="Remove file"
              @click="handleRemoveFile(file.id)"
            >
              <v-icon icon="lucide:x" size="16" />
            </v-btn>
          </div>
        </div>

        <div class="grid gap-3 sm:grid-cols-[1fr_180px]">
          <v-text-field
            v-model="reelName"
            label="Reel name"
            placeholder="The editing bottleneck"
            variant="solo-filled"
            flat
            rounded="lg"
            density="comfortable"
            hide-details="auto"
            maxlength="255"
            :disabled="isBusy"
            aria-label="Reel name"
          />
          <v-select
            :model-value="selectedProjectValue"
            :items="projectSelectItems"
            item-title="title"
            item-value="value"
            label="Project"
            variant="solo-filled"
            flat
            rounded="lg"
            density="comfortable"
            hide-details="auto"
            :disabled="isBusy || isLoadingProjects"
            :loading="isLoadingProjects"
            aria-label="Project"
            @update:model-value="handleProjectPick"
          />
        </div>

        <div class="space-y-1">
          <p class="text-body-sm font-medium text-[#111111]">
            Direction for this reel
            <span class="text-muted-foreground font-normal"
              >— optional, on top of your house SignatureBook</span
            >
          </p>
          <v-textarea
            v-model="prompt"
            placeholder="Lead with the objection, keep it under 25 seconds..."
            variant="solo-filled"
            flat
            rounded="lg"
            density="comfortable"
            hide-details="auto"
            auto-grow
            no-resize
            rows="3"
            max-rows="8"
            :disabled="isBusy"
            aria-label="Direction for this reel"
          />
        </div>
      </template>

      <v-text-field
        v-if="pickerMode === 'new'"
        v-model="inlineProjectName"
        placeholder="Enter project name"
        variant="solo-filled"
        flat
        rounded="lg"
        density="comfortable"
        hide-details="auto"
        :error-messages="inlineProjectError ? [inlineProjectError] : []"
        autofocus
        @keyup.enter="handleUpload"
      />

      <v-progress-linear
        v-if="isBusy"
        :model-value="displayProgress"
        color="primary"
        rounded
        height="6"
      />

      <v-alert
        v-if="fileLimitError"
        type="warning"
        variant="tonal"
        rounded="lg"
      >
        {{ fileLimitError }}
      </v-alert>

      <v-alert v-if="uploadError" type="error" variant="tonal" rounded="lg">
        {{ uploadError }}
      </v-alert>
    </div>

    <template #footerStart>
      <div class="flex min-w-0 gap-2 items-center">
        <v-switch
          v-model="runSignatureNow"
          true-icon="lucide:check"
          false-icon="lucide:x"
          hide-details
          inset
          color="primary"
          thumb-color="primary"
          :disabled="isBusy"
          size="small"
        />
        <div class="flex flex-col gap-0.5">
          <span class="text-body-sm font-semibold text-[#111111]">
            Run signature
          </span>
          <p class="text-muted-foreground text-xs leading-snug">
            Costs one run. First pass starts on the reel.
          </p>
        </div>
      </div>
    </template>

    <template #footer>
      <v-btn
        variant="tonal"
        rounded="lg"
        :disabled="isFinalizing"
        @click="handleCancel"
      >
        Cancel
      </v-btn>
      <v-btn
        variant="flat"
        color="primary"
        :disabled="!canUpload"
        :loading="isBusy"
        @click="handleUpload"
      >
        Upload
      </v-btn>
    </template>

    <input
      ref="fileInput"
      type="file"
      multiple
      :accept="REEL_UPLOAD_ACCEPT"
      class="hidden"
      @change="handleFileInput"
    />
  </AppPaperDialog>
</template>
