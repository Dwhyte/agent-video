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
}));

vi.mock("@pinia/colada", () => ({ useQueryCache: () => ({ invalidateQueries: vi.fn() }) }));
vi.mock("~/composables/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: mocks.notify, hideSnackbar: vi.fn() }) }));
vi.mock("~/features/review/queries", () => ({ REVIEW_KEYS: { project: (id: string) => ["review", id] } }));
vi.mock("~/features/studio/queries", () => ({ STUDIO_KEYS: { projects: () => ["projects"] } }));
vi.mock("~/lib/directUpload", () => ({ UploadCancelledError: class extends Error {} }));
vi.mock("~/lib/folderMedia", () => ({ mediaKind: (file: File) => file.type === "image/png" ? "image" : "video" }));
vi.mock("~/lib/mediaPreview", () => ({ captureVideoPoster: async () => null, decodeObjectUrl: async () => true, probeVideoDuration: async () => 8 }));
vi.mock("~/lib/studioRawUpload", () => ({
  abortStudioUploadFile: vi.fn(),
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
  vi.stubGlobal("useRouter", () => ({ currentRoute: route, push: mocks.push }));
  vi.stubGlobal("useNuxtApp", () => ({ $trpc: {
    studio: { createLibraryReel: { mutate: mocks.create } },
    review: { setOriginal: { mutate: mocks.setOriginal }, setCover: { mutate: mocks.setCover } },
  } }));
  mocks.setOriginal.mockResolvedValue(undefined);
  mocks.setCover.mockResolvedValue(undefined);
});

afterEach(() => vi.unstubAllGlobals());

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

it("opens the real player while uploads are still running", async () => {
  let finishUpload = () => {};
  const pendingUpload = new Promise<void>((resolve) => { finishUpload = resolve; });
  mocks.upload.mockImplementation(async (callbacks: UploadCallbacks) => {
    await pendingUpload;
    completeUpload(callbacks);
  });
  let finishCover = () => {};
  mocks.setCover.mockReturnValue(new Promise<void>((resolve) => { finishCover = resolve; }));
  const draft = startDraft();

  await vi.waitFor(() => expect(mocks.upload).toHaveBeenCalled());
  expect(route.value.path).toBe("/editing/review/saved-project");
  expect(mocks.setCover).not.toHaveBeenCalled();
  expect(draft.trayOpen).toBe(true);
  expect(draft.visible).toBe(true);

  finishUpload();
  await vi.waitFor(() => expect(mocks.setCover).toHaveBeenCalled());
  finishCover();
  await vi.waitFor(() => expect(draft.visible).toBe(false));
  expect(mocks.push).toHaveBeenCalledWith("/editing/review/saved-project");
});

it("keeps the upload tray available on failure and opens the same project after retry", async () => {
  mocks.upload.mockImplementationOnce(({ files, onFileFailed }: UploadCallbacks) => onFileFailed(files[0]!.id));
  mocks.upload.mockImplementation(completeUpload);
  const draft = startDraft();

  await vi.waitFor(() => expect(draft.retryReady).toBe(true));
  expect(draft.trayOpen).toBe(true);
  expect(route.value.path).toBe("/editing/review/saved-project");

  await draft.retryAsset(draft.assets[0]!.id);
  expect(mocks.create).toHaveBeenCalledTimes(1);
  expect(mocks.push).toHaveBeenCalledWith("/editing/review/saved-project");
  expect(draft.visible).toBe(false);
});

it("offers the saved project again when navigation fails", async () => {
  mocks.upload.mockImplementation(completeUpload);
  mocks.push.mockRejectedValueOnce(new Error("Navigation failed")).mockRejectedValueOnce(new Error("Navigation failed"));
  const draft = startDraft();

  await vi.waitFor(() => expect(mocks.notify).toHaveBeenLastCalledWith(expect.stringContaining("Open project"), "error"));
  expect(draft.phase).toBe("ready");
  expect(draft.visible).toBe(true);

  await draft.openSavedProject();
  expect(draft.visible).toBe(false);
});

it("opens the project overview when the upload has no video", async () => {
  mocks.upload.mockImplementation(completeUpload);
  const draft = startDraft(new File(["image"], "still.png", { type: "image/png" }));

  await vi.waitFor(() => expect(draft.visible).toBe(false));
  expect(mocks.setOriginal).not.toHaveBeenCalled();
  expect(mocks.push).toHaveBeenCalledWith("/editing/projects/saved-project");
});

it("keeps the reel picker open until the review page is reached", async () => {
  let finishNavigation = () => {};
  mocks.push.mockImplementation(async (path: string) => {
    await new Promise<void>((resolve) => { finishNavigation = resolve; });
    route.value = { ...route.value, path };
  });
  mocks.upload.mockImplementation(async () => {
    expect(route.value.path).toBe("/editing/review/saved-project");
    expect(draft.pickOpen).toBe(false);
    expect(draft.trayOpen).toBe(true);
  });
  const draft = useProjectDraftStore();
  draft.present({
    name: "Two clips",
    brief: "",
    files: [new File(["first"], "first.mp4"), new File(["second"], "second.mp4")],
    sources: [],
    folder: null,
  });

  await vi.waitFor(() => expect(draft.pickOpen).toBe(true));
  draft.confirmPick();
  await vi.waitFor(() => expect(mocks.push).toHaveBeenCalled());

  expect(draft.pickOpen).toBe(true);
  expect(draft.trayOpen).toBe(false);
  expect(mocks.upload).not.toHaveBeenCalled();

  finishNavigation();
  await vi.waitFor(() => expect(mocks.upload).toHaveBeenCalled());
  expect(draft.pickOpen).toBe(false);
  expect(draft.trayOpen).toBe(true);
});
