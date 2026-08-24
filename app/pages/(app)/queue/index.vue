<script setup lang="ts">
import { useDisplay } from 'vuetify'

import AppActionButton from '~/components/AppActionButton.vue'
import ReelPosterGrid from '~/components/reels/ReelPosterGrid.vue'
import AppHeaderQueueActions from '~/components/shell/AppHeaderQueueActions.vue'
import { useAppHeaderContext } from '~/composables/useAppHeaderContext'
import { useCreateSheet } from '~/composables/useCreateSheet'
import { useReelsRefresh } from '~/composables/useReelsRefresh'
import {
  formatReelModified,
  reelAgentLabel,
  reelCanOpenEditor,
  reelFilterHaystack,
  reelIsActive,
  reelRunLabel,
  reelStatusColor,
  reelTitle,
} from '~/lib/reel-labels'
import { usePageViewStore } from '~/stores/pageView'
import { useRealtimeStore } from '~/stores/realtime'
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

const display = useDisplay()
const isDesktop = computed(() => display.mdAndUp.value)
const { $trpc } = useNuxtApp()
const { openUploadDialog } = useCreateSheet()
const { tick: reelsRefreshTick } = useReelsRefresh()
const { setAppHeader, resetAppHeader } = useAppHeaderContext()
const pageView = usePageViewStore()
const workspaceRuns = useWorkspaceRunsStore()
const realtime = useRealtimeStore()

const reels = ref<ReelSummary[]>([])
const isLoading = ref(true)
const filterQuery = ref('')
const statusFilter = ref<string | null>(null)
const startingRunIds = ref<Set<string>>(new Set())

const viewMode = computed({
  get: () => pageView.viewFor('queue'),
  set: (view) => pageView.setView('queue', view),
})

const mergedReels = computed(() => workspaceRuns.mergeReels(reels.value))

const visibleReels = computed(() => {
  const needle = filterQuery.value.trim().toLowerCase()

  return mergedReels.value.filter((reel) => {
    if (statusFilter.value !== null && reel.status !== statusFilter.value) {
      return false
    }

    if (needle === '') {
      return true
    }

    return reelFilterHaystack(reel).includes(needle)
  })
})

const emptyMessage = computed(() => {
  if (reels.value.length === 0) {
    return 'No reels yet'
  }

  return 'No matching reels'
})

watch(
  () => reels.value.length,
  (count) => {
    setAppHeader({
      breadcrumbs: [{ label: 'Reels', count }],
    })
  },
  { immediate: true },
)

async function loadReels(options?: { silent?: boolean }): Promise<void> {
  if (!options?.silent) {
    isLoading.value = true
  }

  try {
    reels.value = await $trpc.reels.list.query()
  } finally {
    if (!options?.silent) {
      isLoading.value = false
    }
  }
}

let pollTimer: ReturnType<typeof setInterval> | null = null

watch(
  () => realtime.connectionStatus,
  (status) => {
    if (pollTimer) {
      clearInterval(pollTimer)
      pollTimer = null
    }

    if (status === 'disconnected') {
      pollTimer = setInterval(() => {
        void loadReels()
      }, 15_000)
    }
  },
  { immediate: true },
)

onMounted(() => {
  void loadReels()
})

watch(reelsRefreshTick, () => {
  void loadReels({ silent: true })
})

onBeforeUnmount(() => {
  resetAppHeader()

  if (pollTimer) {
    clearInterval(pollTimer)
  }
})

function goToReel(reelId: string): void {
  void navigateTo(`/reels/${reelId}`)
}

async function startRun(reelId: string): Promise<void> {
  if (startingRunIds.value.has(reelId)) {
    return
  }

  startingRunIds.value = new Set([...startingRunIds.value, reelId])

  try {
    await $trpc.reels.startFirstPass.mutate({ reelId })
    await loadReels()
  } finally {
    const next = new Set(startingRunIds.value)
    next.delete(reelId)
    startingRunIds.value = next
  }
}

function isStartingRun(reelId: string): boolean {
  return startingRunIds.value.has(reelId)
}
</script>

<template>
  <div class="">
    <Teleport v-if="isDesktop" defer to="#app-header-actions">
      <div class="flex items-center gap-1.5">
        <AppHeaderQueueActions
          v-model:query="filterQuery"
          v-model:view="viewMode"
          v-model:status="statusFilter"
        />
        <v-btn
          variant="tonal"
          rounded="lg"
          density="comfortable"
          class="bg-muted/40 shrink-0"
          aria-label="Add Video"
          color="primary"
          @click="openUploadDialog"
        >
          <template #prepend>
            <v-icon icon="lucide:upload" size="18" />
          </template>
          Add Video
        </v-btn>
      </div>
    </Teleport>

    <div v-if="!isDesktop" class="flex justify-end px-4 pt-3">
      <AppActionButton
        :block="false"
        prepend-icon="lucide:upload"
        @click="openUploadDialog"
      >
        Add Video
      </AppActionButton>
    </div>

    <div v-if="isLoading" class="flex justify-center py-16">
      <v-progress-circular indeterminate color="primary" size="32" />
    </div>

    <template v-else>
      <div v-if="viewMode === 'list'">
        <v-table hover density="comfortable" class="queue-reel-table">
          <thead>
            <tr>
              <th class="w-12" />
              <th class="text-left">Name</th>
              <th class="text-left">Project</th>
              <th class="text-left">Agent</th>
              <th class="text-left">Signature</th>
              <th class="text-left">Run</th>
              <th class="text-left">Modified</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="visibleReels.length === 0">
              <td colspan="7" class="text-muted-foreground py-10 text-center text-sm">
                {{ emptyMessage }}
              </td>
            </tr>
            <tr
              v-for="reel in visibleReels"
              :key="reel.id"
              :class="reelCanOpenEditor(reel) ? 'cursor-pointer' : 'cursor-default'"
              @click="reelCanOpenEditor(reel) ? goToReel(reel.id) : undefined"
            >
              <td class="w-12">
                <div
                  class="bg-muted flex size-8 items-center justify-center overflow-hidden rounded-lg"
                  :class="{ 'queue-reel-table__thumb--active': reelIsActive(reel) }"
                >
                  <video
                    v-if="reel.mediaUrl"
                    :src="reel.mediaUrl"
                    class="size-full object-cover"
                    muted
                    playsinline
                    preload="metadata"
                  />
                  <v-icon
                    v-else
                    :icon="reelIsActive(reel) ? 'lucide:sparkles' : 'lucide:clapperboard'"
                    size="16"
                    :class="reelIsActive(reel) ? 'text-primary' : 'text-muted-foreground'"
                  />
                </div>
              </td>
              <td class="text-foreground text-[13px] font-medium">{{ reelTitle(reel) }}</td>
              <td class="text-muted-foreground text-[13px]">{{ reel.projectName }}</td>
              <td class="text-muted-foreground text-[13px]">
                <span v-if="reelIsActive(reel)" class="text-foreground inline-flex items-center gap-1.5">
                  <v-icon icon="lucide:sparkles" size="14" class="queue-reel-table__agent-icon text-primary" />
                  {{ reelAgentLabel(reel) }}
                </span>
                <span v-else>{{ reelAgentLabel(reel) }}</span>
              </td>
              <td class="text-muted-foreground text-[13px]">{{ reel.signatureLabel ?? '—' }}</td>
              <td>
                <div class="flex items-center gap-2">
                  <v-chip
                    :color="reelStatusColor(reel.status)"
                    size="small"
                    variant="tonal"
                    :ripple="false"
                  >
                    {{ reelRunLabel(reel) }}
                  </v-chip>
                  <v-btn
                    v-if="reel.status === 'uploaded'"
                    variant="flat"
                    color="primary"
                    size="small"
                    rounded="lg"
                    :loading="isStartingRun(reel.id)"
                    @click.stop="startRun(reel.id)"
                  >
                    Run
                  </v-btn>
                </div>
              </td>
              <td class="text-muted-foreground text-[13px]">{{ formatReelModified(reel.updatedAt) }}</td>
            </tr>
          </tbody>
        </v-table>
      </div>

      <div v-else class="px-6 py-4 md:px-10 md:py-6">
        <div v-if="visibleReels.length === 0" class="text-muted-foreground py-10 text-center text-sm">
          {{ emptyMessage }}
        </div>
        <ReelPosterGrid
          v-else
          :reels="visibleReels"
          :starting-run-ids="startingRunIds"
          layout="wrap"
          @run="startRun"
        />
      </div>
    </template>
  </div>
</template>

<style scoped>
.queue-reel-table__thumb--active {
  box-shadow: 0 0 0 1px color-mix(in oklab, var(--color-primary) 35%, transparent);
}

.queue-reel-table__agent-icon {
  animation: queue-agent-pulse 1.6s ease-in-out infinite;
}

@media (prefers-reduced-motion: reduce) {
  .queue-reel-table__agent-icon {
    animation: none;
  }
}

@keyframes queue-agent-pulse {
  0%,
  100% {
    opacity: 1;
  }

  50% {
    opacity: 0.45;
  }
}
</style>
