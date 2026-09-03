<script setup lang="ts">
import { useDisplay } from 'vuetify'

import UploadFootageDialog from '~/components/create/UploadFootageDialog.vue'
import AppSnackbar from '~/components/AppSnackbar.vue'
import AppToaster from '~/components/AppToaster.vue'
import MobileBottomSheet from '~/components/adaptive/MobileBottomSheet.vue'
import AppBottomNav from '~/components/shell/AppBottomNav.vue'
import AppChatDrawer from '~/components/shell/AppChatDrawer.vue'
import AppDesktopHeader from '~/components/shell/AppDesktopHeader.vue'
import AppSidebarDrawer from '~/components/shell/AppSidebarDrawer.vue'
import NotificationsDrawer from '~/components/shell/NotificationsDrawer.vue'
import SignatureBookDialog from '~/components/shell/SignatureBookDialog.vue'
import { APP_OPEN_NAV_KEY } from '~/constants/appShell'
import { useCreateSheet } from '~/composables/useCreateSheet'
import { useAppRealtime } from '~/composables/useAppRealtime'
import { useUploadActivitySync } from '~/composables/useUploadActivitySync'
import { useMe } from '~/features/auth/queries'
import { useReelsList } from '~/features/reels/queries'
import { isInstantTransitionPath } from '~/lib/pageTransitions'
import { canUseViewTransitions } from '~/lib/viewTransitions'

useMe()
useAppRealtime()
useReelsList()
useUploadActivitySync()

onMounted(() => {
  void preloadRouteComponents('/')
})

const PAGE_CHROME_MS = 180

const drawerOpen = ref(false)
const route = useRoute()
const display = useDisplay()
const { open: sheetOpen } = useAppBottomSheet()
const { openUploadDialog } = useCreateSheet()

const isDesktop = computed(() => display.mdAndUp.value)
const hideAppHeader = computed(() => Boolean(route.meta.hideAppHeader))
const showAppHeader = computed(
  () => !hideAppHeader.value && (isDesktop.value || route.meta.hideBottomNav === true),
)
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

    if (hide || canUseViewTransitions() || isInstantTransitionPath(route.path)) {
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

    if (!isDesktop.value || route.meta.appSidebarOverlay) {
      drawerOpen.value = false
    } else if (isDesktop.value) {
      drawerOpen.value = true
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

provide(APP_OPEN_NAV_KEY, openNav)
</script>

<template>
  <v-app id="app" class="app-layout h-svh overflow-hidden">
    <AppDesktopHeader v-if="showAppHeader" @open-nav="openNav" />
    <AppSidebarDrawer v-model="drawerOpen" />
    <AppChatDrawer />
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
      @open-create="openUploadDialog"
    />

    <UploadFootageDialog />
    <MobileBottomSheet v-if="!isDesktop" v-model:open="sheetOpen" />
    <SignatureBookDialog />
    <NotificationsDrawer />
    <AppToaster />
    <AppSnackbar />
  </v-app>
</template>
