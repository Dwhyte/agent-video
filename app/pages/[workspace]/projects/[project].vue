<script setup lang="ts">
import type { AppTopBar } from "~/composables/useAppChrome";
import { mediaBadgeLabel } from "~/lib/mediaPreview";
import { useStudioProject } from "~/features/studio/queries";
import { workspaceTake } from "#shared/workspacePaths";

definePageMeta({
  layout: "app",
  middleware: ["auth", "workspace"],
});

type AssetFilter = "all" | "video" | "image" | "audio";

const route = useRoute();
const projectSlug = computed(() => String(route.params.project ?? ""));
const workspaceSlug = computed(() => String(route.params.workspace ?? ""));
const { data: project, error, asyncStatus } = useStudioProject(projectSlug);
const filter = ref<AssetFilter>("all");

const topBar = computed<AppTopBar>(() => ({
  kind: "title",
  label: project.value?.name ?? "Project",
  tools: [],
}));

usePageTopBar(topBar);

const subtitle = computed(() => {
  const current = project.value;

  if (!current) {
    return "";
  }

  const brief = current.brief?.trim() ?? "";

  if (brief !== "") {
    return brief;
  }

  return `Updated ${formatUpdated(current.updatedAt)}`;
});

const counts = computed(() => {
  const assets = project.value?.assets ?? [];

  return {
    all: assets.length,
    video: assets.filter((asset) => asset.kind === "video").length,
    image: assets.filter((asset) => asset.kind === "image").length,
    audio: assets.filter((asset) => asset.kind === "audio").length,
  };
});

const chips = computed(() => [
  { id: "all" as const, label: "All", icon: "i-lucide-layers", count: counts.value.all },
  { id: "video" as const, label: "B-roll", icon: "i-lucide-clapperboard", count: counts.value.video },
  { id: "image" as const, label: "Images", icon: "i-lucide-image", count: counts.value.image },
  { id: "audio" as const, label: "Audio", icon: "i-lucide-audio-lines", count: counts.value.audio },
]);

const visibleAssets = computed(() => {
  const assets = project.value?.assets ?? [];

  if (filter.value === "all") {
    return assets;
  }

  return assets.filter((asset) => asset.kind === filter.value);
});

function formatUpdated(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function assetIcon(kind: "video" | "image" | "audio" | "file"): string {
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
}

function assetBadge(filename: string, durationSeconds: number | null, kind: string): string {
  return mediaBadgeLabel(filename, durationSeconds, kind === "image" ? "IMG" : "FILE");
}
</script>

<template>
  <div class="absolute inset-0 flex flex-col overflow-y-auto bg-default md:flex-row md:overflow-hidden">
    <p v-if="asyncStatus === 'loading' && !project" class="px-6 pt-6 text-sm text-muted">
      Loading project
    </p>
    <p v-else-if="error" class="px-6 pt-6 text-sm text-muted">
      Project was not found.
    </p>
    <template v-else-if="project">
      <section class="no-scrollbar flex w-full shrink-0 flex-col gap-[18px] border-default px-4 pt-4 pb-8 md:w-[440px] md:overflow-y-auto md:border-r md:px-6 md:pt-[22px] md:pb-28">
        <div class="flex flex-col gap-0.5">
          <h1 class="text-[26px] leading-tight font-semibold tracking-tight text-highlighted">
            {{ project.name }}
          </h1>
          <p class="text-[13px] text-muted">{{ subtitle }}</p>
        </div>
        <div class="relative aspect-[4/5] max-h-[70vh] overflow-hidden rounded-[18px] bg-elevated">
          <img
            v-if="project.coverUrl"
            :src="project.coverUrl"
            :alt="project.name"
            class="absolute inset-0 size-full object-cover"
            draggable="false"
          />
          <div
            v-else
            class="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center text-muted"
          >
            <IconifyIcon name="andrsrxn:play" class="size-10 text-white" />
            <span class="text-[10px] text-dimmed">No cover yet</span>
          </div>
          <div class="pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,rgba(0,0,0,0.35),transparent_25%,transparent_55%,rgba(0,0,0,0.85))]" />
          <IconifyIcon
            v-if="project.coverUrl"
            name="andrsrxn:play"
            class="pointer-events-none absolute top-[45%] left-1/2 size-10 -translate-x-1/2 -translate-y-1/2 text-white drop-shadow"
          />
          <div class="pointer-events-none absolute inset-x-3.5 bottom-3 flex items-end">
            <div class="min-w-0 leading-snug">
              <p class="text-[15px] font-semibold text-white">{{ project.name }}</p>
              <p class="text-xs text-white/80">
                {{ counts.all === 1 ? "1 asset" : `${counts.all} assets` }}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section class="no-scrollbar flex min-w-0 flex-1 flex-col gap-3.5 px-4 pt-4 pb-28 md:overflow-y-auto md:px-6 md:pt-[22px]">
        <div class="flex flex-wrap items-center gap-1.5">
          <h2 class="me-2 text-[15px] font-semibold text-highlighted">Assets</h2>
          <UButton
            v-for="chip in chips"
            :key="chip.id"
            :icon="chip.icon"
            color="neutral"
            :variant="filter === chip.id ? 'solid' : 'subtle'"
            size="xs"
            class="h-[30px] gap-1.5 rounded-full px-[11px] text-[13px] font-medium"
            :ui="{ leadingIcon: 'size-3.5' }"
            @click="filter = chip.id"
          >
            {{ chip.label }}
            <template #trailing>
              <span class="text-xs opacity-60">{{ chip.count }}</span>
            </template>
          </UButton>
        </div>

        <p v-if="project.assets.length === 0" class="text-sm text-muted">
          No files in this project.
        </p>
        <p v-else-if="visibleAssets.length === 0" class="text-sm text-muted">
          No files in this view.
        </p>
        <div v-else class="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          <article
            v-for="asset in visibleAssets"
            :key="asset.id"
            class="flex min-w-0 flex-col gap-1.5"
          >
            <NuxtLink
              :to="workspaceTake(workspaceSlug, asset.id)"
              class="group relative aspect-square overflow-hidden rounded-xl bg-elevated no-underline"
            >
              <img
                v-if="asset.coverUrl"
                :src="asset.coverUrl"
                :alt="asset.filename"
                class="absolute inset-0 size-full object-cover"
                draggable="false"
              />
              <span v-else class="absolute inset-0 flex items-center justify-center text-dimmed">
                <UIcon :name="assetIcon(asset.kind)" class="size-7" />
              </span>
              <span class="absolute bottom-1.5 left-1.5 flex h-5 items-center gap-1 rounded-md bg-black px-1.5 text-[11px] font-semibold text-white">
                <UIcon :name="assetIcon(asset.kind)" class="size-2.5" />
                {{ assetBadge(asset.filename, asset.durationSeconds, asset.kind) }}
              </span>
              <span class="pointer-events-none absolute inset-0 rounded-xl ring ring-default ring-inset transition duration-200 group-hover:ring-2 group-hover:ring-inverted" />
            </NuxtLink>
            <p class="truncate px-0.5 text-xs text-muted">{{ asset.filename }}</p>
          </article>
        </div>
      </section>
    </template>
  </div>
</template>
