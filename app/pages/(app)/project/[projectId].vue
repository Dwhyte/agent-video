<script setup lang="ts">
import { useDisplay } from "vuetify";

import AppHeaderSpaceActions from "~/components/shell/AppHeaderSpaceActions.vue";
import { useAppHeaderContext } from "~/composables/useAppHeaderContext";
import { useCreateSheet } from "~/composables/useCreateSheet";

definePageMeta({
  layout: "app",
  middleware: ["auth"],
  appHeaderMode: "stack",
  appHeaderBackTo: "/",
  appHeaderLayout: "breadcrumbs",
  appHeaderHideDefaults: true,
  appHeaderBottomBorder: true,
});

type ProjectDetail = Awaited<
  ReturnType<ReturnType<typeof useNuxtApp>["$trpc"]["projects"]["get"]["query"]>
>;

type ReelSummary = Awaited<
  ReturnType<ReturnType<typeof useNuxtApp>["$trpc"]["reels"]["list"]["query"]>
>[number];

const route = useRoute();
const display = useDisplay();
const { $trpc } = useNuxtApp();
const { setAppHeader, resetAppHeader } = useAppHeaderContext();
const { setDestinationProjectId } = useCreateSheet();

const isDesktop = computed(() => display.mdAndUp.value);

const projectId = computed(() => route.params.projectId as string);

const project = ref<ProjectDetail | null>(null);
const reels = ref<ReelSummary[]>([]);
const isLoading = ref(true);
const loadError = ref<string | null>(null);

const projectIcon = computed(() =>
  project.value?.isSystem ? "lucide:globe-2" : "lucide:folder",
);

const projectLead = computed(() => {
  if (!project.value) {
    return "";
  }

  if (project.value.isSystem) {
    return "Default workspace for reels that are not assigned to a custom project.";
  }

  return "Reels and signature runs in this project.";
});

watch(
  [project, () => reels.value.length],
  () => {
    if (!project.value) {
      return;
    }

    setAppHeader({
      breadcrumbs: [
        { label: "Projects", to: "/" },
        {
          icon: projectIcon.value,
          label: project.value.name,
          count: reels.value.length,
        },
      ],
    });
  },
  { immediate: true },
);

async function loadProjectPage(): Promise<void> {
  isLoading.value = true;
  loadError.value = null;

  try {
    const [loadedProject, loadedReels] = await Promise.all([
      $trpc.projects.get.query({ projectId: projectId.value }),
      $trpc.reels.list.query({ projectId: projectId.value }),
    ]);

    project.value = loadedProject;
    reels.value = loadedReels;
    setDestinationProjectId(projectId.value);
  } catch (error) {
    loadError.value =
      error instanceof Error ? error.message : "Could not load project.";
    project.value = null;
    reels.value = [];
  } finally {
    isLoading.value = false;
  }
}

function reelStatusLabel(reel: ReelSummary): string {
  if (reel.status === "processing") {
    return "Running signature";
  }

  if (reel.status === "uploading") {
    return "Uploading…";
  }

  if (reel.status === "failed") {
    return "Run failed";
  }

  const version = reel.latestVersionNumber ?? 1;
  return `Last run · v${version}`;
}

function reelTitle(reel: ReelSummary): string {
  return `Reel ${reel.id.slice(0, 8)}`;
}

onMounted(() => {
  void loadProjectPage();
});

onBeforeUnmount(() => {
  resetAppHeader();
});

watch(projectId, () => {
  void loadProjectPage();
});
</script>

<template>
  <div class="app-page-shell">
    <Teleport defer to="#app-header-actions" :disabled="!isDesktop">
      <AppHeaderSpaceActions />
    </Teleport>
    <div v-if="isLoading" class="flex justify-center py-16">
      <v-progress-circular indeterminate color="primary" size="32" />
    </div>

    <v-alert
      v-else-if="loadError"
      type="error"
      variant="tonal"
      rounded="lg"
      class="mt-2"
    >
      {{ loadError }}
    </v-alert>

    <template v-else-if="project">
      <div class="px-10 py-8">
        <div class="flex flex-col gap-3">
          <v-icon :icon="projectIcon" size="35" />

          <h1 class="text-3xl font-semibold tracking-tight text-[#00000080]">
            {{ project.name }}
          </h1>

          <p class="max-w-2xl text-sm text-muted-foreground">
            {{ projectLead }}
          </p>
        </div>
        <section v-if="reels.length > 0" class="mt-10">
          <div class="mb-3 flex items-center gap-1.5">
            <h2 class="app-section-heading">Reels</h2>
            <v-icon
              icon="lucide:chevron-right"
              size="16"
              class="text-muted-foreground"
            />
          </div>

          <div class="project-reel-grid flex flex-wrap gap-4">
            <NuxtLink
              v-for="reel in reels"
              :key="reel.id"
              :to="`/reels/${reel.id}`"
              class="project-reel-card group no-underline"
            >
              <div
                class="project-reel-card__frame overflow-hidden rounded-2xl bg-shell-ink"
              >
                <div class="relative aspect-9/16 w-[148px] md:w-[168px]">
                  <video
                    v-if="reel.mediaUrl"
                    :src="reel.mediaUrl"
                    class="size-full object-cover opacity-80"
                    muted
                    playsinline
                    preload="metadata"
                  />
                  <div
                    v-else
                    class="flex size-full items-center justify-center bg-[#17171e]"
                  >
                    <v-icon
                      icon="lucide:clapperboard"
                      size="28"
                      class="text-white/40"
                    />
                  </div>
                  <div
                    class="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/70 to-transparent px-3 pb-3 pt-8"
                  >
                    <p class="truncate text-[13px] font-medium text-white">
                      {{ reelTitle(reel) }}
                    </p>
                    <p class="mt-0.5 truncate text-xs text-white/70">
                      {{ reelStatusLabel(reel) }}
                    </p>
                  </div>
                </div>
              </div>
            </NuxtLink>
          </div>
        </section>
        <div
          v-else
          class="mt-10 flex flex-col items-center justify-center rounded-2xl border border-dashed border-border px-6 py-14 text-center"
        >
          <v-icon
            icon="lucide:clapperboard"
            size="32"
            class="mb-3 text-muted-foreground"
          />
          <p class="text-[15px] font-medium text-foreground">No reels yet</p>
          <p class="mt-1 max-w-sm text-sm text-muted-foreground">
            Upload footage to this project to start your first signature run.
          </p>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.project-reel-card__frame {
  transition:
    transform 180ms ease,
    box-shadow 180ms ease;
}

.project-reel-card:hover .project-reel-card__frame {
  transform: translateY(-2px);
  box-shadow: 0 12px 32px rgb(0 0 0 / 0.28);
}

@media (prefers-reduced-motion: reduce) {
  .project-reel-card__frame {
    transition: none;
  }

  .project-reel-card:hover .project-reel-card__frame {
    transform: none;
  }
}
</style>
