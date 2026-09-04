<script setup lang="ts">
import AppPaperDialog from "~/components/adaptive/AppPaperDialog.vue";
import UploadSourceProgressRow from "~/components/create/UploadSourceProgressRow.vue";
import { useCreateSheet } from "~/composables/useCreateSheet";
import { useReelsRefresh } from "~/composables/useReelsRefresh";
import { useReelUpload } from "~/composables/useReelUpload";
import { useBackgroundReelUploadStore } from "~/stores/backgroundReelUpload";
import {
  createPendingReelFile,
  formatFileSize,
  formatMaxUploadSizeLabel,
  isAllowedReelSource,
  isUploadSizeAllowed,
  MAX_REEL_SOURCES,
  MAX_UPLOAD_BYTES_MESSAGE,
  type PendingReelFile,
  REEL_UPLOAD_ACCEPT,
  revokePendingReelFiles,
  summarizePendingFiles,
} from "~/lib/reelUpload";
import { toUserMessage } from "~/lib/toUserMessage";

const ADD_VIDEO_SUBTITLE =
  "Many files in, one reel out. Pick every take you might use — unused ones stay in the bin.";

const { uploadOpen, closeCreateUpload, consumePendingUploadFiles } =
  useCreateSheet();
const { notifyReelsChanged } = useReelsRefresh();
const {
  isBusy,
  uploadError,
  fileInput,
  openUploadPicker,
  startBackgroundReel,
} = useReelUpload();
const backgroundUpload = useBackgroundReelUploadStore();
const { fileStates } = storeToRefs(backgroundUpload);

const name = ref("");
const prompt = ref("");
const pendingFiles = ref<PendingReelFile[]>([]);
const fileLimitError = ref<string | null>(null);
const uploadErrorMessage = ref<string | null>(null);
const isDragOver = ref(false);
const sourceListEl = ref<HTMLElement | null>(null);
const keepBlobUrls = ref(false);
const discardConfirmOpen = ref(false);
const skipDialogTransition = ref(false);
const isTransferring = ref(false);

const uploadLocked = computed(
  () => isBusy.value || isTransferring.value,
);

const hasPendingFiles = computed(() => pendingFiles.value.length > 0);

const hasDraftWork = computed(
  () =>
    pendingFiles.value.length > 0 ||
    name.value.trim() !== "" ||
    prompt.value.trim() !== "",
);

const SOURCE_STAGGER_MS = 60;

function staggerDelay(index: number, stepMs = SOURCE_STAGGER_MS): string {
  return `${index * stepMs}ms`;
}

const listSummary = computed(() => summarizePendingFiles(pendingFiles.value));

const silentTakeCount = computed(
  () => pendingFiles.value.filter((file) => file.hasAudio === false).length,
);

const silentTakeWarning = computed(() => {
  if (silentTakeCount.value === 1) {
    return "1 take has no sound. Transcribe needs the mic in the file. You can still upload for picture.";
  }

  if (silentTakeCount.value > 1) {
    return `${silentTakeCount.value} takes have no sound. Transcribe needs the mic in the file. You can still upload for picture.`;
  }

  return null;
});

const displayFiles = computed(() =>
  pendingFiles.value.map((file) => {
    const state = fileStates.value[file.id];

    if (!state) {
      return file;
    }

    return {
      ...file,
      status: state.status,
      progress: state.progress,
    };
  }),
);

const listSummaryClass = "text-body-sm font-medium text-[#111111]";

const canUpload = computed(
  () => pendingFiles.value.length > 0 && !uploadLocked.value,
);

watch(uploadOpen, (open) => {
  if (open) {
    resetDialogState();
    const seeded = consumePendingUploadFiles();

    if (seeded.length > 0) {
      void addFilesFromList(seeded);
    }

    window.addEventListener("keydown", handleWindowKeydown);
    return;
  }

  window.removeEventListener("keydown", handleWindowKeydown);

  if (!keepBlobUrls.value) {
    revokePendingReelFiles(pendingFiles.value);
  }

  keepBlobUrls.value = false;
  pendingFiles.value = [];
});

onUnmounted(() => {
  window.removeEventListener("keydown", handleWindowKeydown);

  if (!keepBlobUrls.value) {
    revokePendingReelFiles(pendingFiles.value);
  }
});

function resetDialogState(): void {
  if (!keepBlobUrls.value) {
    revokePendingReelFiles(pendingFiles.value);
  }

  pendingFiles.value = [];
  fileLimitError.value = null;
  uploadErrorMessage.value = null;
  name.value = "";
  prompt.value = "";
  isDragOver.value = false;
  keepBlobUrls.value = false;
  discardConfirmOpen.value = false;
  skipDialogTransition.value = false;
  isTransferring.value = false;
}

function handleWindowKeydown(event: KeyboardEvent): void {
  if (!uploadOpen.value || uploadLocked.value) {
    return;
  }

  if (!(event.metaKey || event.ctrlKey) || event.key !== "Enter") {
    return;
  }

  event.preventDefault();
  void handleUpload();
}

function handleChooseFile(): void {
  if (uploadLocked.value) {
    return;
  }

  openUploadPicker();
}

async function addFilesFromList(
  fileList: FileList | File[] | null,
): Promise<void> {
  if (!fileList || fileList.length === 0 || uploadLocked.value) {
    return;
  }

  fileLimitError.value = null;
  uploadErrorMessage.value = null;

  const incoming = Array.from(fileList).filter(isAllowedReelSource);
  const rejectedCount = Array.from(fileList).length - incoming.length;
  const oversize = incoming.filter((file) => !isUploadSizeAllowed(file.size));

  if (incoming.length === 0) {
    fileLimitError.value = "Use MOV, MP4, JPG, or PNG files.";
    return;
  }

  if (oversize.length > 0) {
    const first = oversize[0]!;
    fileLimitError.value = `${first.name} is ${formatFileSize(first.size)}. ${MAX_UPLOAD_BYTES_MESSAGE}`;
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

  await nextTick();
  sourceListEl.value?.scrollTo({
    top: sourceListEl.value.scrollHeight,
    behavior: "smooth",
  });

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
  if (uploadLocked.value) {
    return;
  }

  const entry = pendingFiles.value.find((file) => file.id === fileId);

  if (entry) {
    URL.revokeObjectURL(entry.previewUrl);
  }

  pendingFiles.value = pendingFiles.value.filter((file) => file.id !== fileId);
}

function handleDragOver(event: DragEvent): void {
  if (uploadLocked.value) {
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

  if (uploadLocked.value) {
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
  if (uploadLocked.value) {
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

async function handleUpload(): Promise<void> {
  if (!canUpload.value) {
    return;
  }

  uploadErrorMessage.value = null;
  fileLimitError.value = null;
  keepBlobUrls.value = true;
  skipDialogTransition.value = true;
  isTransferring.value = true;

  try {
    const files = pendingFiles.value;
    const reel = await startBackgroundReel(files, {
      name: name.value,
      prompt: prompt.value,
      autoRun: false,
    });

    pendingFiles.value = [];
    notifyReelsChanged();
    closeCreateUpload();
    await navigateTo(`/reels/${reel.id}`);
  } catch (error) {
    keepBlobUrls.value = false;
    skipDialogTransition.value = false;
    isTransferring.value = false;
    resetFilesToReady();
    uploadErrorMessage.value = toUserMessage(
      error,
      "Could not start the reel. Try again.",
    );
  }
}
</script>

<template>
  <AppPaperDialog
    :model-value="uploadOpen"
    title="Add Video"
    :subtitle="ADD_VIDEO_SUBTITLE"
    :max-width="650"
    persistent
    :instant="skipDialogTransition"
    :close-disabled="uploadLocked"
    @update:model-value="onUploadOpenChange"
  >
    <div class="flex flex-col gap-4">
      <Transition name="upload-phase" mode="out-in">
        <div
          v-if="!hasPendingFiles"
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
            :disabled="uploadLocked"
            @click="handleChooseFile"
          >
            Choose files
          </v-btn>
          <p class="text-muted-foreground text-xs">
            MOV, MP4, JPG, PNG · up to {{ formatMaxUploadSizeLabel() }} each ·
            {{ MAX_REEL_SOURCES }} per reel
          </p>
        </div>

        <div v-else key="form" class="flex flex-col gap-4">
          <div class="flex items-center justify-between gap-3">
            <p :class="listSummaryClass">
              {{ listSummary }}
            </p>
            <v-btn
              variant="tonal"
              color="primary"
              rounded="lg"
              size="small"
              :disabled="uploadLocked || pendingFiles.length >= MAX_REEL_SOURCES"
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
              name="upload-source"
              tag="div"
              class="relative flex flex-col gap-1.5"
              appear
            >
              <UploadSourceProgressRow
                v-for="(file, index) in displayFiles"
                :key="file.id"
                :file="file"
                :variant="uploadLocked ? 'uploading' : 'pick'"
                :disabled="uploadLocked"
                class="upload-source-stagger"
                :style="{ '--stagger-delay': staggerDelay(index) }"
                @remove="handleRemoveFile(file.id)"
              />
            </TransitionGroup>
          </div>

          <div class="space-y-1">
            <label class="text-body-sm font-medium text-[#111111]">
              Name for this reel
              <span class="text-muted-foreground font-normal">— optional</span>
            </label>
            <v-text-field
              v-model="name"
              placeholder="Tuesday reel"
              variant="outlined"
              density="comfortable"
              hide-details
              single-line
              persistent-placeholder
              rounded="lg"
              maxlength="255"
              :disabled="uploadLocked"
              aria-label="Name for this reel"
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
              variant="outlined"
              auto-grow
              no-resize
              rows="4"
              max-rows="4"
              rounded="lg"
              :disabled="uploadLocked"
              aria-label="Direction for this reel"
            />
          </div>
        </div>
      </Transition>

      <v-alert
        v-if="silentTakeWarning"
        type="warning"
        variant="tonal"
        rounded="lg"
      >
        {{ silentTakeWarning }}
      </v-alert>

      <v-alert
        v-if="fileLimitError"
        type="warning"
        variant="tonal"
        rounded="lg"
      >
        {{ fileLimitError }}
      </v-alert>

      <v-alert
        v-if="uploadError || uploadErrorMessage"
        type="error"
        variant="tonal"
        rounded="lg"
      >
        {{ uploadError || uploadErrorMessage }}
      </v-alert>
    </div>

    <template #footer>
      <v-btn
        variant="tonal"
        rounded="lg"
        :disabled="uploadLocked"
        @click="handleCancel"
      >
        Cancel
      </v-btn>
      <v-btn
        variant="flat"
        color="primary"
        rounded="lg"
        :disabled="!canUpload"
        :loading="uploadLocked"
        aria-label="Upload and run"
        @click="handleUpload"
      >
        <span class="inline-flex items-center gap-2">
          Upload and run
          <v-icon icon="lucide:arrow-right" size="18" />
        </span>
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

@media (prefers-reduced-motion: reduce) {
  .upload-phase-enter-active,
  .upload-phase-leave-active,
  .upload-source-enter-active,
  .upload-source-leave-active,
  .upload-source-move {
    transition: none !important;
    transition-delay: 0ms !important;
  }
}
</style>
