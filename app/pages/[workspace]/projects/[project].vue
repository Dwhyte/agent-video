<script setup lang="ts">
import FadeArc from "~/components/FadeArc.vue";
import { downloadFiles } from "~/lib/downloadFile";
import type { AppTopBar } from "~/composables/useAppChrome";
import AgentMark from "~/components/onboarding/AgentMark.vue";
import CrumbBar from "~/components/shell/CrumbBar.vue";
import { useQueryCache } from "@pinia/colada";
import { UploadCancelledError } from "~/lib/directUpload";
import { uploadStudioFiles } from "~/lib/studioRawUpload";
import { isNotFoundError, toUserMessage } from "~/lib/toUserMessage";
import { useProjectReview } from "~/features/review/queries";
import { REVIEW_KEYS } from "~/features/review/queries";
import { STUDIO_KEYS } from "~/features/studio/queries";
import { useDeleteProject, useDeleteProjectTakes, useRenameProject, useSetProjectAgent, useSetProjectOriginal } from "~/features/review/mutations";
import {
  assetCounts,
  assetKind,
  buildProjectPage,
  filterAssets,
  type AssetFilter,
  type AssetSort,
  type ProjectTab,
  type ProjectUploadTile,
} from "~/features/review/projectPage";
import { workspaceHome, workspaceConnections, workspaceTake } from "#shared/workspacePaths";

definePageMeta({
  layout: "app",
  middleware: ["auth", "workspace"],
});

const route = useRoute();
const router = useRouter();
const projectId = computed(() => String(route.params.project ?? ""));
const workspaceSlug = computed(() => String(route.params.workspace ?? ""));
const leaving = ref(false);
const { data: review, error, refetch } = useProjectReview(projectId, () => !leaving.value);
const { projectSettingsRequest } = useAppChrome();
const { showSnackbar } = useSnackbar();
const cache = useQueryCache();
const renameProject = useRenameProject();
const deleteProject = useDeleteProject();
const deleteTakes = useDeleteProjectTakes();
const setAgent = useSetProjectAgent();
const setOriginal = useSetProjectOriginal();
const makingMain = ref(false);

const desktop = ref(true);
const retrying = ref(false);
const pickingId = ref<string | null>(null);
const NAME_SAVE_MS = 1200;

const nameDraft = ref("");
const savingName = ref(false);
const acknowledgedName = ref<string | null>(null);
let nameSaveTimer: number | null = null;
let nameSaveRequest = 0;
const filter = ref<AssetFilter>("all");
const phoneTypes = ref<AssetFilter[]>([]);
const usedOnly = ref(false);
const sort = ref<AssetSort>("new");
const query = ref("");
const selecting = ref(false);
const picked = ref<string[]>([]);
const assetId = ref<string | null>(null);
const assetOpen = ref(false);
const agentOpen = ref(false);
const moreOpen = ref(false);
const filterOpen = ref(false);
const trashOpen = ref(false);
const trashMode = ref<"assets" | "project">("assets");
const trashIds = ref<string[] | null>(null);

const model = computed(() => (review.value ? buildProjectPage(review.value) : null));
const {
  phase: firstCutPhase,
  elapsed: firstCutElapsed,
} = useFirstCut(computed(() => model.value?.firstCut ?? null));

async function copyFirstCutPrompt(): Promise<void> {
  const cut = model.value?.firstCut;

  if (!cut) {
    return;
  }

  try {
    await navigator.clipboard.writeText(cut.clipboard);
  } catch {
    showSnackbar("Couldn't copy. Select the prompt and copy it yourself.", "error");
    return;
  }

  showSnackbar(`Prompt copied. Paste it in ${model.value?.agent?.name ?? "your agent"}.`, "success");
}
const homeTo = computed(() => workspaceHome(workspaceSlug.value));
const connectionsTo = computed(() => workspaceConnections(workspaceSlug.value));

const tab = computed<ProjectTab>({
  get() {
    const value = route.query.tab;
    if (value === "versions" || value === "assets" || value === "settings") {
      return value;
    }

    return "overview";
  },
  set(value) {
    void router.replace({ query: { ...route.query, tab: value === "overview" ? undefined : value } });
  },
});

const visibleAssets = computed(() => {
  const assets = model.value?.assets ?? [];

  if (desktop.value) {
    return filterAssets(assets, filter.value, query.value, false, sort.value);
  }

  return filterAssets(assets, phoneTypes.value, "", usedOnly.value, sort.value);
});

const counts = computed(() => assetCounts(model.value?.assets ?? []));
const cutLabel = computed(() => model.value?.latest?.label ?? "this cut");
const selectedAsset = computed(() => model.value?.assets.find((asset) => asset.id === assetId.value) ?? null);
const phoneSummary = computed(() => {
  const labels = phoneTypes.value.map((type) => (type === "broll" ? "B-roll" : type === "gif" ? "GIFs" : type[0]?.toUpperCase() + type.slice(1)));
  const parts = [
    labels.length > 0 ? labels.join(", ") : "",
    usedOnly.value ? `In ${cutLabel.value}` : "",
    sort.value === "old" ? "Oldest first" : "",
    sort.value === "name" ? "Name A–Z" : "",
  ].filter(Boolean);

  return parts.join(" · ") || "Newest first";
});

const displayName = computed(() => nameDraft.value.trim() || model.value?.name || "Project");
const missing = computed(() => !leaving.value && isNotFoundError(error.value));
const loadFailed = computed(() => !leaving.value && !missing.value && Boolean(error.value) && !review.value);
const loadErrorMessage = computed(() => toUserMessage(error.value, "Something went wrong loading this project."));

const topBar = computed<AppTopBar>(() => {
  if (missing.value) {
    return { kind: "project", name: "Not found", homeTo: homeTo.value, agent: null, emptyAgent: "" };
  }

  if (loadFailed.value) {
    return { kind: "project", name: "Project", homeTo: homeTo.value, agent: null, emptyAgent: "" };
  }

  return {
    kind: "project",
    name: displayName.value,
    homeTo: homeTo.value,
    agent: model.value?.agent
      ? {
          name: model.value.agent.name,
          kind: model.value.agent.kind,
          detail: firstCutPhase.value === "making" ? `· working on V1 · ${firstCutElapsed.value}` : model.value.agent.detail,
        }
      : null,
    emptyAgent: model.value?.latest ? "No agent picked" : "No agent connected",
  };
});

usePageTopBar(topBar);

// Phone header (2d): back, then the agent mark and ⋯ with no wells behind them.
const statusMeta = computed(() => [model.value?.agent?.name, model.value?.updatedLabel].filter(Boolean).join(" · "));
const readyLabel = computed(() =>
  model.value?.latest && !model.value.latest.isOriginal ? `${model.value.latest.label} ready to review` : "Ready",
);
const canDownloadAssets = computed(() => Boolean(model.value?.assets.length));

function chooseMore(action: () => void): void {
  moreOpen.value = false;
  action();
}

watch(projectSettingsRequest, (value, previous) => {
  if (value !== previous) {
    tab.value = "settings";
  }
});

watch(tab, () => {
  assetOpen.value = false;
});

watch(
  () => model.value?.name,
  (value, previous) => {
    if (!value) {
      return;
    }

    if (acknowledgedName.value === value) {
      acknowledgedName.value = null;
    }

    if (nameDraft.value === "" || nameDraft.value === previous) {
      nameDraft.value = value;
    }
  },
  { immediate: true },
);

watch(nameDraft, () => {
  const next = nameDraft.value.trim();

  if (!model.value || next === "" || next === model.value.name || next === acknowledgedName.value) {
    clearNameSaveTimer();
    return;
  }

  scheduleNameSave();
});

onScopeDispose(clearNameSaveTimer);

onMounted(() => {
  const media = window.matchMedia("(min-width: 768px)");
  const apply = (): void => {
    desktop.value = media.matches;
  };
  apply();
  media.addEventListener("change", apply);
  onScopeDispose(() => media.removeEventListener("change", apply));
});

function takeTo(id: string): string {
  return workspaceTake(workspaceSlug.value, id);
}

function setTab(next: ProjectTab): void {
  tab.value = next;
}

function cycleSort(): void {
  sort.value = sort.value === "new" ? "old" : sort.value === "old" ? "name" : "new";
}

function togglePicked(id: string): void {
  picked.value = picked.value.includes(id) ? picked.value.filter((item) => item !== id) : [...picked.value, id];
  selecting.value = picked.value.length > 0;
}

function toggleSelect(): void {
  selecting.value = !selecting.value;
  picked.value = [];
}

function selectAllVisible(): void {
  const ids = visibleAssets.value.map((asset) => asset.id);
  const allOn = ids.length > 0 && ids.every((id) => picked.value.includes(id));
  picked.value = allOn ? [] : ids;
  selecting.value = picked.value.length > 0;
}

function openAsset(id: string): void {
  assetId.value = id;
  assetOpen.value = true;
}

async function onUpload(files: File[]): Promise<void> {
  const current = model.value;

  if (!current?.reel) {
    showSnackbar("This project has no reel to upload into.", "error");
    return;
  }

  const before = new Set(uploadRowIds());
  const entries = files.map((file) => ({ id: crypto.randomUUID(), file }));

  uploadTiles.value = [
    ...uploadTiles.value,
    ...entries.map(({ id, file }) => ({
      id,
      filename: file.name,
      kind: assetKind(file.type, file.name),
      percent: 0,
      takeId: null,
    })),
  ];

  try {
    await uploadStudioFiles({
      trpc: useNuxtApp().$trpc,
      target: { projectSlug: current.projectSlug, reelSlug: current.reel.slug },
      files: entries,
      onFileProgress: (id, percent) => {
        patchUploadTile(id, { percent: Math.min(100, Math.round(percent)) });
      },
      onFileComplete: (id, takeId) => {
        // The tile hands over to the real asset once the refetch brings this take in.
        patchUploadTile(id, { percent: 100, takeId });
        void cache.invalidateQueries({ key: REVIEW_KEYS.project(projectId.value) });
      },
      onFileFailed: (id) => {
        dropUploadTiles([id]);
      },
    });
    awaitingUpload.value = { before, count: files.length };
    await Promise.all([
      cache.invalidateQueries({ key: REVIEW_KEYS.root }),
      cache.invalidateQueries({ key: STUDIO_KEYS.root }),
    ]);
  } catch (uploadError) {
    if (!(uploadError instanceof UploadCancelledError)) {
      showSnackbar(toUserMessage(uploadError), "error");
    }
  } finally {
    // Anything that never became a take (failed or cancelled) leaves the grid now.
    dropUploadTiles(entries.filter(({ id }) => !uploadTiles.value.find((tile) => tile.id === id)?.takeId).map(({ id }) => id));
  }
}

// Placeholder tiles for files still sending from this tab.
const uploadTiles = ref<ProjectUploadTile[]>([]);

function patchUploadTile(id: string, patch: Partial<ProjectUploadTile>): void {
  uploadTiles.value = uploadTiles.value.map((tile) => (tile.id === id ? { ...tile, ...patch } : tile));
}

function dropUploadTiles(ids: string[]): void {
  if (ids.length > 0) {
    uploadTiles.value = uploadTiles.value.filter((tile) => !ids.includes(tile.id));
  }
}

watch(model, (page) => {
  const present = new Set(page?.assets.map((asset) => asset.id) ?? []);
  const arrived = uploadTiles.value.filter((tile) => tile.takeId && present.has(tile.takeId)).map((tile) => tile.id);
  dropUploadTiles(arrived);
});

// "Upload complete" waits until the new rows actually show their image.
// TakeUpdated refetches the page as each preview finishes, so this re-runs on its own.
const awaitingUpload = ref<{ before: Set<string>; count: number } | null>(null);

function uploadRowIds(): string[] {
  const page = model.value;
  return page ? [...page.versions.map((row) => `v:${row.id}`), ...page.assets.map((row) => `a:${row.id}`)] : [];
}

watch(
  [awaitingUpload, model],
  () => {
    const pending = awaitingUpload.value;
    const page = model.value;

    if (!pending || !page) {
      return;
    }

    const rows = [
      ...page.versions
        .filter((row) => !pending.before.has(`v:${row.id}`))
        .map((row) => ({
          shown: Boolean(row.coverUrl),
          gaveUp: row.previewState === "failed" || row.previewState === "skipped",
        })),
      ...page.assets
        .filter((row) => !pending.before.has(`a:${row.id}`))
        .map((row) => ({
          shown: Boolean(row.coverUrl) || row.kind === "audio" || row.kind === "file",
          gaveUp: false,
        })),
    ];

    if (rows.length === 0 || !rows.every((row) => row.shown || row.gaveUp)) {
      return;
    }

    awaitingUpload.value = null;

    // A preview that failed shows its own message on the card; no success toast for that.
    if (rows.some((row) => row.shown)) {
      showSnackbar("Upload complete", "success");
    }
  },
  { deep: false },
);

async function downloadIds(ids: string[]): Promise<void> {
  try {
    const files = await Promise.all(ids.map((takeId) => useNuxtApp().$trpc.studio.getDownloadUrl.query({ takeId })));
    await downloadFiles(files);
  } catch (caught) {
    showSnackbar(caught instanceof Error ? caught.message : "Couldn't download that.", "error");
  }
}

function askTrash(mode: "assets" | "project", ids?: string[]): void {
  trashMode.value = mode;
  trashIds.value = ids ?? null;
  trashOpen.value = true;
}

watch(trashOpen, (open) => {
  if (!open) {
    trashIds.value = null;
  }
});

async function confirmTrash(): Promise<void> {
  if (trashMode.value === "project") {
    leaving.value = true;
    await nextTick();

    try {
      await deleteProject.mutateAsync({ projectId: projectId.value });
    } catch (actionError) {
      if (!isNotFoundError(actionError)) {
        leaving.value = false;
        showSnackbar(actionError instanceof Error ? actionError.message : "Could not move that to trash.", "error");
        return;
      }
    }

    trashOpen.value = false;
    await navigateTo(homeTo.value, { replace: true });
    return;
  }

  try {
    const ids = trashIds.value ?? (assetOpen.value && assetId.value ? [assetId.value] : picked.value);
    const count = ids.length;
    await deleteTakes.mutateAsync({ projectId: projectId.value, takeIds: ids });
    trashOpen.value = false;
    assetOpen.value = false;
    selecting.value = false;
    picked.value = [];
    await nextTick();
    showSnackbar(count === 1 ? "Deleted 1 asset" : `Deleted ${count} assets`);
  } catch (actionError) {
    showSnackbar(actionError instanceof Error ? actionError.message : "Could not move that to trash.", "error");
  }
}

async function retryProject(): Promise<void> {
  await refetch();
}

function clearNameSaveTimer(): void {
  if (nameSaveTimer === null) {
    return;
  }

  window.clearTimeout(nameSaveTimer);
  nameSaveTimer = null;
}

function scheduleNameSave(): void {
  clearNameSaveTimer();
  nameSaveTimer = window.setTimeout(() => {
    nameSaveTimer = null;
    void saveName();
  }, NAME_SAVE_MS);
}

async function saveName(): Promise<void> {
  clearNameSaveTimer();
  const next = nameDraft.value.trim();

  if (!model.value || next === "" || next === model.value.name || next === acknowledgedName.value) {
    if (model.value && nameDraft.value !== model.value.name && (next === "" || next === model.value.name)) {
      nameDraft.value = model.value.name;
    }

    return;
  }

  if (savingName.value) {
    scheduleNameSave();
    return;
  }

  const request = ++nameSaveRequest;
  savingName.value = true;

  try {
    await renameProject.mutateAsync({ projectId: projectId.value, name: next });

    if (request !== nameSaveRequest) {
      return;
    }

    acknowledgedName.value = next;

    if (nameDraft.value.trim() === next) {
      showSnackbar("Project renamed");
    }
  } catch (actionError) {
    if (request !== nameSaveRequest || !model.value) {
      return;
    }

    nameDraft.value = model.value.name;
    showSnackbar(actionError instanceof Error ? actionError.message : "Could not rename the project.", "error");
  } finally {
    if (request === nameSaveRequest) {
      savingName.value = false;
      const latest = nameDraft.value.trim();

      if (latest && latest !== next && latest !== model.value?.name && latest !== acknowledgedName.value) {
        scheduleNameSave();
      }
    }
  }
}

async function pickAgent(connectionId: string): Promise<void> {
  pickingId.value = connectionId;

  try {
    await setAgent.mutateAsync({ projectId: projectId.value, connectionId });
    agentOpen.value = false;
  } catch (actionError) {
    showSnackbar(actionError instanceof Error ? actionError.message : "Could not switch the agent.", "error");
  } finally {
    pickingId.value = null;
  }
}

// Before V1 only (model.canChangeMain). Switching after cuts exist needs version lineage first.
async function makeMain(): Promise<void> {
  const takeId = selectedAsset.value?.id;

  if (!takeId || makingMain.value || !model.value?.canChangeMain) {
    return;
  }

  makingMain.value = true;

  try {
    await setOriginal.mutateAsync({ projectId: projectId.value, takeId });
    await cache.invalidateQueries({ key: REVIEW_KEYS.project(projectId.value) });
    showSnackbar("Main video changed", "success");
  } catch (actionError) {
    showSnackbar(toUserMessage(actionError), "error");
  } finally {
    makingMain.value = false;
  }
}

async function retryPreview(): Promise<void> {
  const takeId = model.value?.latest?.id;

  if (!takeId || retrying.value) {
    return;
  }

  retrying.value = true;

  try {
    await useNuxtApp().$trpc.studio.retryShadow.mutate({ takeId });
    await cache.invalidateQueries({ key: REVIEW_KEYS.project(projectId.value) });
  } catch (actionError) {
    showSnackbar(actionError instanceof Error ? actionError.message : "Could not retry the preview.", "error");
  } finally {
    retrying.value = false;
  }
}

function togglePhoneType(type: AssetFilter): void {
  if (type === "all") {
    phoneTypes.value = [];
    return;
  }

  phoneTypes.value = phoneTypes.value.includes(type)
    ? phoneTypes.value.filter((item) => item !== type)
    : [...phoneTypes.value, type];
}

function clearPhoneFilters(): void {
  phoneTypes.value = [];
  usedOnly.value = false;
  sort.value = "new";
}

const trashTitle = computed(() => {
  if (trashMode.value === "project") {
    return `Move ${model.value?.name ?? "this project"} to trash?`;
  }

  const count = assetOpen.value ? 1 : picked.value.length;
  return count === 1 ? "Move 1 asset to trash?" : `Move ${count} assets to trash?`;
});

const allVisiblePicked = computed(() => {
  const ids = visibleAssets.value.map((asset) => asset.id);
  return ids.length > 0 && ids.every((id) => picked.value.includes(id));
});
</script>

<template>
  <div class="absolute inset-0 flex flex-col overflow-hidden bg-page">
    <div v-if="missing" class="flex flex-1 flex-col px-4 pt-16 md:px-8">
      <h1 class="text-[22px] font-semibold tracking-tight">Project was not found</h1>
      <p class="mt-2 max-w-sm text-sm text-fg-3">It may have been deleted, or this link is out of date.</p>
      <UButton :to="homeTo" color="primary" variant="solid" class="mt-6 h-11 self-start px-4">
        Back to projects
      </UButton>
    </div>
    <div v-else-if="loadFailed" class="flex flex-1 flex-col px-4 pt-16 md:px-8">
      <h1 class="text-[22px] font-semibold tracking-tight">Could not load this project</h1>
      <p class="mt-2 max-w-sm text-sm text-fg-3">{{ loadErrorMessage }}</p>
      <UButton type="button" color="primary" variant="solid" class="mt-6 h-11 self-start px-4" @click="retryProject">
        Try again
      </UButton>
    </div>
    <div v-else-if="!model || !review" role="status" class="grid flex-1 place-items-center px-6 text-fg">
      <FadeArc class="size-12" />
      <span class="sr-only">Loading project</span>
    </div>
    <template v-else>
      <div class="flex min-h-0 flex-1 flex-col">
        <div class="md:hidden">
          <CrumbBar safe :history="false" :title="displayName" icon="i-lucide-folder" :fallback="homeTo">
          <button
            type="button"
            :aria-label="model.agent ? `Agent: ${model.agent.name}` : 'Pick an agent'"
            class="flex size-8 items-center justify-center text-fg-3"
            @click="agentOpen = true"
          >
            <AgentMark v-if="model.agent" :kind="model.agent.kind" size="row" class="!size-[18px]" />
            <UIcon v-else name="i-lucide-unplug" class="size-[18px]" />
          </button>
          <button
            type="button"
            aria-label="More"
            class="flex size-8 items-center justify-center rounded-chrome bg-subtle text-fg"
            :class="moreOpen ? 'bg-line' : undefined"
            @click="moreOpen = true"
          >
            <UIcon name="i-lucide-ellipsis-vertical" class="size-4" />
          </button>
          </CrumbBar>
        </div>
        <div class="flex flex-col gap-1 px-4 pt-4 md:gap-1.5 md:px-8 md:pt-7">
          <h1 class="truncate text-[24px] leading-tight font-semibold tracking-[-0.02em] md:text-[22px] md:tracking-tight">{{ displayName }}</h1>
          <div class="flex min-w-0 items-center gap-2 text-[13px]">
            <span v-if="model.status === 'working'" class="flex items-center gap-1.5 text-[13px] font-medium text-warn">
              <span class="size-1.5 rounded-full bg-warn-fill" />
              Working
            </span>
            <span v-else-if="model.needsAgent" class="flex items-center gap-1.5 text-[13px] font-medium text-warn">
              <span class="size-1.5 rounded-full bg-warn-fill" />
              Needs an agent
            </span>
            <span v-else-if="firstCutPhase === 'making'" class="flex items-center gap-1.5 text-[13px] font-medium text-link">
              <span class="size-1.5 rounded-full bg-link" />
              {{ model.agent?.name ?? "Your agent" }} is making V1
            </span>
            <span v-else-if="firstCutPhase === 'ready'" class="flex items-center gap-1.5 text-[13px] font-medium text-link">
              <span class="size-1.5 rounded-full bg-link" />
              Ready for a first cut
            </span>
            <span v-else-if="model.status === 'ready'" class="flex items-center gap-1.5 text-[13px] font-medium text-ok">
              <span class="size-1.5 rounded-full bg-ok" />
              {{ readyLabel }}
            </span>
            <span v-else class="flex items-center gap-1.5 text-[13px] font-medium text-fg-4">
              <span class="size-1.5 rounded-full bg-fg-4" />
              Not started
            </span>
            <span v-if="statusMeta" class="min-w-0 truncate text-fg-4">· {{ statusMeta }}</span>
          </div>
        </div>
        <div
          class="mx-4 mt-6 mb-4 grid grid-cols-4 gap-0.5 rounded-chrome-menu bg-raised p-[3px] shadow-[inset_0_0_0_1px_var(--av-hairline)] md:mx-0 md:mt-3.5 md:mb-0 md:flex md:gap-5 md:rounded-none! md:border-b md:border-subtle md:bg-transparent md:p-0 md:px-8 md:shadow-none"
          role="tablist"
        >
          <button
            v-for="item in [
              { id: 'overview', label: 'Overview', count: '' },
              { id: 'versions', label: 'Versions', count: String(model.versions.length) },
              { id: 'assets', label: 'Assets', count: String(model.assets.length) },
              { id: 'settings', label: 'Settings', count: '' },
            ]"
            :key="item.id"
            type="button"
            role="tab"
            class="project-tab flex h-9 items-center justify-center gap-1 rounded-chrome text-sm font-medium whitespace-nowrap md:h-8 md:justify-start md:gap-1.5 md:rounded-none!"
            :class="tab === item.id ? 'is-on text-fg' : 'text-fg-3 md:text-fg-4'"
            :aria-selected="tab === item.id"
            @click="setTab(item.id as ProjectTab)"
          >
            {{ item.label }}
            <span v-if="item.count !== '' && item.count !== '0'" class="text-xs text-fg-4">{{ item.count }}</span>
          </button>
        </div>

        <ProjectOverview
          v-if="tab === 'overview'"
          :latest="model.latest"
          :notes="model.notes"
          :note-label="model.noteLabel"
          :earlier="model.earlier"
          :cuts="model.cuts"
          :duration="model.cutDuration"
          :more-count="Math.max(0, model.assets.length - model.cuts.length)"
          :review-to="model.latest ? takeTo(model.latest.id) : null"
          :connections-to="connectionsTo"
          :agent="model.agent ? { name: model.agent.name, kind: model.agent.kind } : null"
          :needs-agent="model.needsAgent"
          :connections="model.connections"
          :asset-count="model.assets.length"
          :asset-summary="model.assetSummary"
          :attention-count="model.attentionCount"
          :retrying="retrying"
          :picking-id="pickingId"
          :first-cut="model.firstCut"
          :first-cut-phase="firstCutPhase"
          :first-cut-elapsed="firstCutElapsed"
          :headline="model.headline"
          :history="model.history"
          :version-to="takeTo"
          @copy-prompt="copyFirstCutPrompt"
          @versions="setTab('versions')"
          @assets="setTab('assets')"
          @open-asset="openAsset"
          @upload="onUpload"
          @pick="pickAgent"
          @retry="retryPreview"
        />
        <ProjectVersions
          v-else-if="tab === 'versions'"
          :versions="model.versions"
          :review-to="takeTo"
          @upload="onUpload"
        />
        <ProjectAssets
          v-else-if="tab === 'assets'"
          :assets="model.assets"
          :visible="visibleAssets"
          :filter="filter"
          :query="query"
          :sort="sort"
          :selecting="selecting"
          :picked="picked"
          :summary="phoneSummary"
          :filtered="phoneSummary !== 'Newest first'"
          :project-id="projectId"
          :uploads="uploadTiles"
          @update:filter="filter = $event"
          @update:query="query = $event"
          @cycle-sort="cycleSort"
          @toggle-select="toggleSelect"
          @select-all="selectAllVisible"
          @toggle="togglePicked"
          @open="openAsset"
          @open-filter="filterOpen = true"
          @remove="askTrash('assets', [$event])"
          @upload="onUpload"
        />
        <ProjectSettings
          v-else
          :review="review"
          :name="nameDraft"
          :saving="savingName"
          :asset-count="model.assets.length"
          :connections-to="connectionsTo"
          :desktop="desktop"
          @update:name="nameDraft = $event"
          @rename="saveName"
          @pick="pickAgent"
          @remove="askTrash('project')"
          @change="agentOpen = true"
        />
      </div>

      <Transition name="selection-bar">
        <div
          v-if="tab === 'assets' && selecting && picked.length > 0"
          class="selection-bar absolute bottom-10 left-1/2 z-20 flex items-center gap-2 rounded-[14px] bg-well px-4 py-2.5 shadow-[inset_0_0_0_1px_var(--av-line-2),0_16px_40px_rgba(0,0,0,0.6)] max-md:inset-x-3 max-md:bottom-8 max-md:rounded-[18px] max-md:bg-subtle"
        >
          <span class="me-1 text-[13px] text-fg-3 max-md:flex-1 max-md:text-base">
            <span class="font-semibold text-fg">{{ picked.length }}</span> selected
          </span>
          <UButton type="button" color="neutral" variant="ghost" size="sm" class="selection-action hidden h-8 md:inline-flex" @click="selectAllVisible">
            {{ allVisiblePicked ? "Deselect all" : "Select all" }}
          </UButton>
          <UButton type="button" icon="i-lucide-download" color="neutral" variant="solid" class="selection-action size-11 justify-center bg-line md:h-8 md:w-auto md:px-3" aria-label="Download" @click="downloadIds(picked)">
            <span class="hidden md:inline">Download</span>
          </UButton>
          <UButton type="button" icon="i-lucide-trash-2" color="error" variant="solid" class="selection-action trash-danger h-11 bg-[#dc2626] px-4 text-white md:h-8" @click="askTrash('assets')">
            Delete
          </UButton>
          <UButton type="button" icon="i-lucide-x" color="neutral" variant="ghost" square aria-label="Clear selection" class="selection-action hidden size-8 md:inline-flex" @click="toggleSelect" />
        </div>
      </Transition>

      <ProjectAssetSheet
        v-model:open="assetOpen"
        :desktop="desktop"
        :asset="selectedAsset"
        :agent-name="model.agent?.name ?? ''"
        :agent-kind="model.agent?.kind ?? null"
        :duration="model.cutDuration"
        :cut-label="cutLabel"
        :ask-to="model.latest ? takeTo(model.latest.id) : null"
        :can-change-main="model.canChangeMain"
        :making-main="makingMain"
        @download="selectedAsset && downloadIds([selectedAsset.id])"
        @trash="askTrash('assets')"
        @make-main="makeMain"
      />
      <UDrawer
        v-model:open="moreOpen"
        :title="displayName"
        :ui="{
          content: 'bg-subtle text-fg',
          title: 'truncate text-[17px] font-semibold text-fg',
          container: 'gap-1 px-4 pt-1 pb-[max(1rem,env(safe-area-inset-bottom))]',
          header: 'min-h-0 px-1 pb-1',
          body: 'p-0',
        }"
      >
        <template #body>
          <div class="flex flex-col">
            <button type="button" class="flex h-12 w-full items-center gap-3 rounded-xl px-2 text-start text-[15px] text-fg active:bg-hairline" @click="chooseMore(() => (agentOpen = true))">
              <UIcon name="i-lucide-bot" class="size-[18px] text-fg-3" />
              Agent
            </button>
            <button type="button" class="flex h-12 w-full items-center gap-3 rounded-xl px-2 text-start text-[15px] text-fg active:bg-hairline" @click="chooseMore(() => setTab('settings'))">
              <UIcon name="i-lucide-pencil" class="size-[18px] text-fg-3" />
              Rename
            </button>
            <button
              type="button"
              class="flex h-12 w-full items-center gap-3 rounded-xl px-2 text-start text-[15px] active:bg-hairline disabled:text-fg-5"
              :class="canDownloadAssets ? 'text-fg' : undefined"
              :disabled="!canDownloadAssets"
              @click="chooseMore(() => model && downloadIds(model.assets.map((asset) => asset.id)))"
            >
              <UIcon name="i-lucide-download" class="size-[18px]" :class="canDownloadAssets ? 'text-fg-3' : 'text-fg-5'" />
              Download assets
            </button>
            <div class="mx-2 my-1 h-px bg-hairline" />
            <button type="button" class="flex h-12 w-full items-center gap-3 rounded-xl px-2 text-start text-[15px] text-[#dc2626] active:bg-hairline" @click="chooseMore(() => askTrash('project'))">
              <UIcon name="i-lucide-trash-2" class="size-[18px] text-[#dc2626]" />
              Delete project
            </button>
          </div>
        </template>
      </UDrawer>
      <ProjectAgentSheet
        v-model:open="agentOpen"
        :review="review"
        :version-label="cutLabel"
        :connections-to="connectionsTo"
        @pick="pickAgent"
      />
      <ProjectFilterSheet
        v-model:open="filterOpen"
        :counts="counts"
        :selected="phoneTypes"
        :used-only="usedOnly"
        :sort="sort"
        :result-count="visibleAssets.length"
        :used-label="cutLabel"
        @toggle-type="togglePhoneType"
        @update:used-only="usedOnly = $event"
        @update:sort="sort = $event"
        @clear="clearPhoneFilters"
      />
      <ProjectTrashDialog
        v-model:open="trashOpen"
        :desktop="desktop"
        :title="trashTitle"
        description="Trash empties after 30 days. You can restore them until then."
        :pending="deleteProject.isLoading.value || deleteTakes.isLoading.value"
        @confirm="confirmTrash"
      />
    </template>
  </div>
</template>

<style>
.selection-bar {
  translate: -50% 0;
}

.selection-bar-enter-active,
.selection-bar-leave-active {
  transition:
    opacity 220ms cubic-bezier(0.22, 1, 0.36, 1),
    translate 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

.selection-bar-enter-from,
.selection-bar-leave-to {
  opacity: 0;
  translate: -50% 16px;
}

@media (max-width: 767px) {
  .selection-bar {
    translate: 0 0;
  }

  .selection-bar-enter-from,
  .selection-bar-leave-to {
    translate: 0 16px;
  }
}

@media (min-width: 768px) {
  .selection-bar .selection-action {
    border-radius: 8px !important;
  }
}

@media (prefers-reduced-motion: reduce) {
  .selection-bar-enter-active,
  .selection-bar-leave-active {
    transition: none;
  }
}
</style>
