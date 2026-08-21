<script setup lang="ts">
import { useCreateSheet } from '~/composables/useCreateSheet'
import { useFirstName } from '~/composables/useFirstName'
import { useGreeting } from '~/composables/useGreeting'
import { useMe } from '~/features/auth/queries'

definePageMeta({
  layout: 'app',
  middleware: ['auth'],
  appHeaderMode: 'hub',
})

type ReelSummary = Awaited<
  ReturnType<ReturnType<typeof useNuxtApp>['$trpc']['reels']['list']['query']>
>[number]

type ProjectSummary = Awaited<
  ReturnType<ReturnType<typeof useNuxtApp>['$trpc']['projects']['list']['query']>
>[number]

const { $trpc } = useNuxtApp()
const { data: user } = useMe()
const firstName = useFirstName(user)
const { greeting, greetingIcon, greetingColor } = useGreeting()
const { projectOpen, setDestinationProjectId } = useCreateSheet()

const reels = ref<ReelSummary[]>([])
const projects = ref<ProjectSummary[]>([])
const isLoadingReels = ref(true)
const isLoadingProjects = ref(true)
const selectedProjectId = ref<string | null>(null)

const visibleReels = computed(() => {
  if (!selectedProjectId.value) {
    return reels.value
  }

  return reels.value.filter(
    (reel) => reel.projectId === selectedProjectId.value,
  )
})

async function loadReels(): Promise<void> {
  isLoadingReels.value = true
  try {
    reels.value = await $trpc.reels.list.query()
  } finally {
    isLoadingReels.value = false
  }
}

async function loadProjects(): Promise<void> {
  isLoadingProjects.value = true
  try {
    projects.value = await $trpc.projects.list.query()
  } finally {
    isLoadingProjects.value = false
  }
}

onMounted(() => {
  void loadReels()
  void loadProjects()
})

watch(projectOpen, (open, wasOpen) => {
  if (wasOpen && !open) {
    void loadProjects()
  }
})

function selectProject(project: ProjectSummary): void {
  selectedProjectId.value =
    selectedProjectId.value === project.id ? null : project.id
  setDestinationProjectId(project.id)
}

function reelStatusLabel(reel: ReelSummary): string {
  if (reel.status === 'processing') {
    return 'Running signature'
  }

  if (reel.status === 'uploading') {
    return 'Uploading…'
  }

  if (reel.status === 'failed') {
    return 'Run failed'
  }

  const version = reel.latestVersionNumber ?? 1
  return `Last run · v${version}`
}

function reelTitle(reel: ReelSummary): string {
  return `Reel ${reel.id.slice(0, 8)}`
}

function projectIcon(project: ProjectSummary): string {
  return project.isSystem ? 'lucide:globe-2' : 'lucide:folder'
}
</script>

<template>
  <div class="app-page-shell">
    <h1 class="app-page-title flex items-center gap-2.5">
      <v-icon :icon="greetingIcon" :class="greetingColor" size="28" />
      <span>{{ greeting }}, {{ firstName }}</span>
    </h1>

    <section v-if="isLoadingReels || visibleReels.length > 0" class="mt-8">
      <div class="mb-3 flex items-center gap-1.5">
        <h2 class="app-section-heading">Recent</h2>
        <v-icon
          icon="lucide:chevron-right"
          size="16"
          class="text-muted-foreground"
        />
      </div>

      <div v-if="isLoadingReels" class="flex justify-center py-10">
        <v-progress-circular indeterminate color="primary" size="32" />
      </div>

      <div v-else class="home-card-row flex gap-4 overflow-x-auto pb-2">
        <NuxtLink
          v-for="reel in visibleReels"
          :key="reel.id"
          :to="`/reels/${reel.id}`"
          class="home-reel-card group shrink-0 no-underline"
        >
          <div
            class="home-reel-card__frame overflow-hidden rounded-2xl bg-shell-ink"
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

    <section class="mt-8">
      <div class="mb-3 flex items-center gap-1.5">
        <h2 class="app-section-heading">Projects</h2>
        <v-icon
          icon="lucide:chevron-right"
          size="16"
          class="text-muted-foreground"
        />
      </div>

      <div v-if="isLoadingProjects" class="flex justify-center py-8">
        <v-progress-circular indeterminate color="primary" size="28" />
      </div>

      <div v-else class="home-card-row flex gap-5 overflow-x-auto pb-2">
        <button
          v-for="project in projects"
          :key="project.id"
          type="button"
          class="home-project-card group shrink-0 text-left"
          :class="
            selectedProjectId === project.id
              ? 'home-project-card--selected'
              : undefined
          "
          @click="selectProject(project)"
        >
          <div class="flex w-[132px] flex-col items-center gap-3 md:w-[148px]">
            <div
              class="flex size-[88px] items-center justify-center rounded-2xl transition-colors"
              :class="
                project.isSystem
                  ? 'bg-sky-500/10 group-hover:bg-sky-500/15'
                  : 'bg-primary/10 group-hover:bg-primary/15'
              "
            >
              <v-icon
                :icon="projectIcon(project)"
                size="40"
                :class="project.isSystem ? 'text-sky-600' : 'text-primary'"
              />
            </div>
            <span
              class="line-clamp-2 w-full text-center text-[13px] font-medium text-foreground"
            >
              {{ project.name }}
            </span>
          </div>
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.home-card-row {
  scrollbar-width: thin;
  scroll-snap-type: x proximity;
}

.home-reel-card,
.home-project-card {
  scroll-snap-align: start;
}

.home-reel-card__frame {
  transition:
    transform 180ms ease,
    box-shadow 180ms ease;
}

.home-reel-card:hover .home-reel-card__frame {
  transform: translateY(-2px);
  box-shadow: 0 12px 32px rgb(0 0 0 / 0.28);
}

.home-project-card--selected .flex.size-\[88px\] {
  outline: 2px solid color-mix(in srgb, var(--primary) 55%, transparent);
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  .home-reel-card__frame {
    transition: none;
  }

  .home-reel-card:hover .home-reel-card__frame {
    transform: none;
  }
}
</style>
