<script setup lang="ts">
import { useDisplay } from 'vuetify'

import CreateOverlay from '~/components/create/CreateOverlay.vue'
import NewProjectDialog from '~/components/create/NewProjectDialog.vue'
import UploadFootageDialog from '~/components/create/UploadFootageDialog.vue'
import MobileBottomSheet from '~/components/adaptive/MobileBottomSheet.vue'
import AppBottomNav from '~/components/shell/AppBottomNav.vue'
import AppDesktopHeader from '~/components/shell/AppDesktopHeader.vue'
import AppSidebarDrawer from '~/components/shell/AppSidebarDrawer.vue'
import SignatureBookDialog from '~/components/shell/SignatureBookDialog.vue'
import { useCreateSheet } from '~/composables/useCreateSheet'
import { useMe } from '~/features/auth/queries'

useMe()

const drawerOpen = ref(false)
const route = useRoute()
const display = useDisplay()
const { open: sheetOpen } = useAppBottomSheet()
const { openCreateSheet } = useCreateSheet()

const isDesktop = computed(() => display.mdAndUp.value)
const hideBottomNav = computed(() => Boolean(route.meta.hideBottomNav))

watch(
  () => route.path,
  () => {
    document.querySelector('.app-main-canvas')?.scrollTo({ top: 0 })

    if (!isDesktop.value) {
      drawerOpen.value = false
    }
  },
)

function openNav(): void {
  drawerOpen.value = true
}
</script>

<template>
  <v-app class="app-layout h-svh overflow-hidden">
    <AppDesktopHeader v-if="isDesktop" />
    <AppSidebarDrawer v-model="drawerOpen" />
    <v-main
      class="app-main-canvas h-dvh"
      :class="hideBottomNav ? 'flex flex-col overflow-hidden' : 'overflow-auto'"
    >
      <div
        :class="hideBottomNav ? 'flex min-h-0 flex-1 flex-col overflow-hidden' : 'min-h-full pb-bottom-nav'"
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
