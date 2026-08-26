<script setup lang="ts">
import AppPaperDialog from "~/components/adaptive/AppPaperDialog.vue";
import AppSelector from "~/components/adaptive/AppSelector.vue";
import UploadSourceProgressRow from "~/components/create/UploadSourceProgressRow.vue";
import { useCreateSheet } from "~/composables/useCreateSheet";
import { useReelsRefresh } from "~/composables/useReelsRefresh";
import {
  UploadCancelledError,
  useReelUpload,
} from "~/composables/useReelUpload";
import {
  createPendingReelFile,
  isAllowedReelSource,
  MAX_REEL_SOURCES,
  type PendingReelFile,
  REEL_UPLOAD_ACCEPT,
  revokePendingReelFiles,
  summarizeCaptionedSources,
  summarizePendingFiles,
} from "~/lib/reelUpload";

type ProjectOption = {
  id: string;
  name: string;
  isSystem: boolean;
};

type UploadPhase = "pick" | "uploading" | "ready";

const ADD_VIDEO_SUBTITLE =
  "Many files in, one reel out. Pick every take you might use — unused ones stay in the bin.";

const UPLOADING_SUBTITLE =
  "Every file lands on the same reel. You will not get six reel cards.";

const READY_SUBTITLE = "Opening the reel — the editor starts on picking takes.";

const { $trpc } = useNuxtApp();
const router = useRouter();
const {
  uploadOpen,
  closeCreateUpload,
  destinationProjectId,
  setDestinationProjectId,
  consumePendingUploadFiles,
} = useCreateSheet();
const { notifyReelsChanged } = useReelsRefresh();
const {
  isBusy,
  isFinalizing,
  canCancelUpload,
  uploadError,
  fileInput,
  openUploadPicker,
  uploadSelectedFiles,
  cancelUpload,
  resetCancelState,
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
const sourceListEl = ref<HTMLElement | null>(null);

const phase = ref<UploadPhase>("pick");
const sessionCreatedProjectId = ref<string | null>(null);
const uploadedStorageKeys = ref<string[]>([]);
const createdReelId = ref<string | null>(null);
const cancelConfirmOpen = ref(false);
const discardConfirmOpen = ref(false);
const isCancelling = ref(false);

const projectItems = computed(() =>
  projects.value.map((project) => ({
    title: project.name,
    value: project.id,
  })),
);

const showProjectSearch = computed(() => projects.value.length >= 8);

const hasPendingFiles = computed(() => pendingFiles.value.length > 0);

const hasDraftWork = computed(
  () =>
    pendingFiles.value.length > 0 ||
    reelName.value.trim() !== "" ||
    prompt.value.trim() !== "" ||
    pickerMode.value === "new",
);

const SOURCE_STAGGER_MS = 60;

function staggerDelay(index: number, stepMs = SOURCE_STAGGER_MS): string {
  return `${index * stepMs}ms`;
}

const dialogTitle = computed(() => {
  if (phase.value === "uploading") {
    return "Building one reel";
  }

  if (phase.value === "ready") {
    return "Your reel is ready to run";
  }

  return "Add Video";
});

const dialogSubtitle = computed(() => {
  if (phase.value === "uploading") {
    return UPLOADING_SUBTITLE;
  }

  if (phase.value === "ready") {
    return READY_SUBTITLE;
  }

  return ADD_VIDEO_SUBTITLE;
});

const listSummary = computed(() => {
  if (phase.value === "ready") {
    return summarizeCaptionedSources(pendingFiles.value);
  }

  return summarizePendingFiles(pendingFiles.value);
});

const listSummaryClass = computed(() =>
  phase.value === "ready"
    ? "text-success font-semibold text-sm"
    : "text-body-sm font-medium text-[#111111]",
);

const rowVariant = computed(() => {
  if (phase.value === "uploading") {
    return "uploading" as const;
  }

  if (phase.value === "ready") {
    return "ready" as const;
  }

  return "pick" as const;
});

const doneUploadCount = computed(
  () => pendingFiles.value.filter((file) => file.status === "done").length,
);

const uploadButtonLabel = computed(() => {
  if (phase.value === "uploading") {
    const total = pendingFiles.value.length;
    const done = doneUploadCount.value;

    if (isFinalizing.value) {
      return "Finishing reel…";
    }

    return `Importing ${Math.min(done + (canCancelUpload.value ? 1 : 0), total)} of ${total}…`;
  }

  if (phase.value === "ready") {
    return "Open reel";
  }

  if (hasPendingFiles.value && runSignatureNow.value) {
    return "Upload and run";
  }

  return "Upload";
});

const showUploadAndRun = computed(
  () =>
    phase.value === "pick" &&
    hasPendingFiles.value &&
    runSignatureNow.value,
);

const canUpload = computed(
  () =>
    phase.value === "pick" &&
    pendingFiles.value.length > 0 &&
    !isBusy.value &&
    (pickerMode.value === "existing"
      ? selectedProjectId.value !== null
      : inlineProjectName.value.trim() !== ""),
);

const dialogCloseDisabled = computed(
  () => phase.value !== "pick" || isBusy.value,
);

const cancelConfirmBody = computed(() => {
  if (sessionCreatedProjectId.value) {
    return "This stops the import. Files already sent to storage will be removed when possible, and the new project will be deleted if it has no reels.";
  }

  return "This stops the import. Files already sent to storage will be removed when possible.";
});

watch(uploadOpen, (open) => {
  if (open) {
    void loadProjects();
    resetDialogState();
    const seeded = consumePendingUploadFiles();

    if (seeded.length > 0) {
      void addFilesFromList(seeded);
    }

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
  phase.value = "pick";
  sessionCreatedProjectId.value = null;
  uploadedStorageKeys.value = [];
  createdReelId.value = null;
  cancelConfirmOpen.value = false;
  discardConfirmOpen.value = false;
  isCancelling.value = false;
  resetCancelState();
}

function handleWindowKeydown(event: KeyboardEvent): void {
  if (!uploadOpen.value || phase.value !== "pick" || isBusy.value) {
    return;
  }

  if (!(event.metaKey || event.ctrlKey) || event.key !== "Enter") {
    return;
  }

  event.preventDefault();
  void handleUpload();
}

function handleProjectPick(value: string | null): void {
  if (!value) {
    return;
  }

  pickerMode.value = "existing";
  selectedProjectId.value = value;
  inlineProjectName.value = "";
  inlineProjectError.value = null;
  setDestinationProjectId(value);
}

function handleNewProject(): void {
  pickerMode.value = "new";
  selectedProjectId.value = null;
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
    sessionCreatedProjectId.value = created.id;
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
  if (phase.value !== "pick") {
    return;
  }

  openUploadPicker();
}

async function addFilesFromList(
  fileList: FileList | File[] | null,
): Promise<void> {
  if (!fileList || fileList.length === 0 || phase.value !== "pick") {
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
  pendingFiles.value = [...created, ...pendingFiles.value];

  await nextTick();
  sourceListEl.value?.scrollTo({ top: 0, behavior: "smooth" });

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
  if (phase.value !== "pick") {
    return;
  }

  const entry = pendingFiles.value.find((file) => file.id === fileId);

  if (entry) {
    URL.revokeObjectURL(entry.previewUrl);
  }

  pendingFiles.value = pendingFiles.value.filter((file) => file.id !== fileId);
}

function handleDragOver(event: DragEvent): void {
  if (phase.value !== "pick") {
    return;
  }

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

  if (phase.value !== "pick") {
    return;
  }

  await addFilesFromList(event.dataTransfer?.files ?? null);
}

function resetFilesToReady(): void {
  pendingFiles.value = pendingFiles.value.map((file) => ({
    ...file,
    status: "ready",
    progress: 0,
  }));
}

function onUploadOpenChange(value: boolean): void {
  if (value) {
    return;
  }

  requestClose();
}

function requestClose(): void {
  if (phase.value === "uploading" && canCancelUpload.value) {
    cancelConfirmOpen.value = true;
    return;
  }

  if (phase.value === "ready") {
    handleStayHere();
    return;
  }

  if (isBusy.value) {
    return;
  }

  if (hasDraftWork.value) {
    discardConfirmOpen.value = true;
    return;
  }

  closeCreateUpload();
}

function confirmDiscardDraft(): void {
  discardConfirmOpen.value = false;
  closeCreateUpload();
}

function handleCancel(): void {
  requestClose();
}

async function confirmCancelUpload(): Promise<void> {
  isCancelling.value = true;

  try {
    cancelUpload();

    const keys = [...uploadedStorageKeys.value];
    const projectId = sessionCreatedProjectId.value;

    if (keys.length > 0) {
      await $trpc.uploads.discard.mutate({ storageKeys: keys });
    }

    if (projectId) {
      await $trpc.projects.deleteIfUnused.mutate({ projectId });
      projects.value = projects.value.filter(
        (project) => project.id !== projectId,
      );

      if (selectedProjectId.value === projectId) {
        selectedProjectId.value =
          projects.value.find((project) => project.isSystem)?.id ??
          projects.value[0]?.id ??
          null;
      }
    }

    uploadedStorageKeys.value = [];
    sessionCreatedProjectId.value = null;
    createdReelId.value = null;
    phase.value = "pick";
    resetFilesToReady();
    cancelConfirmOpen.value = false;
    resetCancelState();
  } finally {
    isCancelling.value = false;
  }
}

function markFileQueued(fileId: string): void {
  pendingFiles.value = pendingFiles.value.map((file) =>
    file.id === fileId ? { ...file, status: "uploading", progress: 0 } : file,
  );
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

function markFileUploaded(_fileId: string, storageKey: string): void {
  uploadedStorageKeys.value = [...uploadedStorageKeys.value, storageKey];
}

function markFilesCaptioned(): void {
  pendingFiles.value = pendingFiles.value.map((file) => ({
    ...file,
    status: "captioned",
    progress: 100,
  }));
}

async function handleUpload(): Promise<void> {
  if (phase.value === "ready") {
    await handleOpenReel();
    return;
  }

  if (!canUpload.value) {
    return;
  }

  inlineProjectError.value = null;
  fileLimitError.value = null;
  uploadedStorageKeys.value = [];
  sessionCreatedProjectId.value = null;
  createdReelId.value = null;

  pendingFiles.value = pendingFiles.value.map((file) => ({
    ...file,
    status: "queued",
    progress: 0,
  }));

  phase.value = "uploading";

  try {
    const projectId = await resolveProjectId();
    const reel = await uploadSelectedFiles(pendingFiles.value, projectId, {
      name: reelName.value,
      prompt: prompt.value,
      autoRun: runSignatureNow.value,
      onFileQueued: markFileQueued,
      onFileProgress: updateFileProgress,
      onFileUploaded: markFileUploaded,
    });

    createdReelId.value = reel.id;
    markFilesCaptioned();
    phase.value = "ready";
    notifyReelsChanged();
  } catch (error) {
    if (error instanceof UploadCancelledError) {
      return;
    }

    phase.value = "pick";
    resetFilesToReady();
    inlineProjectError.value =
      error instanceof Error ? error.message : "Upload failed.";
  }
}

function handleStayHere(): void {
  notifyReelsChanged();
  closeCreateUpload();
}

async function handleOpenReel(): Promise<void> {
  if (!createdReelId.value) {
    return;
  }

  notifyReelsChanged();
  closeCreateUpload();
  await router.push(`/reels/${createdReelId.value}`);
}
</script>

<template>
  <AppPaperDialog
    :model-value="uploadOpen"
    :title="dialogTitle"
    :subtitle="dialogSubtitle"
    :max-width="650"
    persistent
    :close-disabled="dialogCloseDisabled"
    @update:model-value="onUploadOpenChange"
  >
    <div class="flex flex-col gap-4">
      <Transition name="upload-phase" mode="out-in">
        <div
          v-if="!hasPendingFiles && phase === 'pick'"
          key="dropzone"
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

        <div v-else key="form" class="flex flex-col gap-4">
          <div class="flex items-center justify-between gap-3">
            <p :class="listSummaryClass">
              {{ listSummary }}
            </p>
            <v-btn
              v-if="phase === 'pick'"
              variant="tonal"
              color="primary"
              rounded="lg"
              size="small"
              :disabled="isBusy || pendingFiles.length >= MAX_REEL_SOURCES"
              @click="handleChooseFile"
            >
              Add more
            </v-btn>
          </div>

          <div
            ref="sourceListEl"
            class="upload-source-list max-h-[min(28rem,50vh)] overflow-y-auto pr-0.5"
          >
            <TransitionGroup
              v-if="phase === 'pick'"
              name="upload-source"
              tag="div"
              class="relative flex flex-col gap-1.5"
              appear
            >
              <UploadSourceProgressRow
                v-for="(file, index) in pendingFiles"
                :key="file.id"
                :file="file"
                variant="pick"
                :disabled="isBusy"
                class="upload-source-stagger"
                :style="{ '--stagger-delay': staggerDelay(index) }"
                @remove="handleRemoveFile(file.id)"
              />
            </TransitionGroup>

            <div v-else class="flex flex-col gap-1.5">
              <UploadSourceProgressRow
                v-for="file in pendingFiles"
                :key="file.id"
                :file="file"
                :variant="rowVariant"
              />
            </div>
          </div>

          <v-alert
            v-if="phase === 'ready'"
            type="success"
            variant="tonal"
            density="compact"
            rounded="lg"
            icon="lucide:check"
          >
            {{ pendingFiles.length }}
            {{ pendingFiles.length === 1 ? "source" : "sources" }} on one reel,
            each captioned so you can find the take later. Unused ones stay in
            the bin.
          </v-alert>

          <template v-if="phase === 'pick'">
            <div class="grid gap-3 sm:grid-cols-[1fr_180px]">
              <div class="flex flex-col gap-1">
                <label
                  for="reelName"
                  class="text-body-sm font-medium text-[#111111]"
                  >Reel name</label
                >

                <v-text-field
                  v-model="reelName"
                  placeholder="Reel name"
                  maxlength="255"
                  :disabled="isBusy"
                  aria-label="Reel name"
                />
              </div>
              <div class="flex flex-col gap-1">
                <label
                  for="project"
                  class="text-body-sm font-medium text-[#111111]"
                  >Reel Destination
                </label>
                <AppSelector
                  :model-value="selectedProjectId"
                  :items="projectItems"
                  :placeholder="
                    pickerMode === 'new' ? 'New project...' : 'Select project'
                  "
                  :disabled="isBusy"
                  :loading="isLoadingProjects"
                  :searchable="showProjectSearch"
                  aria-label="Project"
                  @update:model-value="handleProjectPick"
                >
                  <template #footer>
                    <v-list-item rounded="lg" @click="handleNewProject">
                      <v-list-item-title
                        class="flex min-w-0 items-center gap-2"
                      >
                        <div class="rounded bg-success/10 p-1">
                          <v-icon
                            icon="lucide:plus"
                            class="shrink-0"
                            color="success"
                          />
                        </div>

                        <span class="block truncate tracking-tight">
                          New project
                        </span>
                      </v-list-item-title>
                    </v-list-item>
                  </template>
                </AppSelector>
              </div>
            </div>
            <div v-if="pickerMode === 'new'" class="flex flex-col gap-3">
              <label
                for="inlineProjectName"
                class="text-body-sm font-medium text-[#111111]"
              >
                Project name
              </label>
              <v-text-field
                v-model="inlineProjectName"
                placeholder="Enter project name"
                :error-messages="inlineProjectError ? [inlineProjectError] : []"
                autofocus
                @keyup.enter="handleUpload"
              />
            </div>
            <div class="space-y-1">
              <label class="text-body-sm font-medium text-[#111111]">
                Direction for this reel
                <span class="text-muted-foreground font-normal"
                  >— optional, on top of your house SignatureBook</span
                >
              </label>
              <v-textarea
                v-model="prompt"
                placeholder="Lead with the objection, keep it under 25 seconds..."
                auto-grow
                no-resize
                rows="1"
                max-rows="1"
                :disabled="isBusy"
                aria-label="Direction for this reel"
              />
            </div>
          </template>
        </div>
      </Transition>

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
      <div class="flex min-w-0 items-center gap-2">
        <v-switch
          v-model="runSignatureNow"
          true-icon="lucide:check"
          false-icon="lucide:x"
          hide-details
          inset
          color="primary"
          thumb-color="primary"
          :disabled="phase !== 'pick'"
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
      <template v-if="phase === 'ready'">
        <v-btn variant="tonal" rounded="lg" @click="handleStayHere">
          Stay here
        </v-btn>
        <v-btn
          variant="flat"
          color="primary"
          rounded="lg"
          @click="handleOpenReel"
        >
          Open reel
        </v-btn>
      </template>

      <template v-else>
        <v-btn
          variant="tonal"
          rounded="lg"
          :disabled="
            isFinalizing || (phase === 'uploading' && !canCancelUpload)
          "
          @click="handleCancel"
        >
          Cancel
        </v-btn>
        <v-btn
          variant="flat"
          :color="phase === 'uploading' ? undefined : 'primary'"
          rounded="lg"
          :disabled="phase === 'uploading' || !canUpload"
          :loading="isBusy && phase === 'pick'"
          :aria-label="uploadButtonLabel"
          @click="handleUpload"
        >
          <span v-if="phase === 'uploading'">{{ uploadButtonLabel }}</span>
          <span
            v-else
            class="inline-flex items-center overflow-hidden"
          >
            <span
              class="upload-cta-track grid min-w-0"
              :class="
                showUploadAndRun
                  ? 'upload-cta-track--open'
                  : 'upload-cta-track--closed'
              "
            >
              <span class="min-w-0 overflow-hidden">
                <span
                  class="upload-cta-fade inline-flex items-center gap-2 whitespace-nowrap transition-opacity duration-300 ease-out"
                  :class="
                    showUploadAndRun
                      ? 'opacity-100'
                      : 'pointer-events-none opacity-0'
                  "
                  :aria-hidden="!showUploadAndRun"
                >
                  Upload and run
                  <v-icon icon="lucide:arrow-right" size="18" />
                </span>
              </span>
            </span>
            <span
              class="upload-cta-track grid min-w-0"
              :class="
                showUploadAndRun
                  ? 'upload-cta-track--closed'
                  : 'upload-cta-track--open'
              "
            >
              <span class="min-w-0 overflow-hidden">
                <span
                  class="upload-cta-fade inline-flex items-center whitespace-nowrap transition-opacity duration-300 ease-out"
                  :class="
                    showUploadAndRun
                      ? 'pointer-events-none opacity-0'
                      : 'opacity-100'
                  "
                  :aria-hidden="showUploadAndRun"
                >
                  Upload
                </span>
              </span>
            </span>
          </span>
        </v-btn>
      </template>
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

  <v-dialog
    v-model="cancelConfirmOpen"
    max-width="400"
    persistent
    scrim="rgba(0, 0, 0, 0.45)"
  >
    <v-card class="rounded-2xl bg-white">
      <v-card-text class="px-5 pt-5 pb-2">
        <p class="text-lg font-semibold tracking-tight text-[#111111]">
          Cancel upload?
        </p>
        <p class="text-muted-foreground text-body-sm mt-2 leading-relaxed">
          {{ cancelConfirmBody }}
        </p>
      </v-card-text>
      <v-card-actions class="px-5 pt-2 pb-5">
        <v-btn
          variant="tonal"
          rounded="lg"
          :disabled="isCancelling"
          @click="cancelConfirmOpen = false"
        >
          Keep uploading
        </v-btn>
        <v-spacer />
        <v-btn
          color="error"
          variant="flat"
          rounded="lg"
          :loading="isCancelling"
          @click="confirmCancelUpload"
        >
          Cancel upload
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <v-dialog
    v-model="discardConfirmOpen"
    max-width="400"
    persistent
    scrim="rgba(0, 0, 0, 0.45)"
  >
    <v-card class="rounded-2xl bg-white">
      <v-card-text class="px-5 pt-5 pb-2">
        <p class="text-lg font-semibold tracking-tight text-[#111111]">
          Are you sure?
        </p>
        <p class="text-muted-foreground text-body-sm mt-2 leading-relaxed">
          You'll lose the files and details you've added for this reel.
        </p>
      </v-card-text>
      <v-card-actions class="px-5 pt-2 pb-5">
        <v-btn variant="tonal" rounded="lg" @click="discardConfirmOpen = false">
          Keep editing
        </v-btn>
        <v-spacer />
        <v-btn
          color="error"
          variant="flat"
          rounded="lg"
          @click="confirmDiscardDraft"
        >
          Discard
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.upload-phase-enter-active,
.upload-phase-leave-active {
  transition:
    opacity 0.22s ease,
    transform 0.22s ease;
}

.upload-phase-enter-from {
  opacity: 0;
  transform: translateY(6px);
}

.upload-phase-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

.upload-source-list {
  position: relative;
}

.upload-source-list :deep(.v-btn) {
  min-width: 28px !important;
  width: 28px;
  height: 28px;
}

.upload-source-enter-active,
.upload-source-leave-active {
  transition:
    opacity 0.3s ease,
    transform 0.3s ease;
}

.upload-source-enter-active.upload-source-stagger {
  transition-delay: var(--stagger-delay, 0ms);
}

.upload-source-leave-active {
  position: absolute;
  z-index: 0;
  width: 100%;
  pointer-events: none;
  transition-delay: 0ms;
}

.upload-source-enter-from {
  opacity: 0;
  transform: translateY(-8px);
}

.upload-source-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

.upload-source-move {
  transition: transform 0.3s ease;
  z-index: 1;
}

.upload-cta-track {
  grid-template-columns: 0fr;
  transition: grid-template-columns 300ms ease-out;
}

.upload-cta-track--open {
  grid-template-columns: 1fr;
}

@media (prefers-reduced-motion: reduce) {
  .upload-phase-enter-active,
  .upload-phase-leave-active,
  .upload-source-enter-active,
  .upload-source-leave-active,
  .upload-source-move,
  .upload-cta-fade,
  .upload-cta-track {
    transition: none !important;
    transition-delay: 0ms !important;
  }
}
</style>
