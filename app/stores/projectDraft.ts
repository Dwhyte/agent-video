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
  imageThumbnail,
  probeVideo,
} from "~/lib/mediaPreview";
import { pickReel } from "~/lib/pickReel";
import {
  abortStudioUploadFile,
  cancelActiveStudioUpload,
  uploadStudioFiles,
} from "~/lib/studioRawUpload";
import { toUserMessage } from "~/lib/toUserMessage";
import { isUploadSizeAllowed } from "#shared/uploadLimits";
import { workspaceHome, workspaceReel } from "#shared/workspacePaths";

export type DraftAssetKind = MediaKind | "file";

/** pick: still in the New reel form. upload: sending. ready: every file landed. */
export type DraftPhase = "pick" | "upload" | "ready";

export type DraftAsset = {
  id: string;
  name: string;
  kind: DraftAssetKind;
  previewUrl: string | null;
  pickerUrl: string | null;
  /**
   * For the upload strip. Images: a small JPEG made at tile size. Videos: the local file, so the
   * strip can show a first frame before the poster (pickerUrl) is ready.
   */
  thumbUrl: string | null;
  durationSeconds: number | null;
  /** Frame size, once probed (videos). */
  width: number | null;
  height: number | null;
  /** 0 until the file has been read (folder sources are read lazily). */
  sizeBytes: number;
  percent: number;
  revealed: boolean;
  failed: boolean;
  /** Every byte is up; waiting on the server to confirm it. */
  finishing?: boolean;
  /** Failed because it stopped moving, not because the server said no. */
  stalled?: boolean;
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

export type LocalVideo = {
  name: string;
  posterUrl: string | null;
  durationSeconds: number | null;
  width: number | null;
  height: number | null;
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
  /**
   * A folder with several videos: their local posters, lengths and shapes, kept past clear() so
   * the player's "Which one is the reel?" picker has pictures before the server's posters exist.
   * The player releases them.
   */
  const localVideos = ref<{ projectId: string; videos: LocalVideo[] } | null>(null);
  /** Between Upload and the reel being picked (files read, videos probed): the strip waits on a spinner. */
  const preparing = ref(false);
  /**
   * The reel's local file, so the player can show it while it uploads and until the server's
   * preview is ready. Outlives clear(); the player releases it.
   */
  const reelPreview = ref<{ projectId: string; url: string } | null>(null);

  let uploadGeneration = 0;
  let fileRead: Promise<void> = Promise.resolve();
  let coverSet = false;
  /** When each file on its way up last moved. A file that sits still this long is stuck. */
  const lastMoved = new Map<string, number>();
  const STALL_MS = 30_000;
  let activeRuns = 0;
  let stallTimer: ReturnType<typeof setInterval> | undefined;
  const resolvedFiles = new Map<string, File>();
  let target: UploadTarget | null = null;
  let workspaceSlug = "";
  let uploadDestination: string | null = null;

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

  const bytes = computed(() => {
    let total = 0;
    let sent = 0;

    for (const asset of assets.value) {
      if (isAssetCancelled(asset.id)) {
        continue;
      }

      total += asset.sizeBytes;
      sent += asset.revealed ? asset.sizeBytes : (asset.sizeBytes * asset.percent) / 100;
    }

    return { total, sent: Math.round(sent) };
  });

  /** The file on its way up right now: the first one not finished, in upload order. */
  const currentAsset = computed(
    () =>
      uploadOrder().find(
        (asset) => !isAssetCancelled(asset.id) && !asset.revealed && !asset.failed,
      ) ?? null,
  );

  /** Upload order (the reel first), without cancelled files: the player's strip. */
  const uploadQueue = computed(() => uploadOrder().filter((asset) => !isAssetCancelled(asset.id)));

  const failedCount = computed(
    () => assets.value.filter((asset) => asset.failed && !isAssetCancelled(asset.id)).length,
  );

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
      revokeUrl(asset.thumbUrl);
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
    patchAsset(assetId, { sizeBytes: file.size });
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
      revokeUrl(asset.thumbUrl);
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

    patchAsset(assetId, { revealed: true, failed: false, stalled: false, finishing: false, percent: 100 });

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

  /** Small tile thumbnails for images, three at a time, newest request first in line. */
  const thumbQueue: string[] = [];
  let thumbsRunning = 0;

  function queueImageThumb(assetId: string, generation: number): void {
    thumbQueue.push(assetId);
    pumpThumbs(generation);
  }

  function pumpThumbs(generation: number): void {
    while (thumbsRunning < 3 && thumbQueue.length > 0) {
      const assetId = thumbQueue.shift()!;
      const file = fileForAsset(assetId);

      if (!file || generation !== uploadGeneration) {
        continue;
      }

      thumbsRunning += 1;
      void imageThumbnail(file)
        .then((url) => {
          const current = assets.value.find((entry) => entry.id === assetId);

          if (!url || generation !== uploadGeneration || !current) {
            revokeUrl(url);
            return;
          }

          revokeUrl(current.thumbUrl);
          patchAsset(assetId, { thumbUrl: url });
        })
        .finally(() => {
          thumbsRunning -= 1;
          pumpThumbs(generation);
        });
    }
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
      while (running < 3 && pending.length > 0) {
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
          const probe = await probeVideo(file);

          if (generation !== uploadGeneration) {
            return;
          }

          patchAsset(assetId, { durationSeconds: probe.duration, width: probe.width, height: probe.height });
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
          queueImageThumb(asset.id, generation);
        }

        if (asset.kind === "video") {
          patchAsset(asset.id, { thumbUrl: URL.createObjectURL(file) });
          posters.enqueue(asset.id, file);
        }
      } catch {
        // This file stays out of the upload.
      }
    }
  }

  async function loadPosters(assetIds: string[], generation: number): Promise<void> {
    const pending = [...assetIds];
    const workerCount = Math.min(3, pending.length);

    await Promise.all(
      Array.from({ length: workerCount }, async () => {
        while (pending.length > 0) {
          const assetId = pending.shift();

          if (assetId === undefined || generation !== uploadGeneration) {
            return;
          }

          const file = fileForAsset(assetId);

          if (file) {
            const probe = await probeVideo(file);

            if (generation === uploadGeneration) {
              patchAsset(assetId, { durationSeconds: probe.duration, width: probe.width, height: probe.height });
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

    try {
      await router.push(uploadDestination);
    } catch {
      // The upload carries on; the reel is on Home and the tray still shows progress.
    }
  }

  /** Every file landed (or was cancelled): done. Failures keep the tray up for retry. */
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

    if (target) {
      await queryCache.invalidateQueries({ key: REVIEW_KEYS.project(target.projectId) });
    }

    keepLocalVideos();

    // Left the reel while it uploaded: say it's done.
    if (uploadDestination && router.currentRoute.value.path !== uploadDestination) {
      snackbar.showSnackbar(`${name.value} is uploaded.`, "success");
    }

    clear();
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

    // Several videos: the user picks the reel in the player, so only the cover is set here.
    if (asset.kind === "video" && counts.value.videos === 1) {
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
    const current = assets.value.find((asset) => asset.id === fileId);

    // Called stuck and stopped: a late event from the dead request doesn't bring it back.
    if (current?.stalled) {
      return;
    }

    const before = current?.percent;

    if (before !== shown || !lastMoved.has(fileId)) {
      lastMoved.set(fileId, Date.now());
    }

    patchAsset(fileId, { percent: shown, failed: false, stalled: false });
  }

  /**
   * Nothing in from a file for STALL_MS: call it stuck, stop its request (the server drops the
   * half-made take) and let the rest carry on. Once they're done it shows up with Retry and Skip.
   * The confirm step has its own timeout and retry in the uploader, so only sending is watched.
   */
  function checkStalls(): void {
    const now = Date.now();

    for (const [fileId, at] of lastMoved) {
      if (now - at < STALL_MS) {
        continue;
      }

      lastMoved.delete(fileId);

      if (isAssetCancelled(fileId)) {
        continue;
      }

      patchAsset(fileId, { failed: true, stalled: true, finishing: false, revealed: false, percent: 0 });
      abortStudioUploadFile(fileId);
    }
  }

  /** Watch for stuck files while a run is going; the returned stop is safe to call per run. */
  function watchStalls(): () => void {
    activeRuns += 1;
    stallTimer ??= setInterval(checkStalls, 5000);

    return () => {
      activeRuns -= 1;

      if (activeRuns <= 0) {
        activeRuns = 0;
        clearInterval(stallTimer);
        stallTimer = undefined;
      }
    };
  }

  async function runUpload(
    batch: { id: string; file: File }[],
    generation: number,
  ): Promise<void> {
    if (!target) {
      return;
    }

    const finishTakes: Promise<void>[] = [];
    const stopWatching = watchStalls();

    try {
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
        onFileFinishing: (fileId) => {
          lastMoved.delete(fileId);

          if (generation === uploadGeneration && !isAssetCancelled(fileId)) {
            patchAsset(fileId, { finishing: true });
          }
        },
        onFileFailed: (fileId) => {
          lastMoved.delete(fileId);

          if (generation !== uploadGeneration || isAssetCancelled(fileId)) {
            return;
          }

          patchAsset(fileId, { failed: true, finishing: false, revealed: false, percent: 0 });
        },
        onFileComplete: (fileId, takeId) => {
          lastMoved.delete(fileId);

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
    } finally {
      stopWatching();
    }
  }

  /**
   * Probe every video and put the best guess at the reel first in line. With one video that's
   * the reel; with several, the user picks in the player once they've landed.
   */
  async function chooseReel(generation: number): Promise<void> {
    const videos = assets.value.filter(
      (asset) => asset.kind === "video" && !isAssetCancelled(asset.id),
    );

    if (videos.length <= 1) {
      reelAssetId.value = videos[0]?.id ?? null;
      return;
    }

    const probed = await Promise.all(
      videos.map(async (asset) => {
        const file = fileForAsset(asset.id);
        const probe = file ? await probeVideo(file, 5000) : { duration: null, width: null, height: null };
        return { id: asset.id, name: asset.name, probe };
      }),
    );

    if (generation !== uploadGeneration) {
      return;
    }

    for (const { id, probe } of probed) {
      patchAsset(id, { durationSeconds: probe.duration, width: probe.width, height: probe.height });
    }

    reelAssetId.value = pickReel(probed)?.id ?? videos[0]?.id ?? null;
  }

  /** Undo a reel made for an upload that can't go ahead, and put the form back up. */
  async function abandonCreatedReel(message: string): Promise<void> {
    const reelId = target?.reelId;
    target = null;
    uploadingProjectId.value = null;

    if (reelId) {
      await $trpc.review.trashReel.mutate({ reelId }).catch(() => undefined);
    }

    if (uploadDestination && router.currentRoute.value.path === uploadDestination) {
      await router.replace(workspaceHome(workspaceSlug)).catch(() => undefined);
    }

    uploadDestination = null;
    void queryCache.invalidateQueries({ key: STUDIO_KEYS.projects() });
    reopenAfterUploadFailure(message);
  }

  /**
   * Upload goes straight to the reel: make it, open it, then read the files, pick the reel video
   * and send everything while the player shows the strip.
   */
  async function startUpload(): Promise<void> {
    if (uploadStarted.value) {
      return;
    }

    uploadStarted.value = true;
    phase.value = "upload";
    preparing.value = true;
    uploadError.value = null;
    const generation = uploadGeneration;

    try {
      const trimmedName = name.value.trim();
      const created = await $trpc.studio.createLibraryReel.mutate({
        name: trimmedName !== "" ? trimmedName : "Untitled",
        brief: brief.value.trim() === "" ? null : brief.value.trim(),
        filename: assets.value.find((asset) => asset.kind === "video")?.name ?? assets.value[0]?.name ?? trimmedName,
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
      uploadDestination = workspaceReel(workspaceSlug, created.projectId);
      void queryCache.invalidateQueries({ key: STUDIO_KEYS.projects() });
      await openUploadDestination();

      if (generation !== uploadGeneration) {
        return;
      }

      await fileRead;

      if (generation !== uploadGeneration) {
        return;
      }

      await chooseReel(generation);

      if (generation !== uploadGeneration) {
        return;
      }

      preparing.value = false;

      // Every reel is a video; the form checks this too.
      if (!reelAssetId.value) {
        await abandonCreatedReel("Add a video. It becomes the reel.");
        return;
      }

      const pending = pendingFiles();

      if (pending.length === 0) {
        await abandonCreatedReel("Add at least one file.");
        return;
      }

      const reelFile = fileForAsset(reelAssetId.value);

      if (reelFile && reelAsset.value?.kind === "video") {
        revokeUrl(reelPreview.value?.url ?? null);
        reelPreview.value = { projectId: created.projectId, url: URL.createObjectURL(reelFile) };
      }

      await runUpload(pending, generation);

      if (generation !== uploadGeneration) {
        return;
      }

      await settleTray();
    } catch (error: unknown) {
      preparing.value = false;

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

  /** Hand the videos' posters to the reel picker; clear() then leaves those URLs alone. */
  function keepLocalVideos(): void {
    const videos = assets.value.filter((asset) => asset.kind === "video" && !isAssetCancelled(asset.id));

    if (!target || videos.length < 2) {
      return;
    }

    releaseLocalVideos(localVideos.value?.projectId ?? "");
    localVideos.value = {
      projectId: target.projectId,
      videos: videos.map((asset) => ({
        name: asset.name,
        posterUrl: asset.pickerUrl,
        durationSeconds: asset.durationSeconds,
        width: asset.width,
        height: asset.height,
      })),
    };
    const kept = new Set(videos.map((asset) => asset.id));
    assets.value = assets.value.map((asset) => (kept.has(asset.id) ? { ...asset, pickerUrl: null } : asset));
  }

  function releaseLocalVideos(projectId: string): void {
    if (localVideos.value?.projectId !== projectId) {
      return;
    }

    for (const video of localVideos.value.videos) {
      revokeUrl(video.posterUrl);
    }

    localVideos.value = null;
  }

  /** The player calls this once the server's preview plays, or when it leaves the reel. */
  function releaseReelPreview(projectId: string): void {
    if (reelPreview.value?.projectId !== projectId) {
      return;
    }

    revokeUrl(reelPreview.value.url);
    reelPreview.value = null;
  }

  function present(input: DraftInput): void {
    uploadGeneration += 1;
    revokePreviews();
    resolvedFiles.clear();
    coverSet = false;
    uploadingProjectId.value = null;
    uploadDestination = null;
    target = null;
    workspaceSlug = String(router.currentRoute.value.params.workspace ?? "");

    const trimmedName = input.name.trim().slice(0, 120);
    name.value = trimmedName !== "" ? trimmedName : "Untitled";
    brief.value = input.brief;
    agentConnectionId.value = input.agentConnectionId ?? null;
    folder.value = input.folder;
    uploadError.value = null;
    uploadStarted.value = false;
    preparing.value = false;
    thumbQueue.length = 0;
    retryReady.value = false;
    retryingAssetId.value = null;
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
        thumbUrl: null,
        durationSeconds: null,
        width: null,
        height: null,
        sizeBytes: 0,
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
          thumbUrl: kind === "video" ? URL.createObjectURL(file) : null,
          durationSeconds: null,
          width: null,
          height: null,
          sizeBytes: file.size,
          percent: 0,
          revealed: false,
          failed: false,
        };
      });
      syncFiles();
      fileRead = Promise.resolve();

      for (const asset of assets.value) {
        if (asset.kind === "image") {
          queueImageThumb(asset.id, uploadGeneration);
        }
      }

      const videoIds = assets.value
        .filter((asset) => asset.kind === "video")
        .map((asset) => asset.id);
      void loadPosters(videoIds, uploadGeneration);
    }

    reelAssetId.value =
      assets.value.find((asset) => asset.kind === "video")?.id ?? null;
    visible.value = true;
    void startUpload();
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
    patchAsset(assetId, { failed: false, stalled: false, finishing: false, percent: 0 });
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

  /**
   * Leave a file that won't go up out of the reel. The rest carries on; if it was the last one
   * holding things up, the upload finishes. The only video left can't be skipped: no reel without it.
   */
  async function skipAsset(assetId: string): Promise<void> {
    const asset = assets.value.find((entry) => entry.id === assetId);

    if (!asset || asset.revealed || retryingAssetId.value === assetId || isAssetCancelled(assetId)) {
      return;
    }

    const videosLeft = assets.value.filter((entry) => entry.kind === "video" && !isAssetCancelled(entry.id)).length;

    if (asset.kind === "video" && videosLeft <= 1) {
      return;
    }

    lastMoved.delete(assetId);
    cancelledAssetIds.value = [...cancelledAssetIds.value, assetId];
    abortStudioUploadFile(assetId);

    if (reelAssetId.value === assetId) {
      reelAssetId.value = assets.value.find((entry) => entry.kind === "video" && !isAssetCancelled(entry.id))?.id ?? null;
    }

    if (retryReady.value && retryingAssetId.value === null) {
      await settleTray();
    }
  }

  /** Retry every failed file, one after another (retryAsset runs one at a time). */
  async function retryFailed(): Promise<void> {
    for (const asset of assets.value.filter((entry) => entry.failed && !isAssetCancelled(entry.id))) {
      await retryAsset(asset.id);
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
    trayOpen.value = false;
    trayCollapsed.value = false;
    trayHeight.value = 0;
    trayToastDismissed.value = false;
    cancelledAssetIds.value = [];
    selectedAssetIds.value = [];
    resumeModal.value = false;
    uploadError.value = null;
    uploadStarted.value = false;
    preparing.value = false;
    thumbQueue.length = 0;
    retryReady.value = false;
    retryingAssetId.value = null;
    lastMoved.clear();
    activeRuns = 0;
    clearInterval(stallTimer);
    stallTimer = undefined;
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
    reelPreview,
    localVideos,
    trayOpen,
    trayCollapsed,
    trayHeight,
    trayToastDismissed,
    resumeModal,
    uploadError,
    uploadStarted,
    preparing,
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
    bytes,
    currentAsset,
    uploadQueue,
    failedCount,
    selectedAssetCount,
    isAssetCancelled,
    isAssetSelected,
    toggleAssetSelected,
    clearAssetSelection,
    removeSelectedAssets,
    removeAssets,
    present,
    releaseReelPreview,
    releaseLocalVideos,
    consumeResume,
    cancelAsset,
    retryAsset,
    retryFailed,
    skipAsset,
    abandonUpload,
    showTray,
    hideTray,
    dismissTrayToast,
    toggleTrayCollapsed,
    collapseTray,
    clear,
  };
});
