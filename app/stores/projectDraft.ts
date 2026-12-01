import { useQueryCache } from "@pinia/colada";
import { defineStore } from "pinia";

import { useSnackbar } from "~/composables/useSnackbar";
import { REVIEW_KEYS } from "~/features/review/queries";
import { STUDIO_KEYS } from "~/features/studio/queries";
import { UploadCancelledError } from "~/lib/directUpload";
import {
  mediaKind,
  type FolderMediaSummary,
  type MediaKind,
  type MediaSource,
} from "~/lib/folderMedia";
import {
  captureVideoPoster,
  decodeObjectUrl,
  probeVideoDuration,
} from "~/lib/mediaPreview";
import {
  abortStudioUploadFile,
  cancelActiveStudioUpload,
  uploadStudioFiles,
} from "~/lib/studioRawUpload";
import { toUserMessage } from "~/lib/toUserMessage";
import { isUploadSizeAllowed } from "#shared/uploadLimits";
import { workspaceHome, workspaceProject, workspaceProjectReview } from "#shared/workspacePaths";

export type DraftAssetKind = MediaKind | "file";

export type DraftPhase = "pick" | "upload" | "ready";

export type DraftAsset = {
  id: string;
  name: string;
  kind: DraftAssetKind;
  previewUrl: string | null;
  pickerUrl: string | null;
  durationSeconds: number | null;
  percent: number;
  revealed: boolean;
  failed: boolean;
};

type DraftInput = {
  agentConnectionId?: string | null;
  name: string;
  brief: string;
  files: File[];
  sources: MediaSource[];
  folder: FolderMediaSummary | null;
};

type UploadTarget = {
  projectId: string;
  projectSlug: string;
  reelId: string;
  reelSlug: string;
};

export const useProjectDraftStore = defineStore("projectDraft", () => {
  const snackbar = useSnackbar();
  const queryCache = useQueryCache();
  const { $trpc } = useNuxtApp();
  const router = useRouter();

  const visible = ref(false);
  const name = ref("");
  const brief = ref("");
  const agentConnectionId = ref<string | null>(null);
  const files = ref<File[]>([]);
  const folder = ref<FolderMediaSummary | null>(null);
  const assets = ref<DraftAsset[]>([]);
  const phase = ref<DraftPhase>("pick");
  const reelAssetId = ref<string | null>(null);
  const pickOpen = ref(false);
  const trayOpen = ref(false);
  const trayCollapsed = ref(false);
  const trayHeight = ref(0);
  const trayToastDismissed = ref(false);
  const cancelledAssetIds = ref<string[]>([]);
  const selectedAssetIds = ref<string[]>([]);
  const resumeModal = ref(false);
  const uploadError = ref<string | null>(null);
  const uploadStarted = ref(false);
  const uploadingProjectId = ref<string | null>(null);
  const retryReady = ref(false);
  const retryingAssetId = ref<string | null>(null);
  const pickExit = ref<"back" | null>(null);

  let uploadGeneration = 0;
  let fileRead: Promise<void> = Promise.resolve();
  let coverSet = false;
  const resolvedFiles = new Map<string, File>();
  let target: UploadTarget | null = null;
  let workspaceSlug = "";
  let uploadDestination: string | null = null;
  let openedUploadDestination = false;

  const reelAsset = computed(
    () => assets.value.find((asset) => asset.id === reelAssetId.value) ?? null,
  );

  const coverUrl = computed(() => {
    const reel = reelAsset.value;

    if (reel) {
      if (!reel.revealed) {
        return null;
      }

      if (reel.kind === "image" && reel.previewUrl) {
        return reel.previewUrl;
      }

      if (reel.kind === "video" && reel.pickerUrl) {
        return reel.pickerUrl;
      }

      return null;
    }

    const image = assets.value.find(
      (asset) => asset.revealed && asset.kind === "image" && asset.previewUrl,
    );

    return image?.previewUrl ?? null;
  });

  const counts = computed(() => {
    let videos = 0;
    let images = 0;
    let audio = 0;

    for (const asset of assets.value) {
      if (asset.kind === "video") {
        videos += 1;
      } else if (asset.kind === "image") {
        images += 1;
      } else if (asset.kind === "audio") {
        audio += 1;
      }
    }

    return { all: assets.value.length, videos, images, audio };
  });

  const brollCount = computed(() => {
    const reelIsVideo = reelAsset.value?.kind === "video";
    return Math.max(0, counts.value.videos - (reelIsVideo ? 1 : 0));
  });

  const doneCount = computed(
    () =>
      assets.value.filter(
        (asset) => asset.revealed && !isAssetCancelled(asset.id),
      ).length,
  );

  const uploadTotal = computed(
    () => assets.value.filter((asset) => !isAssetCancelled(asset.id)).length,
  );

  const overallPercent = computed(() => {
    const tracked = assets.value.filter((asset) => !isAssetCancelled(asset.id));

    if (tracked.length === 0) {
      return 0;
    }

    const total = tracked.reduce((sum, asset) => sum + asset.percent, 0);
    return Math.round(total / tracked.length);
  });

  const selectedAssetCount = computed(() => selectedAssetIds.value.length);

  function revokeUrl(url: string | null): void {
    if (url) {
      URL.revokeObjectURL(url);
    }
  }

  function revokePreviews(): void {
    for (const asset of assets.value) {
      revokeUrl(asset.previewUrl);
      revokeUrl(asset.pickerUrl);
    }
  }

  function isAssetCancelled(assetId: string): boolean {
    return cancelledAssetIds.value.includes(assetId);
  }

  function isAssetSelected(assetId: string): boolean {
    return selectedAssetIds.value.includes(assetId);
  }

  function patchAsset(assetId: string, patch: Partial<DraftAsset>): DraftAsset | null {
    const index = assets.value.findIndex((asset) => asset.id === assetId);
    const current = assets.value[index];

    if (!current) {
      return null;
    }

    const next = { ...current, ...patch };
    assets.value[index] = next;
    return next;
  }

  function toggleAssetSelected(assetId: string): void {
    if (isAssetSelected(assetId)) {
      selectedAssetIds.value = selectedAssetIds.value.filter(
        (selectedId) => selectedId !== assetId,
      );
      return;
    }

    selectedAssetIds.value = [...selectedAssetIds.value, assetId];
  }

  function clearAssetSelection(): void {
    selectedAssetIds.value = [];
  }

  function removeSelectedAssets(): void {
    removeAssets([...selectedAssetIds.value]);
  }

  function fileForAsset(assetId: string): File | null {
    return resolvedFiles.get(assetId) ?? null;
  }

  function syncFiles(): void {
    files.value = assets.value.flatMap((asset) => {
      const resolved = resolvedFiles.get(asset.id);
      return resolved ? [resolved] : [];
    });
  }

  function rememberFile(assetId: string, file: File): void {
    resolvedFiles.set(assetId, file);
    syncFiles();
  }

  function removeAssets(assetIds: string[]): void {
    const removeIds = new Set(assetIds);

    if (removeIds.size === 0) {
      return;
    }

    for (const assetId of removeIds) {
      cancelAsset(assetId);
      const asset = assets.value.find((entry) => entry.id === assetId);

      if (!asset) {
        continue;
      }

      revokeUrl(asset.previewUrl);
      revokeUrl(asset.pickerUrl);
      resolvedFiles.delete(assetId);
    }

    assets.value = assets.value.filter((asset) => !removeIds.has(asset.id));
    syncFiles();
    selectedAssetIds.value = selectedAssetIds.value.filter(
      (assetId) => !removeIds.has(assetId),
    );

    if (reelAssetId.value !== null && removeIds.has(reelAssetId.value)) {
      reelAssetId.value =
        assets.value.find((asset) => asset.kind === "video")?.id ?? null;
    }
  }

  function revealAsset(assetId: string): void {
    const asset = assets.value.find((entry) => entry.id === assetId);

    if (!asset || asset.revealed) {
      return;
    }

    patchAsset(assetId, { revealed: true, failed: false, percent: 100 });

    if (asset.kind !== "image") {
      return;
    }

    const file = fileForAsset(assetId);

    if (!file) {
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    const generation = uploadGeneration;

    void decodeObjectUrl(previewUrl).then((shown) => {
      if (generation !== uploadGeneration || !shown) {
        revokeUrl(previewUrl);
        return;
      }

      const current = assets.value.find((entry) => entry.id === assetId);

      if (!current) {
        revokeUrl(previewUrl);
        return;
      }

      revokeUrl(current.previewUrl);
      patchAsset(assetId, { previewUrl });
    });
  }

  async function assignPoster(assetId: string, generation: number): Promise<void> {
    const file = fileForAsset(assetId);

    if (!file || generation !== uploadGeneration) {
      return;
    }

    const posterUrl = await captureVideoPoster(file);

    if (generation !== uploadGeneration) {
      revokeUrl(posterUrl);
      return;
    }

    const current = assets.value.find((entry) => entry.id === assetId);

    if (!current || !posterUrl) {
      revokeUrl(posterUrl);
      return;
    }

    revokeUrl(current.pickerUrl);
    patchAsset(assetId, { pickerUrl: posterUrl });
  }

  function queuePosters(generation: number): {
    enqueue: (assetId: string, file: File) => void;
    finish: () => Promise<void>;
  } {
    const pending: Array<() => Promise<void>> = [];
    let running = 0;
    let closed = false;
    let resolveIdle: (() => void) | null = null;
    const idle = new Promise<void>((resolve) => {
      resolveIdle = resolve;
    });

    const pump = (): void => {
      while (running < 2 && pending.length > 0) {
        const task = pending.shift();

        if (!task) {
          return;
        }

        running += 1;
        void task().finally(() => {
          running -= 1;
          pump();
        });
      }

      if (closed && running === 0 && pending.length === 0) {
        resolveIdle?.();
        resolveIdle = null;
      }
    };

    return {
      enqueue(assetId: string, file: File): void {
        pending.push(async () => {
          const durationSeconds = await probeVideoDuration(file);

          if (generation !== uploadGeneration) {
            return;
          }

          patchAsset(assetId, { durationSeconds });
          await assignPoster(assetId, generation);
        });
        pump();
      },
      finish(): Promise<void> {
        closed = true;
        pump();
        return idle;
      },
    };
  }

  async function hydrateSources(
    pairs: { assetId: string; source: MediaSource }[],
    generation: number,
    posters: { enqueue: (assetId: string, file: File) => void },
  ): Promise<void> {
    for (const pair of pairs) {
      if (generation !== uploadGeneration) {
        return;
      }

      try {
        const file = await pair.source.read();

        if (generation !== uploadGeneration || !isUploadSizeAllowed(file.size)) {
          continue;
        }

        rememberFile(pair.assetId, file);
        const asset = assets.value.find((entry) => entry.id === pair.assetId);

        if (!asset) {
          return;
        }

        if (asset.kind === "image") {
          patchAsset(asset.id, { pickerUrl: URL.createObjectURL(file) });
        }

        if (asset.kind === "video") {
          posters.enqueue(asset.id, file);
        }
      } catch {
        // This file stays out of the upload.
      }
    }
  }

  async function loadPosters(assetIds: string[], generation: number): Promise<void> {
    const pending = [...assetIds];
    const workerCount = Math.min(2, pending.length);

    await Promise.all(
      Array.from({ length: workerCount }, async () => {
        while (pending.length > 0) {
          const assetId = pending.shift();

          if (assetId === undefined || generation !== uploadGeneration) {
            return;
          }

          const file = fileForAsset(assetId);

          if (file) {
            const durationSeconds = await probeVideoDuration(file);

            if (generation === uploadGeneration) {
              patchAsset(assetId, { durationSeconds });
            }
          }

          await assignPoster(assetId, generation);
        }
      }),
    );
  }

  function uploadOrder(): DraftAsset[] {
    const reel = reelAsset.value;
    const rest = assets.value.filter((asset) => asset.id !== reel?.id);
    return reel ? [reel, ...rest] : [...assets.value];
  }

  function pendingFiles(): { id: string; file: File }[] {
    return uploadOrder().flatMap((asset) => {
      if (isAssetCancelled(asset.id)) {
        return [];
      }

      const file = fileForAsset(asset.id);
      return file ? [{ id: asset.id, file }] : [];
    });
  }

  function reopenAfterUploadFailure(message: string): void {
    uploadError.value = message;
    uploadStarted.value = false;
    retryReady.value = false;
    phase.value = "pick";
    trayOpen.value = false;
    trayCollapsed.value = false;
    snackbar.hideSnackbar();
    pickOpen.value = false;
    resumeModal.value = true;
  }

  function keepFailedInTray(): void {
    assets.value = assets.value.map((asset) => {
      if (isAssetCancelled(asset.id) || asset.percent >= 100 || asset.revealed) {
        return asset;
      }

      return { ...asset, failed: true, revealed: false };
    });
    retryReady.value = true;
    trayCollapsed.value = false;
    trayOpen.value = true;
  }

  async function openUploadDestination(): Promise<void> {
    if (!uploadDestination) {
      return;
    }

    const generation = uploadGeneration;
    const path = uploadDestination;

    try {
      await router.push(path);
    } catch {
      // The upload can continue in the tray and retry navigation after saving.
    }

    if (generation === uploadGeneration) {
      openedUploadDestination = router.currentRoute.value.path === path;
    }
  }

  async function openSavedProject(): Promise<void> {
    if (phase.value !== "ready") {
      return;
    }

    const generation = uploadGeneration;
    if (!openedUploadDestination) {
      await openUploadDestination();
    }

    if (generation !== uploadGeneration) {
      return;
    }

    if (openedUploadDestination) {
      clear();
    } else {
      snackbar.showSnackbar("Project saved. Tap Open project to try again.", "error");
    }
  }

  async function settleTray(): Promise<void> {
    const pending = assets.value.some(
      (asset) =>
        !isAssetCancelled(asset.id) && (asset.failed || asset.percent < 100),
    );

    if (pending) {
      retryReady.value = true;
      trayOpen.value = true;
      return;
    }

    retryReady.value = false;
    trayCollapsed.value = false;
    trayOpen.value = false;
    phase.value = "ready";
    void queryCache.invalidateQueries({ key: STUDIO_KEYS.projects() });
    await openSavedProject();
  }

  async function rememberFinishedTake(assetId: string, takeId: string): Promise<void> {
    const projectId = target?.projectId;
    const asset = assets.value.find((entry) => entry.id === assetId);

    if (!projectId || !asset || coverSet) {
      return;
    }

    if (reelAssetId.value && assetId !== reelAssetId.value) {
      return;
    }

    coverSet = true;

    if (asset.kind === "video") {
      await $trpc.review.setOriginal
        .mutate({ projectId, takeId })
        .catch(() => undefined);
    }

    await $trpc.review.setCover
      .mutate({ projectId, takeId })
      .catch(() => undefined);
  }

  function applyFileProgress(fileId: string, percent: number): void {
    if (isAssetCancelled(fileId)) {
      return;
    }

    const shown = percent >= 100 ? 99 : percent;
    patchAsset(fileId, { percent: shown, failed: false });
  }

  async function runUpload(
    batch: { id: string; file: File }[],
    generation: number,
  ): Promise<void> {
    if (!target) {
      return;
    }

    const finishTakes: Promise<void>[] = [];

    await uploadStudioFiles({
      trpc: $trpc,
      target: {
        projectSlug: target.projectSlug,
        reelSlug: target.reelSlug,
      },
      files: batch,
      isCancelled: () => generation !== uploadGeneration,
      isFileCancelled: (fileId) => isAssetCancelled(fileId),
      onFileProgress: (fileId, percent) => {
        if (generation !== uploadGeneration) {
          return;
        }

        applyFileProgress(fileId, percent);
      },
      onFileFailed: (fileId) => {
        if (generation !== uploadGeneration || isAssetCancelled(fileId)) {
          return;
        }

        patchAsset(fileId, { failed: true, revealed: false, percent: 0 });
      },
      onFileComplete: (fileId, takeId) => {
        if (generation !== uploadGeneration || isAssetCancelled(fileId)) {
          return;
        }

        revealAsset(fileId);
        finishTakes.push(rememberFinishedTake(fileId, takeId).then(async () => {
          if (generation === uploadGeneration && target) {
            await queryCache.invalidateQueries({ key: REVIEW_KEYS.project(target.projectId) });
          }
        }));
      },
    });

    await Promise.all(finishTakes);
  }

  async function startUpload(): Promise<void> {
    if (uploadStarted.value) {
      return;
    }

    uploadStarted.value = true;
    phase.value = "upload";
    uploadError.value = null;
    snackbar.showSnackbar(`Uploading ${name.value}`);
    const generation = uploadGeneration;

    try {
      await fileRead;

      if (generation !== uploadGeneration) {
        return;
      }

      const pending = pendingFiles();

      if (pending.length === 0) {
        reopenAfterUploadFailure("Add at least one file.");
        return;
      }

      const trimmedName = name.value.trim();
      const created = await $trpc.studio.createLibraryReel.mutate({
        name: trimmedName !== "" ? trimmedName : "Untitled",
        brief: brief.value.trim() === "" ? null : brief.value.trim(),
        filename: pending[0]?.file.name ?? trimmedName,
        agentConnectionId: agentConnectionId.value,
      });

      if (generation !== uploadGeneration) {
        await $trpc.review.trashReel
          .mutate({ reelId: created.reelId })
          .catch(() => undefined);
        return;
      }

      target = {
        projectId: created.projectId,
        projectSlug: created.projectSlug,
        reelId: created.reelId,
        reelSlug: created.reelSlug,
      };

      uploadingProjectId.value = created.projectId;
      uploadDestination = reelAsset.value
        ? workspaceProjectReview(workspaceSlug, created.projectId)
        : workspaceProject(workspaceSlug, created.projectId);
      await openUploadDestination();

      if (generation !== uploadGeneration) {
        return;
      }

      pickOpen.value = false;
      trayCollapsed.value = false;
      trayOpen.value = true;
      await runUpload(pending, generation);

      if (generation !== uploadGeneration) {
        return;
      }

      await settleTray();
    } catch (error: unknown) {
      if (generation !== uploadGeneration) {
        return;
      }

      if (error instanceof UploadCancelledError) {
        return;
      }

      const message = toUserMessage(error, "Could not upload. Try again.");

      if (target === null) {
        reopenAfterUploadFailure(message);
        return;
      }

      uploadError.value = message;
      keepFailedInTray();
    }
  }

  function present(input: DraftInput): void {
    uploadGeneration += 1;
    revokePreviews();
    resolvedFiles.clear();
    coverSet = false;
    uploadingProjectId.value = null;
    uploadDestination = null;
    openedUploadDestination = false;
    target = null;
    workspaceSlug = String(router.currentRoute.value.params.workspace ?? "");

    const trimmedName = input.name.trim().slice(0, 120);
    name.value = trimmedName !== "" ? trimmedName : "Untitled";
    brief.value = input.brief;
    agentConnectionId.value = input.agentConnectionId ?? null;
    folder.value = input.folder;
    uploadError.value = null;
    uploadStarted.value = false;
    retryReady.value = false;
    retryingAssetId.value = null;
    pickExit.value = null;
    pickOpen.value = false;
    trayOpen.value = false;
    trayCollapsed.value = false;
    trayHeight.value = 0;
    trayToastDismissed.value = false;
    cancelledAssetIds.value = [];
    selectedAssetIds.value = [];
    resumeModal.value = false;

    const mediaFiles = input.files.filter((file) => mediaKind(file) !== null);

    if (input.sources.length > 0 && mediaFiles.length === 0) {
      assets.value = input.sources.map((source) => ({
        id: crypto.randomUUID(),
        name: source.name,
        kind: source.kind,
        previewUrl: null,
        pickerUrl: null,
        durationSeconds: null,
        percent: 0,
        revealed: false,
        failed: false,
      }));
      files.value = [];
      const generation = uploadGeneration;
      const posters = queuePosters(generation);
      const pairs = assets.value.flatMap((asset, index) => {
        const source = input.sources[index];
        return source ? [{ assetId: asset.id, source }] : [];
      });
      fileRead = hydrateSources(pairs, generation, posters);
      void fileRead.then(() => posters.finish());
    } else {
      assets.value = mediaFiles.map((file) => {
        const kind = mediaKind(file) ?? "file";
        const id = crypto.randomUUID();
        resolvedFiles.set(id, file);

        return {
          id,
          name: file.name,
          kind,
          previewUrl: null,
          pickerUrl: kind === "image" ? URL.createObjectURL(file) : null,
          durationSeconds: null,
          percent: 0,
          revealed: false,
          failed: false,
        };
      });
      syncFiles();
      fileRead = Promise.resolve();
      const videoIds = assets.value
        .filter((asset) => asset.kind === "video")
        .map((asset) => asset.id);
      void loadPosters(videoIds, uploadGeneration);
    }

    reelAssetId.value =
      assets.value.find((asset) => asset.kind === "video")?.id ?? null;
    visible.value = true;

    const generation = uploadGeneration;

    if (counts.value.videos > 1) {
      phase.value = "pick";
      void nextTick(() => {
        if (generation === uploadGeneration) {
          pickOpen.value = true;
        }
      });
      return;
    }

    pickOpen.value = false;
    void startUpload();
  }

  function selectReel(assetId: string): void {
    const asset = assets.value.find((entry) => entry.id === assetId);

    if (!asset || asset.kind !== "video") {
      return;
    }

    reelAssetId.value = assetId;
  }

  function confirmPick(): void {
    void startUpload();
  }

  function backToFiles(): void {
    pickExit.value = "back";
    pickOpen.value = false;
    window.setTimeout(() => {
      if (pickExit.value === "back") {
        finishPickExit();
      }
    }, 450);
  }

  function finishPickExit(): void {
    const exit = pickExit.value;
    pickExit.value = null;

    if (exit === "back") {
      resumeModal.value = true;
    }
  }

  function consumeResume(): void {
    resumeModal.value = false;
  }

  function cancelAsset(assetId: string): void {
    const asset = assets.value.find((entry) => entry.id === assetId);

    if (!asset || asset.percent >= 100 || asset.revealed || isAssetCancelled(assetId)) {
      return;
    }

    cancelledAssetIds.value = [...cancelledAssetIds.value, assetId];
    abortStudioUploadFile(assetId);
  }

  async function retryAsset(assetId: string): Promise<void> {
    const asset = assets.value.find((entry) => entry.id === assetId);
    const file = fileForAsset(assetId);

    if (
      !asset ||
      !file ||
      !target ||
      !asset.failed ||
      !retryReady.value ||
      retryingAssetId.value !== null
    ) {
      return;
    }

    retryingAssetId.value = assetId;
    patchAsset(assetId, { failed: false, percent: 0 });
    const generation = uploadGeneration;

    try {
      await runUpload([{ id: assetId, file }], generation);

      if (generation !== uploadGeneration || isAssetCancelled(assetId)) {
        return;
      }

      const current = assets.value.find((entry) => entry.id === assetId);

      if (current && !current.failed) {
        await settleTray();
      }
    } catch {
      if (!isAssetCancelled(assetId) && generation === uploadGeneration) {
        patchAsset(assetId, { failed: true, percent: 0 });
        trayOpen.value = true;
      }
    } finally {
      if (retryingAssetId.value === assetId) {
        retryingAssetId.value = null;
      }
    }
  }

  async function abandonUpload(): Promise<void> {
    uploadGeneration += 1;
    cancelledAssetIds.value = assets.value.map((asset) => asset.id);
    cancelActiveStudioUpload();

    const reelId = target?.reelId;
    const homeAfterCancel = router.currentRoute.value.path === uploadDestination
      ? workspaceHome(workspaceSlug)
      : null;
    const generation = uploadGeneration;

    if (reelId) {
      await $trpc.review.trashReel.mutate({ reelId }).catch(() => undefined);
    }

    if (generation !== uploadGeneration) {
      return;
    }

    clear();

    if (homeAfterCancel) {
      await router.replace(homeAfterCancel);
    }
  }

  function showTray(): void {
    trayToastDismissed.value = false;
    trayCollapsed.value = false;
    trayOpen.value = true;
  }

  function hideTray(): void {
    trayCollapsed.value = false;
    trayOpen.value = false;
    trayToastDismissed.value = false;
  }

  function dismissTrayToast(): void {
    trayToastDismissed.value = true;
  }

  function toggleTrayCollapsed(): void {
    trayCollapsed.value = !trayCollapsed.value;
  }

  function collapseTray(): void {
    trayCollapsed.value = true;
  }

  function clear(): void {
    uploadGeneration += 1;
    revokePreviews();
    resolvedFiles.clear();
    coverSet = false;
    uploadingProjectId.value = null;
    uploadDestination = null;
    openedUploadDestination = false;
    target = null;
    workspaceSlug = "";
    visible.value = false;
    name.value = "";
    brief.value = "";
    agentConnectionId.value = null;
    files.value = [];
    folder.value = null;
    assets.value = [];
    phase.value = "pick";
    reelAssetId.value = null;
    pickOpen.value = false;
    trayOpen.value = false;
    trayCollapsed.value = false;
    trayHeight.value = 0;
    trayToastDismissed.value = false;
    cancelledAssetIds.value = [];
    selectedAssetIds.value = [];
    resumeModal.value = false;
    uploadError.value = null;
    uploadStarted.value = false;
    retryReady.value = false;
    retryingAssetId.value = null;
    pickExit.value = null;
    snackbar.hideSnackbar();
  }

  return {
    visible,
    name,
    brief,
    agentConnectionId,
    files,
    folder,
    assets,
    phase,
    reelAssetId,
    pickOpen,
    trayOpen,
    trayCollapsed,
    trayHeight,
    trayToastDismissed,
    resumeModal,
    uploadError,
    uploadStarted,
    uploadingProjectId,
    retryReady,
    retryingAssetId,
    reelAsset,
    coverUrl,
    counts,
    brollCount,
    doneCount,
    uploadTotal,
    overallPercent,
    selectedAssetCount,
    isAssetCancelled,
    isAssetSelected,
    toggleAssetSelected,
    clearAssetSelection,
    removeSelectedAssets,
    removeAssets,
    present,
    selectReel,
    confirmPick,
    backToFiles,
    finishPickExit,
    consumeResume,
    cancelAsset,
    retryAsset,
    abandonUpload,
    showTray,
    hideTray,
    dismissTrayToast,
    toggleTrayCollapsed,
    collapseTray,
    openSavedProject,
    clear,
  };
});
