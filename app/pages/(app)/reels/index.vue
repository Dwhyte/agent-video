<script setup lang="ts">
import { useDisplay } from 'vuetify'

import AppActionButton from '~/components/AppActionButton.vue'
import ReelList from '~/components/reels/ReelList.vue'
import ReelPosterGrid from '~/components/reels/ReelPosterGrid.vue'
import AppHeaderQueueActions from '~/components/shell/AppHeaderQueueActions.vue'
import { useAppHeaderContext } from '~/composables/useAppHeaderContext'
import { useCreateSheet } from '~/composables/useCreateSheet'
import { useReelsRefresh } from '~/composables/useReelsRefresh'
import { reelFilterHaystack } from '~/lib/reel-labels'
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
  get: () => pageView.viewFor('reels'),
  set: (view) => pageView.setView('reels', view),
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
</script>

<template>
  <div class="surface-dot-grid flex min-h-full flex-1 flex-col">
    <Teleport v-if="isDesktop" defer to="#app-header-actions">
      <div class="flex items-center gap-1.5">
        <AppHeaderQueueActions
          v-model:query="filterQuery"
          v-model:view="viewMode"
          v-model:status="statusFilter"
        />
        <v-btn
          variant="flat"
          rounded="lg"
          density="comfortable"
          class="bg-foreground text-background shrink-0"
          aria-label="New reel"
          @click="openUploadDialog"
        >
          <template #prepend>
            <v-icon icon="lucide:plus" size="18" />
          </template>
          New reel
        </v-btn>
      </div>
    </Teleport>

    <div v-if="!isDesktop" class="flex justify-end px-4 pt-3">
      <AppActionButton
        :block="false"
        prepend-icon="lucide:plus"
        @click="openUploadDialog"
      >
        New reel
      </AppActionButton>
    </div>

    <div v-if="isLoading" class="flex flex-1 items-center justify-center py-16">
      <v-progress-circular indeterminate color="primary" size="32" />
    </div>

    <div v-else class="px-4 py-4 md:px-6 md:py-6">
      <ReelList
        v-if="viewMode === 'list'"
        :reels="visibleReels"
        :empty-message="emptyMessage"
        :starting-run-ids="startingRunIds"
        @run="startRun"
      />

      <div v-else class="surface-raised overflow-hidden rounded-2xl px-5 py-5">
        <p
          v-if="visibleReels.length === 0"
          class="text-muted-foreground py-10 text-center text-sm"
        >
          {{ emptyMessage }}
        </p>
        <ReelPosterGrid
          v-else
          :reels="visibleReels"
          :starting-run-ids="startingRunIds"
          layout="wrap"
          @run="startRun"
        />
      </div>
    </div>
  </div>
</template>
