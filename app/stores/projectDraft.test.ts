import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { computed, nextTick, ref } from "vue";
import { useProjectDraftStore } from "./projectDraft";

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  upload: vi.fn(),
  setCover: vi.fn(),
  setOriginal: vi.fn(),
  push: vi.fn(),
  notify: vi.fn(),
  probe: vi.fn(),
  trash: vi.fn(),
  replace: vi.fn(),
  abort: vi.fn(),
}));

vi.mock("@pinia/colada", () => ({ useQueryCache: () => ({ invalidateQueries: vi.fn() }) }));
vi.mock("~/composables/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: mocks.notify, hideSnackbar: vi.fn() }) }));
vi.mock("~/features/review/queries", () => ({ REVIEW_KEYS: { project: (id: string) => ["review", id] } }));
vi.mock("~/features/studio/queries", () => ({ STUDIO_KEYS: { projects: () => ["projects"] } }));
vi.mock("~/lib/directUpload", () => ({ UploadCancelledError: class extends Error {} }));
vi.mock("~/lib/folderMedia", () => ({ mediaKind: (file: File) => file.type === "image/png" ? "image" : "video" }));
vi.mock("~/lib/mediaPreview", () => ({ captureVideoPoster: async () => null, decodeObjectUrl: async () => true, imageThumbnail: async () => null, probeVideo: mocks.probe }));
vi.mock("~/lib/pickReel", async () => import("../lib/pickReel"));
vi.mock("~/lib/studioRawUpload", () => ({
  abortStudioUploadFile: mocks.abort,
  cancelActiveStudioUpload: vi.fn(),
  uploadStudioFiles: mocks.upload,
}));
vi.mock("~/lib/toUserMessage", () => ({ toUserMessage: (_error: unknown, fallback: string) => fallback }));
vi.mock("#shared/uploadLimits", () => ({ isUploadSizeAllowed: () => true }));
vi.mock("#shared/workspacePaths", async () => import("../../shared/workspacePaths"));

const route = ref({ path: "/editing/home", params: { workspace: "editing" } });

beforeEach(() => {
  vi.resetAllMocks();
  setActivePinia(createPinia());
  route.value = { path: "/editing/home", params: { workspace: "editing" } };
  mocks.create.mockResolvedValue({ projectId: "saved-project", projectSlug: "project", reelId: "reel-id", reelSlug: "reel" });
  mocks.push.mockImplementation(async (path: string) => {
    route.value = { ...route.value, path };
  });
  vi.stubGlobal("ref", ref);
  vi.stubGlobal("computed", computed);
  vi.stubGlobal("nextTick", nextTick);
  mocks.replace.mockImplementation(async (path: string) => {
    route.value = { ...route.value, path };
  });
  mocks.trash.mockResolvedValue(undefined);
  vi.stubGlobal("useRouter", () => ({ currentRoute: route, push: mocks.push, replace: mocks.replace }));
  vi.stubGlobal("useNuxtApp", () => ({ $trpc: {
    studio: { createLibraryReel: { mutate: mocks.create } },
    review: { setOriginal: { mutate: mocks.setOriginal }, setCover: { mutate: mocks.setCover }, trashReel: { mutate: mocks.trash } },
  } }));
  mocks.setOriginal.mockResolvedValue(undefined);
  mocks.setCover.mockResolvedValue(undefined);
  mocks.probe.mockResolvedValue({ duration: 8, width: 1080, height: 1920 });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function startDraft(file = new File(["video"], "clip.mp4")) {
  const draft = useProjectDraftStore();
  draft.present({ name: "Test upload", brief: "", files: [file], sources: [], folder: null });
  return draft;
}

type UploadCallbacks = {
  files: { id: string }[];
  onFileComplete: (fileId: string, takeId: string) => void;
  onFileFailed: (fileId: string) => void;
};

function completeUpload({ files, onFileComplete }: UploadCallbacks): void {
  onFileComplete(files[0]!.id, "saved-take");
}

it("opens the reel player before the upload starts and stays there until it lands", async () => {
  let finishUpload = () => {};
  const pendingUpload = new Promise<void>((resolve) => { finishUpload = resolve; });
  mocks.upload.mockImplementation(async (callbacks: UploadCallbacks) => {
    expect(route.value.path).toBe("/editing/reels/saved-project");
    await pendingUpload;
    completeUpload(callbacks);
  });
  const draft = startDraft();

  await vi.waitFor(() => expect(mocks.upload).toHaveBeenCalled());
  expect(draft.trayOpen).toBe(false);
  expect(draft.uploadingProjectId).toBe("saved-project");
  expect(draft.reelPreview?.projectId).toBe("saved-project");

  finishUpload();
  await vi.waitFor(() => expect(draft.visible).toBe(false));
  expect(mocks.setOriginal).toHaveBeenCalledWith({ projectId: "saved-project", takeId: "saved-take" });
  expect(mocks.push).toHaveBeenCalledTimes(1);
  // The player still needs the local preview until the server's is ready.
  expect(draft.reelPreview?.projectId).toBe("saved-project");
  draft.releaseReelPreview("saved-project");
  expect(draft.reelPreview).toBeNull();
});

it("keeps the upload tray available on failure and finishes after retry", async () => {
  mocks.upload.mockImplementationOnce(({ files, onFileFailed }: UploadCallbacks) => onFileFailed(files[0]!.id));
  mocks.upload.mockImplementation(completeUpload);
  const draft = startDraft();

  await vi.waitFor(() => expect(draft.retryReady).toBe(true));
  expect(draft.trayOpen).toBe(true);
  expect(draft.failedCount).toBe(1);
  expect(route.value.path).toBe("/editing/reels/saved-project");

  await draft.retryAsset(draft.assets[0]!.id);
  expect(mocks.create).toHaveBeenCalledTimes(1);
  expect(draft.visible).toBe(false);
});

it("tells you the reel landed when you left it while uploading", async () => {
  mocks.upload.mockImplementation(async (callbacks: UploadCallbacks) => {
    route.value = { ...route.value, path: "/editing/home" };
    completeUpload(callbacks);
  });
  const draft = startDraft();

  await vi.waitFor(() => expect(draft.visible).toBe(false));
  expect(mocks.notify).toHaveBeenCalledWith("Test upload is uploaded.", "success");
  expect(mocks.push).toHaveBeenCalledTimes(1);
});

it("opens the reel before the files are read, and backs out if there's no video", async () => {
  const draft = startDraft(new File(["image"], "still.png", { type: "image/png" }));

  await vi.waitFor(() => expect(draft.uploadError).toBe("Add a video. It becomes the reel."));
  expect(mocks.push).toHaveBeenCalledWith("/editing/reels/saved-project");
  expect(mocks.trash).toHaveBeenCalledWith({ reelId: "reel-id" });
  expect(route.value.path).toBe("/editing/home");
  expect(mocks.upload).not.toHaveBeenCalled();
  expect(draft.uploadStarted).toBe(false);
  expect(draft.uploadingProjectId).toBeNull();
});

it("makes the longest vertical video the reel and uploads it first", async () => {
  const lengths: Record<string, { duration: number; width: number; height: number }> = {
    "wide-long.mp4": { duration: 90, width: 1920, height: 1080 },
    "tall-short.mp4": { duration: 12, width: 1080, height: 1920 },
    "tall-long.mp4": { duration: 42, width: 1080, height: 1920 },
  };
  mocks.probe.mockImplementation(async (file: File) => lengths[file.name]);
  mocks.upload.mockImplementation(async () => undefined);
  const draft = useProjectDraftStore();
  draft.present({
    name: "Folder",
    brief: "",
    files: Object.keys(lengths).map((name) => new File([name], name)),
    sources: [],
    folder: null,
  });

  await vi.waitFor(() => expect(mocks.upload).toHaveBeenCalled());
  expect(draft.reelAsset?.name).toBe("tall-long.mp4");
  const sent = mocks.upload.mock.calls[0]![0].files as { id: string }[];
  expect(sent[0]!.id).toBe(draft.reelAssetId);
});

it("counts bytes sent as progress comes in", async () => {
  let report: (percent: number) => void = () => {};
  let finish = () => {};
  mocks.upload.mockImplementation(async ({ files, onFileProgress }: UploadCallbacks & { onFileProgress: (id: string, percent: number) => void }) => {
    report = (percent) => onFileProgress(files[0]!.id, percent);
    await new Promise<void>((resolve) => { finish = resolve; });
  });
  const draft = startDraft(new File([new Uint8Array(1000)], "clip.mp4"));

  await vi.waitFor(() => expect(mocks.upload).toHaveBeenCalled());
  expect(draft.bytes).toEqual({ sent: 0, total: 1000 });
  report(40);
  expect(draft.bytes.sent).toBe(400);
  expect(draft.currentAsset?.percent).toBe(40);
  finish();
});

it("leaves the reel unset when a folder has several videos, and keeps their posters for the picker", async () => {
  mocks.upload.mockImplementation(async ({ files, onFileComplete }: UploadCallbacks) => {
    files.forEach((file, index) => onFileComplete(file.id, `take-${index}`));
  });
  const draft = useProjectDraftStore();
  draft.present({
    name: "Folder",
    brief: "",
    files: [new File(["a"], "IMG_4471.MOV"), new File(["b"], "Editing Style.MP4")],
    sources: [],
    folder: null,
  });

  await vi.waitFor(() => expect(draft.visible).toBe(false));
  expect(mocks.setOriginal).not.toHaveBeenCalled();
  expect(mocks.setCover).toHaveBeenCalledTimes(1);
  expect(draft.localVideos?.projectId).toBe("saved-project");
  expect(draft.localVideos?.videos.map((video) => video.name).sort()).toEqual(["Editing Style.MP4", "IMG_4471.MOV"]);
});

type ProgressCallbacks = UploadCallbacks & { onFileProgress: (id: string, percent: number) => void };

/** The first file lands; every other one sends a little and then sits there until it's stopped. */
function oneLandsRestHang(): void {
  mocks.upload.mockImplementationOnce(async ({ files, onFileComplete, onFileProgress }: ProgressCallbacks) => {
    const [first, ...rest] = files;
    onFileComplete(first!.id, "take-0");
    rest.forEach((file) => onFileProgress(file.id, 20));
    await new Promise<void>((resolve) => mocks.abort.mockImplementation(resolve));
  });
}

it("calls a file stuck when it stops moving, then lets you skip it", async () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
  oneLandsRestHang();
  const draft = useProjectDraftStore();
  draft.present({
    name: "Folder",
    brief: "",
    files: [new File(["a"], "a.mp4"), new File(["b"], "b.mp4")],
    sources: [],
    folder: null,
  });

  await vi.waitFor(() => expect(mocks.upload).toHaveBeenCalled());
  const stuckId = (mocks.upload.mock.calls[0]![0].files as { id: string }[])[1]!.id;
  vi.advanceTimersByTime(35_000);

  await vi.waitFor(() => expect(draft.retryReady).toBe(true));
  expect(mocks.abort).toHaveBeenCalledWith(stuckId);
  const stuck = draft.assets.find((asset) => asset.id === stuckId)!;
  expect(stuck.failed).toBe(true);
  expect(stuck.stalled).toBe(true);

  await draft.skipAsset(stuckId);
  expect(draft.visible).toBe(false);
});

it("won't skip the only video, but a retry finishes it", async () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
  mocks.upload.mockImplementationOnce(async ({ files, onFileProgress }: ProgressCallbacks) => {
    onFileProgress(files[0]!.id, 50);
    await new Promise<void>((resolve) => mocks.abort.mockImplementation(resolve));
  });
  mocks.upload.mockImplementation(completeUpload);
  const draft = startDraft();

  await vi.waitFor(() => expect(mocks.upload).toHaveBeenCalled());
  vi.advanceTimersByTime(35_000);
  await vi.waitFor(() => expect(draft.retryReady).toBe(true));

  const id = draft.assets[0]!.id;
  await draft.skipAsset(id);
  expect(draft.visible).toBe(true);
  expect(draft.isAssetCancelled(id)).toBe(false);

  await draft.retryAsset(id);
  expect(draft.visible).toBe(false);
});

it("doesn't call a slow but moving file stuck", async () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
  let report: (percent: number) => void = () => {};
  mocks.upload.mockImplementation(async ({ files, onFileProgress }: ProgressCallbacks) => {
    report = (percent) => onFileProgress(files[0]!.id, percent);
    await new Promise(() => {});
  });
  const draft = startDraft();

  await vi.waitFor(() => expect(mocks.upload).toHaveBeenCalled());
  for (let percent = 1; percent <= 6; percent += 1) {
    report(percent);
    vi.advanceTimersByTime(20_000);
  }

  expect(mocks.abort).not.toHaveBeenCalled();
  expect(draft.assets[0]!.failed).toBe(false);
});
