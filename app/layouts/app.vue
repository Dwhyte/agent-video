<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { useDisplay } from 'vuetify'

import CreateOverlay from '~/components/create/CreateOverlay.vue'
import NewProjectDialog from '~/components/create/NewProjectDialog.vue'
import UploadFootageDialog from '~/components/create/UploadFootageDialog.vue'
import MobileBottomSheet from '~/components/adaptive/MobileBottomSheet.vue'
import ActivityPanel from '~/components/shell/ActivityPanel.vue'
import AppBottomNav from '~/components/shell/AppBottomNav.vue'
import AppDesktopHeader from '~/components/shell/AppDesktopHeader.vue'
import AppSidebarDrawer from '~/components/shell/AppSidebarDrawer.vue'
import SignatureBookDialog from '~/components/shell/SignatureBookDialog.vue'
import { useCreateSheet } from '~/composables/useCreateSheet'
import { useAppRealtime } from '~/composables/useAppRealtime'
import { useMe } from '~/features/auth/queries'
import { canUseViewTransitions } from '~/lib/viewTransitions'
import { useActivityPanelStore } from '~/stores/activityPanel'

useMe()
useAppRealtime()

const PAGE_CHROME_MS = 180
const ACTIVITY_PANEL_WIDTH = 320

const drawerOpen = ref(false)
const route = useRoute()
const display = useDisplay()
const { open: sheetOpen } = useAppBottomSheet()
const { openCreateSheet } = useCreateSheet()
const activityPanel = useActivityPanelStore()
const { isOpen: activityPanelOpen } = storeToRefs(activityPanel)

const isDesktop = computed(() => display.mdAndUp.value)
const hideBottomNav = ref(Boolean(route.meta.hideBottomNav))
const mainScrollRef = ref<HTMLElement | null>(null)
let chromeTimer: ReturnType<typeof setTimeout> | null = null

watch(
  () => Boolean(route.meta.hideBottomNav),
  (hide) => {
    if (chromeTimer) {
      clearTimeout(chromeTimer)
      chromeTimer = null
    }

    if (hide || canUseViewTransitions()) {
      hideBottomNav.value = hide
      return
    }

    chromeTimer = setTimeout(() => {
      hideBottomNav.value = false
      chromeTimer = null
    }, PAGE_CHROME_MS)
  },
)

watch(
  () => route.path,
  () => {
    mainScrollRef.value?.scrollTo({ top: 0 })

    if (!isDesktop.value) {
      drawerOpen.value = false
    }

    activityPanel.close()
  },
)

onBeforeUnmount(() => {
  if (chromeTimer) {
    clearTimeout(chromeTimer)
  }
})

function openNav(): void {
  drawerOpen.value = true
}
</script>

<template>
  <v-app class="app-layout h-svh overflow-hidden">
    <AppDesktopHeader v-if="isDesktop" />
    <AppSidebarDrawer v-model="drawerOpen" />
    <v-navigation-drawer
      v-model="activityPanelOpen"
      class="surface-chrome-panel-end"
      location="right"
      :width="ACTIVITY_PANEL_WIDTH"
      :temporary="!display.mdAndUp.value"
    >
      <ActivityPanel />
    </v-navigation-drawer>
    <v-main class="app-main-canvas flex h-dvh flex-col overflow-hidden">
      <div
        ref="mainScrollRef"
        class="relative flex min-h-0 flex-1 flex-col"
        :class="hideBottomNav ? 'overflow-hidden' : 'overflow-y-auto pb-bottom-nav'"
      >
        <slot />
      </div>
    </v-main>
    <AppBottomNav
      v-if="!hideBottomNav"
      @open-nav="openNav"
      @open-create="openCreateSheet"
    />

    <CreateOverlay />
    <UploadFootageDialog />
    <NewProjectDialog />
    <MobileBottomSheet v-if="!isDesktop" v-model:open="sheetOpen" />
    <SignatureBookDialog />
  </v-app>
</template>
