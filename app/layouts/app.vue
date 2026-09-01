<script setup lang="ts">
import { useDisplay } from 'vuetify'

import UploadFootageDialog from '~/components/create/UploadFootageDialog.vue'
import AppSnackbar from '~/components/AppSnackbar.vue'
import MobileBottomSheet from '~/components/adaptive/MobileBottomSheet.vue'
import AppBottomNav from '~/components/shell/AppBottomNav.vue'
import AppDesktopHeader from '~/components/shell/AppDesktopHeader.vue'
import AppSidebarDrawer from '~/components/shell/AppSidebarDrawer.vue'
import SignatureBookDialog from '~/components/shell/SignatureBookDialog.vue'
import { useCreateSheet } from '~/composables/useCreateSheet'
import { useAppHeaderContext } from '~/composables/useAppHeaderContext'
import { useAppRealtime } from '~/composables/useAppRealtime'
import { useMe } from '~/features/auth/queries'
import { canUseViewTransitions } from '~/lib/viewTransitions'

useMe()
useAppRealtime()

const PAGE_CHROME_MS = 180

const drawerOpen = ref(false)
const route = useRoute()
const display = useDisplay()
const { open: sheetOpen } = useAppBottomSheet()
const { openUploadDialog } = useCreateSheet()
const { filterRowOpen } = useAppHeaderContext()

const isDesktop = computed(() => display.mdAndUp.value)
const hideAppHeader = computed(() => Boolean(route.meta.hideAppHeader))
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
  <v-app id="app" class="app-layout h-svh overflow-hidden">
    <AppDesktopHeader v-if="isDesktop && !hideAppHeader" />
    <AppSidebarDrawer v-model="drawerOpen" />
    <v-main class="app-main-canvas flex h-dvh flex-col overflow-hidden">
      <div
        v-if="isDesktop && !hideAppHeader"
        class="app-header-filter-row surface-chrome-header shrink-0"
        :class="{ 'app-header-filter-row--open': filterRowOpen }"
        :aria-hidden="!filterRowOpen"
      >
        <div class="app-header-filter-row__inner min-h-0 overflow-hidden">
          <div
            id="app-header-filter"
            class="border-border flex h-12 w-full min-w-0 items-center border-b px-6"
          />
        </div>
      </div>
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
      @open-create="openUploadDialog"
    />

    <UploadFootageDialog />
    <MobileBottomSheet v-if="!isDesktop" v-model:open="sheetOpen" />
    <SignatureBookDialog />
    <AppSnackbar />
  </v-app>
</template>

<style scoped>
.app-header-filter-row {
  display: grid;
  grid-template-rows: 0fr;
  pointer-events: none;
  transition: grid-template-rows 180ms ease;
}

.app-header-filter-row--open {
  grid-template-rows: 1fr;
  pointer-events: auto;
}

@media (prefers-reduced-motion: reduce) {
  .app-header-filter-row {
    transition: none;
  }
}
</style>
