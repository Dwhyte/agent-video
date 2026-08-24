<script setup lang="ts">
import { useDisplay } from 'vuetify'

import ReelPosterGrid from '~/components/reels/ReelPosterGrid.vue'
import AppHeaderSpaceActions from '~/components/shell/AppHeaderSpaceActions.vue'
import { useAppHeaderContext } from '~/composables/useAppHeaderContext'
import { useCreateSheet } from '~/composables/useCreateSheet'
import { useWorkspaceRunsStore } from '~/stores/workspaceRuns'
import type { ReelSummary } from '~/types/reel'

definePageMeta({
  layout: 'app',
  middleware: ['auth'],
  appHeaderMode: 'stack',
  appHeaderBackTo: '/',
  appHeaderLayout: 'breadcrumbs',
  appHeaderHideDefaults: true,
  appHeaderBottomBorder: true,
})

type ProjectDetail = Awaited<
  ReturnType<ReturnType<typeof useNuxtApp>['$trpc']['projects']['get']['query']>
>

const route = useRoute()
const display = useDisplay()
const { $trpc } = useNuxtApp()
const { setAppHeader, resetAppHeader } = useAppHeaderContext()
const { setDestinationProjectId } = useCreateSheet()
const workspaceRuns = useWorkspaceRunsStore()

const isDesktop = computed(() => display.mdAndUp.value)

const projectId = computed(() => route.params.projectId as string)

const project = ref<ProjectDetail | null>(null)
const reels = ref<ReelSummary[]>([])
const isLoading = ref(true)
const loadError = ref<string | null>(null)

const mergedReels = computed(() => workspaceRuns.mergeReels(reels.value))

const projectIcon = computed(() =>
  project.value?.isSystem ? 'lucide:globe-2' : 'lucide:folder',
)

const projectLead = computed(() => {
  if (!project.value) {
    return ''
  }

  if (project.value.isSystem) {
    return 'Default workspace for reels that are not assigned to a custom project.'
  }

  return 'Reels and signature runs in this project.'
})

watch(
  [project, () => mergedReels.value.length],
  () => {
    if (!project.value) {
      return
    }

    setAppHeader({
      breadcrumbs: [
        { label: 'Projects', to: '/' },
        {
          icon: projectIcon.value,
          label: project.value.name,
          count: mergedReels.value.length,
        },
      ],
    })
  },
  { immediate: true },
)

async function loadProjectPage(): Promise<void> {
  isLoading.value = true
  loadError.value = null

  try {
    const [loadedProject, loadedReels] = await Promise.all([
      $trpc.projects.get.query({ projectId: projectId.value }),
      $trpc.reels.list.query({ projectId: projectId.value }),
    ])

    project.value = loadedProject
    reels.value = loadedReels
    setDestinationProjectId(projectId.value)
  } catch (error) {
    loadError.value =
      error instanceof Error ? error.message : 'Could not load project.'
    project.value = null
    reels.value = []
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  void loadProjectPage()
})

onBeforeUnmount(() => {
  resetAppHeader()
})

watch(projectId, () => {
  void loadProjectPage()
})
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

          <h1 class="text-foreground/50 text-3xl font-semibold tracking-tight">
            {{ project.name }}
          </h1>

          <p class="text-muted-foreground max-w-2xl text-sm">
            {{ projectLead }}
          </p>
        </div>
        <section v-if="mergedReels.length > 0" class="mt-10">
          <div class="mb-3 flex items-center gap-1.5">
            <h2 class="app-section-heading">Reels</h2>
            <v-icon icon="lucide:chevron-right" size="16" class="text-muted-foreground" />
          </div>

          <ReelPosterGrid :reels="mergedReels" layout="wrap" />
        </section>
        <div
          v-else
          class="mt-10 flex flex-col items-center justify-center rounded-2xl border border-dashed border-border px-6 py-14 text-center"
        >
          <v-icon icon="lucide:clapperboard" size="32" class="mb-3 text-muted-foreground" />
          <p class="text-[15px] font-medium text-foreground">No reels yet</p>
          <p class="mt-1 max-w-sm text-sm text-muted-foreground">
            Upload footage to this project to start your first signature run.
          </p>
        </div>
      </div>
    </template>
  </div>
</template>
